import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IHighlight {
  title: string;
  subtitle: string;
}

export interface ISignatureProduct extends Document {
  enabled: boolean;
  published: boolean;
  sectionHeading: string;
  mainHeading: string;
  tagline: string;
  description: string;
  badge: string;
  price: number;
  oldPrice: number;
  stock: string;
  category: string;
  urduName: string;
  images: string[];
  highlights: IHighlight[];
  showRatings: boolean;
  orderButtonText: string;
  shippingText: string;
  paymentText: string;
  returnText: string;
  // Additive financial/inventory fields (do not break existing storefront/admin usage)
  sku?: string;
  costPrice?: number | null;
  stockQuantity?: number | null;
  lowStockThreshold?: number;
  costPriceKnown?: boolean;
  updatedAt: Date;
}

const highlightSchema = new Schema<IHighlight>({
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
});

const signatureProductSchema = new Schema<ISignatureProduct>({
  enabled: { type: Boolean, default: true },
  published: { type: Boolean, default: true },
  sectionHeading: { type: String, default: 'OUR SIGNATURE PRODUCT' },
  mainHeading: { type: String, default: 'Tumanza Shilajit' },
  tagline: { type: String, default: 'Pure Power from Gilgit-Baltistan' },
  description: { type: String, default: '' },
  badge: { type: String, default: 'PREMIUM QUALITY' },
  price: { type: Number, required: true },
  oldPrice: { type: Number, default: 0 },
  stock: { type: String, default: 'In Stock' },
  category: { type: String, default: 'Signature Product' },
  urduName: { type: String, default: '' },
  images: { type: [String], default: [] },
  highlights: { type: [highlightSchema], default: [] },
  showRatings: { type: Boolean, default: true },
  orderButtonText: { type: String, default: 'Order Now' },
  shippingText: { type: String, default: 'Free Nationwide Shipping' },
  paymentText: { type: String, default: 'Secure Payment COD Available' },
  returnText: { type: String, default: '100% Authentic Guaranteed' },
  sku: { type: String, default: '', trim: true, maxlength: 120 },
  costPrice: { type: Number, default: null, min: 0 },
  stockQuantity: { type: Number, default: null },
  lowStockThreshold: { type: Number, default: 0, min: 0 },
  costPriceKnown: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now },
});

// Dev/hot-reload safety: if model was compiled before schema evolution, recompile it.
if (mongoose.models.SignatureProduct && !mongoose.models.SignatureProduct.schema.path('costPrice')) {
  delete (mongoose.models as any).SignatureProduct;
}

export const SignatureProduct: Model<ISignatureProduct> =
  (mongoose.models.SignatureProduct as Model<ISignatureProduct>) ||
  mongoose.model<ISignatureProduct>('SignatureProduct', signatureProductSchema);
