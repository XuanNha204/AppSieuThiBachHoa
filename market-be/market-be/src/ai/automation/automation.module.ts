/**
 * Automation Module
 * Provides AI-powered automation services:
 * - Auto Restock (inventory prediction)
 * - Dead Product Detection
 * - Promotion Engine
 */

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AutoRestockService } from './auto-restock.service';
import { DeadProductService } from './dead-product.service';
import { PromotionEngineService } from './promotion-engine.service';
import { Product, ProductSchema } from '../../schemas/product.schema';
import { Order, OrderSchema } from '../../schemas/order.schema';
import { User, UserSchema } from '../../schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Order.name, schema: OrderSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [AutoRestockService, DeadProductService, PromotionEngineService],
  exports: [AutoRestockService, DeadProductService, PromotionEngineService],
})
export class AutomationModule {}
