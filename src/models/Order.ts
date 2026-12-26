import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IOrderItem {
  productId?: mongoose.Types.ObjectId;
  name: string;
  qty: number;
  price: number; // legacy unit selling price snapshot
  unitCost?: number | null; // historical unit cost snapshot at sale time
  lineRevenue?: number;
  lineCogs?: number | null;
  costKnown?: boolean;
}

export interface IOrder extends Document {
  orderId: string;
  userId?: mongoose.Types.ObjectId;
  customer: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  status: string;
  date: string;
  items: IOrderItem[];
  // Additive financial fields
  paymentMethod?: string;
  paymentStatus?: 'Pending' | 'Paid' | 'Failed' | 'Refunded' | 'Partially Refunded';
  subtotal?: number;
  shippingFee?: number;
  discountTotal?: number;
  total?: number;
  refundAmount?: number;
  currency?: string;
  revenueRecognized?: boolean;
  inventoryDeducted?: boolean;
  notes?: string;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    qty: Number,
    price: Number,
    unitCost: { type: Number, default: null, min: 0 },
    lineRevenue: { type: Number, default: 0, min: 0 },
    lineCogs: { type: Number, default: null, min: 0 },
    costKnown: { type: Boolean, default: false },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>({
  orderId: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  customer: { type: String, required: true },
  email: { type: String, default: '' },
  phone: { type: String, default: '' },
  city: { type: String, default: '' },
  address: { type: String, default: '' },
  status: { type: String, required: true },
  date: { type: String, required: true },
  items: [orderItemSchema],
  paymentMethod: { type: String, default: 'COD' },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Failed', 'Refunded', 'Partially Refunded'],
    default: 'Pending',
  },
  subtotal: { type: Number, default: 0, min: 0 },
  shippingFee: { type: Number, default: 0, min: 0 },
  discountTotal: { type: Number, default: 0, min: 0 },
  total: { type: Number, default: 0, min: 0 },
  refundAmount: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: 'PKR' },
  revenueRecognized: { type: Boolean, default: false },
  inventoryDeducted: { type: Boolean, default: false },
  notes: { type: String, default: '', maxlength: 2000 },
});

orderSchema.index({ email: 1 });
orderSchema.index({ userId: 1 });
orderSchema.index({ date: -1 });
orderSchema.index({ status: 1, date: -1 });

// Dev/hot-reload safety: if model was compiled before schema evolution, recompile it.
if (mongoose.models.Order && !mongoose.models.Order.schema.path('revenueRecognized')) {
  delete (mongoose.models as any).Order;
}

export const Order: Model<IOrder> =
  (mongoose.models.Order as Model<IOrder>) || mongoose.model<IOrder>('Order', orderSchema);
