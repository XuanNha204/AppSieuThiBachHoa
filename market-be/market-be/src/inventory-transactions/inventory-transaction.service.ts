import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  InventoryTransaction,
  InventoryTransactionDocument,
  InventoryTransactionType,
} from './inventory-transaction.schema';

@Injectable()
export class InventoryTransactionService {
  private readonly logger = new Logger(InventoryTransactionService.name);

  constructor(
    @InjectModel(InventoryTransaction.name)
    private readonly model: Model<InventoryTransactionDocument>,
  ) {}

  async log(params: {
    productId: string;
    type: InventoryTransactionType;
    quantity: number;
    beforeStock: number;
    afterStock: number;
    orderId?: string;
    reason?: string;
    triggeredBy?: string;
    metadata?: Record<string, unknown>;
  }): Promise<InventoryTransactionDocument> {
    this.logger.log(
      `[INVENTORY_TX] ${params.type}: product=${params.productId}, qty=${params.quantity}, ` +
        `stock ${params.beforeStock}→${params.afterStock}, by=${params.triggeredBy ?? 'SYSTEM'}`,
    );
    return this.model.create({
      ...params,
      createdAt: new Date(),
    });
  }

  async getProductHistory(productId: string, limit = 100): Promise<InventoryTransactionDocument[]> {
    return this.model.find({ productId }).sort({ createdAt: -1 }).limit(limit).exec();
  }

  async getRecentTransactions(limit = 200): Promise<InventoryTransactionDocument[]> {
    return this.model.find().sort({ createdAt: -1 }).limit(limit).exec();
  }

  async getTransactionsByOrder(orderId: string): Promise<InventoryTransactionDocument[]> {
    return this.model.find({ orderId }).sort({ createdAt: -1 }).exec();
  }
}
