import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type OrderDocument = Order & Document;

@Schema({ timestamps: true })
class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  price: number;

  @Prop({ required: true })
  total: number;
}

export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ timestamps: true })
export class OrderPayment {
  @Prop({ default: 'unpaid' })
  status: string; // 'unpaid' | 'paid'

  @Prop()
  method: string; // 'COD' | 'BANK_TRANSFER' | 'VNPAY'

  @Prop()
  paidAt: Date;
}

export const OrderPaymentSchema = SchemaFactory.createForClass(OrderPayment);

@Schema({ timestamps: true })
export class Order {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: [OrderItemSchema], default: [] })
  items: OrderItem[];

  @Prop({ type: Types.ObjectId, ref: 'Promotion', default: null })
  promotionId: Types.ObjectId;

  @Prop({ default: 0 })
  discountAmount: number;

  @Prop({ required: true })
  subtotal: number;

  @Prop({ required: true })
  total: number;

  @Prop({
    enum: ['pending', 'paid', 'shipping', 'completed', 'cancelled'],
    default: 'pending',
  })
  status: string;

  @Prop({ required: true })
  address: string;

  @Prop({ required: true })
  phone: string;

  @Prop()
  note: string;

  @Prop({
    enum: ['COD', 'BANK_TRANSFER'],
    default: 'COD',
  })
  paymentMethod: string;

  @Prop()
  paymentCode: string; // VD: ORDER_12345

  @Prop({
    type: OrderPaymentSchema,
    default: { status: 'unpaid', method: 'COD' },
  })
  payment: OrderPayment;

  @Prop()
  sepayTransactionId: string;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ userId: 1, status: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
