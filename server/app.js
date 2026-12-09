import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import Expense, { PAYMENT_METHODS } from './models/Expense.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseExpensePayload(body) {
  const purchase = typeof body.purchase === 'string' ? body.purchase.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const rawMobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
  const rawWhosePaid = typeof body.whosePaid === 'string' ? body.whosePaid.trim() : '';
  const rawPaymentMethod =
    typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';

  const mobile = rawMobile || '-';
  const whosePaid = rawWhosePaid || '-';
  const paymentMethod = rawPaymentMethod || 'UPI';

  const amount =
    body.amount === '' || body.amount === null || body.amount === undefined
      ? NaN
      : Number(body.amount);

  const advance =
    body.advance === '' || body.advance === null || body.advance === undefined
      ? 0
      : Number(body.advance);

  return { purchase, date, mobile, amount, advance, whosePaid, paymentMethod, note };
}

function validateExpenseInput({ purchase, date, mobile, amount, advance, paymentMethod }) {
  const errors = [];

  if (!purchase) errors.push('Purchase / Vendor Name is required.');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.push('A valid Date is required.');
  }
  if (mobile && mobile !== '-' && mobile !== '—') {
    const digits = mobile.replace(/\D/g, '');
    if (!/^[0-9+\-\s()]{7,15}$/.test(mobile) || digits.length < 7 || digits.length > 15) {
      errors.push('Mobile number must contain 7 to 15 digits.');
    }
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('Amount must be a valid positive number.');
  }
  if (!Number.isFinite(advance) || advance < 0) {
    errors.push('Advance must be 0 or a positive number.');
  } else if (Number.isFinite(amount) && advance > amount) {
    errors.push('Advance cannot exceed Amount.');
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push('Payment Method must be UPI, Cash, Bank Transfer, or Other.');
  }
  return errors;
}

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Ensure MongoDB connection before handling data API routes
app.use('/api', async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// GET /api/dashboard — Get total amount, paid, due, and payment percentage
app.get('/api/dashboard', async (_req, res, next) => {
  try {
    const [summary] = await Expense.aggregate([
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          totalPaid: { $sum: '$advance' },
          totalDue: { $sum: '$due' },
          vendorCount: { $sum: 1 },
        },
      },
    ]);

    const totalAmount = summary ? Number(summary.totalAmount.toFixed(2)) : 0;
    const totalPaid = summary ? Number(summary.totalPaid.toFixed(2)) : 0;
    const totalDue = summary ? Number(summary.totalDue.toFixed(2)) : 0;
    const vendorCount = summary ? summary.vendorCount : 0;

    const paymentPercentage =
      totalAmount > 0 ? Number(((totalPaid / totalAmount) * 100).toFixed(1)) : 0;
    const duePercentage =
      totalAmount > 0 ? Number(((totalDue / totalAmount) * 100).toFixed(1)) : 0;

    res.status(200).json({
      totalAmount,
      totalPaid,
      totalDue,
      paymentPercentage,
      duePercentage,
      vendorCount,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/expenses — Fetch all expenses (supports optional search & filter)
app.get('/api/expenses', async (req, res, next) => {
  try {
    const { search = '', filter = 'all' } = req.query;
    const query = {};

    const trimmedSearch = typeof search === 'string' ? search.trim() : '';
    if (trimmedSearch) {
      query.purchase = { $regex: escapeRegex(trimmedSearch), $options: 'i' };
    }

    if (filter === 'due') {
      query.due = { $gt: 0 };
    } else if (filter === 'settled') {
      query.due = 0;
    }

    const expenses = await Expense.find(query)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    res.status(200).json({ expenses, count: expenses.length });
  } catch (error) {
    next(error);
  }
});

// POST /api/expenses — Add new expense
app.post('/api/expenses', async (req, res, next) => {
  try {
    const payload = parseExpensePayload(req.body ?? {});
    const validationErrors = validateExpenseInput(payload);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const due = Math.max(0, Number((payload.amount - payload.advance).toFixed(2)));

    const expense = await Expense.create({
      ...payload,
      due,
    });

    res.status(201).json({
      message: 'Expense added successfully.',
      expense,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/expenses/:id — Update expense
app.put('/api/expenses/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const payload = parseExpensePayload(req.body ?? {});
    const validationErrors = validateExpenseInput(payload);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const existing = await Expense.findById(id);
    if (!existing) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    existing.purchase = payload.purchase;
    existing.date = payload.date;
    existing.mobile = payload.mobile;
    existing.amount = payload.amount;
    existing.advance = payload.advance;
    existing.due = Math.max(0, Number((payload.amount - payload.advance).toFixed(2)));
    existing.whosePaid = payload.whosePaid;
    existing.paymentMethod = payload.paymentMethod;
    existing.note = payload.note;

    await existing.save();

    res.status(200).json({
      message: 'Expense updated successfully.',
      expense: existing,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/expenses/:id — Delete expense
app.delete('/api/expenses/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const deleted = await Expense.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    res.status(200).json({
      message: 'Expense deleted successfully.',
      id,
    });
  } catch (error) {
    next(error);
  }
});

app.use((err, _req, res, _next) => {
  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      message: messages[0] || 'Validation failed.',
      errors: messages,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid request parameter.' });
  }

  const statusCode = err?.statusCode || 500;
  res.status(statusCode).json({
    message: err?.message || 'Internal server error.',
  });
});

export default app;
