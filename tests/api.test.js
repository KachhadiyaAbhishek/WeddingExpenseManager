import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../server/app.js';
import Expense from '../server/models/Expense.js';
import ExpenseTransaction from '../server/models/ExpenseTransaction.js';

let mongod;

before(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
});

beforeEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Expense.deleteMany({}),
      ExpenseTransaction.deleteMany({}),
    ]);
  }
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Wedding Expense Manager API & MongoDB Integration', () => {
  it('returns empty dashboard metrics when no expenses exist', async () => {
    const res = await request(app).get('/api/dashboard');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      totalAmount: 0,
      totalPaid: 0,
      totalDue: 0,
      paymentPercentage: 0,
      duePercentage: 0,
      vendorCount: 0,
    });
  });

  it('creates an expense in the expenses collection and calculates due automatically', async () => {
    const payload = {
      purchase: 'Grand Ballroom Venue',
      date: '2026-12-08',
      mobile: '9876543210',
      amount: 50000,
      advance: 20000,
      whosePaid: 'Father',
      paymentMethod: 'Bank Transfer',
      note: 'Wedding venue booking',
    };

    const res = await request(app).post('/api/expenses').send(payload);
    assert.equal(res.status, 201);
    assert.equal(res.body.expense.purchase, 'Grand Ballroom Venue');
    assert.equal(res.body.expense.amount, 50000);
    assert.equal(res.body.expense.advance, 20000);
    assert.equal(res.body.expense.due, 30000);
    assert.equal(res.body.expense.paymentMethod, 'Bank Transfer');

    const dbRecord = await Expense.findById(res.body.expense._id).lean();
    assert.ok(dbRecord);
    assert.equal(dbRecord.due, 30000);
    assert.equal(dbRecord.paymentMethod, 'Bank Transfer');
    assert.equal(Expense.collection.collectionName, 'expenses');
  });

  it('defaults empty mobile and whosePaid to "-" and validates paymentMethod', async () => {
    const res = await request(app).post('/api/expenses').send({
      purchase: 'Mehendi Artist',
      date: '2026-12-12',
      mobile: '',
      amount: 15000,
      advance: 5000,
      whosePaid: '',
      paymentMethod: 'Cash',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.expense.mobile, '-');
    assert.equal(res.body.expense.whosePaid, '-');
    assert.equal(res.body.expense.paymentMethod, 'Cash');
    assert.equal(res.body.expense.due, 10000);

    const invalidMethodRes = await request(app).post('/api/expenses').send({
      purchase: 'Mehendi Artist',
      date: '2026-12-12',
      amount: 15000,
      advance: 5000,
      paymentMethod: 'Crypto',
    });
    assert.equal(invalidMethodRes.status, 400);
  });

  it('rejects invalid input (advance > amount, non-positive amount, invalid mobile)', async () => {
    const exceedRes = await request(app).post('/api/expenses').send({
      purchase: 'Catering',
      date: '2026-12-10',
      mobile: '9876543210',
      amount: 10000,
      advance: 15000,
      whosePaid: 'Brother',
      note: '',
    });
    assert.equal(exceedRes.status, 400);
    assert.match(exceedRes.body.message, /Advance cannot exceed Amount/i);

    const zeroAmountRes = await request(app).post('/api/expenses').send({
      purchase: 'Catering',
      date: '2026-12-10',
      mobile: '9876543210',
      amount: 0,
      advance: 0,
      whosePaid: 'Brother',
    });
    assert.equal(zeroAmountRes.status, 400);

    const badMobileRes = await request(app).post('/api/expenses').send({
      purchase: 'Catering',
      date: '2026-12-10',
      mobile: '123',
      amount: 5000,
      advance: 1000,
      whosePaid: 'Brother',
    });
    assert.equal(badMobileRes.status, 400);
  });

  it('updates an existing expense and recalculates due and dashboard summary', async () => {
    const created = await request(app).post('/api/expenses').send({
      purchase: 'D.J.',
      date: '2026-11-29',
      mobile: '8306659509',
      amount: 6900,
      advance: 1000,
      whosePaid: 'Abhishek',
      note: 'Garba night',
    });

    const id = created.body.expense._id;
    const updated = await request(app).put(`/api/expenses/${id}`).send({
      purchase: 'D.J. & Sound',
      date: '2026-11-29',
      mobile: '8306659509',
      amount: 8000,
      advance: 8000,
      whosePaid: 'Abhishek',
      paymentMethod: 'Other',
      note: 'Full settled',
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.expense.purchase, 'D.J. & Sound');
    assert.equal(updated.body.expense.due, 0);
    assert.equal(updated.body.expense.paymentMethod, 'Other');

    const dash = await request(app).get('/api/dashboard');
    assert.equal(dash.status, 200);
    assert.equal(dash.body.totalAmount, 8000);
    assert.equal(dash.body.totalPaid, 8000);
    assert.equal(dash.body.totalDue, 0);
    assert.equal(dash.body.paymentPercentage, 100);
    assert.equal(dash.body.duePercentage, 0);
    assert.equal(dash.body.vendorCount, 1);
  });

  it('deletes an expense and removes it from database and dashboard totals', async () => {
    const created = await request(app).post('/api/expenses').send({
      purchase: 'Band Party',
      date: '2027-01-26',
      mobile: '9558501493',
      amount: 13000,
      advance: 2500,
      whosePaid: 'Papa',
      note: 'Sanjay Bhai',
    });

    const id = created.body.expense._id;
    const delRes = await request(app).delete(`/api/expenses/${id}`);
    assert.equal(delRes.status, 200);

    const listRes = await request(app).get('/api/expenses');
    assert.equal(listRes.body.expenses.length, 0);

    const dashRes = await request(app).get('/api/dashboard');
    assert.equal(dashRes.body.totalAmount, 0);
    assert.equal(dashRes.body.vendorCount, 0);
  });

  it('supports search by purchase name, Balance Due filter, Settled filter, and accurate dashboard math', async () => {
    await request(app).post('/api/expenses').send({
      purchase: 'D.J.',
      date: '2026-11-29',
      mobile: '8306659509',
      amount: 6900,
      advance: 1000,
      whosePaid: 'Abhishek',
      note: 'Night for garba',
    });

    await request(app).post('/api/expenses').send({
      purchase: 'Band Party',
      date: '2027-01-26',
      mobile: '9558501493',
      amount: 13000,
      advance: 2500,
      whosePaid: 'Papa',
      note: 'Sanjay Bhai',
    });

    await request(app).post('/api/expenses').send({
      purchase: 'Florist Decor',
      date: '2026-12-15',
      mobile: '9876501234',
      amount: 10100,
      advance: 10100,
      whosePaid: 'Mother',
      note: 'Stage flowers',
    });

    // Dashboard totals: 6900 + 13000 + 10100 = 30000; paid = 1000 + 2500 + 10100 = 13600; due = 16400
    const dash = await request(app).get('/api/dashboard');
    assert.equal(dash.body.totalAmount, 30000);
    assert.equal(dash.body.totalPaid, 13600);
    assert.equal(dash.body.totalDue, 16400);
    assert.equal(dash.body.paymentPercentage, 45.3);
    assert.equal(dash.body.duePercentage, 54.7);
    assert.equal(dash.body.vendorCount, 3);

    // Search
    const searchRes = await request(app).get('/api/expenses?search=band');
    assert.equal(searchRes.body.expenses.length, 1);
    assert.equal(searchRes.body.expenses[0].purchase, 'Band Party');

    // Balance Due filter
    const dueRes = await request(app).get('/api/expenses?filter=due');
    assert.equal(dueRes.body.expenses.length, 2);

    // Settled filter
    const settledRes = await request(app).get('/api/expenses?filter=settled');
    assert.equal(settledRes.body.expenses.length, 1);
    assert.equal(settledRes.body.expenses[0].purchase, 'Florist Decor');
  });

  it('supports unlimited multi-transactions, editing, deleting, and automatic recalculation without altering expense amount', async () => {
    assert.equal(ExpenseTransaction.collection.collectionName, 'expense_transactions');

    const created = await request(app).post('/api/expenses').send({
      purchase: 'Royal Catering',
      date: '2026-12-10',
      mobile: '9876543210',
      amount: 100000,
      advance: 20000,
      whosePaid: 'Father',
      paymentMethod: 'Bank Transfer',
      note: 'Advance booking',
    });

    const expenseId = created.body.expense._id;
    assert.equal(created.body.expense.transactionCount, 1);
    assert.equal(created.body.expense.paymentStatus, 'Partial');

    // Add 2nd payment
    const tx2 = await request(app)
      .post(`/api/expenses/${expenseId}/transactions`)
      .send({
        amount: 30000,
        date: '2026-12-15',
        paymentMethod: 'UPI',
        paidBy: 'Abhishek',
        notes: '2nd installment',
      });
    assert.equal(tx2.status, 201);
    assert.equal(tx2.body.expense.amount, 100000);
    assert.equal(tx2.body.expense.advance, 50000);
    assert.equal(tx2.body.expense.due, 50000);
    assert.equal(tx2.body.expense.transactionCount, 2);

    // Add 3rd payment
    const tx3 = await request(app)
      .post(`/api/expenses/${expenseId}/transactions`)
      .send({
        amount: 25000,
        date: '2026-12-20',
        paymentMethod: 'Cash',
        paidBy: 'Brother',
        notes: '3rd installment',
      });
    assert.equal(tx3.status, 201);
    assert.equal(tx3.body.expense.advance, 75000);
    assert.equal(tx3.body.expense.due, 25000);
    assert.equal(tx3.body.expense.transactionCount, 3);

    // Reject overpayment
    const overRes = await request(app)
      .post(`/api/expenses/${expenseId}/transactions`)
      .send({
        amount: 30000,
        date: '2026-12-21',
        paymentMethod: 'UPI',
      });
    assert.equal(overRes.status, 400);

    // Edit 2nd payment (30000 -> 35000)
    const editTx = await request(app)
      .put(`/api/transactions/${tx2.body.transaction._id}`)
      .send({
        amount: 35000,
        date: '2026-12-16',
        paymentMethod: 'Bank Transfer',
        paidBy: 'Abhishek',
        notes: 'Updated installment',
      });
    assert.equal(editTx.status, 200);
    assert.equal(editTx.body.expense.advance, 80000);
    assert.equal(editTx.body.expense.due, 20000);

    // Delete 3rd payment (25000)
    const delTx = await request(app).delete(
      `/api/transactions/${tx3.body.transaction._id}`
    );
    assert.equal(delTx.status, 200);
    assert.equal(delTx.body.expense.advance, 55000);
    assert.equal(delTx.body.expense.due, 45000);
    assert.equal(delTx.body.expense.transactionCount, 2);

    // Verify history endpoint
    const historyRes = await request(app).get(
      `/api/expenses/${expenseId}/transactions`
    );
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.transactions.length, 2);
    assert.equal(historyRes.body.summary.totalAmount, 100000);
    assert.equal(historyRes.body.summary.totalPaid, 55000);
    assert.equal(historyRes.body.summary.remainingAmount, 45000);
  });

  it('settles full outstanding payment and rejects duplicate settlement', async () => {
    const created = await request(app).post('/api/expenses').send({
      purchase: 'Bridal Lehenga',
      date: '2026-12-10',
      mobile: '',
      amount: 40000,
      advance: 15000,
      whosePaid: '',
      paymentMethod: 'UPI',
    });

    const expenseId = created.body.expense._id;

    const settleRes = await request(app)
      .post(`/api/expenses/${expenseId}/settle`)
      .send({
        date: '2026-12-25',
        paymentMethod: 'Cash',
        paidBy: 'Mother',
      });

    assert.equal(settleRes.status, 201);
    assert.equal(settleRes.body.transaction.amount, 25000);
    assert.equal(settleRes.body.transaction.isSettlement, true);
    assert.equal(settleRes.body.expense.amount, 40000);
    assert.equal(settleRes.body.expense.advance, 40000);
    assert.equal(settleRes.body.expense.due, 0);
    assert.equal(settleRes.body.expense.paymentStatus, 'Settled');
    assert.equal(settleRes.body.expense.transactionCount, 2);

    // Second settlement attempt fails cleanly
    const secondSettle = await request(app)
      .post(`/api/expenses/${expenseId}/settle`)
      .send({});
    assert.equal(secondSettle.status, 400);

    // Dashboard reflects full settlement
    const dash = await request(app).get('/api/dashboard');
    assert.equal(dash.body.totalAmount, 40000);
    assert.equal(dash.body.totalPaid, 40000);
    assert.equal(dash.body.totalDue, 0);
    assert.equal(dash.body.paymentPercentage, 100);
  });
});
