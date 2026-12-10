import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  IndianRupee,
  User,
  X,
} from 'lucide-react';
import DatePickerField from './DatePickerField';
import PaymentMethodSelect, {
  PAYMENT_METHOD_OPTIONS,
} from './PaymentMethodSelect';
import { formatAmount } from '../utils/formatters';

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function TransactionModal({
  isOpen,
  expense,
  editingTransaction,
  initialSettleMode = false,
  onClose,
  onSaveTransaction,
  onSettleFullPayment,
}) {
  const [form, setForm] = useState({
    amount: '',
    date: getTodayIso(),
    paymentMethod: 'UPI',
    paidBy: '',
    notes: '',
  });
  const [settleMode, setSettleMode] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const totalAmount = Number(expense?.amount || 0);
  const totalPaid = Number(expense?.advance || 0);
  const currentDue = Math.max(0, Number((totalAmount - totalPaid).toFixed(2)));
  const maxAllowable = editingTransaction
    ? Number((currentDue + Number(editingTransaction.amount || 0)).toFixed(2))
    : currentDue;

  useEffect(() => {
    if (!isOpen || !expense) return;
    setError('');
    setSubmitting(false);

    if (editingTransaction) {
      setSettleMode(false);
      setForm({
        amount: String(editingTransaction.amount ?? ''),
        date: editingTransaction.date || getTodayIso(),
        paymentMethod: PAYMENT_METHOD_OPTIONS.some(
          (o) => o.value === editingTransaction.paymentMethod
        )
          ? editingTransaction.paymentMethod
          : 'UPI',
        paidBy:
          editingTransaction.paidBy &&
          editingTransaction.paidBy !== '-' &&
          editingTransaction.paidBy !== '—'
            ? editingTransaction.paidBy
            : '',
        notes: editingTransaction.notes ?? '',
      });
    } else if (initialSettleMode && currentDue > 0) {
      setSettleMode(true);
      setForm({
        amount: String(currentDue),
        date: getTodayIso(),
        paymentMethod: PAYMENT_METHOD_OPTIONS.some(
          (o) => o.value === expense.paymentMethod
        )
          ? expense.paymentMethod
          : 'UPI',
        paidBy:
          expense.whosePaid &&
          expense.whosePaid !== '-' &&
          expense.whosePaid !== '—'
            ? expense.whosePaid
            : '',
        notes: 'Full payment settlement',
      });
    } else {
      setSettleMode(false);
      setForm({
        amount: '',
        date: getTodayIso(),
        paymentMethod: PAYMENT_METHOD_OPTIONS.some(
          (o) => o.value === expense.paymentMethod
        )
          ? expense.paymentMethod
          : 'UPI',
        paidBy: '',
        notes: '',
      });
    }
  }, [isOpen, expense, editingTransaction, initialSettleMode, currentDue]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !expense) return null;

  function activateSettleMode() {
    setSettleMode(true);
    setError('');
    setForm((prev) => ({
      ...prev,
      amount: String(currentDue),
      notes: prev.notes.trim() ? prev.notes : 'Full payment settlement',
    }));
  }

  function exitSettleMode() {
    setSettleMode(false);
    setError('');
    setForm((prev) => ({
      ...prev,
      amount: '',
      notes: prev.notes === 'Full payment settlement' ? '' : prev.notes,
    }));
  }

  function validate() {
    const amountNum = Number(form.amount);
    if (form.amount === '' || !Number.isFinite(amountNum) || amountNum <= 0) {
      return 'Payment amount must be a valid positive number.';
    }
    if (Number(amountNum.toFixed(2)) > maxAllowable) {
      return `Payment amount cannot exceed remaining balance (${formatAmount(maxAllowable)}).`;
    }
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      return 'Please select a valid Payment date.';
    }
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (settleMode && !editingTransaction) {
      if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
        setError('Please select a valid Payment date.');
        return;
      }
      setSubmitting(true);
      setError('');
      try {
        await onSettleFullPayment(expense._id, {
          date: form.date,
          paymentMethod: form.paymentMethod,
          paidBy: form.paidBy.trim() || '-',
          notes: form.notes.trim() || 'Full payment settlement',
        });
      } catch (err) {
        setError(err.message || 'Failed to settle full payment.');
        setSubmitting(false);
      }
      return;
    }

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSaveTransaction({
        amount: Number(form.amount),
        date: form.date,
        paymentMethod: form.paymentMethod,
        paidBy: form.paidBy.trim() || '-',
        notes: form.notes.trim(),
      });
    } catch (err) {
      setError(err.message || 'Failed to save transaction.');
      setSubmitting(false);
    }
  }

  const parsedEntered = Number(form.amount);
  const previewRemaining =
    Number.isFinite(parsedEntered) && parsedEntered > 0
      ? Math.max(0, Number((maxAllowable - parsedEntered).toFixed(2)))
      : maxAllowable;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transaction-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-[430px] sm:max-w-[500px] my-auto bg-white rounded-2xl shadow-xl border border-[#EDE7DD]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-7 py-3.5 sm:py-5 border-b border-[#F0ECE4]">
          <div className="min-w-0 pr-2">
            <h2
              id="transaction-modal-title"
              className="font-display text-lg sm:text-2xl font-bold text-[#261F20] truncate"
            >
              {editingTransaction
                ? 'Edit Transaction'
                : settleMode
                  ? 'Settle Full Payment'
                  : 'Add Transaction'}
            </h2>
            <p className="text-xs text-[#736B68] truncate mt-0.5">
              {expense.purchase}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close transaction modal"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="px-4 sm:px-7 py-3.5 sm:py-5 space-y-3 sm:space-y-4">
            {/* Balance Overview Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F4] border border-[#EDE7DD] px-3 py-2.5 text-center">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                  Total
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#261F20] tabular-nums">
                  {formatAmount(totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                  Paid
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#1E7A50] tabular-nums">
                  {formatAmount(totalPaid)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                  Outstanding
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#DA4B43] tabular-nums">
                  {formatAmount(currentDue)}
                </p>
              </div>
            </div>

            {/* Prominent Settle Full Payment Action */}
            {!editingTransaction && currentDue > 0 && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                  settleMode
                    ? 'border-[#1E7A50]/40 bg-[#EEF9F2]'
                    : 'border-[#EBD5DC] bg-[#FAF3F5]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#261F20]">
                    {settleMode
                      ? 'Full Settlement Selected'
                      : `Outstanding Balance: ${formatAmount(currentDue)}`}
                  </p>
                  <p className="text-[11px] text-[#6A615E]">
                    {settleMode
                      ? 'Remaining balance will become 0 after confirmation.'
                      : 'Pay the entire remaining balance in one click.'}
                  </p>
                </div>
                {settleMode ? (
                  <button
                    type="button"
                    onClick={exitSettleMode}
                    className="shrink-0 rounded-lg border border-[#D4CFC7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
                  >
                    Custom Amount
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={activateSettleMode}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#1E7A50] hover:bg-[#17613F] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Settle Full Payment</span>
                  </button>
                )}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3 py-2 text-xs sm:text-sm text-[#B83B35]"
              >
                {error}
              </div>
            )}

            {/* Amount + Date */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label
                  htmlFor="tx-amount"
                  className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <IndianRupee className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>PAYMENT AMOUNT</span>
                </label>
                <input
                  id="tx-amount"
                  type="number"
                  min="0"
                  step="any"
                  value={form.amount}
                  readOnly={settleMode}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, amount: e.target.value }));
                    if (error) setError('');
                  }}
                  placeholder={`Max ${formatAmount(maxAllowable)}`}
                  required
                  className={`w-full rounded-xl border px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm focus:outline-none ${
                    settleMode
                      ? 'border-[#CBE7D5] bg-[#EEF9F2] text-[#1E7A50] font-bold cursor-not-allowed'
                      : 'border-[#E2DDD5] bg-white text-[#261F20] placeholder:text-[#A39B96] focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="tx-date"
                  className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>PAYMENT DATE</span>
                </label>
                <DatePickerField
                  id="tx-date"
                  value={form.date}
                  onChange={(newDate) => {
                    setForm((prev) => ({ ...prev, date: newDate }));
                    if (error) setError('');
                  }}
                />
              </div>
            </div>

            {/* Paid By + Payment Method */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label
                  htmlFor="tx-paid-by"
                  className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>PAID BY</span>
                </label>
                <input
                  id="tx-paid-by"
                  type="text"
                  value={form.paidBy}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, paidBy: e.target.value }))
                  }
                  placeholder="e.g. Father"
                  className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="tx-payment-method"
                  className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <CreditCard className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>PAYMENT METHOD</span>
                </label>
                <PaymentMethodSelect
                  id="tx-payment-method"
                  value={form.paymentMethod}
                  onChange={(newMethod) =>
                    setForm((prev) => ({ ...prev, paymentMethod: newMethod }))
                  }
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="tx-notes"
                className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
              >
                <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                <span>NOTES</span>
              </label>
              <textarea
                id="tx-notes"
                rows={2}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Installment details, UPI ref, or receipt note..."
                className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15 resize-none"
              />
            </div>

            {/* Live Remaining Balance Preview */}
            <div className="flex items-center justify-between text-xs text-[#6A615E] pt-0.5">
              <span>Remaining Balance After Payment:</span>
              <span
                className={`font-bold tabular-nums ${
                  previewRemaining === 0 ? 'text-[#1E7A50]' : 'text-[#9A6314]'
                }`}
              >
                {formatAmount(previewRemaining)}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-4 sm:px-7 py-3 sm:py-4 border-t border-[#F0ECE4]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-1.5 sm:py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (!editingTransaction && currentDue <= 0)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 sm:px-5 py-2 sm:py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
                settleMode
                  ? 'bg-[#1E7A50] hover:bg-[#17613F]'
                  : 'bg-[#822940] hover:bg-[#6E2135]'
              }`}
            >
              <Check className="w-4 h-4" strokeWidth={2.25} />
              <span>
                {submitting
                  ? 'Saving...'
                  : settleMode
                    ? `Settle ${formatAmount(currentDue)}`
                    : editingTransaction
                      ? 'Update'
                      : 'Save Payment'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
