import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { softDeletePlugin } from '../common/soft-delete/soft-delete.plugin';

export type PromotionDocument = Promotion & Document;

@Schema({ timestamps: true })
export class Promotion {
  @Prop({ required: true, unique: true })
  code: string; // e.g. WELCOME10

  @Prop({ enum: ['percent', 'fixed'], required: true })
  discountType: string;

  @Prop({ required: true })
  discountValue: number;

  @Prop({ default: true })
  active: boolean;

  @Prop({ default: 0 })
  quantity: number;

  @Prop()
  startAt: Date;

  @Prop()
  endAt: Date;

  // Điều kiện hiển thị cho user (ghi chú / điều khoản sử dụng)
  @Prop()
  userCondition?: string;

  // Ghi chú nội bộ cho admin (nếu cần)
  @Prop()
  adminCondition?: string;

  // Giá trị đơn hàng tối thiểu để áp dụng (VND)
  @Prop({ type: Number, default: 0 })
  minOrderAmount?: number;

  // ── Soft delete ──────────────────────────────────────────────────
  @Prop({ type: Boolean, default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}

export const PromotionSchema = SchemaFactory.createForClass(Promotion);
PromotionSchema.plugin(softDeletePlugin);
