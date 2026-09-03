import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  _id: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  password: string; // hashed bcrypt password

  @Prop()
  phone: string;

  @Prop()
  avatar: string;

  @Prop({ enum: ['admin', 'user'], default: 'user' })
  role: string;

  @Prop({
    type: [String],
    enum: ['local', 'google', 'facebook'],
    default: ['local'],
  })
  authProviders: string[];

  @Prop()
  googleId?: string;

  @Prop()
  facebookId?: string;
}

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ googleId: 1 }, { unique: true, sparse: true });
UserSchema.index({ facebookId: 1 }, { unique: true, sparse: true });
