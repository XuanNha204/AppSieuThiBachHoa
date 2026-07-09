/**
 * LM Studio Provider
 * OpenAI-compatible API client for LM Studio local LLM.
 *
 * Features:
 * - OpenAI-compatible /v1/chat/completions endpoint
 * - Automatic retry with exponential backoff
 * - Connection health check
 * - Safe fallback responses on failure
 * - Request/response logging
 * - Configurable timeouts
 */

import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  AIProviderConfig,
  AIChatMessage,
  AIChatRequest,
  AIChatResponse,
  AIEmbeddingRequest,
  AIEmbeddingResponse,
} from '../types/ai.types';

const DEFAULT_TIMEOUT = 60000; // 60 seconds
const DEFAULT_MAX_TOKENS = 512;
const DEFAULT_TEMPERATURE = 0.7;
const MAX_RETRIES = 2;

export interface LMStudioHealth {
  available: boolean;
  baseUrl: string;
  model: string;
  latencyMs: number;
  error?: string;
}

@Injectable()
export class LMStudioProvider {
  private readonly logger = new Logger(LMStudioProvider.name);
  private readonly client: AxiosInstance;
  private readonly config: Required<AIProviderConfig>;
  private lastHealthCheck: LMStudioHealth | null = null;
  private lastHealthCheckTime = 0;
  private readonly healthCacheTtl = 30000; // 30 seconds

  constructor() {
    const baseUrl =
      process.env.LMSTUDIO_BASE_URL?.replace(/\/$/, '') ||
      'http://127.0.0.1:1234/v1';
    const model = process.env.LMSTUDIO_MODEL || 'google/gemma-4-e2b';

    this.config = {
      provider: 'lmstudio',
      baseUrl,
      model,
      apiKey: process.env.LMSTUDIO_API_KEY,
      timeout: DEFAULT_TIMEOUT,
      temperature: DEFAULT_TEMPERATURE,
      maxTokens: DEFAULT_MAX_TOKENS,
    };

    this.client = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey ? { Authorization: `Bearer ${this.config.apiKey}` } : {}),
      },
    });

    this.logger.log(`LM Studio Provider initialized`);
    this.logger.log(`  Base URL: ${this.config.baseUrl}`);
    this.logger.log(`  Model: ${this.config.model}`);
    this.logger.log(`  Timeout: ${this.config.timeout}ms`);
  }

  // ─── Health Check ───────────────────────────────────────────────────────────

  /**
   * Quick health check — cached for 30 seconds.
   */
  async healthCheck(): Promise<LMStudioHealth> {
    const now = Date.now();
    if (this.lastHealthCheck && now - this.lastHealthCheckTime < this.healthCacheTtl) {
      return this.lastHealthCheck;
    }

    const start = Date.now();
    try {
      await this.client.get('/models', { timeout: 3000 });
      this.lastHealthCheck = {
        available: true,
        baseUrl: this.config.baseUrl,
        model: this.config.model,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.lastHealthCheck = {
        available: false,
        baseUrl: this.config.baseUrl,
        model: this.config.model,
        latencyMs: Date.now() - start,
        error,
      };
      this.logger.warn(`LM Studio health check failed: ${error}`);
    }
    this.lastHealthCheckTime = now;
    return this.lastHealthCheck;
  }

  // ─── Chat Completion ────────────────────────────────────────────────────────

  /**
   * Send a chat completion request to LM Studio.
   * Uses exponential backoff retry.
   */
  async chat(
    messages: AIChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      model?: string;
    },
  ): Promise<string> {
    const model = options?.model || this.config.model;
    const temperature = options?.temperature ?? this.config.temperature;
    const maxTokens = options?.maxTokens ?? this.config.maxTokens;

    const request: AIChatRequest = {
      model,
      messages,
      temperature,
      maxTokens,
    };

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const start = Date.now();
      this.logger.debug(
        `[Attempt ${attempt + 1}] POST /chat/completions | model=${model} | temp=${temperature} | maxTokens=${maxTokens}`,
      );

      try {
        const response = await this.client.post<AIChatResponse>(
          '/chat/completions',
          request,
        );
        const latencyMs = Date.now() - start;

        this.logger.log(`[LM_STUDIO_RAW] status=${response.status} | choices=${response.data.choices?.length ?? 0} | usage=${JSON.stringify(response.data.usage ?? {})}`);

        if (response.data.error) {
          throw new Error(`LM Studio error: ${response.data.error}`);
        }

        const choice = response.data.choices?.[0];
        if (!choice) {
          throw new Error('No completion choice returned from LM Studio');
        }

        const content = choice.message?.content?.trim() || '';
        this.logger.log(
          `[AI_CHAT_RESPONSE] content_length=${content.length} | latency=${latencyMs}ms | tokens=${response.data.usage?.totalTokens || '?'} | model=${model}`,
        );

        if (!content) {
          this.logger.warn(`[AI_CHAT_RESPONSE] Empty content returned from LM Studio (latency=${latencyMs}ms)`);
        }

        return content;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        const latencyMs = Date.now() - start;

        if (this.isRetryableError(err as AxiosError)) {
          this.logger.warn(
            `LM Studio retryable error (attempt ${attempt + 1}/${MAX_RETRIES + 1}): ${lastError.message}`,
          );
          if (attempt < MAX_RETRIES) {
            const delay = Math.pow(2, attempt) * 3000;
            await this.sleep(delay);
            continue;
          }
        }

        const errorDetail = (err as AxiosError)?.response?.data
          ? JSON.stringify((err as AxiosError).response.data)
          : '';
        this.logger.error(
          `[AI_CHAT_ERROR] attempt=${attempt + 1} | latency=${latencyMs}ms | error=${lastError.message}${errorDetail ? ' | detail: ' + errorDetail : ''}`,
        );
      }
    }

    throw lastError || new Error('LM Studio chat failed with unknown error');
  }

  // ─── Simple Chat (user message only) ───────────────────────────────────────

  /**
   * Simple chat: send a single user message and get a response.
   */
  async chatSimple(
    userMessage: string,
    systemPrompt?: string,
    options?: {
      temperature?: number;
      maxTokens?: number;
    },
  ): Promise<string> {
    const messages: AIChatMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: userMessage });

    return this.chat(messages, options);
  }

  // ─── Embeddings ────────────────────────────────────────────────────────────

  /**
   * Generate text embeddings via LM Studio's embeddings endpoint.
   * Falls back to a zero vector on error.
   */
  async embed(text: string): Promise<number[]> {
    const safeText = (text || '').trim() || 'empty';
    const request: AIEmbeddingRequest = {
      model: this.config.model,
      input: safeText,
    };

    try {
      const response = await this.client.post<AIEmbeddingResponse>(
        '/embeddings',
        request,
      );

      if (response.data.error) {
        throw new Error(`LM Studio embedding error: ${response.data.error}`);
      }

      const embedding = response.data.data?.[0]?.embedding;
      if (!embedding || !Array.isArray(embedding)) {
        throw new Error('No embedding returned from LM Studio');
      }

      this.logger.debug(`Embedding generated | dimensions=${embedding.length}`);
      return embedding;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.logger.warn(`LM Studio embedding failed: ${error}. Using zero vector.`);
      return new Array(768).fill(0);
    }
  }

  // ─── JSON Mode Chat ────────────────────────────────────────────────────────

  /**
   * Chat with JSON response mode — useful for structured data extraction.
   */
  async chatJson<T = any>(
    messages: AIChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      model?: string;
    },
  ): Promise<{ content: string; parsed?: T }> {
    const model = options?.model || this.config.model;
    const temperature = (options?.temperature ?? 0.3); // Lower temp for JSON

    const request: AIChatRequest = {
      model,
      messages,
      temperature,
      maxTokens: options?.maxTokens ?? 1024,
    };

    const response = await this.chat(messages, { ...options, temperature });
    const jsonMatch = response.match(/\{[\s\S]*\}/);

    let parsed: T | undefined;
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]) as T;
      } catch {
        // JSON parse failed, return raw content
      }
    }

    return { content: response, parsed };
  }

  // ─── Error Helpers ─────────────────────────────────────────────────────────

  private isRetryableError(err: AxiosError): boolean {
    if (!err.response) {
      // Network error (ECONNREFUSED, timeout, etc.)
      return true;
    }
    const status = err.response.status;
    // 429 = rate limit, 400 = overloaded / context window, 500/502/503 = server error
    return status === 400 || status === 429 || status >= 500;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ─── Config Access ─────────────────────────────────────────────────────────

  getModel(): string {
    return this.config.model;
  }

  getBaseUrl(): string {
    return this.config.baseUrl;
  }

  isAvailable(): boolean {
    return this.lastHealthCheck?.available ?? false;
  }
}
