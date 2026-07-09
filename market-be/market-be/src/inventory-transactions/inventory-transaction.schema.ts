import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export enum InventoryTransactionType {
  RESERVE = 'RESERVE',
  RELEASE = 'RELEASE',
  SALE = 'SALE',
  CANCEL = 'CANCEL',
  RESTOCK = 'RESTOCK',
  ADJUST = 'ADJUST',
}

@Schema({ timestamps: true, collection: 'inventory_transactions' })
export class InventoryTransaction {
  @Prop({ required: true, index: true })
  productId: string;

  @Prop({ required: true, enum: InventoryTransactionType, index: true })
  type: InventoryTransactionType;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  beforeStock: number;

  @Prop({ required: true })
  afterStock: number;

  @Prop({ type: String, default: null, index: true })
  orderId: string | null;

  @Prop({ type: String, default: null })
  reason: string;

  @Prop({ required: true, default: 'SYSTEM' })
  triggeredBy: string;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, unknown>;
}

export type InventoryTransactionDocument = InventoryTransaction & Document;
export const InventoryTransactionSchema = SchemaFactory.createForClass(InventoryTransaction);
