import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from '../utils/formatters';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDateParts(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

function toIsoDate(year, month, day) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export default function DatePickerField({ id, value, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const today = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      iso: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const parsedValue = useMemo(() => parseDateParts(value), [value]);

  const [viewYear, setViewYear] = useState(
    () => parsedValue?.year ?? today.year
  );
  const [viewMonth, setViewMonth] = useState(
    () => parsedValue?.month ?? today.month
  );

  useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue.year);
      setViewMonth(parsedValue.month);
    }
  }, [parsedValue]);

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

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDate(iso) {
    onChange(iso);
    setOpen(false);
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-left text-xs sm:text-sm transition-all cursor-pointer ${
          open
            ? 'border-[#822940] ring-2 ring-[#822940]/15'
            : 'border-[#E2DDD5] hover:border-[#C9BFAF]'
        }`}
      >
        <span
          className={`truncate ${
            value ? 'text-[#261F20] font-medium' : 'text-[#A39B96]'
          }`}
        >
          {value ? formatDate(value) : 'Select date'}
        </span>
        <Calendar className="w-4 h-4 shrink-0 text-[#7D7470]" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose expense date"
          className="absolute left-0 top-full mt-1.5 z-50 w-[268px] sm:w-[286px] rounded-2xl border border-[#EDE7DD] bg-white p-3.5 shadow-[0_14px_34px_rgba(38,31,32,0.14)]"
        >
          {/* Month / Year Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg text-[#5C524B] hover:bg-[#F4EFE4] hover:text-[#261F20] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-display text-sm font-bold text-[#261F20]">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg text-[#5C524B] hover:bg-[#F4EFE4] hover:text-[#261F20] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[10px] font-semibold uppercase tracking-wider text-[#8C827C] py-1"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = toIsoDate(viewYear, viewMonth, day);
              const isSelected = value === iso;
              const isToday = today.iso === iso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => selectDate(iso)}
                  className={`h-8 w-full rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#822940] text-white font-semibold shadow-xs'
                      : isToday
                        ? 'border border-[#822940]/45 text-[#822940] font-semibold hover:bg-[#FAF3F5]'
                        : 'text-[#261F20] hover:bg-[#F4EFE4]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div className="mt-3 pt-2.5 border-t border-[#F0ECE4] flex items-center justify-between">
            <button
              type="button"
              onClick={() => selectDate(today.iso)}
              className="text-xs font-semibold text-[#822940] hover:text-[#6E2135] px-2 py-1 rounded-md hover:bg-[#FAF3F5] transition-colors cursor-pointer"
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                onClick={() => selectDate('')}
                className="text-xs font-medium text-[#736B68] hover:text-[#261F20] px-2 py-1 rounded-md hover:bg-[#F4EFE4] transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
