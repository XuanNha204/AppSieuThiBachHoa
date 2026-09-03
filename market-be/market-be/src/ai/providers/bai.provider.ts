/**
 * B.AI OpenAI-compatible provider with ordered gift-model failover.
 */

import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError, AxiosInstance } from 'axios';
import type { AIChatMessage, AIChatResponse } from '../types/ai.types';
import type { NvidiaNimChatOptions } from './nvidia-nim.provider';

const DEFAULT_BASE_URL = 'https://api.b.ai/v1';
const DEFAULT_MODELS = [
  'deepseek-v4-flash',
  'deepseek-v4-flash-vision-exp',
  'hy3',
  'mimo-v2.5',
];
const DEFAULT_TIMEOUT = 60000;
const DEFAULT_MAX_TOKENS = 1000;
const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_MODEL_COOLDOWN_MS = 5 * 60 * 1000;

export interface BaiHealth {
  available: boolean;
  baseUrl: string;
  model: string;
  models: string[];
  latencyMs: number;
  error?: string;
}

interface BaiChatRequest {
  model: string;
  messages: AIChatMessage[];
  stream: false;
  temperature: number;
  max_tokens: number;
}

class EmptyModelResponseError extends Error {}

@Injectable()
export class BaiProvider {
  private readonly logger = new Logger(BaiProvider.name);
  private readonly client: AxiosInstance;
  private readonly baseUrl: string;
  private readonly models: string[];
  private readonly apiKey: string;
  private readonly timeout: number;
  private readonly modelCooldownMs: number;
  private readonly modelCooldowns = new Map<string, number>();
  private lastSuccessfulModel: string | null = null;
  private lastHealthCheck: BaiHealth | null = null;
  private lastHealthCheckTime = 0;
  private readonly healthCacheTtl = 30000;

  constructor() {
    this.baseUrl = (process.env.BAI_BASE_URL || DEFAULT_BASE_URL).replace(
      /\/$/,
      '',
    );
    this.models = this.parseModels(process.env.BAI_MODELS);
    this.apiKey = process.env.BAI_API_KEY?.trim() || '';
    this.timeout = this.parsePositiveInt(
      process.env.BAI_TIMEOUT_MS || process.env.AI_TIMEOUT_MS,
      DEFAULT_TIMEOUT,
    );
    this.modelCooldownMs = this.parsePositiveInt(
      process.env.BAI_MODEL_COOLDOWN_MS || process.env.AI_MODEL_COOLDOWN_MS,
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

    if (this.apiKey) {
      this.logger.log(`B.AI initialized | models: ${this.models.join(' -> ')}`);
    } else {
      this.logger.log(
        'B.AI is ready but disabled until BAI_API_KEY is configured.',
      );
    }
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
      const request: BaiChatRequest = {
        model,
        messages,
        stream: false,
        temperature: options?.temperature ?? DEFAULT_TEMPERATURE,
        max_tokens: options?.maxTokens ?? DEFAULT_MAX_TOKENS,
      };

      try {
        const response = await this.client.post<AIChatResponse>(
          '/chat/completions',
          request,
        );
        if (response.data.error) {
          throw new Error(
            `B.AI API error: ${this.formatApiError(response.data.error)}`,
          );
        }

        const content = response.data.choices?.[0]?.message?.content?.trim();
        if (!content) {
          throw new EmptyModelResponseError(
            'B.AI model returned empty content',
          );
        }

        this.lastSuccessfulModel = response.data.model || model;
        this.modelCooldowns.delete(model);
        this.logger.log(
          `[AI_CHAT_RESPONSE] provider=bai | model=${this.lastSuccessfulModel} | content_length=${content.length}`,
        );
        return content;
      } catch (error) {
        const description = this.describeError(error);
        if (!this.shouldFailover(error)) throw error;

        failures.push({ model, error: description });
        this.putModelOnCooldown(model, error);
        const nextModel = candidates[index + 1];
        this.logger.warn(
          `[BAI_MODEL_FAILOVER] ${model} failed: ${description}.${
            nextModel ? ` Switching to ${nextModel}.` : ' No model remains.'
          }`,
        );
      }
    }

    throw new Error(
      `All B.AI models failed: ${failures
        .map(({ model, error }) => `${model} (${error})`)
        .join(' -> ')}`,
    );
  }

  async healthCheck(): Promise<BaiHealth> {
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
        error: 'BAI_API_KEY is not configured',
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
    } catch (error) {
      this.lastHealthCheck = {
        available: false,
        baseUrl: this.baseUrl,
        model: this.getModel(),
        models: this.getModels(),
        latencyMs: Date.now() - start,
        error: this.describeError(error),
      };
      this.logger.warn(
        `B.AI health check failed: ${this.lastHealthCheck.error}`,
      );
    }

    this.lastHealthCheckTime = now;
    return this.lastHealthCheck;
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

  private putModelOnCooldown(model: string, error: unknown): void {
    this.modelCooldowns.set(
      model,
      Date.now() + (this.getRetryAfterMs(error) || this.modelCooldownMs),
    );
  }

  private shouldFailover(error: unknown): boolean {
    if (error instanceof EmptyModelResponseError) return true;

    const axiosError = error as AxiosError;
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

  private getRetryAfterMs(error: unknown): number | null {
    const value = (error as AxiosError).response?.headers?.['retry-after'];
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
        'BAI_API_KEY is missing. Add it to market-be/market-be/.env.',
      );
    }
  }

  private formatApiError(error: AIChatResponse['error']): string {
    return typeof error === 'string' ? error : JSON.stringify(error);
  }

  private describeError(error: unknown): string {
    const axiosError = error as AxiosError;
    const message =
      error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown })?.message === 'string'
          ? String((error as { message: string }).message)
          : String(error);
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
