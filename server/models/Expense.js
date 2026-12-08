import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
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
      required: [true, 'Mobile number is required'],
      trim: true,
      validate: {
        validator(value) {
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
    whosePaid: {
      type: String,
      required: [true, 'Whose Paid is required'],
      trim: true,
      maxlength: [100, 'Whose Paid cannot exceed 100 characters'],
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

expenseSchema.pre('validate', function calculateDue(next) {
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
  } else {
    this.due = 0;
  }

  next();
});

const Expense =
  mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

export default Expense;
