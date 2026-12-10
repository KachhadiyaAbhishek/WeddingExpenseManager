import { X } from 'lucide-react';

export default function DeleteConfirmModal({
  isOpen,
  title = 'Delete Expense',
  itemName,
  description,
  deleting,
  onCancel,
  onConfirm,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={() => {
        if (!deleting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#EDE7DD] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0ECE4]">
          <h2
            id="delete-modal-title"
            className="font-display text-xl font-bold text-[#261F20]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Close confirmation"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 text-sm text-[#4A4340]">
          {description ? (
            description
          ) : (
            <>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-[#261F20]">{itemName}</span>?
              This action cannot be undone.
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#F0ECE4]">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-xl bg-[#D94B43] hover:bg-[#B83B35] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
