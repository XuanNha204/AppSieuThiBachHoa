import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type FavoriteDocument = Favorite & Document;

@Schema({ timestamps: true })
export class FavoriteItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;
}

export const FavoriteItemSchema = SchemaFactory.createForClass(FavoriteItem);

@Schema({ timestamps: true })
export class Favorite {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: [FavoriteItemSchema], default: [] })
  items: FavoriteItem[];
}

export const FavoriteSchema = SchemaFactory.createForClass(Favorite);
