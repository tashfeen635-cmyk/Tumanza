import mongoose, { Schema, Document, Model } from 'mongoose';

export type InventoryMovementType =
  | 'purchase'
  | 'sale'
  | 'sale_reversal'
  | 'return'
  | 'damage'
  | 'adjustment'
  | 'opening';

export interface IInventoryMovement extends Document {
  productId: mongoose.Types.ObjectId;
  type: InventoryMovementType;
  quantityDelta: number; // +in / -out
  unitCost: number;
  totalCost: number;
  referenceType: string;
  referenceId: string;
  note: string;
  createdAt: Date;
  meta?: Record<string, any>;
}

const inventoryMovementSchema = new Schema<IInventoryMovement>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: ['purchase', 'sale', 'sale_reversal', 'return', 'damage', 'adjustment', 'opening'],
    },
    quantityDelta: { type: Number, required: true },
    unitCost: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true },
    referenceType: { type: String, default: '', maxlength: 80 },
    referenceId: { type: String, default: '', maxlength: 120, index: true },
    note: { type: String, default: '', maxlength: 1000 },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

inventoryMovementSchema.index({ productId: 1, createdAt: -1 });
inventoryMovementSchema.index({ referenceType: 1, referenceId: 1 });

export const InventoryMovement: Model<IInventoryMovement> =
  mongoose.models.InventoryMovement ||
  mongoose.model<IInventoryMovement>('InventoryMovement', inventoryMovementSchema);
