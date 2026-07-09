/**
 * AI Providers Module
 * Shared module that provides LMStudioProvider and EmbeddingService.
 * This module should be imported by any module that needs AI services,
 * breaking circular dependency chains.
 */

import { Global, Module } from '@nestjs/common';
import { LMStudioProvider } from './providers/lmstudio.provider';
import { EmbeddingService } from './embedding.service';

@Global()
@Module({
  providers: [LMStudioProvider, EmbeddingService],
  exports: [LMStudioProvider, EmbeddingService],
})
export class AIProvidersModule {}
