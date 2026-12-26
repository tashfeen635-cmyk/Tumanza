import mongoose, { Schema, Document, Model } from 'mongoose';

export type ExpenseCategory =
  | 'Packaging'
  | 'Marketing and Advertising'
  | 'Delivery Expenses'
  | 'Website and Hosting'
  | 'Salaries'
  | 'Office Expenses'
  | 'Operational Expenses'
  | 'Other Expenses';

export interface IExpense extends Document {
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  description: string;
  paymentStatus: 'Paid' | 'Pending';
  reference: string;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      required: true,
      enum: [
        'Packaging',
        'Marketing and Advertising',
        'Delivery Expenses',
        'Website and Hosting',
        'Salaries',
        'Office Expenses',
        'Operational Expenses',
        'Other Expenses',
      ],
    },
    amount: { type: Number, required: true, min: 0 },
    date: { type: String, required: true },
    description: { type: String, default: '', maxlength: 2000 },
    paymentStatus: { type: String, enum: ['Paid', 'Pending'], default: 'Paid' },
    reference: { type: String, default: '', maxlength: 200 },
  },
  { timestamps: true }
);

expenseSchema.index({ date: -1 });
expenseSchema.index({ category: 1, date: -1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>('Expense', expenseSchema);
