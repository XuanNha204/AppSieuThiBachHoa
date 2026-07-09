import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Favorite, FavoriteDocument } from '../schemas/favorite.schema';
import { Product, ProductDocument } from '../schemas/product.schema';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(Favorite.name) private favoriteModel: Model<FavoriteDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  async getMyFavorites(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const favorite = await this.favoriteModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .populate({
        path: 'items.productId',
        populate: { path: 'promotionId' },
      })
      .lean()
      .exec();

    if (!favorite) return [];

    return favorite.items
      .map((item) => item.productId as unknown as Product)
      .filter(Boolean);
  }

  async addFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('Invalid ID');
    }

    const product = await this.productModel.findById(productId).lean().exec();
    if (!product) {
      throw new BadRequestException('Sản phẩm không tồn tại');
    }

    const existing = await this.favoriteModel.findOne({ userId: new Types.ObjectId(userId) }).lean().exec();

    if (existing) {
      const alreadyAdded = existing.items.some(
        (item) => item.productId.toString() === productId,
      );
      if (alreadyAdded) {
        return { already: true };
      }
      await this.favoriteModel.updateOne(
        { userId: new Types.ObjectId(userId) },
        { $push: { items: { productId: new Types.ObjectId(productId) } } },
      );
    } else {
      await this.favoriteModel.create({
        userId: new Types.ObjectId(userId),
        items: [{ productId: new Types.ObjectId(productId) }],
      });
    }

    return { already: false };
  }

  async removeFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('Invalid ID');
    }

    await this.favoriteModel.updateOne(
      { userId: new Types.ObjectId(userId) },
      { $pull: { items: { productId: new Types.ObjectId(productId) } } },
    );

    return { removed: true };
  }

  async toggleFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('Invalid ID');
    }

    const favorite = await this.favoriteModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .lean()
      .exec();

    if (favorite) {
      const found = favorite.items.some(
        (item) => item.productId.toString() === productId,
      );
      if (found) {
        return this.removeFavorite(userId, productId);
      }
    }
    return this.addFavorite(userId, productId);
  }
}
