import { useState } from 'react';
import { FileText, LifeBuoy, Lock, ShieldCheck } from 'lucide-react';
import type { AppView } from '../types';

export type LegalTab = 'terms' | 'privacy' | 'dpa';

interface LegalViewProps {
  initialTab?: LegalTab;
  onNavigate: (view: AppView) => void;
}

const TABS: { key: LegalTab; label: string; icon: typeof FileText }[] = [
  { key: 'terms', label: 'Terms of Service', icon: FileText },
  { key: 'privacy', label: 'Privacy Policy', icon: Lock },
  { key: 'dpa', label: 'Kenya Data Protection', icon: ShieldCheck },
];

export function LegalView({ initialTab = 'terms', onNavigate }: LegalViewProps) {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2D4F3C]">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Cravio · Nyeri Town, Kenya</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614]">
          Legal, Privacy &amp; Data Protection
        </h1>
        <p className="text-sm text-[#5C5852] leading-relaxed max-w-2xl">
          Clear policies covering food ordering, manual M-Pesa Paybill &amp; Till payments, Wines &amp; Spirits age verification, and how Cravio protects your personal information under Kenyan law.
        </p>

        <div className="pt-2 inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#F2EFEA]">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#5C5852] hover:text-[#171614]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <article className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-[#3F3C37] leading-relaxed">
        {tab === 'terms' && (
          <>
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#171614]">
                Terms of Service
              </h2>
              <p className="mt-1 text-xs text-[#807A71]">Effective date: December 2026</p>
            </div>

            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">1. Marketplace Role</h3>
                <p>
                  Cravio connects diners around Nyeri Town with independent partner hotels and kitchens. Each partner hotel prepares its own menu items, sets delivery fees and free-delivery thresholds, manages stock availability, and fulfills orders.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">2. Accounts &amp; Order Contact Details</h3>
                <p>
                  Orders require a verified account and a valid Kenyan mobile phone number (+254 format) so the preparing hotel or delivery rider can coordinate pickup, directions, or stock substitutions.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">3. Payments, Pricing &amp; Promotions</h3>
                <p>
                  Prices are displayed in Kenyan Shillings (KSh). VAT (16%), delivery fees, rider tips, and any eligible promo code discount are itemized before you confirm your order. Cravio does not process automated mobile-money pushes: M-Pesa Paybill and Buy Goods Till payments are sent directly to the hotel&apos;s published number and verified manually by the hotel, or settled via cash/card on arrival.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">4. Cancellations &amp; Changes</h3>
                <p>
                  You may cancel an order directly from Your Orders while its status remains <strong>Received</strong>. Once a kitchen marks an order as Preparing, changes or cancellations are handled directly with the hotel through the in-order chat drawer.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">5. Wines &amp; Spirits (18+ Only)</h3>
                <p>
                  Alcoholic beverages are strictly restricted to adults aged 18 years and older under the Alcoholic Drinks Control Act of Kenya. Riders and pickup counters may require valid national ID before handing over restricted items.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">6. Reviews &amp; Conduct</h3>
                <p>
                  Only customers with completed orders may submit verified dining reviews. Abuse, harassment, or fraudulent payment references submitted in chat, reviews, or support tickets may lead to account suspension.
                </p>
              </section>
            </div>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#171614]">
                Privacy Policy
              </h2>
              <p className="mt-1 text-xs text-[#807A71]">Effective date: December 2026</p>
            </div>

            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">1. Information We Collect</h3>
                <p>
                  We collect only the details needed to deliver your orders: account display name, verified email address, Kenyan phone number, saved delivery addresses and optional drop-off notes, GPS coordinates when you explicitly tap &ldquo;Use GPS&rdquo;, order contents and totals, optional M-Pesa confirmation codes, in-order chat messages, verified reviews, and support requests.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">2. How Information Is Shared</h3>
                <p>
                  Cravio does not sell or rent personal information to advertisers or brokers. Order details, phone numbers, delivery addresses, and order chat messages are strictly isolated and shared only with: (a) your own account, (b) the specific partner hotel fulfilling that order, and (c) the single verified Cravio System Admin for safety and support resolution.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">3. Public Information</h3>
                <p>
                  Verified dining reviews (reviewer display name, ratings, dish names, and comment) are publicly visible to diners. Hotel managers can only view reviews for their own assigned restaurant.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">4. Local Device Storage</h3>
                <p>
                  Your shopping bag, favorite dish cache, and offline app shell are stored locally in your browser so Cravio loads quickly around Nyeri even on intermittent mobile networks.
                </p>
              </section>
            </div>
          </>
        )}

        {tab === 'dpa' && (
          <>
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#171614]">
                Kenya Data Protection Notice
              </h2>
              <p className="mt-1 text-xs text-[#807A71]">
                Prepared in alignment with the Data Protection Act, 2019 (Laws of Kenya)
              </p>
            </div>

            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">1. Lawful Basis &amp; Purpose Limitation</h3>
                <p>
                  We process personal data solely to perform food ordering and delivery contracts you request, maintain account security through email verification, verify manual payments, provide customer support, and meet tax and recordkeeping requirements in Kenya.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">2. Technical Safeguards</h3>
                <p>
                  Database access rules enforce default-deny protection, owner-only access to profiles and addresses, strict order-scoped chat threads, hotel-scoped manager dashboards, and single verified System Admin governance.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">3. Your Rights as a Data Subject</h3>
                <p>
                  Under Kenya&apos;s Data Protection Act, 2019, you have the right to be informed how your data is used, access your stored profile and order receipts, correct inaccurate details, delete saved addresses and reviews, or request erasure of your account data via the Help Center.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#171614]">4. Retention</h3>
                <p>
                  Active profiles and saved addresses remain stored until you edit or remove them. Historical order receipts are preserved for dispute resolution and accounting integrity even if a partner hotel is deactivated or removed.
                </p>
              </section>
            </div>
          </>
        )}

        <div className="pt-5 border-t border-[#E5E1D8] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#5C5852]">
            Questions about a policy, receipt, or data request?
          </p>
          <button
            type="button"
            onClick={() => onNavigate('help')}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg border border-[#2D4F3C]/30 bg-[#F4F7F5] text-xs font-medium text-[#2D4F3C] hover:bg-[#EAF0EC] transition-colors"
          >
            <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Help Center</span>
          </button>
        </div>
      </article>
    </section>
  );
}
