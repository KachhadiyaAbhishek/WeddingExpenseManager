import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Phone,
  PlusCircle,
  Trash2,
  User,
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
      className="space-y-3.5 md:space-y-0 md:bg-white md:border md:border-[#EDE7DD] md:rounded-2xl md:shadow-[0_1px_3px_rgba(38,31,32,0.04)] md:overflow-hidden"
    >
      {/* Mobile Responsive Card View (< md) — Separate Box per Expense */}
      <div className="md:hidden space-y-3.5">
        {loading ? (
          <div className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] py-12 px-4 text-center text-sm text-[#736B68]">
            Loading expenses...
          </div>
        ) : expenses.length === 0 ? (
          <div className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] py-12 px-4 text-center text-sm text-[#736B68]">
            {hasFilters
              ? 'No expenses match your search or selected filter.'
              : 'No wedding expenses recorded yet. Click "+ Add Expense" to get started.'}
          </div>
        ) : (
          paginatedExpenses.map((expense) => {
            const isSettled = Number(expense.due) === 0;
            const txCount = Number(expense.transactionCount || 0);
            return (
              <div
                key={expense._id}
                onClick={() => onShowTransactions(expense)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onShowTransactions(expense);
                  }
                }}
                className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] p-4 space-y-3 hover:border-[#D9CFC2] active:bg-[#FAF8F4] transition-colors cursor-pointer"
              >
                {/* Row 1: Purchase + Date + Due Badge */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-[#261F20] truncate">
                      {expense.purchase}
                    </h3>
                    <p className="text-xs text-[#6A615E] mt-0.5">
                      {formatDate(expense.date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                      isSettled
                        ? 'bg-[#E7F4EC] text-[#1E7A50]'
                        : 'bg-[#FDF0D5] text-[#9A6314]'
                    }`}
                  >
                    {isSettled ? 'Settled' : `Due ${formatAmount(expense.due)}`}
                  </span>
                </div>

                {/* Row 2: Amount / Advance / Due */}
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F4] border border-[#F0ECE4] px-3 py-2 text-center">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                      Amount
                    </p>
                    <p className="text-xs font-bold text-[#261F20] tabular-nums mt-0.5">
                      {formatAmount(expense.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                      Advance
                    </p>
                    <p className="text-xs font-bold text-[#1E7A50] tabular-nums mt-0.5">
                      {formatAmount(expense.advance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#736B68]">
                      Due
                    </p>
                    <p
                      className={`text-xs font-bold tabular-nums mt-0.5 ${
                        isSettled ? 'text-[#1E7A50]' : 'text-[#9A6314]'
                      }`}
                    >
                      {formatAmount(expense.due)}
                    </p>
                  </div>
                </div>

                {/* Row 3: Meta details */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5C524B]">
                  {expense.mobile && expense.mobile !== '-' && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="w-3 h-3 text-[#8C827C]" />
                      {expense.mobile}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3 text-[#8C827C]" />
                    {expense.whosePaid || '-'}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4EFE4] text-[#5C524B]">
                    {expense.paymentMethod || '—'}
                  </span>
                </div>

                {expense.note && (
                  <p className="text-xs text-[#6A615E] line-clamp-2">
                    {expense.note}
                  </p>
                )}

                {/* Row 4: Transaction History + Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-[#F2EEE6]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onShowTransactions(expense);
                    }}
                    className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      txCount > 0
                        ? 'bg-[#FAF3F5] text-[#822940] border border-[#EBD5DC]'
                        : 'bg-[#F4EFE4] text-[#6A615E]'
                    }`}
                  >
                    {txCount > 0 ? `+${txCount} Show` : '0 Show'}
                  </button>

                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddTransaction(expense);
                      }}
                      disabled={isSettled}
                      aria-label={`Add transaction for ${expense.purchase}`}
                      className={`p-1.5 rounded-md transition-colors ${
                        isSettled
                          ? 'text-[#C5BEB9] cursor-not-allowed'
                          : 'text-[#822940] hover:bg-[#FAF3F5] cursor-pointer'
                      }`}
                    >
                      <PlusCircle className="w-4 h-4" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(expense);
                      }}
                      aria-label={`Edit ${expense.purchase}`}
                      className="p-1.5 rounded-md text-[#7D7470] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(expense);
                      }}
                      aria-label={`Delete ${expense.purchase}`}
                      className="p-1.5 rounded-md text-[#D96B66] hover:text-[#B83B35] hover:bg-[#FDECEC] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop & Tablet Full-Width Table View (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F6F2E9] border-b border-[#ECE6DA] text-[10px] lg:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5C524B]">
              <th className="py-3.5 pl-4 lg:pl-5 pr-2 whitespace-nowrap">DATE</th>
              <th className="py-3.5 px-2 lg:px-2.5 whitespace-nowrap">PURCHASE</th>
              <th className="py-3.5 px-2 lg:px-2.5 whitespace-nowrap">MOBILE</th>
              <th className="py-3.5 px-2 lg:px-2.5 text-right whitespace-nowrap">AMOUNT</th>
              <th className="py-3.5 px-2 lg:px-2.5 text-right whitespace-nowrap">ADVANCE</th>
              <th className="py-3.5 px-2 lg:px-2.5 text-right whitespace-nowrap">DUE</th>
              <th className="py-3.5 px-2 lg:px-3 whitespace-nowrap">WHOSE PAID</th>
              <th className="py-3.5 px-2 lg:px-2.5 whitespace-nowrap">PAYMENT METHOD</th>
              <th className="py-3.5 px-2 lg:px-2.5 whitespace-nowrap">NOTE</th>
              <th className="py-3.5 px-2 text-center whitespace-nowrap">TRANSACTION</th>
              <th className="py-3.5 pl-2 pr-4 lg:pr-5 text-right whitespace-nowrap">ACTIONS</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F2EEE6] text-[13px]">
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
                    onClick={() => onShowTransactions(expense)}
                    title="Click to view transaction history"
                    className="hover:bg-[#FAF8F4] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 pl-4 lg:pl-5 pr-2 text-xs lg:text-[13px] text-[#6A615E] whitespace-nowrap">
                      {formatDate(expense.date)}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 font-semibold text-[#261F20] whitespace-nowrap">
                      {expense.purchase}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 text-xs lg:text-[13px] text-[#6A615E] whitespace-nowrap tabular-nums">
                      {expense.mobile}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 text-right font-semibold text-[#261F20] whitespace-nowrap tabular-nums">
                      {formatAmount(expense.amount)}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 text-right font-semibold text-[#1E7A50] whitespace-nowrap tabular-nums">
                      {formatAmount(expense.advance)}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                          isSettled
                            ? 'bg-[#E7F4EC] text-[#1E7A50]'
                            : 'bg-[#FDF0D5] text-[#9A6314]'
                        }`}
                      >
                        {formatAmount(expense.due)}
                      </span>
                    </td>
                    <td className="py-3.5 px-2 lg:px-3 text-xs lg:text-[13px] text-[#4A4340] whitespace-nowrap">
                      {expense.whosePaid || '-'}
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4EFE4] text-[#5C524B]">
                        {expense.paymentMethod || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-2 lg:px-2.5 text-xs text-[#6A615E] max-w-[160px] xl:max-w-[220px]">
                      <span className="line-clamp-2" title={expense.note || ''}>
                        {expense.note || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-2 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShowTransactions(expense);
                        }}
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
                    <td className="py-3.5 pl-2 pr-4 lg:pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddTransaction(expense);
                          }}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(expense);
                          }}
                          title="Edit expense"
                          aria-label={`Edit ${expense.purchase}`}
                          className="p-1.5 rounded-md text-[#7D7470] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(expense);
                          }}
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

      {/* Pagination Footer */}
      {!loading && totalItems > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] md:shadow-none md:rounded-none md:border-0 md:border-t md:border-[#F0ECE4] md:bg-[#FCFBF8]">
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
