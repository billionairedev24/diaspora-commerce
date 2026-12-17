'use client';

import {
  cartKeys,
  type DeliveryCoverageArea,
  type HelpArticle,
  isApiError,
  preorderKeys,
  productKeys,
  searchKeys,
  serviceKeys,
  siteKeys,
  ZipSchema
} from '@afrotransact/api-client';
import { LegalBlocks, parseLegalMarkdown } from '@afrotransact/content';
import { Badge, Button, buttonClassName, CheckCircle, Clock, MapPin, Package, Skeleton, Storefront, Truck } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';

import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { siteQueries } from '@/lib/api/queries';

import helpStyles from './Help.module.css';
import styles from './ShippingDelivery.module.css';

function areaLabel(area: DeliveryCoverageArea, radiusLabel: (miles: number) => string, stateLabel: (state: string, miles: number) => string) {
  if (area.kind === 'STATE') return stateLabel(area.state ?? area.name, Math.round(area.radiusMiles));
  return radiusLabel(Math.round(area.radiusMiles));
}

export function ShippingDeliveryView({ article }: { article: HelpArticle }) {
  const t = useT();
  const api = browserApi();
  const qc = useQueryClient();
  const coverage = useQuery(siteQueries.deliveryCoverage(api));
  const [zipInput, setZipInput] = useState('');
  const [zipError, setZipError] = useState<string | null>(null);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null);
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const checkZip = useMutation({
    mutationFn: (zip: string) => api.setDeliveryLocation({ zip }),
    onSuccess: async (loc) => {
      setZipError(null);
      setNotifyMsg(null);
      setNotifyError(null);
      qc.setQueryData(siteKeys.deliveryLocation(), loc);
      await Promise.all([siteKeys.deliveryCoverage(), siteKeys.home(), searchKeys.all, productKeys.all, cartKeys.all, preorderKeys.all, serviceKeys.all].map((queryKey) => qc.invalidateQueries({ queryKey })));
    },
    onError: (e: unknown) => {
      setZipError(isApiError(e) ? (e.fieldErrors.zip ?? e.message) : t('ship.zipError'));
    }
  });

  const requestCoverage = useMutation({
    mutationFn: (email: string) => api.notifyWhenAvailable({ email, source: 'shipping-help' }),
    onSuccess: () => {
      setNotifyError(null);
      setNotifyMsg(t('ship.notifyDone'));
      setNotifyEmail('');
    },
    onError: (e: unknown) => {
      setNotifyError(isApiError(e) ? (e.fieldErrors.email ?? e.message) : t('ship.notifyError'));
    }
  });

  const onCheckZip = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = zipInput.trim();
    const parsed = ZipSchema.safeParse(cleaned);
    if (!parsed.success) {
      setZipError(parsed.error.issues[0]?.message ?? t('ship.zipInvalid'));
      return;
    }
    checkZip.mutate(parsed.data);
  };

  const onRequestNotify = (e: FormEvent) => {
    e.preventDefault();
    const email = notifyEmail.trim();
    if (!email || !email.includes('@')) {
      setNotifyError(t('ship.notifyError'));
      return;
    }
    requestCoverage.mutate(email);
  };

  const loc = coverage.data?.location;
  const areas = coverage.data?.areas ?? [];
  const pickupPoints = (coverage.data?.pickupPoints ?? []).filter((pt) => pt.kind !== 'SELLER');
  const carrierShippingEnabled = coverage.data?.carrierShippingEnabled ?? false;
  const carriers = coverage.data?.carrierNames?.length ? coverage.data.carrierNames.join(', ') : t('ship.carrierFallback');
  const placeName = loc ? [loc.city, loc.state].filter(Boolean).join(', ') || loc.label : '';
  const visibleSections = article.sections.filter((s) => carrierShippingEnabled || !/carrier/i.test(s.heading));

  return (
    <article className={styles.page} aria-labelledby="ship-title">
      <nav className={helpStyles.crumb} aria-label={t('help.crumbAria')}>
        <Link href="/help">{t('help.hubCrumb')}</Link>
        <span aria-hidden>›</span>
        <span aria-current="page">{article.title}</span>
      </nav>

      <header className={styles.header}>
        <h1 id="ship-title" className={styles.title}>
          {article.title}
        </h1>
        <p className={styles.lead}>{carrierShippingEnabled ? t('ship.lead') : t('ship.leadLocalOnly')}</p>
      </header>

      <section className={styles.checker} aria-labelledby="ship-checker-title" data-testid="shipping-checker">
        <div className={styles.checkerTop}>
          <div className={styles.checkerHeading}>
            <h2 id="ship-checker-title" className={styles.sectionTitle}>
              {t('ship.checkerTitle')}
            </h2>
            <p className={styles.muted}>{t('ship.checkerSub')}</p>
          </div>
          <form onSubmit={onCheckZip} className={styles.zipForm} noValidate>
            <label htmlFor="ship-zip-input" className="at-visually-hidden">
              {t('ship.zipLabel')}
            </label>
            <input
              id="ship-zip-input"
              className={styles.zipInput}
              inputMode="numeric"
              maxLength={5}
              value={zipInput}
              onChange={(e) => {
                setZipInput(e.target.value.replace(/\D/g, ''));
                setZipError(null);
              }}
              placeholder={loc?.zip || '78701'}
              aria-label={t('ship.zipLabel')}
            />
            <Button type="submit" size="sm" variant="primary" loading={checkZip.isPending}>
              {t('ship.zipBtn')}
            </Button>
          </form>
        </div>

        {zipError ? (
          <p className={styles.errorMsg} role="alert">
            {zipError}
          </p>
        ) : null}

        {coverage.isPending ? (
          <Skeleton height={76} />
        ) : loc ? (
          <div
            className={`${styles.statusCard} ${loc.serviceable ? styles.statusServed : ''}`}
            role="status"
            data-testid="shipping-status"
          >
            <div className={styles.statusRow}>
              {loc.serviceable ? (
                <CheckCircle size={22} weight="fill" aria-hidden className={styles.statusIconServed} />
              ) : (
                <Package size={22} aria-hidden className={styles.statusIconCarrier} />
              )}
              <div>
                <p className={styles.statusTitle}>
                  {loc.serviceable
                    ? t('ship.statusServedTitle', { place: placeName || loc.zip, zip: loc.zip })
                    : carrierShippingEnabled
                      ? t('ship.statusCarrierTitle', { place: placeName || loc.zip, zip: loc.zip })
                      : t('ship.statusOutsideTitle', { place: placeName || loc.zip, zip: loc.zip })}
                </p>
                <p className={styles.muted}>
                  {loc.serviceable
                    ? carrierShippingEnabled
                      ? t('ship.statusServedBody', { carriers })
                      : t('ship.statusServedLocalBody')
                    : carrierShippingEnabled
                      ? t('ship.statusCarrierBody', { place: placeName || loc.zip, carriers })
                      : t('ship.statusOutsideBody', { place: placeName || loc.zip })}
                </p>
              </div>
            </div>

            {!loc.serviceable ? (
              <form onSubmit={onRequestNotify} className={styles.notifyForm} noValidate>
                <input
                  type="email"
                  className={styles.emailInput}
                  value={notifyEmail}
                  onChange={(e) => {
                    setNotifyEmail(e.target.value);
                    setNotifyError(null);
                    setNotifyMsg(null);
                  }}
                  placeholder={t('ship.notifyPlaceholder')}
                  aria-label={t('ship.notifyPlaceholder')}
                />
                <Button type="submit" size="sm" variant="neutral" loading={requestCoverage.isPending}>
                  {t('ship.notifyBtn')}
                </Button>
                {notifyMsg ? <span className={styles.muted}>{notifyMsg}</span> : null}
                {notifyError ? <span className={styles.errorMsg}>{notifyError}</span> : null}
              </form>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="ship-methods-title">
        <h2 id="ship-methods-title" className="at-visually-hidden">
          {t('ship.methodsAria')}
        </h2>
        <div className={`${styles.methodsGrid} ${carrierShippingEnabled ? '' : styles.methodsGridTwo}`}>
          <div className={styles.methodCard}>
            <div className={styles.methodHead}>
              <span className={styles.methodIconWrap}>
                <Truck size={22} aria-hidden />
              </span>
              <Badge tone="success">{t('ship.methodDriverBadge')}</Badge>
            </div>
            <h3 className={styles.methodTitle}>{t('ship.methodDriverTitle')}</h3>
            <ul className={styles.methodList}>
              <li>{t('ship.methodDriverPoint1')}</li>
              <li>{t('ship.methodDriverPoint2')}</li>
              <li>{t('ship.methodDriverPoint3')}</li>
            </ul>
          </div>

          {carrierShippingEnabled ? (
            <div className={styles.methodCard}>
              <div className={styles.methodHead}>
                <span className={styles.methodIconWrap}>
                  <Package size={22} aria-hidden />
                </span>
                <Badge tone="brand">{t('ship.methodCarrierBadge')}</Badge>
              </div>
              <h3 className={styles.methodTitle}>{t('ship.methodCarrierTitle')}</h3>
              <ul className={styles.methodList}>
                <li>{t('ship.methodCarrierPoint1', { carriers })}</li>
                <li>{t('ship.methodCarrierPoint2')}</li>
                <li>{t('ship.methodCarrierPoint3')}</li>
              </ul>
            </div>
          ) : null}

          <div className={styles.methodCard}>
            <div className={styles.methodHead}>
              <span className={styles.methodIconWrap}>
                <Storefront size={22} aria-hidden />
              </span>
              <Badge tone="neutral">{t('ship.methodPickupBadge')}</Badge>
            </div>
            <h3 className={styles.methodTitle}>{t('ship.methodPickupTitle')}</h3>
            <ul className={styles.methodList}>
              <li>{t('ship.methodPickupPoint1')}</li>
              <li>{t('ship.methodPickupPoint2')}</li>
              <li>{t('ship.methodPickupPoint3')}</li>
            </ul>
          </div>
        </div>
      </section>

      <section className={styles.coverageSection} aria-labelledby="ship-areas-title" data-testid="shipping-active-areas">
        <div>
          <h2 id="ship-areas-title" className={styles.sectionTitle}>
            {t('ship.areasTitle')}
          </h2>
          <p className={styles.muted}>{t('ship.areasSub')}</p>
        </div>

        {coverage.isPending ? (
          <Skeleton height={44} />
        ) : areas.length > 0 ? (
          <ul className={styles.areaList}>
            {areas.map((a) => (
              <li key={`${a.kind}-${a.name}`} className={styles.areaPill}>
                <MapPin size={16} aria-hidden />
                <strong>{a.kind === 'STATE' ? (a.state ?? a.name) : a.name}</strong>
                <span className={styles.areaMeta}>
                  {areaLabel(
                    a,
                    (miles) => t('ship.areaRadius', { miles }),
                    (_state, miles) => t('ship.areaStateRadius', { miles })
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>{t('ship.areasFallback')}</p>
        )}

        {pickupPoints.length > 0 ? (
          <>
            <h3 className={styles.policyHeading}>{t('ship.pickupHubsTitle')}</h3>
            <ul className={styles.pickupGrid}>
              {pickupPoints.map((pt) => (
                <li key={pt.id} className={styles.pickupCard}>
                  <span className={styles.pickupKind}>{pt.kind === 'LOCKER' ? t('ship.kindLocker') : t('ship.kindCounter')}</span>
                  <p className={styles.pickupName}>{pt.name}</p>
                  <p className={styles.muted}>{pt.address}</p>
                  {pt.readyHours > 0 ? (
                    <p className={styles.areaMeta}>
                      <Clock size={12} aria-hidden style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {t('ship.readyHours', { hours: pt.readyHours })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      {visibleSections.length > 0 ? (
        <section className={styles.policies} aria-label={t('ship.policiesAria')}>
          {visibleSections.map((s, i) => (
            <section key={`${i}-${s.heading}`} className={styles.policyCard}>
              <h2 className={styles.policyHeading}>{s.heading}</h2>
              <LegalBlocks blocks={parseLegalMarkdown(s.body).intro} className={styles.policyBody} />
            </section>
          ))}
        </section>
      ) : null}

      <div className={styles.actionsRow}>
        <Link href="/orders" className={buttonClassName({ variant: 'primary', size: 'sm' })}>
          {t('ship.ctaOrders')}
        </Link>
        <Link href="/legal/returns" className={buttonClassName({ variant: 'neutral', size: 'sm' })}>
          {t('ship.ctaReturns')}
        </Link>
        <Link href="/account/help" className={buttonClassName({ variant: 'neutral', size: 'sm' })}>
          {t('ship.ctaHelp')}
        </Link>
      </div>
    </article>
  );
}
