/**
 * AI Providers Module
 * Shared module that provides the AI model gateway and EmbeddingService.
 * This module should be imported by any module that needs AI services,
 * breaking circular dependency chains.
 */

import { Global, Module } from '@nestjs/common';
import { NvidiaNimProvider } from './providers/nvidia-nim.provider';
import { OpenRouterProvider } from './providers/openrouter.provider';
import { AIGatewayProvider } from './providers/ai-gateway.provider';
import { BaiProvider } from './providers/bai.provider';
import { EmbeddingService } from './embedding.service';

@Global()
@Module({
  providers: [
    NvidiaNimProvider,
    OpenRouterProvider,
    BaiProvider,
    AIGatewayProvider,
    EmbeddingService,
  ],
  exports: [
    NvidiaNimProvider,
    OpenRouterProvider,
    BaiProvider,
    AIGatewayProvider,
    EmbeddingService,
  ],
})
export class AIProvidersModule {}
