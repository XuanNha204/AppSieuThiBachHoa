import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Favorite, FavoriteDocument } from '../schemas/favorite.schema';
import { Product, ProductDocument } from '../schemas/product.schema';
import { Order, OrderDocument } from '../schemas/order.schema';
import { isRevenueOrder } from '../common/utils/order.utils';
import { rankPersonalizedProducts } from './recommendation.utils';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(Favorite.name) private favoriteModel: Model<FavoriteDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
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

    const userObjectId = new Types.ObjectId(userId);
    const productObjectId = new Types.ObjectId(productId);
    const existing = await this.favoriteModel
      .findOne({ userId: userObjectId })
      .lean()
      .exec();

    if (existing) {
      const alreadyAdded = existing.items.some(
        (item) => item.productId.toString() === productId,
      );
      if (alreadyAdded) {
        return { already: true, added: false, isFavorite: true };
      }
      await this.favoriteModel.updateOne(
        { userId: userObjectId, 'items.productId': { $ne: productObjectId } },
        { $push: { items: { productId: productObjectId } } },
      );
    } else {
      await this.favoriteModel.create({
        userId: userObjectId,
        items: [{ productId: productObjectId }],
      });
    }

    return { already: false, added: true, isFavorite: true };
  }

  async removeFavorite(userId: string, productId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('Invalid ID');
    }

    await this.favoriteModel.updateOne(
      { userId: new Types.ObjectId(userId) },
      { $pull: { items: { productId: new Types.ObjectId(productId) } } },
    );

    return { removed: true, isFavorite: false };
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

  async getRecommendations(userId: string, requestedLimit = 100) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);
    const globalSince = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const confirmedOrderFilter = {
      $or: [
        { status: { $in: ['paid', 'shipping', 'completed'] } },
        { status: 'pending', 'payment.status': 'paid' },
      ],
    };

    const [products, userOrdersRaw, globalOrdersRaw, favorite] =
      await Promise.all([
        this.productModel
          .find({ stock: { $gt: 0 } })
          .lean()
          .exec(),
        this.orderModel
          .find({ userId: userObjectId, ...confirmedOrderFilter })
          .select(['items', 'status', 'payment'])
          .lean()
          .exec(),
        this.orderModel
          .find({ createdAt: { $gte: globalSince }, ...confirmedOrderFilter })
          .select(['items', 'status', 'payment'])
          .lean()
          .exec(),
        this.favoriteModel.findOne({ userId: userObjectId }).lean().exec(),
      ]);

    const userOrders = userOrdersRaw.filter(isRevenueOrder);
    const globalOrders = globalOrdersRaw.filter(isRevenueOrder);
    const favoriteProductIds = (favorite?.items ?? []).map((item) =>
      String(item.productId),
    );
    const ranking = rankPersonalizedProducts({
      products,
      userOrders,
      globalOrders,
      favoriteProductIds,
    });
    const productMap = new Map(
      products.map((product) => [String(product._id), product]),
    );
    const limit = Math.min(200, Math.max(1, requestedLimit));

    return {
      personalized: ranking.personalized,
      categoryOrder: ranking.categoryOrder,
      topCategories: ranking.topCategories,
      products: ranking.rankedProducts.slice(0, limit).flatMap((item) => {
        const product = productMap.get(item.productId);
        return product
          ? [
              {
                ...product,
                recommendationScore: item.score,
                recommendationReason: item.reason,
              },
            ]
          : [];
      }),
    };
  }
}
