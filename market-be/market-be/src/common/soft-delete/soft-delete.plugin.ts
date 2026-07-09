import type { Model } from 'mongoose';

export function softDeletePlugin(schema: any) {
  schema.add({
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  });

  schema.pre(['find', 'findOne', 'findOneAndUpdate', 'countDocuments'], function () {
    const query = this.getQuery();
    if (query.isDeleted === undefined) {
      this.where({ isDeleted: { $ne: true } });
    }
  });

  schema.statics.findAllIncludingDeleted = function (this: Model<any>) {
    return this.find();
  };

  schema.statics.softDelete = function (this: Model<any>, id: string) {
    return this.findByIdAndUpdate(id, { isDeleted: true, deletedAt: new Date() }, { new: true });
  };

  schema.statics.restore = function (this: Model<any>, id: string) {
    return this.findByIdAndUpdate(id, { isDeleted: false, deletedAt: null }, { new: true });
  };
}
