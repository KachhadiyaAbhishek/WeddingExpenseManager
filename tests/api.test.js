import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../server/app.js';
import Family from '../server/models/Family.js';
import FamilyInvitation from '../server/models/FamilyInvitation.js';
import PasswordResetOtp from '../server/models/PasswordResetOtp.js';
import RateLimitEntry from '../server/models/RateLimitEntry.js';
import Expense from '../server/models/Expense.js';
import ExpenseTransaction from '../server/models/ExpenseTransaction.js';
import { setMailTransport } from '../server/utils/email.js';

let mongod;
const sentEmails = [];

before(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long';
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();

  setMailTransport({
    async sendMail(mail) {
      sentEmails.push(mail);
      return { messageId: `mock-${sentEmails.length}` };
    },
  });
});

beforeEach(async () => {
  sentEmails.length = 0;
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Family.deleteMany({}),
      FamilyInvitation.deleteMany({}),
      PasswordResetOtp.deleteMany({}),
      RateLimitEntry.deleteMany({}),
      Expense.deleteMany({}),
      ExpenseTransaction.deleteMany({}),
    ]);
  }
});

after(async () => {
  setMailTransport(null);
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

async function registerAgent({
  familyName = 'Patel Family',
  username = 'patel.family',
  recoveryEmail = 'patel@example.com',
  password = 'Password123!',
} = {}) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    familyName,
    username,
    recoveryEmail,
    password,
    confirmPassword: password,
  });
  assert.equal(res.status, 201);
  return { agent, family: res.body.family };
}

describe('VivahBook Multi-Family Security, Auth, Transactions & Migration', () => {
  it('blocks unauthenticated access to protected endpoints', async () => {
    const dashRes = await request(app).get('/api/dashboard');
    assert.equal(dashRes.status, 401);

    const expRes = await request(app).get('/api/expenses');
    assert.equal(expRes.status, 401);

    const postRes = await request(app).post('/api/expenses').send({
      purchase: 'Test',
      date: '2026-12-10',
      amount: 1000,
    });
    assert.equal(postRes.status, 401);
  });

  it('registers a family, supports shared multi-device login, and shares the same dashboard', async () => {
    const { agent: device1, family } = await registerAgent();

    await device1.post('/api/expenses').send({
      purchase: 'Grand Ballroom Venue',
      date: '2026-12-08',
      mobile: '9876543210',
      amount: 50000,
      advance: 20000,
      whosePaid: 'Father',
      paymentMethod: 'Bank Transfer',
      note: 'Venue booking',
    });

    // Second family member logs in from another device with same credentials
    const device2 = request.agent(app);
    const loginRes = await device2.post('/api/auth/login').send({
      username: 'patel.family',
      password: 'Password123!',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.family._id, family._id);
    assert.equal(loginRes.body.family.passwordHash, undefined);

    const listRes = await device2.get('/api/expenses');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.expenses.length, 1);
    assert.equal(listRes.body.expenses[0].purchase, 'Grand Ballroom Venue');

    const dashRes = await device2.get('/api/dashboard');
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.totalAmount, 50000);
    assert.equal(dashRes.body.totalPaid, 20000);
    assert.equal(dashRes.body.totalDue, 30000);
    assert.equal(dashRes.body.paymentPercentage, 40);
  });

  it('creates, validates, and revokes WhatsApp family invitations without bypassing auth', async () => {
    const { agent } = await registerAgent();

    const createInv = await agent.post('/api/invitations').send({
      label: 'Uncle & Aunt WhatsApp',
    });
    assert.equal(createInv.status, 201);
    assert.ok(createInv.body.inviteToken);

    const storedInv = await FamilyInvitation.findById(createInv.body.invitation._id).lean();
    assert.ok(storedInv.tokenHash);
    assert.notEqual(storedInv.tokenHash, createInv.body.inviteToken);

    // Public validation exposes familyName only (never password or bypasses login)
    const valRes = await request(app).get(
      `/api/invitations/validate/${createInv.body.inviteToken}`
    );
    assert.equal(valRes.status, 200);
    assert.equal(valRes.body.valid, true);
    assert.equal(valRes.body.familyName, 'Patel Family');

    // Revoke link
    const revRes = await agent.post(
      `/api/invitations/${createInv.body.invitation._id}/revoke`
    );
    assert.equal(revRes.status, 200);
    assert.ok(revRes.body.invitation.revokedAt);

    const afterRevoke = await request(app).get(
      `/api/invitations/validate/${createInv.body.inviteToken}`
    );
    assert.equal(afterRevoke.status, 404);
    assert.equal(afterRevoke.body.valid, false);
  });

  it('changes password, rejects wrong current password, and invalidates other active sessions', async () => {
    const { agent: device1 } = await registerAgent();

    const device2 = request.agent(app);
    await device2.post('/api/auth/login').send({
      username: 'patel.family',
      password: 'Password123!',
    });

    // Wrong current password fails
    const badChange = await device1.post('/api/auth/change-password').send({
      currentPassword: 'WrongPassword!',
      newPassword: 'NewPassword456!',
      confirmNewPassword: 'NewPassword456!',
    });
    assert.equal(badChange.status, 400);

    // Valid change succeeds
    const goodChange = await device1.post('/api/auth/change-password').send({
      currentPassword: 'Password123!',
      newPassword: 'NewPassword456!',
      confirmNewPassword: 'NewPassword456!',
    });
    assert.equal(goodChange.status, 200);

    // Device 2's old session cookie is immediately invalidated
    const dev2Me = await device2.get('/api/auth/me');
    assert.equal(dev2Me.status, 401);

    // Old password no longer logs in
    const oldPwLogin = await request(app).post('/api/auth/login').send({
      username: 'patel.family',
      password: 'Password123!',
    });
    assert.equal(oldPwLogin.status, 401);

    // New password works
    const newPwLogin = await request(app).post('/api/auth/login').send({
      username: 'patel.family',
      password: 'NewPassword456!',
    });
    assert.equal(newPwLogin.status, 200);
  });

  it('supports Forgot Password Email OTP flow, rejects incorrect/expired OTPs, and resets password', async () => {
    const { agent } = await registerAgent();

    // Non-existent email returns same generic 200 (no account enumeration)
    const unknownRes = await request(app)
      .post('/api/auth/forgot-password/send-otp')
      .send({ recoveryEmail: 'nobody@example.com' });
    assert.equal(unknownRes.status, 200);
    assert.equal(sentEmails.length, 0);

    // Registered email triggers OTP email
    const sendRes = await request(app)
      .post('/api/auth/forgot-password/send-otp')
      .send({ recoveryEmail: 'patel@example.com' });
    assert.equal(sendRes.status, 200);
    assert.equal(sentEmails.length, 1);

    // Extract 6-digit OTP from delivered email text
    const match = sentEmails[0].text.match(/\b(\d{6})\b/);
    assert.ok(match);
    const realOtp = match[1];

    // Resend cooldown enforced
    const cooldownRes = await request(app)
      .post('/api/auth/forgot-password/send-otp')
      .send({ recoveryEmail: 'patel@example.com' });
    assert.equal(cooldownRes.status, 429);

    // Incorrect OTP rejected
    const wrongOtpRes = await request(app)
      .post('/api/auth/forgot-password/verify-otp')
      .send({ recoveryEmail: 'patel@example.com', otp: '000000' });
    assert.equal(wrongOtpRes.status, 400);

    // Correct OTP succeeds
    const verifyRes = await request(app)
      .post('/api/auth/forgot-password/verify-otp')
      .send({ recoveryEmail: 'patel@example.com', otp: realOtp });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.body.resetToken);

    // Reset password
    const resetRes = await request(app)
      .post('/api/auth/forgot-password/reset-password')
      .send({
        recoveryEmail: 'patel@example.com',
        resetToken: verifyRes.body.resetToken,
        newPassword: 'ResetPassword789!',
        confirmNewPassword: 'ResetPassword789!',
      });
    assert.equal(resetRes.status, 200);

    // Previous session invalidated
    const staleMe = await agent.get('/api/auth/me');
    assert.equal(staleMe.status, 401);

    // New password logs in, old does not
    const oldLogin = await request(app).post('/api/auth/login').send({
      username: 'patel.family',
      password: 'Password123!',
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app).post('/api/auth/login').send({
      username: 'patel.family',
      password: 'ResetPassword789!',
    });
    assert.equal(newLogin.status, 200);

    // Verify expired OTP is rejected
    await RateLimitEntry.deleteMany({});
    await request(app)
      .post('/api/auth/forgot-password/send-otp')
      .send({ recoveryEmail: 'patel@example.com' });
    const expiredOtpMatch = sentEmails[1].text.match(/\b(\d{6})\b/);
    await PasswordResetOtp.updateMany(
      {},
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredVerify = await request(app)
      .post('/api/auth/forgot-password/verify-otp')
      .send({ recoveryEmail: 'patel@example.com', otp: expiredOtpMatch[1] });
    assert.equal(expiredVerify.status, 400);
  });

  it('strictly isolates data between Family A and Family B (no cross-family read/write/delete)', async () => {
    const { agent: familyA, family: famAData } = await registerAgent({
      familyName: 'Family A',
      username: 'family.a',
      recoveryEmail: 'a@example.com',
    });
    const { agent: familyB } = await registerAgent({
      familyName: 'Family B',
      username: 'family.b',
      recoveryEmail: 'b@example.com',
    });

    // Family A creates an expense
    const createA = await familyA.post('/api/expenses').send({
      purchase: 'Secret Venue A',
      date: '2026-12-10',
      amount: 50000,
      advance: 10000,
    });
    const expenseAId = createA.body.expense._id;
    const txHistoryA = await familyA.get(`/api/expenses/${expenseAId}/transactions`);
    const txAId = txHistoryA.body.transactions[0]._id;

    // Family B tries spoofing familyId in body when creating its own expense
    const createB = await familyB.post('/api/expenses').send({
      familyId: famAData._id,
      purchase: 'Venue B',
      date: '2026-12-10',
      amount: 20000,
      advance: 5000,
    });
    assert.equal(createB.status, 201);
    assert.notEqual(String(createB.body.expense.familyId), String(famAData._id));

    // Family B sees ONLY Venue B
    const listB = await familyB.get('/api/expenses');
    assert.equal(listB.body.expenses.length, 1);
    assert.equal(listB.body.expenses[0].purchase, 'Venue B');

    // Family B cannot read/modify/delete/settle Family A's expense or transactions
    assert.equal((await familyB.put(`/api/expenses/${expenseAId}`).send({ purchase: 'Hacked', date: '2026-12-10', amount: 50000 })).status, 404);
    assert.equal((await familyB.delete(`/api/expenses/${expenseAId}`)).status, 404);
    assert.equal((await familyB.get(`/api/expenses/${expenseAId}/transactions`)).status, 404);
    assert.equal((await familyB.post(`/api/expenses/${expenseAId}/transactions`).send({ amount: 5000, date: '2026-12-11' })).status, 404);
    assert.equal((await familyB.post(`/api/expenses/${expenseAId}/settle`).send({})).status, 404);
    assert.equal((await familyB.put(`/api/transactions/${txAId}`).send({ amount: 1000, date: '2026-12-11' })).status, 404);
    assert.equal((await familyB.delete(`/api/transactions/${txAId}`)).status, 404);

    // Family A's record remains untouched
    const listA = await familyA.get('/api/expenses');
    assert.equal(listA.body.expenses.length, 1);
    assert.equal(listA.body.expenses[0].purchase, 'Secret Venue A');
    assert.equal(listA.body.expenses[0].due, 40000);
  });

  it('preserves multi-transactions, editing, deleting, search, filters, and full settlement within a family', async () => {
    const { agent } = await registerAgent();

    const created = await agent.post('/api/expenses').send({
      purchase: 'Royal Catering',
      date: '2026-12-10',
      mobile: '',
      amount: 100000,
      advance: 20000,
      whosePaid: '',
      paymentMethod: 'Bank Transfer',
      note: 'Advance booking',
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.expense.mobile, '-');
    assert.equal(created.body.expense.whosePaid, '-');

    const expenseId = created.body.expense._id;

    // Add 2nd payment
    const tx2 = await agent.post(`/api/expenses/${expenseId}/transactions`).send({
      amount: 30000,
      date: '2026-12-15',
      paymentMethod: 'UPI',
      paidBy: 'Abhishek',
      notes: '2nd installment',
    });
    assert.equal(tx2.status, 201);
    assert.equal(tx2.body.expense.advance, 50000);
    assert.equal(tx2.body.expense.due, 50000);

    // Edit 2nd payment
    const editTx = await agent
      .put(`/api/transactions/${tx2.body.transaction._id}`)
      .send({
        amount: 40000,
        date: '2026-12-16',
        paymentMethod: 'Cash',
        paidBy: 'Father',
        notes: 'Updated installment',
      });
    assert.equal(editTx.status, 200);
    assert.equal(editTx.body.expense.advance, 60000);
    assert.equal(editTx.body.expense.due, 40000);

    // Full settlement
    const settleRes = await agent.post(`/api/expenses/${expenseId}/settle`).send({
      date: '2026-12-20',
      paymentMethod: 'UPI',
    });
    assert.equal(settleRes.status, 201);
    assert.equal(settleRes.body.expense.due, 0);
    assert.equal(settleRes.body.expense.paymentStatus, 'Settled');
    assert.equal(settleRes.body.expense.transactionCount, 3);

    // Search & filter
    const settledList = await agent.get('/api/expenses?search=royal&filter=settled');
    assert.equal(settledList.body.expenses.length, 1);
    const dueList = await agent.get('/api/expenses?filter=due');
    assert.equal(dueList.body.expenses.length, 0);

    // Delete 1 transaction reverts status cleanly
    await agent.delete(`/api/transactions/${settleRes.body.transaction._id}`);
    const afterDel = await agent.get('/api/expenses?filter=due');
    assert.equal(afterDel.body.expenses.length, 1);
    assert.equal(afterDel.body.expenses[0].due, 40000);
    assert.equal(afterDel.body.expenses[0].paymentStatus, 'Partial');
  });

  it('verifies required MongoDB unique, familyId, and TTL indexes', async () => {
    await Promise.all([
      Family.syncIndexes(),
      FamilyInvitation.syncIndexes(),
      PasswordResetOtp.syncIndexes(),
      Expense.syncIndexes(),
      ExpenseTransaction.syncIndexes(),
    ]);

    const familyIndexes = await Family.collection.indexes();
    assert.ok(familyIndexes.some((idx) => idx.key.username === 1 && idx.unique));
    assert.ok(familyIndexes.some((idx) => idx.key.recoveryEmail === 1 && idx.unique));

    const otpIndexes = await PasswordResetOtp.collection.indexes();
    assert.ok(
      otpIndexes.some(
        (idx) => idx.key.expiresAt === 1 && idx.expireAfterSeconds === 0
      )
    );

    const expenseIndexes = await Expense.collection.indexes();
    assert.ok(expenseIndexes.some((idx) => idx.key.familyId === 1));

    const txIndexes = await ExpenseTransaction.collection.indexes();
    assert.ok(txIndexes.some((idx) => idx.key.familyId === 1));
  });

  it('permanently deletes a family account after password and Email OTP verification without affecting other families', async () => {
    const { agent: famA, family: famAData } = await registerAgent({
      familyName: 'Delete Me Family',
      username: 'delete.me',
      recoveryEmail: 'deleteme@example.com',
      password: 'DeletePass123!',
    });
    const { agent: famB, family: famBData } = await registerAgent({
      familyName: 'Keep Me Family',
      username: 'keep.me',
      recoveryEmail: 'keepme@example.com',
      password: 'KeepPass123!',
    });

    await famA.post('/api/expenses').send({
      purchase: 'Venue A',
      date: '2026-12-10',
      amount: 10000,
      advance: 2000,
    });
    await famA.post('/api/invitations').send({ label: 'Invite A' });

    await famB.post('/api/expenses').send({
      purchase: 'Venue B',
      date: '2026-12-10',
      amount: 20000,
      advance: 5000,
    });

    // Wrong password rejected
    const badPw = await famA
      .post('/api/auth/delete-account/send-otp')
      .send({ currentPassword: 'WrongPassword!' });
    assert.equal(badPw.status, 400);

    // Correct password sends deletion OTP
    const sendOtp = await famA
      .post('/api/auth/delete-account/send-otp')
      .send({ currentPassword: 'DeletePass123!' });
    assert.equal(sendOtp.status, 200);
    assert.equal(sentEmails.length, 1);

    const otpMatch = sentEmails[0].text.match(/\b(\d{6})\b/);
    assert.ok(otpMatch);

    // Wrong OTP rejected
    const badOtp = await famA
      .post('/api/auth/delete-account/confirm')
      .send({ currentPassword: 'DeletePass123!', otp: '000000' });
    assert.equal(badOtp.status, 400);

    // Valid password + OTP deletes Family A completely
    const confirmDel = await famA
      .post('/api/auth/delete-account/confirm')
      .send({ currentPassword: 'DeletePass123!', otp: otpMatch[1] });
    assert.equal(confirmDel.status, 200);

    // Family A session invalidated & all records deleted
    assert.equal((await famA.get('/api/auth/me')).status, 401);
    assert.equal(await Family.countDocuments({ _id: famAData._id }), 0);
    assert.equal(await Expense.countDocuments({ familyId: famAData._id }), 0);
    assert.equal(await ExpenseTransaction.countDocuments({ familyId: famAData._id }), 0);
    assert.equal(await FamilyInvitation.countDocuments({ familyId: famAData._id }), 0);
    assert.equal(await PasswordResetOtp.countDocuments({ familyId: famAData._id }), 0);

    // Family B remains completely intact
    assert.equal(await Family.countDocuments({ _id: famBData._id }), 1);
    const listB = await famB.get('/api/expenses');
    assert.equal(listB.status, 200);
    assert.equal(listB.body.expenses.length, 1);
    assert.equal(listB.body.expenses[0].purchase, 'Venue B');
  });
});
