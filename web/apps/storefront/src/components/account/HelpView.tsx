'use client';

import { type HelpRequest, type OrderSummary } from '@afrotransact/api-client';
import { useFormatters } from '@afrotransact/i18n/react';
import {
  buttonClassName,
  EmptyState,
  FlatPage,
  Message,
  Package,
  Row,
  RowList,
  Section,
  Skeleton,
  StatusText,
  type StatusTone,
  TextLinkButton,
  textLinkClassName
} from '@afrotransact/ui';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { type MessageKey, useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { shopperQueries } from '@/lib/api/queries';

import { AccountHeader } from './AccountHeader';
import help from './HelpRequests.module.css';

function requestTone(status: HelpRequest['status']): StatusTone {
  return status === 'RESOLVED' ? 'positive' : status === 'CLOSED' || status === 'WITHDRAWN' ? 'neutral' : 'info';
}

function RequestRow({ r }: { r: HelpRequest }) {
  const fmt = useFormatters();
  const t = useT();
  const [open, setOpen] = useState(false);
  const detailId = `hr-${r.id}`;
  const tone = requestTone(r.status);
  return (
    <Row
      testId="help-request"
      title={
        <span className={help.titleGroup}>
          <span>{t(`hr.type.${r.type}` as MessageKey)}</span>
          <StatusText tone={tone}>{t(`hr.status.${r.status}` as MessageKey)}</StatusText>
        </span>
      }
      detail={
        <>
          <span className={help.line}>
            {r.reference} · {t('hr.meta', { order: r.orderNumber, date: fmt.date(r.createdAt, 'dayMonthShort') })}
          </span>
          <span className={help.line}>{t(`hr.next.${r.status}` as MessageKey)}</span>
          {r.resolution && (
            <span className={help.resolution}>
              <strong>
                {r.resolution.outcome === 'REFUNDED' && r.resolution.refundMinor !== null
                  ? t('hr.outcome.REFUNDED', { amount: fmt.money(r.resolution.refundMinor, r.currency) })
                  : t(`hr.outcome.${r.resolution.outcome}` as MessageKey)}
              </strong>
              {r.resolution.note && <span className={help.note}>{r.resolution.note}</span>}
              {r.resolution.outcome === 'REFUNDED' && <span>{t('hr.refundNote')}</span>}
            </span>
          )}
          {open && (
            <span id={detailId} className={help.resolution}>
              <strong>{t('hr.yourWords')}</strong>
              <span className={help.description}>{r.description}</span>
              <span>{t('hr.photos', { n: r.evidenceCount })}</span>
            </span>
          )}
        </>
      }
      actions={
        <TextLinkButton onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={detailId}>
          {open ? t('hr.hide') : t('hr.details')}
        </TextLinkButton>
      }
    />
  );
}

function summarizeOrderItems(order: OrderSummary, moreLabel: (count: number) => string): { summary: string; thumbUrl: string | null } {
  const lines = order.shipments.flatMap((s) => s.lines ?? []);
  const thumbUrl = lines.find((l) => Boolean(l.imageUrl))?.imageUrl ?? null;
  if (lines.length === 0) {
    return { summary: order.shipments.map((s) => s.items).filter(Boolean).join(' · '), thumbUrl: null };
  }
  const shown = lines.slice(0, 2).map((l) => (l.quantity > 1 ? `${l.title} ×${l.quantity}` : l.title));
  const extra = lines.length - shown.length;
  return {
    summary: extra > 0 ? `${shown.join(', ')} ${moreLabel(extra)}` : shown.join(', '),
    thumbUrl
  };
}

function latestDeliveredAt(order: OrderSummary): string | null {
  const dates = order.shipments.map((s) => s.deliveredAt).filter((d): d is string => Boolean(d));
  if (dates.length === 0) return null;
  return dates.sort().at(-1) ?? null;
}

/** Get help with an order: the customer's requests with their status in plain words, and the orders to ask about. */
export function HelpView() {
  const t = useT();
  const fmt = useFormatters();
  const api = browserApi();
  const [query, setQuery] = useState('');
  const requests = useInfiniteQuery(shopperQueries.helpRequests(api));
  const orders = useQuery(shopperQueries.orders(api));
  const delivered = useMemo(() => (orders.data?.items ?? []).filter((o) => o.shipments.some((s) => s.deliveredAt)), [orders.data]);
  const items = useMemo(() => requests.data?.pages.flatMap((page) => page.items) ?? [], [requests.data]);

  const requestByOrder = useMemo(() => {
    const map = new Map<string, HelpRequest>();
    for (const r of items) {
      if (!map.has(r.orderNumber)) map.set(r.orderNumber, r);
    }
    return map;
  }, [items]);

  const filteredDelivered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return delivered;
    return delivered.filter((o) => {
      if (o.orderNumber.toLowerCase().includes(q)) return true;
      return o.shipments.some(
        (s) =>
          (s.sellerName && s.sellerName.toLowerCase().includes(q)) ||
          (s.lines ?? []).some((l) => l.title.toLowerCase().includes(q))
      );
    });
  }, [delivered, query]);

  return (
    <FlatPage>
      <AccountHeader title={t('hr.title')} lead={t('hr.intro')} />
      <Message tone="muted">
        <span className={help.policyBanner}>
          <span>{t('hr.policy')}</span>{' '}
          <Link href="/legal/returns" className={textLinkClassName}>
            {t('hr.policyLink')}
          </Link>
        </span>
      </Message>

      <Section title={t('hr.yours')} id="hr-yours">
        {requests.isPending && <Skeleton height={96} />}
        {requests.isError && (
          <Message tone="error">
            {t('acct.loadError')} <TextLinkButton onClick={() => void requests.refetch()}>{t('acct.retry')}</TextLinkButton>
          </Message>
        )}
        {requests.isSuccess && items.length === 0 && <EmptyState>{t('hr.empty')}</EmptyState>}
        {items.length > 0 && (
          <RowList label={t('hr.yours')}>
            {items.map((r) => (
              <RequestRow key={r.id} r={r} />
            ))}
          </RowList>
        )}
        {requests.hasNextPage && (
          <div>
            <TextLinkButton onClick={() => void requests.fetchNextPage()} disabled={requests.isFetchingNextPage}>
              {requests.isFetchingNextPage ? t('common.loading') : t('hr.loadMore')}
            </TextLinkButton>
          </div>
        )}
      </Section>

      <Section title={t('hr.chooseOrder')} id="hr-orders">
        {orders.isPending && <Skeleton height={80} />}
        {orders.isSuccess && delivered.length === 0 && <EmptyState>{t('hr.noOrders')}</EmptyState>}
        {delivered.length > 1 && (
          <div className={help.searchRow}>
            <input
              type="search"
              className={help.searchInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('hr.searchPlaceholder')}
              aria-label={t('hr.searchPlaceholder')}
            />
          </div>
        )}
        {delivered.length > 0 && filteredDelivered.length === 0 && <EmptyState>{t('hr.searchNoMatch')}</EmptyState>}
        {filteredDelivered.length > 0 && (
          <RowList>
            {filteredDelivered.map((o) => {
              const { summary, thumbUrl } = summarizeOrderItems(o, (count) => t('hr.moreItems', { count }));
              const deliveredAt = latestDeliveredAt(o);
              const existing = requestByOrder.get(o.orderNumber);
              return (
                <Row
                  key={o.orderNumber}
                  testId="help-order-row"
                  title={
                    <span className={help.titleGroup}>
                      <span>{t('ord.number', { number: o.orderNumber })}</span>
                      {deliveredAt && <StatusText tone="positive">{t('hr.deliveredOn', { date: fmt.date(deliveredAt, 'dayMonthShort') })}</StatusText>}
                      {existing && (
                        <StatusText tone={requestTone(existing.status)}>
                          {t('hr.existingRequest', { status: t(`hr.status.${existing.status}` as MessageKey) })}
                        </StatusText>
                      )}
                    </span>
                  }
                  detail={
                    <div className={help.orderDetailWrap}>
                      <span className={help.orderThumb} aria-hidden>
                        {thumbUrl ? <img src={thumbUrl} alt="" /> : <Package size={22} />}
                      </span>
                      <div className={help.orderMetaWrap}>
                        {summary && <span className={help.orderItems}>{summary}</span>}
                        <span className={help.orderSubMeta}>
                          {t('hr.placedMeta', {
                            date: o.placedAt ? fmt.date(o.placedAt, 'dayMonthShort') : '',
                            total: fmt.money(o.totalMinor, o.currency)
                          })}
                        </span>
                      </div>
                    </div>
                  }
                  actions={
                    <div className={help.orderActions}>
                      <Link
                        href={`/account/help/new?order=${encodeURIComponent(o.orderNumber)}`}
                        className={buttonClassName({ variant: 'neutral', size: 'sm' })}
                      >
                        {t('hr.getHelp')}
                        <span className={help.srOnly}> {t('ord.number', { number: o.orderNumber })}</span>
                      </Link>
                      <Link href={`/orders/${encodeURIComponent(o.orderNumber)}`} className={textLinkClassName}>
                        {t('hr.viewOrder')}
                      </Link>
                    </div>
                  }
                />
              );
            })}
          </RowList>
        )}
      </Section>
    </FlatPage>
  );
}
