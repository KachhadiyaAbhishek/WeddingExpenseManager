import { useEffect, useState } from 'react';
import { Calendar, Check, CreditCard, FileText, Phone, X } from 'lucide-react';
import DatePickerField from './DatePickerField';
import PaymentMethodSelect from './PaymentMethodSelect';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer', 'Other'];

const EMPTY_FORM = {
  purchase: '',
  date: '',
  mobile: '',
  amount: '',
  advance: '',
  whosePaid: '',
  paymentMethod: 'UPI',
  note: '',
};

export default function ExpenseModal({
  isOpen,
  editingExpense,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSubmitting(false);

    if (editingExpense) {
      setForm({
        purchase: editingExpense.purchase ?? '',
        date: editingExpense.date ?? '',
        mobile:
          editingExpense.mobile &&
          editingExpense.mobile !== '-' &&
          editingExpense.mobile !== '—'
            ? editingExpense.mobile
            : '',
        amount:
          editingExpense.amount !== undefined ? String(editingExpense.amount) : '',
        advance:
          editingExpense.advance !== undefined
            ? String(editingExpense.advance)
            : '0',
        whosePaid:
          editingExpense.whosePaid &&
          editingExpense.whosePaid !== '-' &&
          editingExpense.whosePaid !== '—'
            ? editingExpense.whosePaid
            : '',
        paymentMethod: PAYMENT_METHODS.includes(editingExpense.paymentMethod)
          ? editingExpense.paymentMethod
          : 'UPI',
        note: editingExpense.note ?? '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, editingExpense]);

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

  if (!isOpen) return null;

  function handleChange(field) {
    return (e) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
      if (error) setError('');
    };
  }

  function validateForm() {
    const purchase = form.purchase.trim();
    const date = form.date.trim();
    const mobile = form.mobile.trim();
    const amountNum = Number(form.amount);
    const advanceNum = form.advance === '' ? 0 : Number(form.advance);

    if (!purchase) return 'Purchase / Vendor Name is required.';
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return 'Please select a valid Date.';
    }
    if (mobile && mobile !== '-' && mobile !== '—') {
      const mobileDigits = mobile.replace(/\D/g, '');
      if (
        !/^[0-9+\-\s()]{7,15}$/.test(mobile) ||
        mobileDigits.length < 7 ||
        mobileDigits.length > 15
      ) {
        return 'Please enter a valid mobile number (7 to 15 digits).';
      }
    }
    if (form.amount === '' || !Number.isFinite(amountNum) || amountNum <= 0) {
      return 'Amount must be a valid positive number.';
    }
    if (!Number.isFinite(advanceNum) || advanceNum < 0) {
      return 'Advance cannot be negative.';
    }
    if (advanceNum > amountNum) {
      return 'Advance cannot exceed Amount.';
    }
    if (!PAYMENT_METHODS.includes(form.paymentMethod)) {
      return 'Please select a valid Payment Method.';
    }

    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await onSave({
        purchase: form.purchase.trim(),
        date: form.date.trim(),
        mobile: form.mobile.trim() || '-',
        amount: Number(form.amount),
        advance: form.advance === '' ? 0 : Number(form.advance),
        whosePaid: form.whosePaid.trim() || '-',
        paymentMethod: form.paymentMethod,
        note: form.note.trim(),
      });
    } catch (err) {
      setError(err.message || 'Failed to save expense.');
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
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
          <h2
            id="expense-modal-title"
            className="font-display text-lg sm:text-2xl font-bold text-[#261F20]"
          >
            {editingExpense ? 'Edit Wedding Expense' : 'Add Wedding Expense'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1 sm:p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate>
          <div className="px-4 sm:px-7 py-3.5 sm:py-5 space-y-3 sm:space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3 py-2 text-xs sm:text-sm text-[#B83B35]"
              >
                {error}
              </div>
            )}

            {/* 1. Purchase / Vendor */}
            <div>
              <label
                htmlFor="expense-purchase"
                className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
              >
                PURCHASE / VENDOR
              </label>
              <input
                id="expense-purchase"
                type="text"
                value={form.purchase}
                onChange={handleChange('purchase')}
                placeholder="e.g. Grand Ballroom Venue"
                required
                className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
              />
            </div>

            {/* 2 & 3. Date + Mobile */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label
                  htmlFor="expense-date"
                  className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>DATE</span>
                </label>
                <DatePickerField
                  id="expense-date"
                  value={form.date}
                  onChange={(newDate) => {
                    setForm((prev) => ({ ...prev, date: newDate }));
                    if (error) setError('');
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="expense-mobile"
                  className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>MOBILE</span>
                </label>
                <input
                  id="expense-mobile"
                  type="tel"
                  value={form.mobile}
                  onChange={handleChange('mobile')}
                  placeholder="555-0101"
                  className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>
            </div>

            {/* 4 & 5. Amount + Advance */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label
                  htmlFor="expense-amount"
                  className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  AMOUNT
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  min="0"
                  step="any"
                  value={form.amount}
                  onChange={handleChange('amount')}
                  required
                  className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-advance"
                  className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  ADVANCE
                </label>
                <input
                  id="expense-advance"
                  type="number"
                  min="0"
                  step="any"
                  value={form.advance}
                  readOnly={Number(editingExpense?.transactionCount || 0) > 1}
                  onChange={handleChange('advance')}
                  className={`w-full rounded-xl border px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm focus:outline-none ${
                    Number(editingExpense?.transactionCount || 0) > 1
                      ? 'border-[#E8E2D8] bg-[#FAF8F4] text-[#6A615E] cursor-not-allowed'
                      : 'border-[#E2DDD5] bg-white text-[#261F20] placeholder:text-[#A39B96] focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15'
                  }`}
                />
                {Number(editingExpense?.transactionCount || 0) > 1 && (
                  <p className="mt-1 text-[10px] text-[#736B68]">
                    Synced from {editingExpense.transactionCount} transactions
                  </p>
                )}
              </div>
            </div>

            {/* 6 & 7. Whose Paid + Payment Method */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div>
                <label
                  htmlFor="expense-whose-paid"
                  className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  WHOSE PAID
                </label>
                <input
                  id="expense-whose-paid"
                  type="text"
                  value={form.whosePaid}
                  onChange={handleChange('whosePaid')}
                  placeholder="e.g. Father"
                  className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-payment-method"
                  className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
                >
                  <CreditCard className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                  <span>PAYMENT METHOD</span>
                </label>
                <PaymentMethodSelect
                  id="expense-payment-method"
                  value={form.paymentMethod}
                  onChange={(newMethod) => {
                    setForm((prev) => ({ ...prev, paymentMethod: newMethod }));
                    if (error) setError('');
                  }}
                />
              </div>
            </div>

            {/* 8. Note */}
            <div>
              <label
                htmlFor="expense-note"
                className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1 sm:mb-1.5"
              >
                <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#5C524B]" />
                <span>NOTE</span>
              </label>
              <textarea
                id="expense-note"
                rows={2}
                value={form.note}
                onChange={handleChange('note')}
                placeholder="Details, deliverables, or fitting dates..."
                className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3 sm:px-3.5 py-2 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15 resize-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 sm:gap-4 px-4 sm:px-7 py-3 sm:py-4 border-t border-[#F0ECE4]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#822940] hover:bg-[#6E2135] px-4 sm:px-5 py-2 sm:py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" strokeWidth={2.25} />
              <span>{submitting ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
