import { useEffect, useMemo, useState } from 'react';
import { Heart, Minus, Plus, X } from 'lucide-react';
import type { Dish } from '../data/defaultMenu';
import { DEFAULT_OPTION_GROUPS } from '../data/defaultMenu';
import { formatMoney, LIMITS, truncate } from '../lib/validation';
import { DishImage } from './DishImage';

interface DishModalProps {
  dish: Dish | null;
  isFavorite?: boolean;
  onToggleFavorite?: (dish: Dish) => void;
  onClose: () => void;
  onAdd: (payload: {
    dish: Dish;
    qty: number;
    unitPriceCents: number;
    modifiersLabel: string;
    note: string;
    cartKey: string;
  }) => void;
}

const FOOD_QUICK_NOTES = [
  'No onions',
  'Extra spicy',
  'Mild spice',
  'Less oil',
  'No coriander',
  'Sauce on side',
  'Nut allergy',
  'Gluten-free',
] as const;

const DRINK_QUICK_NOTES = [
  'Extra chilled',
  'No ice',
  'With lemon',
  'Include glasses',
  'No sugar',
  'Room temp',
] as const;

export function DishModal({
  dish,
  isFavorite = false,
  onToggleFavorite,
  onClose,
  onAdd,
}: DishModalProps) {
  const optionGroups = useMemo(
    () => (dish ? dish.optionGroups ?? DEFAULT_OPTION_GROUPS[dish.id] ?? [] : []),
    [dish],
  );

  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!dish) return;
    const defaults: Record<string, string[]> = {};
    for (const group of dish.optionGroups ?? DEFAULT_OPTION_GROUPS[dish.id] ?? []) {
      if (group.required && !group.multi && group.options.length > 0) {
        defaults[group.id] = [group.options[0].id];
      } else {
        defaults[group.id] = [];
      }
    }
    setSelected(defaults);
    setQty(1);
    setNote('');
  }, [dish]);

  useEffect(() => {
    if (!dish) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dish, onClose]);

  if (!dish) return null;

  const toggleOption = (groupId: string, optionId: string, multi: boolean) => {
    setSelected((prev) => {
      const current = prev[groupId] ?? [];
      if (!multi) {
        return { ...prev, [groupId]: [optionId] };
      }
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [groupId]: next };
    });
  };

  const quickNotes =
    dish.category === 'Drinks' || dish.category === 'Wines & Spirits'
      ? DRINK_QUICK_NOTES
      : FOOD_QUICK_NOTES;

  const noteParts = note
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const isQuickNoteActive = (preset: string) =>
    noteParts.some((part) => part.toLowerCase() === preset.toLowerCase());

  const toggleQuickNote = (preset: string) => {
    setNote((prev) => {
      const parts = prev
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const exists = parts.some((part) => part.toLowerCase() === preset.toLowerCase());
      const nextParts = exists
        ? parts.filter((part) => part.toLowerCase() !== preset.toLowerCase())
        : [...parts, preset];
      return truncate(nextParts.join(', '), LIMITS.itemNoteMax);
    });
  };

  let modifierCents = 0;
  const labels: string[] = [];
  for (const group of optionGroups) {
    const picked = selected[group.id] ?? [];
    for (const option of group.options) {
      if (picked.includes(option.id)) {
        modifierCents += option.priceCents;
        labels.push(option.name);
      }
    }
  }

  const unitPriceCents = Math.max(0, dish.priceCents + modifierCents);
  const lineTotalCents = unitPriceCents * qty;
  const modifiersLabel = truncate(labels.join(', '), LIMITS.modifiersLabelMax);
  const cleanNote = truncate(note, LIMITS.itemNoteMax);

  const handleConfirm = () => {
    if (!dish.available) return;
    const cartKey = `${dish.id}::${labels.sort().join('|')}::${cleanNote}`;
    onAdd({
      dish,
      qty,
      unitPriceCents,
      modifiersLabel,
      note: cleanNote,
      cartKey,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden animate-sheet-up sm:animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-[#D8D3C9]" />
        </div>

        <div className="overflow-y-auto flex-1">
          <div className="relative">
            <DishImage
              src={dish.imageUrl}
              alt={dish.name}
              category={dish.category}
              aspectClass="aspect-[16/10]"
            />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(dish)}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-white/95 text-[#171614] shadow-sm flex items-center justify-center hover:bg-white transition-colors"
                  aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFavorite ? 'fill-[#9E2A2B] text-[#9E2A2B]' : 'text-[#5C5852]'
                    }`}
                    strokeWidth={1.85}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] rounded-full bg-white/95 text-[#171614] shadow-sm flex items-center justify-center hover:bg-white transition-colors"
                aria-label="Close dish details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="dish-modal-title" className="font-display text-2xl font-semibold text-[#171614]">
                  {dish.name}
                </h2>
                <p className="mt-1 text-xs text-[#5C5852] tabular-nums">
                  {dish.hotelName}
                  <span aria-hidden="true"> · </span>
                  {dish.category}
                  <span aria-hidden="true"> · </span>
                  {dish.prepMinutes} min
                  {dish.calories ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      {dish.calories} cal
                    </>
                  ) : null}
                  {dish.dietary ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      {dish.dietary}
                    </>
                  ) : null}
                </p>
              </div>
              <span className="text-base font-semibold text-[#171614] tabular-nums shrink-0">
                {formatMoney(dish.priceCents)}
              </span>
            </div>

            <p className="mt-3 text-sm text-[#5C5852] leading-relaxed">{dish.description}</p>
            {dish.category === 'Wines & Spirits' && (
              <p className="mt-3 text-xs text-[#6B2F37] bg-[#EFE7E8]/70 border border-[#6B2F37]/15 rounded-lg px-3 py-2">
                Adults 18+ only. Valid ID may be checked upon delivery or pickup.
              </p>
            )}

            {optionGroups.length > 0 && (
              <div className="mt-6 space-y-5">
                {optionGroups.map((group) => {
                  const picked = selected[group.id] ?? [];
                  return (
                    <div key={group.id} className="pt-4 border-t border-[#E5E1D8]">
                      <div className="flex items-baseline justify-between gap-2 mb-3">
                        <h3 className="text-sm font-semibold text-[#171614]">{group.label}</h3>
                        <span className="text-xs text-[#807A71]">
                          {group.required ? 'Choose one' : 'Optional'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.options.map((opt) => {
                          const active = picked.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleOption(group.id, opt.id, group.multi)}
                              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                                active
                                  ? 'border-[#2D4F3C] bg-[#EAF0EC]/70 text-[#171614]'
                                  : 'border-[#E5E1D8] bg-white text-[#171614] hover:bg-[#FAF9F7]'
                              }`}
                            >
                              <span className="text-sm font-medium">{opt.name}</span>
                              <span className="text-xs text-[#5C5852] tabular-nums shrink-0">
                                {opt.priceCents === 0
                                  ? 'Included'
                                  : opt.priceCents > 0
                                    ? `+${formatMoney(opt.priceCents)}`
                                    : `-${formatMoney(Math.abs(opt.priceCents))}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-[#E5E1D8]">
              <div className="flex items-baseline justify-between gap-2 mb-2.5">
                <label htmlFor="dish-note" className="block text-sm font-semibold text-[#171614]">
                  Kitchen instructions
                </label>
                <span className="text-[11px] text-[#807A71] tabular-nums">
                  {note.length}/{LIMITS.itemNoteMax}
                </span>
              </div>
              <div
                className="flex flex-wrap gap-1.5 mb-3"
                role="group"
                aria-label="Quick allergy and preference notes"
              >
                {quickNotes.map((preset) => {
                  const active = isQuickNoteActive(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleQuickNote(preset)}
                      className={`min-h-[32px] px-3 rounded-full border text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#2D4F3C] bg-[#EAF0EC] text-[#2D4F3C]'
                          : 'border-[#E5E1D8] bg-[#FAF9F7] text-[#5C5852] hover:border-[#2D4F3C]/40 hover:text-[#171614]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <textarea
                id="dish-note"
                rows={2}
                maxLength={LIMITS.itemNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="No onions, dressing on the side, allergy notes..."
                className="w-full rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#171614] placeholder:text-[#807A71] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C] resize-none"
              />
            </div>
          </div>
        </div>

        <div className="p-4 sm:px-6 border-t border-[#E5E1D8] bg-white pb-safe flex items-center gap-3">
          <div className="inline-flex items-center border border-[#E5E1D8] rounded-lg bg-[#FAF9F7] shrink-0">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#171614] hover:bg-[#F2EFEA] rounded-l-lg transition-colors"
              aria-label="Decrease quantity"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(LIMITS.maxQtyPerItem, q + 1))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#171614] hover:bg-[#F2EFEA] rounded-r-lg transition-colors"
              aria-label="Increase quantity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={!dish.available}
            onClick={handleConfirm}
            className="flex-1 min-h-[44px] px-4 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>{dish.available ? 'Add to bag' : 'Currently out of stock'}</span>
            {dish.available && (
              <span className="tabular-nums opacity-90">· {formatMoney(lineTotalCents)}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
