import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import Expense, { PAYMENT_METHODS } from './models/Expense.js';
import ExpenseTransaction from './models/ExpenseTransaction.js';
import authRouter from './routes/auth.js';
import invitationsRouter from './routes/invitations.js';
import { requireAuth } from './middleware/auth.js';
import { runWithTransaction } from './utils/dbTransaction.js';

const app = express();

app.set('trust proxy', 1);
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

function parseTransactionPayload(body) {
  const amount =
    body.amount === '' || body.amount === null || body.amount === undefined
      ? NaN
      : Number(body.amount);
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const rawPaymentMethod =
    typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : '';
  const rawPaidBy = typeof body.paidBy === 'string' ? body.paidBy.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  return {
    amount,
    date,
    paymentMethod: rawPaymentMethod || 'UPI',
    paidBy: rawPaidBy || '-',
    notes,
  };
}

function validateTransactionInput({ amount, date, paymentMethod }) {
  const errors = [];
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('Payment amount must be a valid positive number.');
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.push('A valid Payment date is required.');
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push('Payment Method must be UPI, Cash, Bank Transfer, or Other.');
  }
  return errors;
}

async function ensureLegacyInitialTransaction(expense, familyId, session = null) {
  const countQuery = ExpenseTransaction.countDocuments({
    expenseId: expense._id,
    familyId,
  });
  if (session) countQuery.session(session);
  const count = await countQuery;

  if (count === 0 && Number(expense.advance) > 0) {
    const initialTx = new ExpenseTransaction({
      familyId,
      expenseId: expense._id,
      amount: Number(expense.advance),
      date: expense.date,
      paymentMethod: PAYMENT_METHODS.includes(expense.paymentMethod)
        ? expense.paymentMethod
        : 'UPI',
      paidBy: expense.whosePaid || '-',
      notes: 'Initial advance',
      isInitial: true,
    });
    await initialTx.save(session ? { session } : undefined);
  }
}

async function getTransactionsTotal(
  expenseId,
  familyId,
  excludeTransactionId = null,
  session = null
) {
  const match = {
    expenseId: new mongoose.Types.ObjectId(expenseId),
    familyId: new mongoose.Types.ObjectId(familyId),
  };
  if (excludeTransactionId) {
    match._id = { $ne: new mongoose.Types.ObjectId(excludeTransactionId) };
  }

  const aggQuery = ExpenseTransaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalPaid: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);
  if (session) aggQuery.session(session);
  const [agg] = await aggQuery;

  return {
    totalPaid: agg ? Number(agg.totalPaid.toFixed(2)) : 0,
    count: agg ? agg.count : 0,
  };
}

async function recalculateExpenseTotals(expenseId, familyId, session = null) {
  const findQuery = Expense.findOne({ _id: expenseId, familyId });
  if (session) findQuery.session(session);
  const expense = await findQuery;
  if (!expense) return null;

  const { totalPaid, count } = await getTransactionsTotal(
    expense._id,
    familyId,
    null,
    session
  );
  expense.advance = totalPaid;
  expense.due = Math.max(0, Number((expense.amount - totalPaid).toFixed(2)));
  await expense.save(session ? { session } : undefined);

  return { expense, transactionCount: count };
}

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Ensure MongoDB connection before handling data API routes
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Authentication & invitation routes
app.use('/api/auth', authRouter);
app.use('/api/invitations', invitationsRouter);

// GET /api/dashboard — Family-isolated summary metrics
app.get('/api/dashboard', requireAuth, async (req, res, next) => {
  try {
    const familyObjectId = new mongoose.Types.ObjectId(req.familyId);
    const [summary] = await Expense.aggregate([
      { $match: { familyId: familyObjectId } },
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

// GET /api/expenses — Fetch all expenses for authenticated family
app.get('/api/expenses', requireAuth, async (req, res, next) => {
  try {
    const { search = '', filter = 'all' } = req.query;
    const query = { familyId: req.familyId };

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

    const expenseIds = expenses.map((e) => e._id);
    const txCounts = expenseIds.length
      ? await ExpenseTransaction.aggregate([
          {
            $match: {
              familyId: new mongoose.Types.ObjectId(req.familyId),
              expenseId: { $in: expenseIds },
            },
          },
          { $group: { _id: '$expenseId', count: { $sum: 1 } } },
        ])
      : [];

    const countMap = new Map(txCounts.map((row) => [String(row._id), row.count]));

    const enriched = expenses.map((expense) => {
      const dbCount = countMap.get(String(expense._id)) || 0;
      const transactionCount =
        dbCount > 0 ? dbCount : Number(expense.advance) > 0 ? 1 : 0;
      const paymentStatus =
        expense.paymentStatus ||
        (Number(expense.due) === 0
          ? 'Settled'
          : Number(expense.advance) > 0
            ? 'Partial'
            : 'Unpaid');

      return {
        ...expense,
        transactionCount,
        paymentStatus,
      };
    });

    res.status(200).json({ expenses: enriched, count: enriched.length });
  } catch (error) {
    next(error);
  }
});

// POST /api/expenses — Add new expense for authenticated family
app.post('/api/expenses', requireAuth, async (req, res, next) => {
  try {
    const payload = parseExpensePayload(req.body ?? {});
    const validationErrors = validateExpenseInput(payload);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const result = await runWithTransaction(async (session) => {
      const due = Math.max(0, Number((payload.amount - payload.advance).toFixed(2)));
      const expense = new Expense({
        ...payload,
        familyId: req.familyId,
        due,
      });
      await expense.save(session ? { session } : undefined);

      let transactionCount = 0;
      if (payload.advance > 0) {
        const initialTx = new ExpenseTransaction({
          familyId: req.familyId,
          expenseId: expense._id,
          amount: payload.advance,
          date: payload.date,
          paymentMethod: payload.paymentMethod,
          paidBy: payload.whosePaid,
          notes: payload.note ? `Initial advance - ${payload.note}` : 'Initial advance',
          isInitial: true,
        });
        await initialTx.save(session ? { session } : undefined);
        transactionCount = 1;
      }

      return { expense, transactionCount };
    });

    res.status(201).json({
      message: 'Expense added successfully.',
      expense: {
        ...result.expense.toObject(),
        transactionCount: result.transactionCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/expenses/:id — Update expense owned by authenticated family
app.put('/api/expenses/:id', requireAuth, async (req, res, next) => {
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

    const outcome = await runWithTransaction(async (session) => {
      const findExpense = Expense.findOne({ _id: id, familyId: req.familyId });
      if (session) findExpense.session(session);
      const existing = await findExpense;
      if (!existing) {
        return { notFound: true };
      }

      await ensureLegacyInitialTransaction(existing, req.familyId, session);
      const findTxs = ExpenseTransaction.find({
        expenseId: existing._id,
        familyId: req.familyId,
      });
      if (session) findTxs.session(session);
      const existingTxs = await findTxs;

      existing.purchase = payload.purchase;
      existing.date = payload.date;
      existing.mobile = payload.mobile;
      existing.amount = payload.amount;
      existing.whosePaid = payload.whosePaid;
      existing.paymentMethod = payload.paymentMethod;
      existing.note = payload.note;

      if (existingTxs.length === 0) {
        existing.advance = payload.advance;
        existing.due = Math.max(0, Number((payload.amount - payload.advance).toFixed(2)));
        await existing.save(session ? { session } : undefined);

        if (payload.advance > 0) {
          const initialTx = new ExpenseTransaction({
            familyId: req.familyId,
            expenseId: existing._id,
            amount: payload.advance,
            date: payload.date,
            paymentMethod: payload.paymentMethod,
            paidBy: payload.whosePaid,
            notes: payload.note ? `Initial advance - ${payload.note}` : 'Initial advance',
            isInitial: true,
          });
          await initialTx.save(session ? { session } : undefined);
        }

        return {
          expense: existing,
          transactionCount: payload.advance > 0 ? 1 : 0,
        };
      }

      if (existingTxs.length === 1 && existingTxs[0].isInitial) {
        const initialTx = existingTxs[0];
        if (payload.advance > 0) {
          initialTx.amount = payload.advance;
          initialTx.date = payload.date;
          initialTx.paymentMethod = payload.paymentMethod;
          initialTx.paidBy = payload.whosePaid;
          await initialTx.save(session ? { session } : undefined);
          existing.advance = payload.advance;
        } else {
          await ExpenseTransaction.deleteOne(
            { _id: initialTx._id, familyId: req.familyId },
            session ? { session } : undefined
          );
          existing.advance = 0;
        }
        existing.due = Math.max(0, Number((payload.amount - existing.advance).toFixed(2)));
        await existing.save(session ? { session } : undefined);

        return {
          expense: existing,
          transactionCount: payload.advance > 0 ? 1 : 0,
        };
      }

      const { totalPaid, count } = await getTransactionsTotal(
        existing._id,
        req.familyId,
        null,
        session
      );
      if (Number(payload.amount.toFixed(2)) < Number(totalPaid.toFixed(2))) {
        return {
          badRequest: `Total Expense Amount cannot be less than Total Paid (${totalPaid}).`,
        };
      }

      existing.advance = totalPaid;
      existing.due = Math.max(0, Number((payload.amount - totalPaid).toFixed(2)));
      await existing.save(session ? { session } : undefined);

      return { expense: existing, transactionCount: count };
    });

    if (outcome.notFound) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    if (outcome.badRequest) {
      return res.status(400).json({ message: outcome.badRequest });
    }

    res.status(200).json({
      message: 'Expense updated successfully.',
      expense: {
        ...outcome.expense.toObject(),
        transactionCount: outcome.transactionCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/expenses/:id — Delete expense and its transactions (family-scoped)
app.delete('/api/expenses/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const deleted = await runWithTransaction(async (session) => {
      const delExpense = Expense.findOneAndDelete(
        { _id: id, familyId: req.familyId },
        session ? { session } : undefined
      );
      const doc = await delExpense;
      if (!doc) return null;

      await ExpenseTransaction.deleteMany(
        { expenseId: id, familyId: req.familyId },
        session ? { session } : undefined
      );
      return doc;
    });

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

// GET /api/expenses/:id/transactions — View transaction history (family-scoped)
app.get('/api/expenses/:id/transactions', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const expense = await Expense.findOne({ _id: id, familyId: req.familyId });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    await ensureLegacyInitialTransaction(expense, req.familyId);
    const synced = await recalculateExpenseTotals(expense._id, req.familyId);

    const transactions = await ExpenseTransaction.find({
      expenseId: expense._id,
      familyId: req.familyId,
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const updatedExpense = synced.expense.toObject();
    res.status(200).json({
      expense: {
        ...updatedExpense,
        transactionCount: transactions.length,
      },
      transactions,
      summary: {
        totalAmount: updatedExpense.amount,
        totalPaid: updatedExpense.advance,
        remainingAmount: updatedExpense.due,
        paymentStatus: updatedExpense.paymentStatus,
        transactionCount: transactions.length,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/expenses/:id/transactions — Add payment transaction (family-scoped)
app.post('/api/expenses/:id/transactions', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const payload = parseTransactionPayload(req.body ?? {});
    const validationErrors = validateTransactionInput(payload);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const outcome = await runWithTransaction(async (session) => {
      const findExpense = Expense.findOne({ _id: id, familyId: req.familyId });
      if (session) findExpense.session(session);
      const expense = await findExpense;
      if (!expense) {
        return { notFound: true };
      }

      await ensureLegacyInitialTransaction(expense, req.familyId, session);

      const { totalPaid } = await getTransactionsTotal(
        expense._id,
        req.familyId,
        null,
        session
      );
      const remaining = Math.max(0, Number((expense.amount - totalPaid).toFixed(2)));

      if (remaining <= 0) {
        return { badRequest: 'This expense is already fully settled.' };
      }

      if (Number(payload.amount.toFixed(2)) > remaining) {
        return {
          badRequest: `Payment amount cannot exceed the remaining balance (${remaining}).`,
        };
      }

      const transaction = new ExpenseTransaction({
        familyId: req.familyId,
        expenseId: expense._id,
        ...payload,
      });
      await transaction.save(session ? { session } : undefined);

      const synced = await recalculateExpenseTotals(
        expense._id,
        req.familyId,
        session
      );
      return { transaction, synced };
    });

    if (outcome.notFound) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    if (outcome.badRequest) {
      return res.status(400).json({ message: outcome.badRequest });
    }

    res.status(201).json({
      message: 'Transaction added successfully.',
      transaction: outcome.transaction,
      expense: {
        ...outcome.synced.expense.toObject(),
        transactionCount: outcome.synced.transactionCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/expenses/:id/settle — Settle full remaining balance (family-scoped)
app.post('/api/expenses/:id/settle', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid expense ID.' });
    }

    const body = req.body ?? {};
    const outcome = await runWithTransaction(async (session) => {
      const findExpense = Expense.findOne({ _id: id, familyId: req.familyId });
      if (session) findExpense.session(session);
      const expense = await findExpense;
      if (!expense) {
        return { notFound: true };
      }

      await ensureLegacyInitialTransaction(expense, req.familyId, session);

      const { totalPaid } = await getTransactionsTotal(
        expense._id,
        req.familyId,
        null,
        session
      );
      const remaining = Math.max(0, Number((expense.amount - totalPaid).toFixed(2)));

      if (remaining <= 0) {
        return { badRequest: 'This expense is already fully settled.' };
      }

      const date =
        typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
          ? body.date.trim()
          : getTodayIsoDate();

      const rawMethod =
        typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : '';
      const paymentMethod = PAYMENT_METHODS.includes(rawMethod)
        ? rawMethod
        : PAYMENT_METHODS.includes(expense.paymentMethod)
          ? expense.paymentMethod
          : 'UPI';

      const rawPaidBy = typeof body.paidBy === 'string' ? body.paidBy.trim() : '';
      const paidBy = rawPaidBy || expense.whosePaid || '-';

      const rawNotes = typeof body.notes === 'string' ? body.notes.trim() : '';
      const notes = rawNotes || 'Full payment settlement';

      const transaction = new ExpenseTransaction({
        familyId: req.familyId,
        expenseId: expense._id,
        amount: remaining,
        date,
        paymentMethod,
        paidBy,
        notes,
        isSettlement: true,
      });
      await transaction.save(session ? { session } : undefined);

      const synced = await recalculateExpenseTotals(
        expense._id,
        req.familyId,
        session
      );
      return { transaction, synced };
    });

    if (outcome.notFound) {
      return res.status(404).json({ message: 'Expense not found.' });
    }
    if (outcome.badRequest) {
      return res.status(400).json({ message: outcome.badRequest });
    }

    res.status(201).json({
      message: 'Full payment settled successfully.',
      transaction: outcome.transaction,
      expense: {
        ...outcome.synced.expense.toObject(),
        transactionCount: outcome.synced.transactionCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/transactions/:transactionId — Edit an existing transaction (family-scoped)
app.put('/api/transactions/:transactionId', requireAuth, async (req, res, next) => {
  try {
    const { transactionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(transactionId)) {
      return res.status(400).json({ message: 'Invalid transaction ID.' });
    }

    const payload = parseTransactionPayload(req.body ?? {});
    const validationErrors = validateTransactionInput(payload);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const outcome = await runWithTransaction(async (session) => {
      const findTx = ExpenseTransaction.findOne({
        _id: transactionId,
        familyId: req.familyId,
      });
      if (session) findTx.session(session);
      const existingTx = await findTx;
      if (!existingTx) {
        return { notFound: 'Transaction not found.' };
      }

      const findExpense = Expense.findOne({
        _id: existingTx.expenseId,
        familyId: req.familyId,
      });
      if (session) findExpense.session(session);
      const expense = await findExpense;
      if (!expense) {
        return { notFound: 'Parent expense not found.' };
      }

      const { totalPaid: otherPaid } = await getTransactionsTotal(
        expense._id,
        req.familyId,
        existingTx._id,
        session
      );
      const maxAllowed = Math.max(0, Number((expense.amount - otherPaid).toFixed(2)));

      if (Number(payload.amount.toFixed(2)) > maxAllowed) {
        return {
          badRequest: `Updated payment amount cannot exceed remaining allowable balance (${maxAllowed}).`,
        };
      }

      existingTx.amount = payload.amount;
      existingTx.date = payload.date;
      existingTx.paymentMethod = payload.paymentMethod;
      existingTx.paidBy = payload.paidBy;
      existingTx.notes = payload.notes;
      await existingTx.save(session ? { session } : undefined);

      const synced = await recalculateExpenseTotals(
        expense._id,
        req.familyId,
        session
      );
      return { transaction: existingTx, synced };
    });

    if (outcome.notFound) {
      return res.status(404).json({ message: outcome.notFound });
    }
    if (outcome.badRequest) {
      return res.status(400).json({ message: outcome.badRequest });
    }

    res.status(200).json({
      message: 'Transaction updated successfully.',
      transaction: outcome.transaction,
      expense: {
        ...outcome.synced.expense.toObject(),
        transactionCount: outcome.synced.transactionCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/transactions/:transactionId — Delete a transaction (family-scoped)
app.delete('/api/transactions/:transactionId', requireAuth, async (req, res, next) => {
  try {
    const { transactionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(transactionId)) {
      return res.status(400).json({ message: 'Invalid transaction ID.' });
    }

    const outcome = await runWithTransaction(async (session) => {
      const deleted = await ExpenseTransaction.findOneAndDelete(
        { _id: transactionId, familyId: req.familyId },
        session ? { session } : undefined
      );
      if (!deleted) {
        return { notFound: true };
      }

      const synced = await recalculateExpenseTotals(
        deleted.expenseId,
        req.familyId,
        session
      );
      return { deleted, synced };
    });

    if (outcome.notFound) {
      return res.status(404).json({ message: 'Transaction not found.' });
    }

    res.status(200).json({
      message: 'Transaction deleted successfully.',
      id: transactionId,
      expense: outcome.synced
        ? {
            ...outcome.synced.expense.toObject(),
            transactionCount: outcome.synced.transactionCount,
          }
        : null,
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
