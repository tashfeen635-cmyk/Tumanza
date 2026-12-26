import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPurchaseItem {
  productId: mongoose.Types.ObjectId;
  productName: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
}

export interface IInventoryPurchase extends Document {
  supplier: string;
  purchaseDate: string; // YYYY-MM-DD
  items: IPurchaseItem[];
  additionalExpenses: number;
  totalAmount: number;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseItemSchema = new Schema<IPurchaseItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const inventoryPurchaseSchema = new Schema<IInventoryPurchase>(
  {
    supplier: { type: String, default: '', maxlength: 200 },
    purchaseDate: { type: String, required: true },
    items: { type: [purchaseItemSchema], default: [] },
    additionalExpenses: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '', maxlength: 2000 },
  },
  { timestamps: true }
);

inventoryPurchaseSchema.index({ purchaseDate: -1 });

export const InventoryPurchase: Model<IInventoryPurchase> =
  mongoose.models.InventoryPurchase ||
  mongoose.model<IInventoryPurchase>('InventoryPurchase', inventoryPurchaseSchema);
