/**
 * Customer Insights Module
 * Provides AI-powered customer segmentation and churn analysis.
 */

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { User, UserSchema } from '../../schemas/user.schema';
import { CustomerInsightsService } from './customer-insights.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [CustomerInsightsService],
  exports: [CustomerInsightsService],
})
export class CustomerInsightsModule {}
