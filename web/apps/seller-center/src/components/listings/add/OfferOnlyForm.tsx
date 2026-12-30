'use client';

import { type CatalogMatch, isApiError, matchingKeys, type OfferOnlyResult, sellerKeys, sellerQueries } from '@afrotransact/api-client';
import { Button, buttonClassName, FormActions, Message, Select, TextField, TextLinkButton } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRef, useState } from 'react';

import { FulfilmentTip } from '@/components/ui/FulfilmentTip';
import { Notice } from '@/components/ui/Notice';
import { PageHeader } from '@/components/ui/PageHeader';
import { problemMessage } from '@/components/ui/States';
import { type MessageKey, useT } from '@/i18n/t';
import { sellerApi } from '@/lib/api';
import { idempotencyKey } from '@/lib/format';
import { useSeller } from '@/lib/session';

import { asksCondition, chosenLocation, conditionsAllowed, defaultOfferFulfilment, emptyOffer, locationProblem, OFFER_FIELD, type OfferForm, offerProblemKey, offerProblems, optionsText, serverOfferField, toOfferInput } from './match-model';
import { type ReportKind,ReportPanel } from './ReportForms';

const HANDLING_DAYS = [1, 2, 3, 4, 5, 7, 10, 14, 21, 30];

interface Props {
  match: CatalogMatch;
  /** The variant being sold. */
  atin: string;
  onBack: () => void;
  onAnother: () => void;
}

/**
 * The offer-only form for a page that already exists: price, list price, quantity, condition (and a note when it is not new), shipping,
 * who ships it, handling time, where from and an SKU. There is no photo, title or attribute field: those belong to the page and are the same
 * for every seller. The form says so, and offers "Suggest a change", "This is the wrong product" and "This page is a duplicate". An offer waits
 * ("We are checking the tax details for this item.") until the seller's own tax decision for the item is resolved.
 */
export function OfferOnlyForm({ match, atin, onBack, onAnother }: Props) {
  const t = useT();
  const qc = useQueryClient();
  const { orgId, session } = useSeller();
  const api = sellerApi();
  const [f, setF] = useState<OfferForm>(emptyOffer);
  const [showAll, setShowAll] = useState(false);
  const [server, setServer] = useState<Record<string, string>>({});
  const [form, setForm] = useState('');
  const [fix, setFix] = useState<{ label: MessageKey; href: string } | null>(null);
  const [result, setResult] = useState<OfferOnlyResult | null>(null);
  const [report, setReport] = useState<ReportKind | null>(null);
  const key = useRef(idempotencyKey());
  const shipFrom = useQuery(sellerQueries.shipFrom(api, orgId));
  const locations = shipFrom.data ?? [];
  // Until the seller picks, a new offer follows the default location (S632); picking one stops the default following.
  const [fulfilmentChosen, setFulfilmentChosen] = useState(false);
  const [pickupAlso, setPickupAlso] = useState(true);
  const child = match.variants.find((v) => v.atin === atin);
  const options = optionsText(child?.options ?? match.variantOptions);
  // Condition is asked only where the category's listing rules allow used or renewed items; elsewhere it is not shown and the item is New.
  const askCondition = asksCondition(match);
  const conditions = conditionsAllowed(match);
  // The place shown selected is the place sent: the one chosen, else the seller's default (or only) location.
  const locationId = chosenLocation(f.shipFromId, locations);
  const fulfilmentDefault = defaultOfferFulfilment(locations, session.approved, locationId);
  const sent: OfferForm = { ...(askCondition ? f : { ...f, condition: 'NEW', note: '' }), shipFromId: locationId, fulfilment: fulfilmentChosen ? f.fulfilment : fulfilmentDefault };
  const delivers = sent.fulfilment === 'AFROTRANSACT_DELIVERY';
  const pickupToo = delivers ? pickupAlso : true;
  const setPickupToo = setPickupAlso;
  const patch = (p: Partial<OfferForm>) => {
    setF((prev) => ({ ...prev, ...p }));
    setServer({});
    setForm('');
    setFix(null);
  };
  const problems = offerProblems(sent);
  const shown = (id: string): string | undefined => {
    const k = problems[id];
    if (server[id]) return server[id];
    return showAll && k ? t(k) : undefined;
  };

  const send = useMutation({
    mutationFn: () => api.matching.createOffer(toOfferInput(atin, sent), key.current),
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: sellerKeys.listings(orgId) });
      void qc.invalidateQueries({ queryKey: matchingKeys.all });
    },
    onError: (e) => {
      key.current = idempotencyKey();
      const where = isApiError(e) ? locationProblem(e.code) : undefined;
      if (where) {
        // What is missing at the chosen location, next to the location field, with the place where it is fixed.
        setServer({ [OFFER_FIELD.shipFrom]: t(where.message) });
        setFix({ label: where.fix, href: where.href });
        return;
      }
      if (isApiError(e) && Object.keys(e.fieldErrors).length && e.code !== 'PAGE_CONTENT_LOCKED') {
        const mine: Record<string, string> = {};
        const other: string[] = [];
        for (const [field, message] of Object.entries(e.fieldErrors)) {
          const id = serverOfferField(field);
          if (id) mine[id] = message;
          else other.push(message);
        }
        setServer(mine);
        if (other.length) setForm(other.join(' '));
        return;
      }
      const known = isApiError(e) ? offerProblemKey(e.code) : undefined;
      setForm(known ? t(known) : problemMessage(e));
    }
  });

  const submit = () => {
    setShowAll(true);
    if (Object.keys(problems).length) {
      const first = Object.keys(problems)[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }
    send.mutate();
  };

  if (result) {
    const held = result.status === 'TAX_HELD';
    return (
      <>
        <PageHeader title={t('sc.match.offerOnly.title')} />
        <div className="flex max-w-3xl flex-col gap-4" data-testid="offer-result" data-status={result.status}>
          <Notice tone={held ? 'info' : 'success'} title={held ? t('sc.match.offer.held.title') : t('sc.match.offer.live.title')}>
            {held ? t('sc.match.offer.held.body') : t('sc.match.offer.live.body')}
          </Notice>
          <p className="m-0 text-sm"><strong>{match.title}</strong>{options ? ` · ${options}` : ''}</p>
          <FormActions>
            <Link href="/listings" className={buttonClassName({ variant: 'primary' })}>{t('sc.match.offer.listings')}</Link>
            <TextLinkButton onClick={onAnother}>{t('sc.match.offer.another')}</TextLinkButton>
          </FormActions>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('sc.match.offerOnly.title')} description={t('sc.match.offerOnly.lead')} />
      <div className="flex max-w-3xl flex-col gap-6" data-tour="offer-only">
        <div className="flex flex-wrap gap-4" data-testid="offer-page">
          {match.image?.url ? <img src={match.image.url} alt={match.title ?? ''} className="size-20 rounded-sm bg-surface-muted object-contain" /> : null}
          <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
            <strong>{match.title}</strong>
            {match.brand ? <span className="text-sm text-muted">{match.brand}</span> : null}
            {options ? <span className="text-sm">{options}</span> : null}
            <TextLinkButton className="self-start" onClick={onBack}>{t('sc.match.back')}</TextLinkButton>
          </div>
        </div>
        <p className="m-0 text-sm" data-testid="content-locked">{t('sc.match.contentLocked')}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <TextLinkButton aria-expanded={report === 'suggest'} onClick={() => setReport(report === 'suggest' ? null : 'suggest')}>{t('sc.match.suggestEdit')}</TextLinkButton>
          <TextLinkButton aria-expanded={report === 'wrong'} onClick={() => setReport(report === 'wrong' ? null : 'wrong')}>{t('sc.match.wrongProduct')}</TextLinkButton>
          <TextLinkButton aria-expanded={report === 'duplicate'} onClick={() => setReport(report === 'duplicate' ? null : 'duplicate')}>{t('sc.match.duplicate')}</TextLinkButton>
        </div>
        {report ? <ReportPanel kind={report} match={match} atin={atin} onClose={() => setReport(null)} /> : null}

        <form className="flex flex-col gap-4" noValidate aria-label={t('sc.match.offerOnly.title')} onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id={OFFER_FIELD.price} label={t('sc.pf.field.priceUsd')} inputMode="decimal" value={f.price} error={shown(OFFER_FIELD.price)} onChange={(e) => patch({ price: e.target.value })} />
            <TextField id={OFFER_FIELD.listPrice} label={t('sc.pf.field.compareAt')} help={t('sc.pf.compareAtHelp')} inputMode="decimal" value={f.listPrice} error={shown(OFFER_FIELD.listPrice)}
              onChange={(e) => patch({ listPrice: e.target.value })} />
            {askCondition ? (
              <Select id={OFFER_FIELD.condition} label={t('sc.pf.field.condition')} value={f.condition} error={shown(OFFER_FIELD.condition)}
                options={conditions.map((c) => ({ value: c, label: t(`sc.pf.condition.${c}` as MessageKey) }))} onChange={(e) => patch({ condition: e.currentTarget.value as OfferForm['condition'] })} />
            ) : null}
            {askCondition && f.condition !== 'NEW' ? (
              <TextField id={OFFER_FIELD.note} label={t('sc.match.offer.note')} help={t('sc.match.offer.noteHelp')} maxLength={200} value={f.note} error={shown(OFFER_FIELD.note)} onChange={(e) => patch({ note: e.target.value })} />
            ) : null}
          </div>

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" id={OFFER_FIELD.fulfilment}>
            <legend className="mb-1 p-0 text-sm font-semibold">{t('sc.match.offer.fulfilment')}</legend>
            <p className="m-0 text-xs text-muted">{t('sc.match.offer.fulfilmentBoth')}</p>
            <div className="flex items-start gap-2 text-sm">
              <input type="checkbox" id="of-fulfilment-AFROTRANSACT_DELIVERY" className="mt-1 shrink-0" checked={delivers} disabled={delivers && !pickupToo}
                onChange={(e) => { setFulfilmentChosen(true); patch({ fulfilment: e.target.checked ? 'AFROTRANSACT_DELIVERY' : 'SELLER' }); if (!e.target.checked) setPickupToo(true); }} />
              <span className="flex items-center">
                <label htmlFor="of-fulfilment-AFROTRANSACT_DELIVERY" className="cursor-pointer font-semibold">{t('sc.ff.choice.AFROTRANSACT_DELIVERY')}</label>
                <FulfilmentTip mode="fba" />
              </span>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <input type="checkbox" id="of-fulfilment-SELLER" className="mt-1 shrink-0" checked={pickupToo} disabled={!delivers}
                onChange={(e) => setPickupToo(e.target.checked)} />
              <span className="flex items-center">
                <label htmlFor="of-fulfilment-SELLER" className="cursor-pointer font-semibold">{t('sc.ff.choice.SELLER')}</label>
                <FulfilmentTip mode="pickup" />
              </span>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id={OFFER_FIELD.qty} label={t('sc.pf.field.qty')} inputMode="numeric" value={f.qty} error={shown(OFFER_FIELD.qty)} onChange={(e) => patch({ qty: e.target.value })} />
            {sent.fulfilment === 'SELLER' ? (
              <Select id={OFFER_FIELD.handling} label={t('sc.pf.field.handling')} help={t('sc.pf.handlingHelp')} value={f.handling} error={shown(OFFER_FIELD.handling)}
                options={HANDLING_DAYS.map((d) => ({ value: String(d), label: t('sc.pf.handlingDays', { count: d }) }))} onChange={(e) => patch({ handling: e.currentTarget.value })} />
            ) : null}
            <div className="flex flex-col gap-1">
              <Select id={OFFER_FIELD.shipFrom} label={t(sent.fulfilment === 'SELLER' ? 'sc.match.offer.location.pickup' : 'sc.match.offer.location.fba')} value={locationId} error={shown(OFFER_FIELD.shipFrom)}
                help={locations.length ? undefined : t('sc.pf.shipFromNone')} placeholder={locationId ? undefined : t('sc.match.offer.locationNone')}
                options={locations.map((a) => ({ value: a.id, label: `${a.label} · ${a.city}, ${a.state}` }))} onChange={(e) => patch({ shipFromId: e.currentTarget.value })} />
              {fix || (!locations.length && shown(OFFER_FIELD.shipFrom)) ? (
                <Link href={fix?.href ?? '/settings/locations'} className="text-sm" data-testid="location-fix">{t(fix?.label ?? 'sc.match.fix.locations')}</Link>
              ) : null}
            </div>
            <div className="flex flex-col gap-1" data-testid="catalog-code">
              <span className="text-sm font-semibold">{t('sc.match.offer.catalogCode')}</span>
              <output className="text-sm" aria-label={t('sc.match.offer.catalogCode')}>{atin}</output>
              <span className="text-xs text-muted">{t('sc.match.offer.catalogCodeHelp')}</span>
            </div>
          </div>

          {form ? <Message tone="error">{form}</Message> : null}
          <FormActions>
            <Button type="submit" variant="primary" loading={send.isPending}>{t('sc.match.offer.submit')}</Button>
            <TextLinkButton onClick={onBack}>{t('sc.match.back')}</TextLinkButton>
          </FormActions>
        </form>
      </div>
    </>
  );
}
