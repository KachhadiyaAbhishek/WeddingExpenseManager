import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatAmount, formatDate } from '../utils/formatters';

function getStatusBadge(status) {
  if (status === 'Settled') {
    return 'bg-[#E7F4EC] text-[#1E7A50]';
  }
  if (status === 'Partial') {
    return 'bg-[#FDF0D5] text-[#9A6314]';
  }
  return 'bg-[#F1ECE4] text-[#5C524B]';
}

export default function TransactionHistoryModal({
  isOpen,
  expense,
  transactions,
  loading,
  onClose,
  onAddTransaction,
  onSettleFullPayment,
  onEditTransaction,
  onDeleteTransaction,
}) {
  const [viewingTx, setViewingTx] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setViewingTx(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !expense) return null;

  const totalAmount = Number(expense.amount || 0);
  const totalPaid = Number(expense.advance || 0);
  const remaining = Math.max(0, Number(expense.due ?? totalAmount - totalPaid));
  const status =
    expense.paymentStatus ||
    (remaining === 0 ? 'Settled' : totalPaid > 0 ? 'Partial' : 'Unpaid');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-history-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] my-auto bg-white rounded-2xl shadow-xl border border-[#EDE7DD] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-7 py-4 sm:py-5 border-b border-[#F0ECE4]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2
                id="tx-history-title"
                className="font-display text-lg sm:text-2xl font-bold text-[#261F20]"
              >
                Transaction History
              </h2>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(status)}`}
              >
                {status}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6A615E] mt-0.5 truncate">
              {expense.purchase}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction history"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary & Actions Bar */}
        <div className="px-4 sm:px-7 py-4 bg-[#FAF8F4] border-b border-[#F0ECE4] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="grid grid-cols-3 gap-4 sm:gap-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                Total Expense
              </p>
              <p className="text-sm sm:text-base font-bold text-[#261F20] tabular-nums">
                {formatAmount(totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                Total Paid
              </p>
              <p className="text-sm sm:text-base font-bold text-[#1E7A50] tabular-nums">
                {formatAmount(totalPaid)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                Remaining
              </p>
              <p
                className={`text-sm sm:text-base font-bold tabular-nums ${
                  remaining === 0 ? 'text-[#1E7A50]' : 'text-[#DA4B43]'
                }`}
              >
                {formatAmount(remaining)}
              </p>
            </div>
          </div>

          {remaining > 0 && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#822940] hover:bg-[#6E2135] px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Transaction</span>
              </button>
              <button
                type="button"
                onClick={onSettleFullPayment}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E7A50] hover:bg-[#17613F] px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Settle Full Payment</span>
              </button>
            </div>
          )}
        </div>

        {/* Selected Transaction Detail View */}
        {viewingTx && (
          <div className="mx-4 sm:mx-7 my-4 rounded-xl border border-[#E8E2D8] bg-[#FCFBF8] p-3.5 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-semibold text-[#822940] uppercase tracking-wider text-[11px]">
                Transaction Details
              </span>
              <button
                type="button"
                onClick={() => setViewingTx(null)}
                className="text-xs text-[#6A615E] hover:text-[#261F20] underline cursor-pointer"
              >
                Close details
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-[10px] uppercase text-[#736B68]">Amount</p>
                <p className="font-bold text-[#1E7A50] tabular-nums">
                  {formatAmount(viewingTx.amount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#736B68]">Date</p>
                <p className="font-medium text-[#261F20]">
                  {formatDate(viewingTx.date)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#736B68]">Method</p>
                <p className="font-medium text-[#261F20]">
                  {viewingTx.paymentMethod}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#736B68]">Paid By</p>
                <p className="font-medium text-[#261F20]">
                  {viewingTx.paidBy || '-'}
                </p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-[#F0ECE4]">
              <p className="text-[10px] uppercase text-[#736B68]">Notes</p>
              <p className="text-[#4A4340]">
                {viewingTx.notes || 'No notes recorded.'}
              </p>
            </div>
          </div>
        )}

        {/* Transactions List (Mobile Cards) */}
        <div className="sm:hidden max-h-[52vh] overflow-y-auto divide-y divide-[#F2EEE6]">
          {loading ? (
            <p className="py-10 text-center text-xs text-[#736B68]">
              Loading transaction history...
            </p>
          ) : transactions.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#736B68]">
              No payment transactions recorded yet.
            </p>
          ) : (
            transactions.map((tx) => (
              <div key={tx._id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#1E7A50] tabular-nums">
                      {formatAmount(tx.amount)}
                    </p>
                    <p className="text-xs text-[#6A615E]">
                      {formatDate(tx.date)} · {tx.paidBy || '-'}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F4EFE4] text-[#5C524B]">
                    {tx.paymentMethod}
                  </span>
                </div>
                {tx.notes && (
                  <p className="text-xs text-[#6A615E]">{tx.notes}</p>
                )}
                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setViewingTx((prev) => (prev?._id === tx._id ? null : tx))
                    }
                    aria-label="View transaction"
                    className="p-1.5 rounded-md text-[#7D7470] hover:text-[#822940] hover:bg-[#FAF3F5] cursor-pointer"
                  >
                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    aria-label="Edit transaction"
                    className="p-1.5 rounded-md text-[#7D7470] hover:text-[#261F20] hover:bg-[#F4EFE4] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(tx)}
                    aria-label="Delete transaction"
                    className="p-1.5 rounded-md text-[#D96B66] hover:text-[#B83B35] hover:bg-[#FDECEC] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Transactions Table (Desktop/Tablet) */}
        <div className="hidden sm:block max-h-[55vh] overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F2E9] border-b border-[#ECE6DA] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C524B]">
                <th className="py-3 pl-4 sm:pl-7 pr-3 whitespace-nowrap">DATE</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">AMOUNT</th>
                <th className="py-3 px-3 whitespace-nowrap">PAYMENT METHOD</th>
                <th className="py-3 px-3 whitespace-nowrap">PAID BY</th>
                <th className="py-3 px-3 whitespace-nowrap">NOTES</th>
                <th className="py-3 pl-3 pr-4 sm:pr-7 text-right whitespace-nowrap">
                  ACTIONS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEE6] text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#736B68]">
                    Loading transaction history...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#736B68]">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx._id}
                    className="hover:bg-[#FCFBF8] transition-colors"
                  >
                    <td className="py-3.5 pl-4 sm:pl-7 pr-3 text-[#6A615E] whitespace-nowrap">
                      {formatDate(tx.date)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-[#1E7A50] whitespace-nowrap tabular-nums">
                      {formatAmount(tx.amount)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F4EFE4] text-[#5C524B]">
                        {tx.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-[#4A4340] whitespace-nowrap">
                      {tx.paidBy || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-[#6A615E] max-w-[200px]">
                      <span className="line-clamp-2" title={tx.notes || ''}>
                        {tx.notes || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-4 sm:pr-7 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setViewingTx((prev) =>
                              prev?._id === tx._id ? null : tx
                            )
                          }
                          title="View transaction"
                          aria-label="View transaction"
                          className="p-1.5 rounded-md text-[#7D7470] hover:text-[#822940] hover:bg-[#FAF3F5] transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          title="Edit transaction"
                          aria-label="Edit transaction"
                          className="p-1.5 rounded-md text-[#7D7470] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          title="Delete transaction"
                          aria-label="Delete transaction"
                          className="p-1.5 rounded-md text-[#D96B66] hover:text-[#B83B35] hover:bg-[#FDECEC] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-7 py-3.5 border-t border-[#F0ECE4] flex items-center justify-between text-xs text-[#736B68]">
          <span>
            {transactions.length}{' '}
            {transactions.length === 1 ? 'transaction' : 'transactions'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E2DDD5] px-4 py-1.5 text-xs font-semibold text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
