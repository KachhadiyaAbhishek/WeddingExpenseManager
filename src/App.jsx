import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Search, AlertCircle } from 'lucide-react';
import PaymentSummary from './components/PaymentSummary';
import ExpenseTable from './components/ExpenseTable';
import ExpenseModal from './components/ExpenseModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';
import TransactionHistoryModal from './components/TransactionHistoryModal';
import TransactionModal from './components/TransactionModal';
import {
  addExpenseTransaction,
  createExpense,
  deleteExpense,
  deleteTransaction,
  fetchDashboard,
  fetchExpenses,
  fetchExpenseTransactions,
  settleExpenseFullPayment,
  updateExpense,
  updateTransaction,
} from './services/api';
import { formatAmount } from './utils/formatters';

const FILTERS = [
  { key: 'all', label: 'All Expenses' },
  { key: 'due', label: 'Balance Due' },
  { key: 'settled', label: 'Settled' },
];

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [dashboard, setDashboard] = useState({
    totalAmount: 0,
    totalPaid: 0,
    totalDue: 0,
    paymentPercentage: 0,
    duePercentage: 0,
    vendorCount: 0,
  });

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Expense Add / Edit / Delete
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deletingExpense, setDeletingExpense] = useState(null);
  const [isDeletingExpense, setIsDeletingExpense] = useState(false);

  // Transaction History modal
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyExpense, setHistoryExpense] = useState(null);
  const [historyTransactions, setHistoryTransactions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Transaction Add / Edit / Settle / Delete
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txTargetExpense, setTxTargetExpense] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [txInitialSettleMode, setTxInitialSettleMode] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    try {
      const data = await fetchDashboard();
      setDashboard(data);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load dashboard summary.');
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const loadExpenses = useCallback(async (searchValue, filterValue) => {
    setLoadingExpenses(true);
    try {
      const data = await fetchExpenses({
        search: searchValue,
        filter: filterValue,
      });
      setExpenses(data.expenses || []);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load expenses.');
    } finally {
      setLoadingExpenses(false);
    }
  }, []);

  const loadTransactionHistory = useCallback(async (expenseId) => {
    setLoadingHistory(true);
    try {
      const data = await fetchExpenseTransactions(expenseId);
      setHistoryExpense(data.expense);
      setHistoryTransactions(data.transactions || []);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to load transaction history.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadExpenses(search, activeFilter);
    }, 150);
    return () => clearTimeout(timer);
  }, [search, activeFilter, loadExpenses]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  function openAddModal() {
    setEditingExpense(null);
    setModalOpen(true);
  }

  function openEditModal(expense) {
    setEditingExpense(expense);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingExpense(null);
  }

  async function refreshAllData(activeExpenseId = null) {
    const tasks = [loadDashboard(), loadExpenses(search, activeFilter)];
    if (historyOpen && activeExpenseId) {
      tasks.push(loadTransactionHistory(activeExpenseId));
    }
    await Promise.all(tasks);
  }

  async function handleSaveExpense(payload) {
    setErrorMessage('');
    if (editingExpense) {
      await updateExpense(editingExpense._id, payload);
      setSuccessMessage('Expense updated successfully.');
    } else {
      await createExpense(payload);
      setSuccessMessage('Expense added successfully.');
    }

    closeModal();
    await Promise.all([loadDashboard(), loadExpenses(search, activeFilter)]);
  }

  async function handleConfirmDeleteExpense() {
    if (!deletingExpense) return;
    setIsDeletingExpense(true);
    setErrorMessage('');

    try {
      await deleteExpense(deletingExpense._id);
      setDeletingExpense(null);
      setSuccessMessage('Expense deleted successfully.');
      await Promise.all([loadDashboard(), loadExpenses(search, activeFilter)]);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete expense.');
    } finally {
      setIsDeletingExpense(false);
    }
  }

  async function handleShowTransactions(expense) {
    setHistoryExpense(expense);
    setHistoryTransactions([]);
    setHistoryOpen(true);
    await loadTransactionHistory(expense._id);
  }

  function openAddTransactionModal(expense, settle = false) {
    setTxTargetExpense(expense);
    setEditingTx(null);
    setTxInitialSettleMode(settle);
    setTxModalOpen(true);
  }

  function openEditTransactionModal(tx) {
    setTxTargetExpense(historyExpense);
    setEditingTx(tx);
    setTxInitialSettleMode(false);
    setTxModalOpen(true);
  }

  function closeTxModal() {
    setTxModalOpen(false);
    setEditingTx(null);
    setTxTargetExpense(null);
    setTxInitialSettleMode(false);
  }

  async function handleSaveTransaction(payload) {
    if (!txTargetExpense) return;
    setErrorMessage('');

    if (editingTx) {
      await updateTransaction(editingTx._id, payload);
      setSuccessMessage('Transaction updated successfully.');
    } else {
      await addExpenseTransaction(txTargetExpense._id, payload);
      setSuccessMessage('Transaction added successfully.');
    }

    const expenseId = txTargetExpense._id;
    closeTxModal();
    await refreshAllData(expenseId);
  }

  async function handleSettleFullPayment(expenseId, payload) {
    setErrorMessage('');
    await settleExpenseFullPayment(expenseId, payload);
    setSuccessMessage('Full payment settled. Remaining balance is now 0.');
    closeTxModal();
    await refreshAllData(expenseId);
  }

  async function handleConfirmDeleteTransaction() {
    if (!deletingTx) return;
    setIsDeletingTx(true);
    setErrorMessage('');

    try {
      await deleteTransaction(deletingTx._id);
      const expenseId = deletingTx.expenseId || historyExpense?._id;
      setDeletingTx(null);
      setSuccessMessage('Transaction deleted successfully.');
      await refreshAllData(expenseId);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete transaction.');
    } finally {
      setIsDeletingTx(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#261F20]">
      <main className="max-w-[1260px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
        {/* Dashboard Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#8A2D46]">
              WEDDING BUDGET &amp; VENDOR LEDGER
            </p>
            <h1 className="mt-1 font-display text-[22px] sm:text-[34px] leading-tight font-bold text-[#261F20]">
              VivahBook
            </h1>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-[#822940] hover:bg-[#6E2135] px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={2.25} />
            <span>Add Expense</span>
          </button>
        </header>

        {/* Feedback Banners */}
        {successMessage && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-[#CBE7D5] bg-[#EEF9F2] px-4 py-3 text-sm text-[#1E7A50]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B83B35]"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Payment Summary Card */}
        <PaymentSummary dashboard={dashboard} loading={loadingDashboard} />

        {/* Search and Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <div className="relative w-full sm:max-w-[300px]">
            <Search className="w-4 h-4 text-[#9A918B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendors..."
              aria-label="Search vendors"
              className="w-full rounded-lg border border-[#E8E2D8] bg-white pl-10 pr-3.5 py-2 text-sm text-[#261F20] placeholder:text-[#9A918B] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/10"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter expenses"
            className="grid grid-cols-3 sm:inline-flex items-center w-full sm:w-auto rounded-lg bg-[#F1ECE4] p-1 border border-[#E8E2D8]"
          >
            {FILTERS.map((filter) => {
              const isActive = activeFilter === filter.key;
              return (
                <button
                  key={filter.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveFilter(filter.key)}
                  className={`px-2.5 sm:px-3.5 py-1.5 rounded-md text-xs font-medium text-center transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#822940] text-white shadow-xs'
                      : 'text-[#6A615E] hover:text-[#261F20]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expense Table */}
        <ExpenseTable
          expenses={expenses}
          loading={loadingExpenses}
          onEdit={openEditModal}
          onDelete={(expense) => setDeletingExpense(expense)}
          onAddTransaction={(expense) => openAddTransactionModal(expense, false)}
          onShowTransactions={handleShowTransactions}
          hasFilters={Boolean(search.trim()) || activeFilter !== 'all'}
          filterKey={`${search}|${activeFilter}`}
        />
      </main>

      {/* Add / Edit Expense Modal */}
      <ExpenseModal
        isOpen={modalOpen}
        editingExpense={editingExpense}
        onClose={closeModal}
        onSave={handleSaveExpense}
      />

      {/* Transaction History Modal */}
      <TransactionHistoryModal
        isOpen={historyOpen}
        expense={historyExpense}
        transactions={historyTransactions}
        loading={loadingHistory}
        onClose={() => {
          setHistoryOpen(false);
          setHistoryExpense(null);
          setHistoryTransactions([]);
        }}
        onAddTransaction={() => openAddTransactionModal(historyExpense, false)}
        onSettleFullPayment={() => openAddTransactionModal(historyExpense, true)}
        onEditTransaction={openEditTransactionModal}
        onDeleteTransaction={(tx) => setDeletingTx(tx)}
      />

      {/* Add / Edit / Settle Transaction Modal */}
      <TransactionModal
        isOpen={txModalOpen}
        expense={txTargetExpense}
        editingTransaction={editingTx}
        initialSettleMode={txInitialSettleMode}
        onClose={closeTxModal}
        onSaveTransaction={handleSaveTransaction}
        onSettleFullPayment={handleSettleFullPayment}
      />

      {/* Delete Expense Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingExpense)}
        title="Delete Expense"
        itemName={deletingExpense?.purchase}
        deleting={isDeletingExpense}
        onCancel={() => {
          if (!isDeletingExpense) setDeletingExpense(null);
        }}
        onConfirm={handleConfirmDeleteExpense}
      />

      {/* Delete Transaction Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingTx)}
        title="Delete Transaction"
        description={
          deletingTx ? (
            <>
              Are you sure you want to delete this payment of{' '}
              <span className="font-semibold text-[#261F20]">
                {formatAmount(deletingTx.amount)}
              </span>{' '}
              ({deletingTx.paymentMethod})? Remaining balance will be
              recalculated automatically.
            </>
          ) : null
        }
        deleting={isDeletingTx}
        onCancel={() => {
          if (!isDeletingTx) setDeletingTx(null);
        }}
        onConfirm={handleConfirmDeleteTransaction}
      />
    </div>
  );
}
