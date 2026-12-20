import { Star } from 'lucide-react';

interface StarRatingDisplayProps {
  value: number;
  size?: 'xs' | 'sm';
}

export function StarRatingDisplay({ value, size = 'sm' }: StarRatingDisplayProps) {
  const iconClass = size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconClass} ${
            star <= rounded
              ? 'fill-[#C88A2E] text-[#C88A2E]'
              : 'fill-transparent text-[#D6D0C6]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

interface StarRatingInputProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
}

export function StarRatingInput({ label, value, onChange }: StarRatingInputProps) {
  return (
    <div>
      <span className="block text-xs font-medium text-[#5C5852] mb-1.5">{label}</span>
      <div className="inline-flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={star === value}
              aria-label={`${star} star${star === 1 ? '' : 's'}`}
              onClick={() => onChange(star)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-transparent hover:bg-[#F2EFEA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4F3C] transition-colors"
            >
              <Star
                className={`w-5 h-5 transition-colors ${
                  active
                    ? 'fill-[#C88A2E] text-[#C88A2E]'
                    : 'fill-transparent text-[#C7C0B5]'
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          );
        })}
        <span className="ml-1.5 text-xs font-medium text-[#171614] tabular-nums">
          {value > 0 ? `${value}/5` : 'Tap'}
        </span>
      </div>
    </div>
  );
}
