import { useState } from 'react';
import { Coffee, Flame, Salad, UtensilsCrossed, Wheat, CakeSlice, Wine } from 'lucide-react';
import type { MenuCategory } from '../lib/validation';

interface DishImageProps {
  src?: string;
  alt: string;
  category: MenuCategory;
  className?: string;
  aspectClass?: string;
}

const CATEGORY_META: Record<MenuCategory, { bg: string; iconColor: string; Icon: typeof Flame }> = {
  'Grill & Choma': { bg: 'bg-[#EDE8DF]', iconColor: 'text-[#6A4C36]', Icon: Flame },
  'Swahili Plates': { bg: 'bg-[#E6ECE7]', iconColor: 'text-[#2D4F3C]', Icon: UtensilsCrossed },
  'Chapati & Bowls': { bg: 'bg-[#F0EBE1]', iconColor: 'text-[#6B5A3F]', Icon: Wheat },
  'Sides & Salads': { bg: 'bg-[#E8EEE5]', iconColor: 'text-[#3A5A3A]', Icon: Salad },
  'Desserts & Chai': { bg: 'bg-[#EFE8E6]', iconColor: 'text-[#684743]', Icon: CakeSlice },
  Drinks: { bg: 'bg-[#E7ECEB]', iconColor: 'text-[#375252]', Icon: Coffee },
  'Wines & Spirits': { bg: 'bg-[#EFE7E8]', iconColor: 'text-[#6B2F37]', Icon: Wine },
};

export function DishImage({
  src,
  alt,
  category,
  className = '',
  aspectClass = 'aspect-[4/3]',
}: DishImageProps) {
  const [failed, setFailed] = useState(false);
  const meta = CATEGORY_META[category];
  const Icon = meta.Icon;

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full ${meta.bg} flex flex-col items-center justify-center gap-2 px-6 text-center select-none ${className}`}
        aria-label={alt}
      >
        <Icon className={`w-7 h-7 ${meta.iconColor} opacity-80`} strokeWidth={1.5} aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide text-[#5C5852]">{category}</span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-[#F2EFEA] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}
