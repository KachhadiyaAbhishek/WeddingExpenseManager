import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  ChevronDown,
  Landmark,
  MoreHorizontal,
  Smartphone,
} from 'lucide-react';

export const PAYMENT_METHOD_OPTIONS = [
  {
    value: 'UPI',
    label: 'UPI',
    icon: Smartphone,
    badgeClass: 'bg-[#F5EBF0] text-[#822940]',
  },
  {
    value: 'Cash',
    label: 'Cash',
    icon: Banknote,
    badgeClass: 'bg-[#E7F4EC] text-[#1E7A50]',
  },
  {
    value: 'Bank Transfer',
    label: 'Bank Transfer',
    icon: Landmark,
    badgeClass: 'bg-[#FDF0D5] text-[#9A6314]',
  },
  {
    value: 'Other',
    label: 'Other',
    icon: MoreHorizontal,
    badgeClass: 'bg-[#F1ECE4] text-[#5C524B]',
  },
];

export default function PaymentMethodSelect({ id, value, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected =
    PAYMENT_METHOD_OPTIONS.find((opt) => opt.value === value) ||
    PAYMENT_METHOD_OPTIONS[0];
  const SelectedIcon = selected.icon;

  useEffect(() => {
    if (!open) return;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  function handleSelect(optionValue) {
    onChange(optionValue);
    setOpen(false);
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 text-left text-xs sm:text-sm transition-all cursor-pointer ${
          open
            ? 'border-[#822940] ring-2 ring-[#822940]/15'
            : 'border-[#E2DDD5] hover:border-[#C9BFAF]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span
            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${selected.badgeClass}`}
          >
            <SelectedIcon className="w-3.5 h-3.5" />
          </span>
          <span className="font-medium text-[#261F20] truncate">
            {selected.label}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#7D7470] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#822940]' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Payment Method"
          className="absolute right-0 bottom-full mb-1.5 z-50 w-full min-w-[185px] rounded-2xl border border-[#EDE7DD] bg-white p-1.5 shadow-[0_14px_34px_rgba(38,31,32,0.14)] space-y-0.5"
        >
          {PAYMENT_METHOD_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isActive = option.value === selected.value;
            return (
              <li key={option.value} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FAF3F5] text-[#822940] font-semibold'
                      : 'text-[#261F20] hover:bg-[#FAF8F4]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${option.badgeClass}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{option.label}</span>
                  </span>
                  {isActive && (
                    <Check className="w-4 h-4 shrink-0 text-[#822940]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
