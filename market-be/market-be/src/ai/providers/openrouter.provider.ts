/**
 * OpenRouter Provider
 * Optional OpenAI-compatible client with ordered model failover.
 */

import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError, AxiosInstance } from 'axios';
import type { AIChatMessage, AIChatResponse } from '../types/ai.types';
import type { NvidiaNimChatOptions } from './nvidia-nim.provider';

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_MODELS = ['openrouter/free'];
const DEFAULT_TIMEOUT = 60000;
const DEFAULT_MAX_TOKENS = 512;
const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_TOP_P = 0.95;
const DEFAULT_MODEL_COOLDOWN_MS = 5 * 60 * 1000;

export interface OpenRouterHealth {
  available: boolean;
  baseUrl: string;
  model: string;
  models: string[];
  latencyMs: number;
  error?: string;
}

interface OpenRouterChatRequest {
  model: string;
  messages: AIChatMessage[];
  temperature: number;
  top_p: number;
  max_tokens: number;
  stream: false;
}

class EmptyModelResponseError extends Error {}

@Injectable()
export class OpenRouterProvider {
  private readonly logger = new Logger(OpenRouterProvider.name);
  private readonly client: AxiosInstance;
  private readonly baseUrl: string;
  private readonly models: string[];
  private readonly apiKey: string;
  private readonly timeout: number;
  private readonly modelCooldownMs: number;
  private readonly modelCooldowns = new Map<string, number>();
  private lastSuccessfulModel: string | null = null;
  private lastHealthCheck: OpenRouterHealth | null = null;
  private lastHealthCheckTime = 0;
  private readonly healthCacheTtl = 30000;

  constructor() {
    this.baseUrl = (
      process.env.OPENROUTER_BASE_URL || DEFAULT_BASE_URL
    ).replace(/\/$/, '');
    this.models = this.parseModels(process.env.OPENROUTER_MODELS);
    this.apiKey = process.env.OPENROUTER_API_KEY?.trim() || '';
    this.timeout = this.parsePositiveInt(
      process.env.OPENROUTER_TIMEOUT_MS || process.env.AI_TIMEOUT_MS,
      DEFAULT_TIMEOUT,
    );
    this.modelCooldownMs = this.parsePositiveInt(
      process.env.OPENROUTER_MODEL_COOLDOWN_MS ||
        process.env.AI_MODEL_COOLDOWN_MS,
      DEFAULT_MODEL_COOLDOWN_MS,
    );

    const siteUrl = process.env.OPENROUTER_SITE_URL?.trim();
    const appName = process.env.OPENROUTER_APP_NAME?.trim();
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        ...(siteUrl ? { 'HTTP-Referer': siteUrl } : {}),
        ...(appName ? { 'X-OpenRouter-Title': appName } : {}),
      },
    });

    if (this.apiKey) {
      this.logger.log(
        `OpenRouter initialized | models: ${this.models.join(' -> ')}`,
      );
    } else {
      this.logger.log(
        'OpenRouter is ready but disabled until OPENROUTER_API_KEY is configured.',
      );
    }
  }

  async healthCheck(): Promise<OpenRouterHealth> {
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
        error: 'OPENROUTER_API_KEY is not configured',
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
      this.logger.warn(`OpenRouter health check failed: ${error}`);
    }

    this.lastHealthCheckTime = now;
    return this.lastHealthCheck;
  }

  async chat(
    messages: AIChatMessage[],
    options?: NvidiaNimChatOptions,
  ): Promise<string> {
    this.assertConfigured();

    const candidates = this.getModelCandidates(options?.model);
    const failures: Array<{ model: string; error: string }> = [];

    for (let index = 0; index < candidates.length; index++) {
      const model = candidates[index];
      const request: OpenRouterChatRequest = {
        model,
        messages,
        temperature: options?.temperature ?? DEFAULT_TEMPERATURE,
        top_p: DEFAULT_TOP_P,
        max_tokens: options?.maxTokens ?? DEFAULT_MAX_TOKENS,
        stream: false,
      };

      try {
        const response = await this.client.post<AIChatResponse>(
          '/chat/completions',
          request,
        );
        if (response.data.error) {
          throw new Error(
            `OpenRouter API error: ${this.formatApiError(response.data.error)}`,
          );
        }

        const content = response.data.choices?.[0]?.message?.content?.trim();
        if (!content) {
          throw new EmptyModelResponseError(
            'OpenRouter model returned empty content',
          );
        }

        this.lastSuccessfulModel = response.data.model || model;
        this.modelCooldowns.delete(model);
        this.logger.log(
          `[AI_CHAT_RESPONSE] provider=openrouter | model=${this.lastSuccessfulModel} | content_length=${content.length}`,
        );
        return content;
      } catch (err) {
        const error = this.describeError(err);
        if (!this.shouldFailover(err)) throw err;

        failures.push({ model, error });
        this.putModelOnCooldown(model, err);
        const nextModel = candidates[index + 1];
        this.logger.warn(
          `[OPENROUTER_MODEL_FAILOVER] ${model} failed: ${error}.${
            nextModel ? ` Switching to ${nextModel}.` : ' No model remains.'
          }`,
        );
      }
    }

    throw new Error(
      `All OpenRouter models failed: ${failures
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
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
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
    if (!jsonMatch) return { content };

    try {
      return { content, parsed: JSON.parse(jsonMatch[0]) as T };
    } catch {
      return { content };
    }
  }

  getModel(): string {
    return this.lastSuccessfulModel || this.models[0];
  }

  getModels(): string[] {
    return [...this.models];
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private getModelCandidates(preferredModel?: string): string[] {
    const ordered = this.unique(
      preferredModel ? [preferredModel, ...this.models] : this.models,
    );
    const now = Date.now();
    const ready = ordered.filter(
      (model) => (this.modelCooldowns.get(model) || 0) <= now,
    );
    return ready.length ? ready : ordered;
  }

  private putModelOnCooldown(model: string, err: unknown): void {
    this.modelCooldowns.set(
      model,
      Date.now() + (this.getRetryAfterMs(err) || this.modelCooldownMs),
    );
  }

  private shouldFailover(err: unknown): boolean {
    if (err instanceof EmptyModelResponseError) return true;

    const axiosError = err as AxiosError;
    if (!axiosError.response) return true;
    const status = axiosError.response.status;
    if (status === 401 || status === 403) return false;
    if ([402, 404, 408, 409, 410, 429].includes(status) || status >= 500) {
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
    if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
    const date = Date.parse(String(value));
    return Number.isFinite(date) && date > Date.now()
      ? date - Date.now()
      : null;
  }

  private parseModels(value?: string): string[] {
    const models = value
      ?.split(/[\r\n,]+/)
      .map((model) => model.trim())
      .filter(Boolean);
    return models?.length ? this.unique(models) : [...DEFAULT_MODELS];
  }

  private unique(values: string[]): string[] {
    return [...new Set(values.filter(Boolean))];
  }

  private assertConfigured(): void {
    if (!this.apiKey) {
      throw new Error(
        'OPENROUTER_API_KEY is missing. Add it to market-be/market-be/.env.',
      );
    }
  }

  private formatApiError(error: AIChatResponse['error']): string {
    return typeof error === 'string' ? error : JSON.stringify(error);
  }

  private describeError(err: unknown): string {
    const axiosError = err as AxiosError;
    const message =
      err instanceof Error
        ? err.message
        : typeof (err as { message?: unknown })?.message === 'string'
          ? String((err as { message: string }).message)
          : String(err);
    const detail = axiosError.response?.data;
    return detail ? `${message} | detail: ${JSON.stringify(detail)}` : message;
  }

  private parsePositiveInt(
    value: string | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
