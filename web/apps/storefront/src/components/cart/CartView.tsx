'use client';

import { type CartLine, type CartPackage, deliveryWindowNeedsPlace, hasDeliveryWindow, preorderFallback, type ProductSummary, SearchQuerySchema, siteQueries } from '@afrotransact/api-client';
import { useFormatters } from '@afrotransact/i18n/react';
import { Button, buttonClassName, CheckCircle, FulfilmentBadge, ImagePlaceholder, QuantityStepper, Skeleton, Stars } from '@afrotransact/ui';
import { useQueries, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { ArrangedShipmentDialog } from '@/components/checkout/ArrangedShipmentPanel';
import { TaxZipEstimate } from '@/components/checkout/TaxZipEstimate';
import { CartMembershipUpsell } from '@/components/membership/MembershipUpsell';
import { CartPreorderHeader, CartPreorderSummary, CartShipsNowHeader, FulfilmentChoice, RunNote } from '@/components/preorder/CartPreorder';
import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { searchQueries } from '@/lib/api/queries';
import { pickRelated,RELATED_SHOWN } from '@/lib/cart/related';
import { useCart, useCartMutation } from '@/lib/cart/useCart';
import { useFeatures } from '@/lib/features/FeaturesProvider';
import { productHref, searchHref } from '@/lib/links-search';
import { usePreorderResolution } from '@/lib/preorder/usePreorder';
import { railItems, readViewed } from '@/lib/recent/recentlyViewed';
import { recommendable } from '@/lib/seo/eligibility';

import styles from './Cart.module.css';

function Line({ line, pkg }: { line: CartLine; pkg: CartPackage }) {
  const fmt = useFormatters();
  const t = useT();
  const m = useCartMutation();
  const { deliveryQuotes } = useFeatures();
  const [arrangedOpen, setArrangedOpen] = useState(false);
  const low = line.stockStatus === 'LOW_STOCK';
  const out = line.stockStatus === 'OUT_OF_STOCK';
  return (
    <li className={styles.line} data-testid="cart-line">
      <input type="checkbox" className={styles.select} checked={line.selected} onChange={(e) => m.mutate({ kind: 'select', lineId: line.lineId, selected: e.target.checked })} aria-label={`${t('cart.include')}: ${line.title}`} />
      <Link href={productHref(line.atin)} className={styles.thumb} tabIndex={-1} aria-hidden>
        <ImagePlaceholder src={line.imageUrl} alt="" />
      </Link>
      <div className={styles.lineBody}>
        <Link href={productHref(line.atin)} className={styles.lineTitle}>
          {line.title}
        </Link>
        <span className={`${styles.stock} ${low || out ? styles.lowStock : styles.inStock}`}>
          {out ? t('cart.unavailableLine') : low ? t('cart.onlyLeft', { n: line.availableQty }) : t('cart.inStock')}
        </span>
        <FulfilmentBadge fulfilment={pkg.fulfilment} shipsFrom={pkg.seller.city} localDeliveryLabel={(city) => (city ? t('ld.badge', { city }) : t('ld.badgeNoCity'))} />
        <span className={styles.small}>
          {t('cart.soldBy')} <span style={{ color: 'var(--at-color-link)' }}>{pkg.seller.name}</span> · {line.unit}
        </span>
        {hasDeliveryWindow(pkg.delivery) && line.deliverable !== false && (
          <span className={styles.eta}>
            {pkg.delivery.prefix} <strong>{pkg.delivery.label}</strong>
          </span>
        )}
        {line.deliverable === false && (
          <p className={styles.lineUndeliverable} role="alert" data-testid="cart-line-undeliverable">
            {line.deliveryIssue || t('cart.undeliverableLine')}
          </p>
        )}
        <div className={styles.actions}>
          <QuantityStepper
            value={line.quantity}
            max={line.maxQuantity}
            busy={m.isPending}
            itemLabel={line.title}
            onChange={(q) => m.mutate({ kind: 'quantity', lineId: line.lineId, quantity: q, title: line.title })}
            onRemove={() => m.mutate({ kind: 'remove', lineId: line.lineId, title: line.title })}
          />
          <span className="sep" aria-hidden>
            |
          </span>
          <button type="button" className="link-button" onClick={() => m.mutate({ kind: 'remove', lineId: line.lineId, title: line.title })}>
            {t('cart.delete')}
          </button>
          <span className="sep" aria-hidden>
            |
          </span>
          <button type="button" className="link-button" onClick={() => m.mutate({ kind: 'save', lineId: line.lineId, title: line.title })}>
            {t('cart.saveForLater')}
          </button>
          <span className="sep" aria-hidden>
            |
          </span>
          <Link href={searchHref({ department: line.department })}>{t('cart.compare')}</Link>
          {line.deliverable === false && deliveryQuotes && (
            <>
              <span className="sep" aria-hidden>
                |
              </span>
              <button
                type="button"
                className="link-button"
                aria-haspopup="dialog"
                aria-expanded={arrangedOpen}
                onClick={() => setArrangedOpen(true)}
                data-testid="cart-line-request-arranged"
              >
                {t('pdp.requestArranged')}
              </button>
            </>
          )}
        </div>
        {line.deliverable === false && deliveryQuotes && (
          <ArrangedShipmentDialog open={arrangedOpen} onOpenChange={setArrangedOpen} lines={[{ variantAtin: line.lineId, quantity: line.quantity }]} />
        )}
      </div>
      <div className={styles.linePrice}>
        <strong className={styles.linePriceMain}>{fmt.money(line.lineTotalMinor)}</strong>
        {line.quantity > 1 && <div className={styles.each}>{t('cart.each', { price: fmt.money(line.priceMinor) })}</div>}
      </div>
    </li>
  );
}

/** The pre-order package (S273): dark group header with the delivery day and countdown, its lines, door/pickup. */
function PreorderPackage({ pkg }: { pkg: CartPackage & { preorder: NonNullable<CartPackage['preorder']> } }) {
  const m = useCartMutation();
  const block = pkg.preorder;
  return (
    <section aria-labelledby={`pkg-${pkg.packageId}`} data-testid="cart-preorder-package">
      <CartPreorderHeader block={block} id={`pkg-${pkg.packageId}`} />
      <RunNote block={block} />
      <div className={styles.preorderLines}>
        <ul className={styles.lines}>
          {pkg.lines.map((l) => (
            <Line key={l.lineId} line={l} pkg={pkg} />
          ))}
        </ul>
        {block.stage === 'OPEN' && (
          <FulfilmentChoice block={block} busy={m.isPending} onChange={(fulfilment) => m.mutate({ kind: 'preorderFulfilment', windowId: block.windowId, fulfilment })} />
        )}
      </div>
    </section>
  );
}

function Package({ pkg, n, total }: { pkg: CartPackage; n: number; total: number }) {
  const fmt = useFormatters();
  const t = useT();
  const hasDeliverable = pkg.lines.some((l) => l.deliverable !== false);
  return (
    <section className={styles.package} aria-labelledby={`pkg-${pkg.packageId}`} data-testid="cart-package">
      <div className={styles.packageHead}>
        {/* A date only from a real window (seller handling, ship-from, the shopper's place); otherwise the method alone. */}
        <h2 id={`pkg-${pkg.packageId}`} className={styles.packageTitle} data-testid="cart-package-title">
          {hasDeliverable && hasDeliveryWindow(pkg.delivery) ? t('cart.arrives', { eta: pkg.delivery.label }) : t('cart.deliveryTitle')}
        </h2>
        {hasDeliverable && deliveryWindowNeedsPlace(pkg.delivery) && (
          <span className={styles.packageMeta} data-testid="cart-package-date-note">
            {t('cart.deliveryDateAtCheckout')}
          </span>
        )}
        <span className={styles.packageMeta} data-testid="cart-package-meta">
          {total > 1 ? `${pkg.heading} · ${t('cart.package', { n, total })}` : pkg.heading}
        </span>
      </div>
      {hasDeliverable && (
        <ul className={styles.options} aria-label={t('cart.deliveryOptions')}>
          <li className={styles.optionsLabel}>{t('cart.deliveryOptions')}:</li>
          {pkg.deliveryOptions.map((o) => (
            <li key={o.key}>
              {o.eta ? `${o.label} — ${o.eta}` : o.label}
            </li>
          ))}
          <li>({t('cart.chooseAtCheckout')})</li>
        </ul>
      )}
      {hasDeliverable && pkg.fulfilment === 'AFROTRANSACT_DELIVERY' && (
        <p className={styles.nudge} data-testid="local-delivery-note">
          {t('ld.cartNote', { city: pkg.seller.city || pkg.shipsFrom })}
        </p>
      )}
      {hasDeliverable && pkg.freeShippingNudge && (
        <p className={styles.nudge}>
          <CheckCircle weight="fill" aria-hidden /> {t('cart.nudge', { amount: fmt.money(pkg.freeShippingNudge.remainingMinor), seller: pkg.seller.name })}
        </p>
      )}
      <ul className={styles.lines}>
        {pkg.lines.map((l) => (
          <Line key={l.lineId} line={l} pkg={pkg} />
        ))}
      </ul>
    </section>
  );
}

/** One flat row of a rail: real photo, name, rating (never "0 reviews"), price, add to cart. No box around the rail. */
function RailRow({ p }: { p: ProductSummary }) {
  const fmt = useFormatters();
  const t = useT();
  const m = useCartMutation();
  return (
    <li className={styles.rec} data-testid="cart-rec">
      <Link href={productHref(p.atin)} tabIndex={-1} aria-hidden>
        <ImagePlaceholder src={p.imageUrl} alt="" />
      </Link>
      <div className={styles.recBody}>
        <Link href={productHref(p.atin)} className={styles.recName}>
          {p.title}
        </Link>
        <Stars rating={p.rating} reviewCount={p.reviewCount} size={12} />
        <strong className={styles.recPrice}>{fmt.money(p.priceMinor)}</strong>
        <Button size="sm" onClick={() => m.mutate({ kind: 'add', offerId: p.offerId, quantity: 1, title: p.title })} aria-label={`${t('card.addToCart')}: ${p.title}`}>
          {t('card.addToCart')}
        </Button>
      </div>
    </li>
  );
}

/**
 * Cart rail, nothing but real data. With items: products from the same department(s) as the cart (search), in stock, real
 * photo, not already in the cart, never sponsored; the heading says only what is true ("More in X" / "You might also
 * like"). We have no co-purchase data, so we never claim what other customers bought. Empty cart: nothing, except the
 * browser's own recently viewed products. Renders nothing when there is nothing real to show.
 */
function Recommendations({ departments, exclude, cartSellers }: { departments: string[]; exclude: Set<string>; cartSellers: Set<string> }) {
  const t = useT();
  const api = browserApi();
  const results = useQueries({
    queries: departments.map((department) => searchQueries.related(api, SearchQuerySchema.parse({ department, sort: 'rating', size: 24 })))
  });
  const items = pickRelated({ pools: results.map((r) => r.data?.hits ?? []), exclude, cartSellers });
  if (!items.length) return null;
  return (
    <section className={styles.recs} aria-labelledby="recs-title" data-testid="cart-recs">
      <strong id="recs-title">{departments.length === 1 ? t('cart.moreIn', { category: departments[0] ?? '' }) : t('cart.mightLike')}</strong>
      <ul className={styles.recList}>
        {items.map((p) => (
          <RailRow key={p.atin} p={p} />
        ))}
      </ul>
    </section>
  );
}

/** Empty cart only: the products this browser opened last (its own recently viewed list), in stock with a real photo. Nothing otherwise. */
function RecentlyViewedRail() {
  const t = useT();
  const [atins, setAtins] = useState<string[]>([]);
  useEffect(() => setAtins(readViewed()), []);
  const { data } = useQuery(siteQueries.recentlyViewed(browserApi(), atins));
  const items = railItems((data ?? []).filter((p) => recommendable(p))).slice(0, RELATED_SHOWN);
  if (!items.length) return null;
  return (
    <section className={styles.recs} aria-labelledby="recent-title" data-testid="cart-recently-viewed">
      <strong id="recent-title">{t('cart.recentlyViewed')}</strong>
      <ul className={styles.recList}>
        {items.map((p) => (
          <RailRow key={p.atin} p={p} />
        ))}
      </ul>
    </section>
  );
}

/** Cart: one package per seller with fulfilment info, stock-capped steppers, save for later, subtotal. */
export function CartView() {
  const fmt = useFormatters();
  const t = useT();
  const api = browserApi();
  const launched = useFeatures();
  const { data: siteConfig } = useQuery(siteQueries.config(api));
  const { data: location } = useQuery(siteQueries.deliveryLocation(api));
  const membershipOn = siteConfig?.membershipEnabled === true;
  const { data: cart, isPending, isError, refetch } = useCart();
  const { data: preorder } = usePreorderResolution();
  const m = useCartMutation();
  const [gift, setGift] = useState(false);
  const [arrangedOpen, setArrangedOpen] = useState(false);

  if (isPending) {
    return (
      <div className={styles.layout} aria-busy="true" aria-label={t('cart.loading')}>
        <div className={styles.card}>
          <Skeleton height={36} width={260} />
          <div style={{ display: 'grid', gap: 12, marginTop: 24 }}>
            <Skeleton height={120} />
            <Skeleton height={120} />
          </div>
        </div>
        <Skeleton height={160} />
      </div>
    );
  }
  if (isError || !cart) {
    return (
      <div className={styles.card} role="alert" style={{ marginTop: 20 }}>
        <p>{t('cart.error')}</p>
        <Button variant="neutral" size="sm" onClick={() => void refetch()}>
          {t('cart.retry')}
        </Button>
      </div>
    );
  }
  const lines = cart.packages.flatMap((p) => p.lines);
  const undeliverableLines = lines.filter((l) => l.deliverable === false);
  const selectedUndeliverable = lines.some((l) => l.selected && l.deliverable === false);
  const where = cart.destinationLabel || cart.destinationZip || location?.label || location?.zip || t('pdp.yourArea');
  const subtotal = t('cart.subtotal', { count: cart.selectedCount });
  return (
    <div className={styles.layout}>
      <div className={styles.col}>
        <div className={styles.card}>
          <div className={styles.head}>
            <div className={styles.headLeft}>
              <h1 className={styles.title}>{t('cart.title')}</h1>
              {lines.length > 0 && (
                <button type="button" className="link-button" style={{ fontSize: 'var(--at-text-sm)' }} onClick={() => m.mutate({ kind: 'selectAll', selected: !cart.allSelected })}>
                  {cart.allSelected ? t('cart.deselectAll') : t('cart.selectAll')}
                </button>
              )}
            </div>
            <span className={styles.priceHead}>{t('cart.price')}</span>
          </div>
          {lines.length === 0 ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>{t('cart.empty')}</h2>
              <p className={styles.muted}>{t('cart.emptyHint')}</p>
              <Link href="/s" className={buttonClassName({ size: 'sm' })}>
                {t('cart.continue')}
              </Link>
            </div>
          ) : (
            <>
              {undeliverableLines.length > 0 && (
                <div className={styles.undeliverableBanner} role="alert" data-testid="cart-undeliverable-banner">
                  <p className={styles.undeliverableBannerText}>
                    {launched.deliveryQuotes
                      ? t('cart.undeliverableBanner', { count: undeliverableLines.length, where })
                      : t('cart.undeliverableBannerNoQuotes', { count: undeliverableLines.length, where })}
                  </p>
                  {launched.deliveryQuotes && (
                    <div className={styles.undeliverableBannerActions}>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        aria-haspopup="dialog"
                        aria-expanded={arrangedOpen}
                        onClick={() => setArrangedOpen(true)}
                        data-testid="cart-request-arranged"
                      >
                        {t('pdp.requestArranged')}
                      </Button>
                    </div>
                  )}
                  {launched.deliveryQuotes && (
                    <ArrangedShipmentDialog
                      open={arrangedOpen}
                      onOpenChange={setArrangedOpen}
                      lines={undeliverableLines.map((l) => ({ variantAtin: l.lineId, quantity: l.quantity }))}
                    />
                  )}
                </div>
              )}
              {cart.packages.map((p, i) => {
                if (p.preorder) return <PreorderPackage key={p.packageId} pkg={{ ...p, preorder: p.preorder }} />;
                // With a pre-order in the cart, the other packages are grouped under "Ships now".
                const firstOther = cart.packages.some((x) => x.preorder) && cart.packages.findIndex((x) => !x.preorder) === i;
                return (
                  <div key={p.packageId}>
                    {firstOther && <CartShipsNowHeader metro={preorder?.metro} waitlist={preorderFallback(preorder) === 'WAITLIST'} />}
                    <Package pkg={p} n={i + 1} total={cart.packages.length} />
                  </div>
                );
              })}
              <p className={styles.subtotalRow}>
                {subtotal} <strong>{fmt.money(cart.subtotalMinor, cart.currency)}</strong>
              </p>
            </>
          )}
        </div>
        {cart.saved.length > 0 && (
          <section className={styles.card} aria-labelledby="saved-title">
            <h2 id="saved-title" className={styles.h2}>
              {t('cart.saved', { count: cart.saved.length })}
            </h2>
            <ul className={styles.savedGrid}>
              {cart.saved.map((s) => (
                <li key={s.savedId} className={styles.savedItem} data-testid="saved-item">
                  <ImagePlaceholder src={s.imageUrl} alt="" />
                  <Link href={productHref(s.atin)} className={styles.savedName}>
                    {s.title}
                  </Link>
                  <strong>{fmt.money(s.priceMinor)}</strong>
                  <Button variant="neutral" size="sm" disabled={!s.available} onClick={() => m.mutate({ kind: 'moveToCart', savedId: s.savedId, title: s.title })}>
                    {s.available ? t('cart.moveToCart') : t('card.unavailable')}
                  </Button>
                  <button type="button" className="link-button" style={{ fontSize: 'var(--at-text-xs)' }} onClick={() => m.mutate({ kind: 'removeSaved', savedId: s.savedId })}>
                    {t('cart.delete')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {/* Desktop: a sticky right column. Phones: the summary is a sticky bar at the bottom of the screen (Cart.module.css). */}
      <div className={styles.aside}>
        <aside className={styles.summary} aria-label={t('co.orderSummary')}>
          {/* The bar: subtotal and Proceed to checkout. On a phone it is the one thing stuck to the bottom of the screen; the rest
              (tax estimate, gift) sits in the page above it. */}
          <div className={styles.bar}>
            <span className={styles.barSubtotal}>
              {subtotal} <strong data-testid="cart-subtotal">{fmt.money(cart.subtotalMinor, cart.currency)}</strong>
            </span>
            <CartPreorderSummary cart={cart}>
              {({ locked, lockedLabel }) =>
                cart.selectedCount > 0 && !locked && !selectedUndeliverable ? (
                  <Link href="/checkout" className={buttonClassName({ block: true })}>
                    {t('cart.checkout')}
                  </Link>
                ) : (
                  <Button block disabled>
                    {locked ? lockedLabel : t('cart.checkout')}
                  </Button>
                )
              }
            </CartPreorderSummary>
            {selectedUndeliverable && (
              <p className={styles.checkoutBlockedNote} role="status" data-testid="cart-checkout-blocked">
                {t('cart.checkoutBlockedUndeliverable')}
              </p>
            )}
          </div>
          <div className={styles.details}>
            {cart.selectedCount > 0 && (
              <div className={styles.taxEstimate} data-testid="cart-tax-estimate">
                <strong>{t('co.tax')}</strong>
                <TaxZipEstimate
                  useSavedAddress
                  refreshKey={`${cart.selectedCount}:${cart.subtotalMinor}`}
                  onRemoveLine={(l) => m.mutate({ kind: 'remove', lineId: l.lineId, title: l.title })}
                />
              </div>
            )}
            {membershipOn && cart.selectedCount > 0 && <CartMembershipUpsell subtotalMinor={cart.subtotalMinor} selectedCount={cart.selectedCount} />}
            <label className={styles.gift}>
              <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} />
              {t('cart.gift')}
            </label>
          </div>
        </aside>
        {lines.length > 0 ? (
          <Recommendations
            departments={[...new Set(lines.map((l) => l.department).filter(Boolean))].slice(0, 3)}
            exclude={new Set([...lines.map((l) => l.atin), ...cart.saved.map((x) => x.atin)])}
            cartSellers={new Set(cart.packages.map((p) => p.seller.name))}
          />
        ) : (
          <RecentlyViewedRail />
        )}
      </div>
    </div>
  );
}
