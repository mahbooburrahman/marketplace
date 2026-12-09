import { Star } from 'lucide-react';

/** Read-only stars (supports halves visually by rounding to the nearest half). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-stone-300" fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} className="text-amber-400" fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "★★★★☆ 4.6 (12)" or "No ratings yet". */
export function RatingSummary({ avg, count, size = 14 }: { avg: number | null | undefined; count: number | undefined; size?: number }) {
  if (!count || avg == null) return <span className="text-xs text-muted">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <Stars value={avg} size={size} />
      <span className="font-bold text-ink">{avg.toFixed(1)}</span>
      <span className="text-muted">({count})</span>
    </span>
  );
}

/** Tap-to-pick star input. */
export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="p-1 rounded-md hover:bg-stone-100 active:scale-95 transition">
          <Star size={34} className={n <= value ? 'text-amber-400' : 'text-stone-300'} fill="currentColor" strokeWidth={0} />
        </button>
      ))}
    </div>
  );
}
