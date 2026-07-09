/**
 * AI Admin Module
 * Provides AI-powered admin features.
 */

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AIAdminService } from './ai-admin.service';
import { AIAdminCacheService } from './ai-admin-cache.service';
import { AIAdminAnalyticsService } from './ai-admin-analytics.service';
import { AIAdminSchedulerService } from './ai-admin-scheduler.service';
import { AIAdminPredictionService } from './ai-admin-prediction.service';
import { AIAdminController } from './ai-admin.controller';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { User, UserSchema } from '../../schemas/user.schema';
import { AIProvidersModule } from '../ai-providers.module';
import { ForecastModule } from './forecast/forecast.module';
import { AIAlertModule } from '../alerts/ai-alert.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Order.name, schema: OrderSchema },
      { name: User.name, schema: UserSchema },
    ]),
    AIProvidersModule,
    ForecastModule,
    AIAlertModule,
  ],
  controllers: [AIAdminController],
  providers: [
    AIAdminService,
    AIAdminCacheService,
    AIAdminAnalyticsService,
    AIAdminSchedulerService,
    AIAdminPredictionService,
  ],
  exports: [AIAdminService, AIAdminAnalyticsService, AIAdminPredictionService, AIAlertModule],
})
export class AIAdminModule {}
