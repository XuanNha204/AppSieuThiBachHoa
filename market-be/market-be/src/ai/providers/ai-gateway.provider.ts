/** Routes AI requests across configured providers, then across each model pool. */

import { Injectable, Logger } from '@nestjs/common';
import type { AIChatMessage } from '../types/ai.types';
import {
  NvidiaNimProvider,
  type NvidiaNimChatOptions,
  type NvidiaNimHealth,
} from './nvidia-nim.provider';
import { OpenRouterProvider } from './openrouter.provider';
import { BaiProvider } from './bai.provider';

type ProviderName = 'bai' | 'nvidia-nim' | 'openrouter';

export interface AIGatewayHealth extends NvidiaNimHealth {
  provider: ProviderName;
}

@Injectable()
export class AIGatewayProvider {
  private readonly logger = new Logger(AIGatewayProvider.name);
  private readonly providerOrder: ProviderName[];
  private lastSuccessfulProvider: ProviderName | null = null;

  constructor(
    private readonly nvidia: NvidiaNimProvider,
    private readonly openRouter: OpenRouterProvider,
    private readonly bai: BaiProvider,
  ) {
    this.providerOrder = this.parseProviderOrder(process.env.AI_PROVIDER_ORDER);
    this.logger.log(`AI provider order: ${this.providerOrder.join(' -> ')}`);
  }

  async chat(
    messages: AIChatMessage[],
    options?: NvidiaNimChatOptions,
  ): Promise<string> {
    const failures: Array<{ provider: ProviderName; error: string }> = [];
    const candidates = this.getProviderCandidates(options?.model);

    for (const providerName of candidates) {
      try {
        const provider = this.getProvider(providerName);
        const providerOptions = this.optionsForProvider(providerName, options);
        const content = await provider.chat(messages, providerOptions);
        this.lastSuccessfulProvider = providerName;
        return content;
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        failures.push({ provider: providerName, error });
        this.logger.warn(
          `[AI_PROVIDER_FAILOVER] ${providerName} failed: ${error}`,
        );
      }
    }

    throw new Error(
      `All configured AI providers failed: ${failures
        .map(({ provider, error }) => `${provider} (${error})`)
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

  async healthCheck(): Promise<AIGatewayHealth> {
    const failures: string[] = [];
    for (const providerName of this.getProviderCandidates()) {
      const health = await this.getProvider(providerName).healthCheck();
      if (health.available) {
        return { ...health, provider: providerName };
      }
      failures.push(`${providerName}: ${health.error || 'unavailable'}`);
    }

    const fallbackName = this.providerOrder[0];
    const fallback = await this.getProvider(fallbackName).healthCheck();
    return {
      ...fallback,
      provider: fallbackName,
      error: failures.join(' | ') || fallback.error,
    };
  }

  getModel(): string {
    return this.getProvider(this.getActiveProvider()).getModel();
  }

  getModels(): string[] {
    return this.providerOrder.flatMap((name) =>
      this.getProvider(name).getModels(),
    );
  }

  getBaseUrl(): string {
    return this.getProvider(this.getActiveProvider()).getBaseUrl();
  }

  private getProviderCandidates(preferredModel?: string): ProviderName[] {
    const configured = this.providerOrder.filter((name) =>
      this.getProvider(name).isConfigured(),
    );
    const candidates = configured.length ? configured : this.providerOrder;

    if (!preferredModel) return candidates;
    const owner = candidates.find((name) =>
      this.getProvider(name).getModels().includes(preferredModel),
    );
    return owner
      ? [owner, ...candidates.filter((name) => name !== owner)]
      : candidates;
  }

  private optionsForProvider(
    providerName: ProviderName,
    options?: NvidiaNimChatOptions,
  ): NvidiaNimChatOptions | undefined {
    if (!options?.model) return options;
    if (this.getProvider(providerName).getModels().includes(options.model)) {
      return options;
    }
    const { model: _model, ...sharedOptions } = options;
    return sharedOptions;
  }

  private getActiveProvider(): ProviderName {
    if (this.lastSuccessfulProvider) return this.lastSuccessfulProvider;
    return (
      this.providerOrder.find((name) =>
        this.getProvider(name).isConfigured(),
      ) || this.providerOrder[0]
    );
  }

  private getProvider(
    name: ProviderName,
  ): NvidiaNimProvider | OpenRouterProvider | BaiProvider {
    if (name === 'bai') return this.bai;
    return name === 'openrouter' ? this.openRouter : this.nvidia;
  }

  private parseProviderOrder(value?: string): ProviderName[] {
    const aliases: Record<string, ProviderName> = {
      bai: 'bai',
      'b.ai': 'bai',
      nvidia: 'nvidia-nim',
      'nvidia-nim': 'nvidia-nim',
      openrouter: 'openrouter',
    };
    const configured = value
      ?.split(/[\r\n,]+/)
      .map((name) => aliases[name.trim().toLowerCase()])
      .filter((name): name is ProviderName => Boolean(name));
    const defaults: ProviderName[] = ['bai', 'nvidia-nim', 'openrouter'];
    return [...new Set(configured?.length ? configured : defaults)];
  }
}
