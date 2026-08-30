/**
 * NVIDIA NIM Provider
 * OpenAI-compatible chat client with ordered model failover.
 */

import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError, AxiosInstance } from 'axios';
import type { AIChatMessage, AIChatResponse } from '../types/ai.types';

const DEFAULT_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const DEFAULT_MODELS = [
  'deepseek-ai/deepseek-v4-flash-0731',
  'moonshotai/kimi-k3',
  'deepseek-ai/deepseek-v4-pro-0813',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'meta/muse-glimmer-30b',
  'nvidia/nemotron-3-ultra-550b-a55b',
];
const DEFAULT_TIMEOUT = 60000;
const DEFAULT_MAX_TOKENS = 512;
const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_TOP_P = 0.95;
const DEFAULT_MODEL_COOLDOWN_MS = 5 * 60 * 1000;

export interface NvidiaNimHealth {
  available: boolean;
  baseUrl: string;
  model: string;
  models: string[];
  latencyMs: number;
  error?: string;
}

export interface NvidiaNimChatOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
  thinking?: boolean;
}

interface NvidiaNimChatRequest {
  model: string;
  messages: AIChatMessage[];
  temperature: number;
  top_p: number;
  max_tokens: number;
  stream: false;
  chat_template_kwargs?: {
    thinking?: boolean;
    enable_thinking?: boolean;
  };
  reasoning_effort?: 'low' | 'medium' | 'high' | 'max';
}

class EmptyModelResponseError extends Error {}

@Injectable()
export class NvidiaNimProvider {
  private readonly logger = new Logger(NvidiaNimProvider.name);
  private readonly client: AxiosInstance;
  private readonly baseUrl: string;
  private readonly models: string[];
  private readonly apiKey: string;
  private readonly timeout: number;
  private readonly thinking: boolean;
  private readonly modelCooldownMs: number;
  private readonly modelCooldowns = new Map<string, number>();
  private lastSuccessfulModel: string | null = null;
  private lastHealthCheck: NvidiaNimHealth | null = null;
  private lastHealthCheckTime = 0;
  private readonly healthCacheTtl = 30000;

  constructor() {
    this.baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(
      /\/$/,
      '',
    );
    this.models = this.parseModels(process.env.AI_MODELS, process.env.AI_MODEL);
    this.apiKey =
      process.env.AI_API_KEY?.trim() ||
      process.env.NVIDIA_API_KEY?.trim() ||
      '';
    this.timeout = this.parsePositiveInt(
      process.env.AI_TIMEOUT_MS,
      DEFAULT_TIMEOUT,
    );
    this.thinking = this.parseBoolean(process.env.AI_THINKING, false);
    this.modelCooldownMs = this.parsePositiveInt(
      process.env.AI_MODEL_COOLDOWN_MS,
      DEFAULT_MODEL_COOLDOWN_MS,
    );

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
    });

    this.logger.log('NVIDIA NIM Provider initialized');
    this.logger.log(`  Base URL: ${this.baseUrl}`);
    this.logger.log(
      `  Models (${this.models.length}): ${this.models.join(' -> ')}`,
    );
    this.logger.log(`  Thinking: ${this.thinking ? 'enabled' : 'disabled'}`);

    if (!this.apiKey) {
      this.logger.warn(
        'AI_API_KEY/NVIDIA_API_KEY is not configured. AI requests will remain disabled.',
      );
    }
  }

  /** Quick authenticated endpoint health check, cached for 30 seconds. */
  async healthCheck(): Promise<NvidiaNimHealth> {
    const now = Date.now();
    if (
      this.lastHealthCheck &&
      now - this.lastHealthCheckTime < this.healthCacheTtl
    ) {
      return this.lastHealthCheck;
    }

    const start = Date.now();
    if (!this.apiKey) {
      this.lastHealthCheck = {
        available: false,
        baseUrl: this.baseUrl,
        model: this.getModel(),
        models: this.getModels(),
        latencyMs: 0,
        error: 'AI_API_KEY/NVIDIA_API_KEY is not configured',
      };
      this.lastHealthCheckTime = now;
      return this.lastHealthCheck;
    }

    try {
      await this.client.get('/models', { timeout: 5000 });
      this.lastHealthCheck = {
        available: true,
        baseUrl: this.baseUrl,
        model: this.getModel(),
        models: this.getModels(),
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      const error = this.describeError(err);
      this.lastHealthCheck = {
        available: false,
        baseUrl: this.baseUrl,
        model: this.getModel(),
        models: this.getModels(),
        latencyMs: Date.now() - start,
        error,
      };
      this.logger.warn(`NVIDIA NIM health check failed: ${error}`);
    }

    this.lastHealthCheckTime = now;
    return this.lastHealthCheck;
  }

  /**
   * Try each configured model in order. Quota, capacity, unavailable-model,
   * timeout and server errors place that model on cooldown before failover.
   */
  async chat(
    messages: AIChatMessage[],
    options?: NvidiaNimChatOptions,
  ): Promise<string> {
    this.assertConfigured();

    const temperature = options?.temperature ?? DEFAULT_TEMPERATURE;
    const maxTokens = options?.maxTokens ?? DEFAULT_MAX_TOKENS;
    const thinking = options?.thinking ?? this.thinking;
    const candidates = this.getModelCandidates(options?.model);
    const failures: Array<{ model: string; error: string }> = [];

    for (let index = 0; index < candidates.length; index++) {
      const model = candidates[index];
      const request = this.buildRequest(
        model,
        messages,
        temperature,
        maxTokens,
        thinking,
      );
      const start = Date.now();

      this.logger.debug(
        `[Model ${index + 1}/${candidates.length}] POST /chat/completions | model=${model} | temp=${temperature} | maxTokens=${maxTokens}`,
      );

      try {
        const response = await this.client.post<AIChatResponse>(
          '/chat/completions',
          request,
        );
        const latencyMs = Date.now() - start;

        if (response.data.error) {
          throw new Error(
            `NVIDIA NIM API error: ${this.formatApiError(response.data.error)}`,
          );
        }

        const choice = response.data.choices?.[0];
        if (!choice) {
          throw new EmptyModelResponseError(
            'No completion choice returned by the model',
          );
        }

        const content = choice.message?.content?.trim() || '';
        if (!content) {
          throw new EmptyModelResponseError(
            'Model returned empty content after reasoning',
          );
        }

        this.lastSuccessfulModel = model;
        this.modelCooldowns.delete(model);
        this.logger.log(
          `[AI_CHAT_RESPONSE] content_length=${content.length} | latency=${latencyMs}ms | tokens=${response.data.usage?.total_tokens || '?'} | model=${model}`,
        );
        return content;
      } catch (err) {
        const error = this.describeError(err);
        if (!this.shouldFailover(err)) {
          this.logger.error(
            `[AI_CHAT_ERROR] model=${model} | error=${error} | failover=false`,
          );
          throw err;
        }

        failures.push({ model, error });
        this.putModelOnCooldown(model, err);
        const nextModel = candidates[index + 1];
        this.logger.warn(
          `[AI_MODEL_FAILOVER] ${model} failed: ${error}.${
            nextModel ? ` Switching to ${nextModel}.` : ' No model remains.'
          }`,
        );
      }
    }

    throw new Error(
      `All NVIDIA NIM models failed: ${failures
        .map(({ model, error }) => `${model} (${error})`)
        .join(' -> ')}`,
    );
  }

  async chatSimple(
    userMessage: string,
    systemPrompt?: string,
    options?: Omit<NvidiaNimChatOptions, 'model'>,
  ): Promise<string> {
    const messages: AIChatMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: userMessage });
    return this.chat(messages, options);
  }

  async chatJson<T = unknown>(
    messages: AIChatMessage[],
    options?: NvidiaNimChatOptions,
  ): Promise<{ content: string; parsed?: T }> {
    const content = await this.chat(messages, {
      ...options,
      temperature: options?.temperature ?? 0.3,
    });
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      return { content };
    }

    try {
      return { content, parsed: JSON.parse(jsonMatch[0]) as T };
    } catch {
      return { content };
    }
  }

  /** The most recently working model, or the first configured model. */
  getModel(): string {
    return this.lastSuccessfulModel || this.models[0];
  }

  getModels(): string[] {
    return [...this.models];
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  isAvailable(): boolean {
    return this.lastHealthCheck?.available ?? false;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private buildRequest(
    model: string,
    messages: AIChatMessage[],
    temperature: number,
    maxTokens: number,
    thinking: boolean,
  ): NvidiaNimChatRequest {
    const request: NvidiaNimChatRequest = {
      model,
      messages,
      temperature,
      top_p: DEFAULT_TOP_P,
      max_tokens: maxTokens,
      stream: false,
    };

    if (model.startsWith('deepseek-ai/deepseek-v4-')) {
      request.chat_template_kwargs = { thinking };
    } else if (model.startsWith('nvidia/nemotron-')) {
      request.chat_template_kwargs = { enable_thinking: thinking };
    } else if (model === 'moonshotai/kimi-k3') {
      // Kimi K3 always reasons; keep its reasoning budget small for chat unless
      // the operator explicitly enables deeper thinking.
      request.reasoning_effort = thinking ? 'high' : 'low';
    }

    return request;
  }

  private getModelCandidates(preferredModel?: string): string[] {
    const ordered = this.unique(
      preferredModel ? [preferredModel, ...this.models] : this.models,
    );
    const now = Date.now();
    const ready = ordered.filter(
      (model) => (this.modelCooldowns.get(model) || 0) <= now,
    );

    if (ready.length > 0) {
      return ready;
    }

    this.logger.warn(
      'All models are on cooldown; retrying the full list from the beginning.',
    );
    return ordered;
  }

  private putModelOnCooldown(model: string, err: unknown): void {
    const retryAfterMs = this.getRetryAfterMs(err);
    this.modelCooldowns.set(
      model,
      Date.now() + (retryAfterMs || this.modelCooldownMs),
    );
  }

  private shouldFailover(err: unknown): boolean {
    if (err instanceof EmptyModelResponseError) {
      return true;
    }

    const axiosError = err as AxiosError;
    if (!axiosError.response) {
      return true;
    }

    const status = axiosError.response.status;
    if (status === 401 || status === 403) {
      return false;
    }
    if (
      status === 402 ||
      status === 408 ||
      status === 409 ||
      status === 429 ||
      status >= 500
    ) {
      return true;
    }
    if (status === 404 || status === 410) {
      return true;
    }

    if (status === 400 || status === 422) {
      const detail = JSON.stringify(
        axiosError.response.data || '',
      ).toLowerCase();
      return [
        'model',
        'quota',
        'rate limit',
        'capacity',
        'exhaust',
        'deprecated',
        'unavailable',
        'not found',
        'overload',
      ].some((signal) => detail.includes(signal));
    }

    return false;
  }

  private getRetryAfterMs(err: unknown): number | null {
    const value = (err as AxiosError).response?.headers?.['retry-after'];
    if (!value) return null;

    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds > 0) {
      return seconds * 1000;
    }

    const date = Date.parse(String(value));
    return Number.isFinite(date) && date > Date.now()
      ? date - Date.now()
      : null;
  }

  private parseModels(value?: string, legacyPrimary?: string): string[] {
    const configured = value
      ?.split(/[\r\n,]+/)
      .map((model) => model.trim())
      .filter(Boolean);

    if (configured?.length) {
      return this.unique(configured);
    }

    return this.unique([
      legacyPrimary?.trim() || DEFAULT_MODELS[0],
      ...DEFAULT_MODELS,
    ]);
  }

  private unique(values: string[]): string[] {
    return [...new Set(values.filter(Boolean))];
  }

  private assertConfigured(): void {
    if (!this.apiKey) {
      throw new Error(
        'AI_API_KEY/NVIDIA_API_KEY is missing. Add the NVIDIA NIM API key to market-be/market-be/.env.',
      );
    }
  }

  private formatApiError(error: AIChatResponse['error']): string {
    return typeof error === 'string' ? error : JSON.stringify(error);
  }

  private describeError(err: unknown): string {
    const axiosError = err as AxiosError;
    const possibleMessage = (err as { message?: unknown } | null)?.message;
    const message =
      err instanceof Error
        ? err.message
        : typeof possibleMessage === 'string'
          ? possibleMessage
          : String(err);
    const detail = axiosError.response?.data;
    return detail ? `${message} | detail: ${JSON.stringify(detail)}` : message;
  }

  private parseBoolean(value: string | undefined, fallback: boolean): boolean {
    if (value === undefined) return fallback;
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
  }

  private parsePositiveInt(
    value: string | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
