import { useMemo, useState } from 'react';
import { MessageSquare, Search } from 'lucide-react';
import type { Hotel } from '../data/hotels';
import type { OrderReviewRecord } from '../types';
import { StarRatingDisplay } from './StarRating';

interface ReviewsViewProps {
  reviews: OrderReviewRecord[];
  hotels: Hotel[];
  restrictedHotel?: Hotel;
  onOpenHotel: (hotelId: string) => void;
  onGoToOrders: () => void;
  onGoToMenu: () => void;
}

type RatingFilter = 'all' | '5' | '4plus' | '3down';

function formatReviewDate(value: unknown): string {
  if (!value) return '';
  try {
    const asObj = value as { toDate?: () => Date; seconds?: number };
    const date =
      typeof asObj.toDate === 'function'
        ? asObj.toDate()
        : typeof asObj.seconds === 'number'
          ? new Date(asObj.seconds * 1000)
          : value instanceof Date
            ? value
            : null;
    if (!date || Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-KE', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ReviewsView({
  reviews,
  hotels,
  restrictedHotel,
  onOpenHotel,
  onGoToOrders,
  onGoToMenu,
}: ReviewsViewProps) {
  const [hotelFilter, setHotelFilter] = useState<string>('all');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
  const [search, setSearch] = useState('');

  const hotelScopedReviews = useMemo(() => {
    if (restrictedHotel) {
      return reviews.filter((r) => r.hotelId === restrictedHotel.id);
    }
    return hotelFilter === 'all'
      ? reviews
      : reviews.filter((r) => r.hotelId === hotelFilter);
  }, [reviews, hotelFilter, restrictedHotel]);

  const stats = useMemo(() => {
    const count = hotelScopedReviews.length;
    if (count === 0) {
      return {
        count: 0,
        foodAvg: null as number | null,
        serviceAvg: null as number | null,
        overallAvg: null as number | null,
        buckets: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, pct: 0 })),
      };
    }
    const foodSum = hotelScopedReviews.reduce((s, r) => s + r.foodRating, 0);
    const serviceSum = hotelScopedReviews.reduce((s, r) => s + r.serviceRating, 0);
    const buckets = [5, 4, 3, 2, 1].map((stars) => {
      const n = hotelScopedReviews.filter(
        (r) => Math.round((r.foodRating + r.serviceRating) / 2) === stars,
      ).length;
      return { stars, count: n, pct: Math.round((n / count) * 100) };
    });
    return {
      count,
      foodAvg: foodSum / count,
      serviceAvg: serviceSum / count,
      overallAvg: (foodSum + serviceSum) / (count * 2),
      buckets,
    };
  }, [hotelScopedReviews]);

  const topHotel = useMemo(() => {
    if (reviews.length === 0) return null;
    const map = new Map<string, { id: string; name: string; sum: number; count: number }>();
    for (const r of reviews) {
      const avg = (r.foodRating + r.serviceRating) / 2;
      const cur = map.get(r.hotelId) ?? { id: r.hotelId, name: r.hotelName, sum: 0, count: 0 };
      cur.sum += avg;
      cur.count += 1;
      map.set(r.hotelId, cur);
    }
    return Array.from(map.values())
      .map((entry) => ({ ...entry, avg: entry.sum / entry.count }))
      .sort((a, b) => b.avg - a.avg || b.count - a.count)[0];
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hotelScopedReviews.filter((r) => {
      const avg = (r.foodRating + r.serviceRating) / 2;
      if (ratingFilter === '5' && avg < 4.75) return false;
      if (ratingFilter === '4plus' && avg < 4) return false;
      if (ratingFilter === '3down' && avg > 3.5) return false;
      if (!q) return true;
      return (
        r.reviewerName.toLowerCase().includes(q) ||
        r.hotelName.toLowerCase().includes(q) ||
        r.orderCode.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        r.dishNames.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [hotelScopedReviews, ratingFilter, search]);

  const RATING_BUTTONS: { key: RatingFilter; label: string }[] = [
    { key: 'all', label: 'All ratings' },
    { key: '5', label: '5 stars' },
    { key: '4plus', label: '4+ stars' },
    { key: '3down', label: '3 & below' },
  ];

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">
            {restrictedHotel ? `${restrictedHotel.name} Feedback` : 'Customer Feedback'}
          </h1>
          <p className="mt-1 text-sm text-[#5C5852]">
            {restrictedHotel
              ? `Showing verified customer reviews for ${restrictedHotel.name} only. Hotel accounts cannot view other hotels' reviews.`
              : 'Verified ratings and comments from completed Cravio orders across Nyeri County.'}
          </p>
        </div>
        {!restrictedHotel && (
          <button
            type="button"
            onClick={onGoToOrders}
            className="min-h-[40px] px-4 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors whitespace-nowrap"
          >
            Rate a past order
          </button>
        )}
      </div>

      {/* Summary KPI strip */}
      <div className={`grid grid-cols-2 ${restrictedHotel ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Total reviews</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {stats.count}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Average dish rating</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {stats.foodAvg !== null ? `${stats.foodAvg.toFixed(1)} / 5` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
          <p className="text-xs text-[#807A71]">Average service</p>
          <p className="mt-1 text-2xl font-semibold text-[#171614] tabular-nums">
            {stats.serviceAvg !== null ? `${stats.serviceAvg.toFixed(1)} / 5` : '—'}
          </p>
        </div>
        {!restrictedHotel && (
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-4">
            <p className="text-xs text-[#807A71]">Top-rated hotel</p>
            {topHotel ? (
              <button
                type="button"
                onClick={() => setHotelFilter(topHotel.id)}
                className="mt-1 text-left group"
              >
                <p className="text-sm font-semibold text-[#2D4F3C] group-hover:underline truncate">
                  {topHotel.name}
                </p>
                <p className="text-xs text-[#5C5852] tabular-nums">
                  {topHotel.avg.toFixed(1)} / 5 · {topHotel.count} review
                  {topHotel.count === 1 ? '' : 's'}
                </p>
              </button>
            ) : (
              <p className="mt-1 text-2xl font-semibold text-[#171614]">—</p>
            )}
          </div>
        )}
      </div>

      {/* Rating breakdown */}
      {stats.count > 0 && (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-4 text-center sm:text-left">
            <p className="font-display text-4xl font-semibold text-[#171614] tabular-nums">
              {stats.overallAvg?.toFixed(1)}
            </p>
            <div className="mt-1.5 flex justify-center sm:justify-start">
              <StarRatingDisplay value={stats.overallAvg ?? 0} />
            </div>
            <p className="mt-1 text-xs text-[#807A71] tabular-nums">
              Based on {stats.count} verified review{stats.count === 1 ? '' : 's'}
            </p>
          </div>
          <div className="sm:col-span-8 space-y-2">
            {stats.buckets.map((b) => (
              <div key={b.stars} className="flex items-center gap-3 text-xs tabular-nums">
                <span className="w-12 text-[#5C5852] shrink-0">{b.stars} star{b.stars === 1 ? '' : 's'}</span>
                <div className="flex-1 h-2 rounded-full bg-[#F2EFEA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2D4F3C]"
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-[#5C5852] shrink-0">{b.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!restrictedHotel && (
            <select
              aria-label="Filter feedback by hotel"
              value={hotelFilter}
              onChange={(e) => setHotelFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614]"
            >
              <option value="all">All Nyeri hotels</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex p-1 rounded-lg bg-[#F2EFEA] overflow-x-auto no-scrollbar">
            {RATING_BUTTONS.map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setRatingFilter(btn.key)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  ratingFilter === btn.key
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#5C5852] hover:text-[#171614]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative md:w-64 shrink-0">
          <Search
            className="w-4 h-4 text-[#807A71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish, comment, hotel..."
            className="w-full min-h-[40px] rounded-lg border border-[#E5E1D8] bg-white pl-9 pr-3 text-xs text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
          />
        </div>
      </div>

      {/* Review List */}
      {filteredReviews.length === 0 ? (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center">
          <MessageSquare
            className="w-8 h-8 mx-auto text-[#807A71]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#171614]">
            {reviews.length === 0 ? 'No customer feedback yet' : 'No reviews match this filter'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5C5852] max-w-md mx-auto">
            {reviews.length === 0
              ? 'Once customers complete orders and share their ratings, every review will appear live right here.'
              : 'Try clearing your search or selecting a different hotel or rating filter.'}
          </p>
          {reviews.length === 0 && (
            <button
              type="button"
              onClick={onGoToMenu}
              className="mt-5 min-h-[42px] px-5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors"
            >
              Browse hotels
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl divide-y divide-[#E5E1D8]">
          {filteredReviews.map((review) => {
            const dateStr = formatReviewDate(review.createdAt);
            return (
              <article key={review.orderId} className="p-5 sm:p-6 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#171614]">
                      {review.reviewerName}
                      <span className="font-normal text-[#807A71]"> · </span>
                      <button
                        type="button"
                        onClick={() => onOpenHotel(review.hotelId)}
                        className="font-medium text-[#2D4F3C] hover:underline"
                      >
                        {review.hotelName}
                      </button>
                    </p>
                    <p className="mt-0.5 text-xs text-[#807A71] tabular-nums">
                      <span className="font-mono">{review.orderCode}</span>
                      {dateStr ? ` · ${dateStr}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5852] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      Dishes <StarRatingDisplay value={review.foodRating} size="xs" />
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Service <StarRatingDisplay value={review.serviceRating} size="xs" />
                    </span>
                  </div>
                </div>

                {review.dishNames.length > 0 && (
                  <p className="text-xs text-[#5C5852]">
                    Ordered: {review.dishNames.join(', ')}
                  </p>
                )}

                {review.comment ? (
                  <p className="text-sm text-[#171614] leading-relaxed">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-[#807A71]">Rated without a written comment.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
