import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { softDeletePlugin } from '../common/soft-delete/soft-delete.plugin';

export type ProductDocument = Product & Document;

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ required: true })
  price: number;

  // tồn kho: mặc định 0, không cho âm
  @Prop({ required: true, default: 0, min: 0 })
  stock: number;

  @Prop()
  category: string;

  @Prop([String])
  images: string[];

  /**
   * Đơn vị bán hiển thị cho khách:
   * Ví dụ: "kg", "100g", "cái", "bịch", "thùng"...
   */
  @Prop()
  unit: string;

  // Embedding để AI nhận diện sản phẩm
  @Prop([Number])
  embedding: number[];

  // ── Soft delete ──────────────────────────────────────────────────
  @Prop({ type: Boolean, default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ isDeleted: 1, stock: 1, category: 1 });
ProductSchema.plugin(softDeletePlugin);
