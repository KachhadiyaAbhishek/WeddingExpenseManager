import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { formatAmount, formatDate } from '../utils/formatters';

const PAGE_SIZE = 10;

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push('ellipsis-start');

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

export default function ExpenseTable({
  expenses,
  loading,
  onEdit,
  onDelete,
  onAddTransaction,
  onShowTransactions,
  hasFilters,
  filterKey,
}) {
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterKey]);

  const totalItems = expenses.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedExpenses = expenses.slice(startIndex, startIndex + PAGE_SIZE);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const pageNumbers = getPageNumbers(safePage, totalPages);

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
              paginatedExpenses.map((expense) => {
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

      {!loading && totalItems > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-[#F0ECE4] bg-[#FCFBF8]">
          <p className="text-xs text-[#6A615E] text-center sm:text-left">
            Showing{' '}
            <span className="font-semibold text-[#261F20]">
              {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, totalItems)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-[#261F20]">{totalItems}</span>{' '}
            {totalItems === 1 ? 'expense' : 'expenses'}
          </p>

          {totalPages > 1 && (
            <nav
              aria-label="Expense table pagination"
              className="flex items-center justify-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                aria-label="Previous page"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4340] hover:bg-[#F4EFE4] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Prev</span>
              </button>

              {pageNumbers.map((item) =>
                typeof item === 'string' ? (
                  <span
                    key={item}
                    className="px-1.5 text-xs text-[#8C827C] select-none"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    aria-label={`Page ${item}`}
                    aria-current={item === safePage ? 'page' : undefined}
                    className={`min-w-[30px] h-[30px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      item === safePage
                        ? 'bg-[#822940] text-white shadow-xs'
                        : 'border border-[#E8E2D8] bg-white text-[#4A4340] hover:bg-[#F4EFE4]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage === totalPages}
                aria-label="Next page"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4340] hover:bg-[#F4EFE4] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span className="hidden xs:inline">Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
