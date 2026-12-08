import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Search, AlertCircle } from 'lucide-react';
import PaymentSummary from './components/PaymentSummary';
import ExpenseTable from './components/ExpenseTable';
import ExpenseModal from './components/ExpenseModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';
import {
  createExpense,
  deleteExpense,
  fetchDashboard,
  fetchExpenses,
  updateExpense,
} from './services/api';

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

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deletingExpense, setDeletingExpense] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  async function handleConfirmDelete() {
    if (!deletingExpense) return;
    setIsDeleting(true);
    setErrorMessage('');

    try {
      await deleteExpense(deletingExpense._id);
      setDeletingExpense(null);
      setSuccessMessage('Expense deleted successfully.');
      await Promise.all([loadDashboard(), loadExpenses(search, activeFilter)]);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete expense.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#261F20]">
      <main className="max-w-[1180px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
        {/* Dashboard Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#8A2D46]">
              WEDDING BUDGET &amp; VENDOR LEDGER
            </p>
            <h1 className="mt-1 font-display text-[22px] sm:text-[34px] leading-tight font-bold text-[#261F20]">
              Wedding Expense Manager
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
          hasFilters={Boolean(search.trim()) || activeFilter !== 'all'}
        />
      </main>

      {/* Add / Edit Modal */}
      <ExpenseModal
        isOpen={modalOpen}
        editingExpense={editingExpense}
        onClose={closeModal}
        onSave={handleSaveExpense}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        expense={deletingExpense}
        deleting={isDeleting}
        onCancel={() => {
          if (!isDeleting) setDeletingExpense(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
