import { formatAmount } from '../utils/formatters';

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const radians = (angleInDegrees * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
}

export default function PaymentSummary({ dashboard, loading }) {
  const {
    totalAmount = 0,
    totalPaid = 0,
    totalDue = 0,
    paymentPercentage = 0,
    vendorCount = 0,
  } = dashboard || {};

  const clampedPct = Math.min(100, Math.max(0, Number(paymentPercentage) || 0));

  // Horseshoe arc geometry matching reference screenshot (~220 deg sweep)
  const cx = 110;
  const cy = 94;
  const radius = 74;
  const startAngle = 160;
  const endAngle = 380;
  const sweepDeg = endAngle - startAngle;

  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);

  const arcPath = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 1 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  const totalLength = radius * ((sweepDeg * Math.PI) / 180);
  const filledLength = (clampedPct / 100) * totalLength;

  return (
    <section
      aria-label="Payment Summary"
      className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_1px_3px_rgba(38,31,32,0.04)] px-6 sm:px-8 pt-6 pb-7"
    >
      {/* Card Top Row */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#6E6562]">
          PAYMENT PROGRESS
        </h2>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#F4EFE4] text-[#7A6E58]">
          {vendorCount} {vendorCount === 1 ? 'Vendor' : 'Vendors'}
        </span>
      </div>

      {/* Semi-Circular Gauge */}
      <div className="flex flex-col items-center justify-center pt-3 pb-5">
        <div className="relative w-[220px] h-[142px] flex items-center justify-center">
          <svg
            viewBox="0 0 220 142"
            className="w-full h-full overflow-visible"
            role="img"
            aria-label={`Payment progress: ${clampedPct.toFixed(1)}% of total budget paid`}
          >
            {/* Background Track */}
            <path
              d={arcPath}
              fill="none"
              stroke="#EFEAD8"
              strokeWidth="14"
              strokeLinecap="round"
            />
            {/* Active Progress Arc */}
            {clampedPct > 0 && (
              <path
                d={arcPath}
                fill="none"
                stroke="#822940"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${filledLength} ${totalLength}`}
                className="transition-all duration-500 ease-out"
              />
            )}
          </svg>

          {/* Center Percentage Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-5">
            <span className="font-display text-[30px] leading-none font-bold text-[#261F20]">
              {loading ? '...' : `${clampedPct.toFixed(1)}%`}
            </span>
            <span className="text-xs text-[#736B68] mt-1.5">
              of total budget paid
            </span>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-[#F0ECE4] pt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="text-center sm:text-left">
          <p className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#736B68]">
            TOTAL AMOUNT
          </p>
          <p className="mt-1 text-lg sm:text-[19px] font-bold text-[#261F20] tabular-nums">
            {loading ? '—' : formatAmount(totalAmount)}
          </p>
        </div>

        <div className="text-center">
          <p className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#736B68]">
            TOTAL ADVANCE
          </p>
          <p className="mt-1 text-lg sm:text-[19px] font-bold text-[#1E7A50] tabular-nums">
            {loading ? '—' : formatAmount(totalPaid)}
          </p>
        </div>

        <div className="text-center sm:text-right">
          <p className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#736B68]">
            TOTAL DUE
          </p>
          <p className="mt-1 text-lg sm:text-[19px] font-bold text-[#DA4B43] tabular-nums">
            {loading ? '—' : formatAmount(totalDue)}
          </p>
        </div>
      </div>
    </section>
  );
}
