import mongoose from 'mongoose';
import { PAYMENT_METHODS } from './Expense.js';

const expenseTransactionSchema = new mongoose.Schema(
  {
    familyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Family',
      required: [true, 'Family ID is required'],
      index: true,
    },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      required: [true, 'Expense ID is required'],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      validate: {
        validator(value) {
          return typeof value === 'number' && Number.isFinite(value) && value > 0;
        },
        message: 'Payment amount must be a positive number',
      },
    },
    date: {
      type: String,
      required: [true, 'Payment date is required'],
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be in YYYY-MM-DD format'],
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message: 'Payment Method must be UPI, Cash, Bank Transfer, or Other',
      },
      default: 'UPI',
    },
    paidBy: {
      type: String,
      default: '-',
      trim: true,
      maxlength: [100, 'Paid by cannot exceed 100 characters'],
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    isInitial: {
      type: Boolean,
      default: false,
    },
    isSettlement: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'expense_transactions',
  }
);

expenseTransactionSchema.index({ familyId: 1, expenseId: 1, date: -1, createdAt: -1 });

expenseTransactionSchema.pre('validate', function normalizeTransaction(next) {
  if (!this.paidBy || !this.paidBy.trim()) {
    this.paidBy = '-';
  }
  if (!this.paymentMethod || !String(this.paymentMethod).trim()) {
    this.paymentMethod = 'UPI';
  }
  next();
});

const ExpenseTransaction =
  mongoose.models.ExpenseTransaction ||
  mongoose.model('ExpenseTransaction', expenseTransactionSchema);

export default ExpenseTransaction;
