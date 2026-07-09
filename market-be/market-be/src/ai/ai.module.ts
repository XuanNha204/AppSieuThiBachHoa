/**
 * AI Module
 * Provides AI services for the application.
 */

import { Module } from '@nestjs/common';
import { AIService } from './ai.service';
import { AIController } from './ai.controller';
import { AIEnhancedService } from './ai-enhanced.service';
import { AdminModule } from 'src/admin/admin.module';

@Module({
  imports: [AdminModule],
  controllers: [AIController],
  providers: [AIService, AIEnhancedService],
  exports: [AIService, AIEnhancedService],
})
export class AIModule {}
