import { Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { formatAmount, formatDate } from '../utils/formatters';

export default function ExpenseTable({
  expenses,
  loading,
  onEdit,
  onDelete,
  onAddTransaction,
  onShowTransactions,
  hasFilters,
}) {
  return (
    <section
      aria-label="Expense Management Table"
      className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] overflow-hidden"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1140px] text-left border-collapse">
          <thead>
            <tr className="bg-[#F6F2E9] border-b border-[#ECE6DA] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C524B]">
              <th className="py-3.5 pl-4 sm:pl-6 pr-3 whitespace-nowrap">DATE</th>
              <th className="py-3.5 px-3 whitespace-nowrap">PURCHASE</th>
              <th className="py-3.5 px-3 whitespace-nowrap">MOBILE</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">AMOUNT</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">ADVANCE</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">DUE</th>
              <th className="py-3.5 px-4 whitespace-nowrap">WHOSE PAID</th>
              <th className="py-3.5 px-3 whitespace-nowrap">PAYMENT METHOD</th>
              <th className="py-3.5 px-3 whitespace-nowrap">NOTE</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">TRANSACTION</th>
              <th className="py-3.5 pl-3 pr-4 sm:pr-6 text-right whitespace-nowrap">ACTIONS</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F2EEE6] text-sm">
            {loading ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-[#736B68]">
                  Loading expenses...
                </td>
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-[#736B68]">
                  {hasFilters
                    ? 'No expenses match your search or selected filter.'
                    : 'No wedding expenses recorded yet. Click "+ Add Expense" to get started.'}
                </td>
              </tr>
            ) : (
              expenses.map((expense) => {
                const isSettled = Number(expense.due) === 0;
                const txCount = Number(expense.transactionCount || 0);
                return (
                  <tr
                    key={expense._id}
                    className="hover:bg-[#FCFBF8] transition-colors"
                  >
                    <td className="py-4 pl-4 sm:pl-6 pr-3 text-[13px] text-[#6A615E] whitespace-nowrap">
                      {formatDate(expense.date)}
                    </td>
                    <td className="py-4 px-3 font-semibold text-[#261F20] whitespace-nowrap">
                      {expense.purchase}
                    </td>
                    <td className="py-4 px-3 text-[13px] text-[#6A615E] whitespace-nowrap tabular-nums">
                      {expense.mobile}
                    </td>
                    <td className="py-4 px-3 text-right font-semibold text-[#261F20] whitespace-nowrap tabular-nums">
                      {formatAmount(expense.amount)}
                    </td>
                    <td className="py-4 px-3 text-right font-semibold text-[#1E7A50] whitespace-nowrap tabular-nums">
                      {formatAmount(expense.advance)}
                    </td>
                    <td className="py-4 px-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                          isSettled
                            ? 'bg-[#E7F4EC] text-[#1E7A50]'
                            : 'bg-[#FDF0D5] text-[#9A6314]'
                        }`}
                      >
                        {formatAmount(expense.due)}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-[13px] text-[#4A4340] whitespace-nowrap">
                      {expense.whosePaid || '-'}
                    </td>
                    <td className="py-4 px-3 text-[13px] whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F4EFE4] text-[#5C524B]">
                        {expense.paymentMethod || '—'}
                      </span>
                    </td>
                    <td className="py-4 px-3 text-[13px] text-[#6A615E] max-w-[260px]">
                      <span className="line-clamp-2" title={expense.note || ''}>
                        {expense.note || '—'}
                      </span>
                    </td>
                    <td className="py-4 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onShowTransactions(expense)}
                        title="View transaction history"
                        className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          txCount > 0
                            ? 'bg-[#FAF3F5] text-[#822940] border border-[#EBD5DC] hover:bg-[#822940] hover:text-white'
                            : 'bg-[#F4EFE4] text-[#6A615E] hover:bg-[#E8E2D8] hover:text-[#261F20]'
                        }`}
                      >
                        {txCount > 0 ? `+${txCount} Show` : '0 Show'}
                      </button>
                    </td>
                    <td className="py-4 pl-3 pr-4 sm:pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAddTransaction(expense)}
                          disabled={isSettled}
                          title={
                            isSettled
                              ? 'Expense is already settled'
                              : 'Add transaction'
                          }
                          aria-label={`Add transaction for ${expense.purchase}`}
                          className={`p-1.5 rounded-md transition-colors ${
                            isSettled
                              ? 'text-[#C5BEB9] cursor-not-allowed'
                              : 'text-[#822940] hover:text-[#6E2135] hover:bg-[#FAF3F5] cursor-pointer'
                          }`}
                        >
                          <PlusCircle className="w-4 h-4" strokeWidth={1.85} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(expense)}
                          title="Edit expense"
                          aria-label={`Edit ${expense.purchase}`}
                          className="p-1.5 rounded-md text-[#7D7470] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(expense)}
                          title="Delete expense"
                          aria-label={`Delete ${expense.purchase}`}
                          className="p-1.5 rounded-md text-[#D96B66] hover:text-[#B83B35] hover:bg-[#FDECEC] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
