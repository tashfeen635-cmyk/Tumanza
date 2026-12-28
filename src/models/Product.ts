import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  category: string;
  price: number;
  stock: string; // legacy display status (kept for compatibility)
  image: string;
  images: string[];
  section: string;
  badge: string;
  oldPrice: number;
  rating: number;
  description: string;
  urduName: string;
  sortOrder: number;
  specifications: string;
  benefits: string;
  shippingInfo: string;
  returnPolicy: string;
  // Financial / inventory (additive, optional for backward compatibility)
  sku?: string;
  costPrice?: number | null; // current weighted-average unit cost; null/undefined means unknown
  stockQuantity?: number | null; // numeric on-hand quantity; null means not tracked yet
  lowStockThreshold?: number;
  costPriceKnown?: boolean;
  updatedAt?: Date;
}

const productSchema = new Schema<IProduct>({
  name: { type: String, required: true },
  category: { type: String, required: true },
  price: { type: Number, required: true },
  stock: { type: String, required: true },
  image: { type: String, default: '' },
  images: { type: [String], default: [] },
  section: { type: String, default: '' },
  badge: { type: String, default: '' },
  oldPrice: { type: Number, default: 0 },
  rating: { type: Number, default: 5 },
  description: { type: String, default: '' },
  urduName: { type: String, default: '' },
  sortOrder: { type: Number, default: 0 },
  specifications: { type: String, default: '' },
  benefits: { type: String, default: '' },
  shippingInfo: { type: String, default: '' },
  returnPolicy: { type: String, default: '' },
  sku: { type: String, default: '', trim: true, maxlength: 120 },
  costPrice: { type: Number, default: null, min: 0 },
  stockQuantity: { type: Number, default: null },
  lowStockThreshold: { type: Number, default: 0, min: 0 },
  costPriceKnown: { type: Boolean, default: false },
}, { timestamps: { createdAt: false, updatedAt: true } });

productSchema.index({ sortOrder: 1, _id: 1 });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ sku: 1 });

// Dev/hot-reload safety: if model was compiled before schema evolution, recompile it.
if (
  mongoose.models.Product &&
  (!mongoose.models.Product.schema.path('costPrice') || !mongoose.models.Product.schema.options.timestamps)
) {
  delete (mongoose.models as any).Product;
}

export const Product: Model<IProduct> =
  (mongoose.models.Product as Model<IProduct>) || mongoose.model<IProduct>('Product', productSchema);
