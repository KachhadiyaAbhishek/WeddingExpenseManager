import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer', 'Other'];

const expenseSchema = new mongoose.Schema(
  {
    familyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Family',
      required: [true, 'Family ID is required'],
      index: true,
    },
    purchase: {
      type: String,
      required: [true, 'Purchase / Vendor name is required'],
      trim: true,
      maxlength: [150, 'Purchase / Vendor name cannot exceed 150 characters'],
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    mobile: {
      type: String,
      default: '-',
      trim: true,
      validate: {
        validator(value) {
          if (!value || value === '-' || value === '—') return true;
          if (!/^[0-9+\-\s()]{7,15}$/.test(value)) return false;
          const digits = value.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 15;
        },
        message: 'Please enter a valid mobile number (7 to 15 digits)',
      },
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      validate: {
        validator(value) {
          return typeof value === 'number' && Number.isFinite(value) && value > 0;
        },
        message: 'Amount must be a positive number',
      },
    },
    advance: {
      type: Number,
      default: 0,
      min: [0, 'Advance cannot be negative'],
      validate: {
        validator(value) {
          if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            return false;
          }
          if (typeof this.amount === 'number' && Number.isFinite(this.amount)) {
            return value <= this.amount;
          }
          return true;
        },
        message: 'Advance cannot exceed Amount',
      },
    },
    due: {
      type: Number,
      required: true,
      min: [0, 'Due cannot be negative'],
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partial', 'Settled'],
      default: 'Unpaid',
    },
    whosePaid: {
      type: String,
      default: '-',
      trim: true,
      maxlength: [100, 'Whose Paid cannot exceed 100 characters'],
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message: 'Payment Method must be UPI, Cash, Bank Transfer, or Other',
      },
      default: 'UPI',
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
    collection: 'expenses',
  }
);

expenseSchema.index({ familyId: 1, date: -1, createdAt: -1 });
expenseSchema.index({ familyId: 1, due: 1 });

expenseSchema.pre('validate', function calculateDue(next) {
  if (!this.mobile || !this.mobile.trim()) {
    this.mobile = '-';
  }
  if (!this.whosePaid || !this.whosePaid.trim()) {
    this.whosePaid = '-';
  }
  if (!this.paymentMethod || !String(this.paymentMethod).trim()) {
    this.paymentMethod = 'UPI';
  }

  const amountNum = Number(this.amount);
  const advanceNum =
    this.advance === undefined || this.advance === null || this.advance === ''
      ? 0
      : Number(this.advance);

  if (Number.isFinite(advanceNum)) {
    this.advance = advanceNum;
  }

  if (Number.isFinite(amountNum) && Number.isFinite(advanceNum)) {
    this.due = Math.max(0, Number((amountNum - advanceNum).toFixed(2)));
    if (this.due === 0 && amountNum > 0) {
      this.paymentStatus = 'Settled';
    } else if (advanceNum > 0) {
      this.paymentStatus = 'Partial';
    } else {
      this.paymentStatus = 'Unpaid';
    }
  } else {
    this.due = 0;
    this.paymentStatus = 'Unpaid';
  }

  next();
});

const Expense =
  mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

export default Expense;
