/**
 * AI Module
 * Provides AI services for the application.
 */

import { Module } from '@nestjs/common';
import { AIService } from './ai.service';
import { AIController } from './ai.controller';
import { AIEnhancedService } from './ai-enhanced.service';
import { AdminModule } from 'src/admin/admin.module';
import { UsersModule } from '../users/users.module';
import { ShoppingAgentService } from './shopping-agent.service';

@Module({
  imports: [AdminModule, UsersModule],
  controllers: [AIController],
  providers: [AIService, AIEnhancedService, ShoppingAgentService],
  exports: [AIService, AIEnhancedService, ShoppingAgentService],
})
export class AIModule {}
