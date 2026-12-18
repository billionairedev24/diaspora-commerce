'use client';

import {
  ALL_CATEGORIES,
  bpsToPercentText,
  type FeeCategory,
  type FeeKind,
  type FeeScheduleDraft,
  type FeeScheduleView,
  type FeesOverview,
  formatBps,
  normalizeFeeCategory,
  parsePercent
} from '@afrotransact/api-client';
import { TextField } from '@afrotransact/ui';

import { addRow, draftFromMatrix, ensurePlanColumn, matrixFrom, OTHER, setCell } from '@/components/fees/rates-model';
import { Notice } from '@/components/ui/Notice';
import { money } from '@/lib/format';

import { analyseAbsorbedMargin, type T } from './kit';

export interface SeededPlanRates {
  defaultRate: string;
  categories: Record<string, string>;
  fallbackDefaultBps: number;
  cardPctBps: number;
  cardFixedMinor: number;
}

/** Reads a plan's existing configured commission/connection rates from a fee schedule version. */
export function seedRatesForPlan(base: FeeScheduleView | null, planCode: string | null, kind: 'SELLER' | 'PROVIDER'): SeededPlanRates {
  const isService = kind === 'PROVIDER';
  const rates = isService ? (base?.connectionFee?.planRates ?? []) : (base?.planRates ?? []);
  const fallbackDefaultBps = isService ? (base?.connectionFee?.defaultBps ?? 1000) : (base?.defaultCommissionBps ?? 1000);
  const cardPctBps = base?.cardPctBps ?? 290;
  const cardFixedMinor = base?.cardFixedMinor ?? 30;
  if (!planCode) return { defaultRate: '', categories: {}, fallbackDefaultBps, cardPctBps, cardFixedMinor };
  const own = rates.filter((r) => r.planCode === planCode);
  const def = own.find((r) => r.category === ALL_CATEGORIES);
  const categories = Object.fromEntries(
    own.filter((r) => r.category !== ALL_CATEGORIES).map((r) => [normalizeFeeCategory(r.category), bpsToPercentText(r.bps)])
  );
  return { defaultRate: def ? bpsToPercentText(def.bps) : '', categories, fallbackDefaultBps, cardPctBps, cardFixedMinor };
}

/** Validates plan rate inputs and returns an updated fee-schedule draft carrying over all other plans/settings. */
export function buildPlanFeeScheduleDraft(args: {
  overview: FeesOverview;
  base: FeeScheduleView;
  planCode: string;
  planName: string;
  kind: 'SELLER' | 'PROVIDER';
  absorbStripeFees: boolean;
  defaultRateText: string;
  categoryRates: Record<string, string>;
  note: string;
  now: Date;
}): { draft: FeeScheduleDraft | null; errors: Record<string, string> } {
  const { overview, base, planCode, planName, kind, absorbStripeFees, defaultRateText, categoryRates, note, now } = args;
  const sectionKind: FeeKind = kind === 'PROVIDER' ? 'SERVICE' : 'PRODUCT';
  const maxBps = overview.limits.commissionMaxBps;
  const errors: Record<string, string> = {};
  const check = (key: string, text: string) => {
    if (!text.trim()) return;
    const bps = parsePercent(text);
    if (bps === null || bps > maxBps) {
      errors[key] = `Enter 0.00 to ${bpsToPercentText(maxBps)}`;
    }
  };
  check('defaultRate', defaultRateText);
  Object.entries(categoryRates).forEach(([cat, val]) => check(`catRate.${cat}`, val));
  if (Object.keys(errors).length) return { draft: null, errors };

  let m = ensurePlanColumn(matrixFrom(base, overview.plans, sectionKind), {
    code: planCode,
    name: planName,
    kind,
    absorbStripeFees
  });
  m = setCell(m, OTHER, planCode, defaultRateText.trim());
  for (const [rawCat, rawVal] of Object.entries(categoryRates)) {
    const cat = normalizeFeeCategory(rawCat);
    if (!cat || cat === ALL_CATEGORIES) continue;
    const trimmed = rawVal.trim();
    if (trimmed) {
      m = addRow(m, cat);
    }
    if (m.rows.some((r) => r.key === cat)) {
      m = setCell(m, cat, planCode, trimmed);
    }
  }
  const when = {
    immediate: overview.immediateAllowed,
    effectiveFrom: overview.immediateAllowed ? null : overview.minEffectiveFrom
  };
  const out = draftFromMatrix(m, base, overview, when, note, now);
  return { draft: out.draft, errors: out.errors };
}

function lowestSampleBps(defaultRateText: string, categoryRates: Record<string, string>, fallbackDefaultBps: number): { bps: number; usingFallback: boolean } {
  const candidates: number[] = [];
  const defBps = defaultRateText.trim() ? parsePercent(defaultRateText) : null;
  if (defBps !== null) candidates.push(defBps);
  for (const text of Object.values(categoryRates)) {
    const bps = text.trim() ? parsePercent(text) : null;
    if (bps !== null) candidates.push(bps);
  }
  if (candidates.length === 0) return { bps: fallbackDefaultBps, usingFallback: true };
  return { bps: Math.min(...candidates), usingFallback: false };
}

export function PlanFeeSection({
  kind,
  canEditRates,
  categories,
  seed,
  defaultRate,
  categoryRates,
  absorbStripeFees,
  errors,
  onDefaultRateChange,
  onCategoryRateChange,
  onAbsorbChange,
  t
}: {
  kind: 'SELLER' | 'PROVIDER';
  canEditRates: boolean;
  categories: FeeCategory[];
  seed: SeededPlanRates;
  defaultRate: string;
  categoryRates: Record<string, string>;
  absorbStripeFees: boolean;
  errors: Record<string, string>;
  onDefaultRateChange: (v: string) => void;
  onCategoryRateChange: (cat: string, v: string) => void;
  onAbsorbChange: (v: boolean) => void;
  t: T;
}) {
  const sample = lowestSampleBps(defaultRate, categoryRates, seed.fallbackDefaultBps);
  const analysis = analyseAbsorbedMargin(sample.bps, seed.cardPctBps, seed.cardFixedMinor, absorbStripeFees);
  const overrideCount = Object.values(categoryRates).filter((v) => v.trim().length > 0).length;

  return (
    <div className="flex flex-col gap-3">
      {canEditRates ? (
        <>
          <div className="grid grid-cols-1 at-align gap-x-3 md:grid-cols-2">
            <TextField
              id="plan-commission-rate"
              label={kind === 'PROVIDER' ? t('st.plans.fees.connectionRate') : t('st.plans.fees.commissionRate')}
              placeholder={bpsToPercentText(seed.fallbackDefaultBps)}
              help={t('st.plans.fees.rateHelp')}
              inputMode="decimal"
              value={defaultRate}
              error={errors.defaultRate}
              onChange={(e) => onDefaultRateChange(e.currentTarget.value)}
            />
            <label className="at-row-box gap-2 text-sm">
              <input
                type="checkbox"
                checked={absorbStripeFees}
                onChange={(e) => onAbsorbChange(e.currentTarget.checked)}
              />
              {t('st.plans.absorbStripeFees')}
            </label>
          </div>
          {categories.length > 0 ? (
            <details className="rounded-sm border border-border p-2 text-sm">
              <summary className="cursor-pointer font-medium">
                {t('st.plans.fees.categoryOverrides', { count: String(overrideCount) })}
              </summary>
              <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-2 md:grid-cols-2">
                {categories.map((c) => (
                  <TextField
                    key={c.key}
                    id={`plan-cat-${c.key}`}
                    label={c.label}
                    placeholder={defaultRate.trim() || bpsToPercentText(seed.fallbackDefaultBps)}
                    inputMode="decimal"
                    value={categoryRates[c.key] ?? ''}
                    error={errors[`catRate.${c.key}`]}
                    onChange={(e) => onCategoryRateChange(c.key, e.currentTarget.value)}
                  />
                ))}
              </div>
            </details>
          ) : null}
        </>
      ) : (
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={absorbStripeFees}
            onChange={(e) => onAbsorbChange(e.currentTarget.checked)}
          />
          {t('st.plans.absorbStripeFees')}
        </label>
      )}

      <div className="flex flex-col gap-2 rounded-sm bg-surface-muted p-2.5 text-xs" data-testid="plan-margin-preview" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="uppercase text-muted">{t('st.plans.fees.marginTitle')}</strong>
          <span className="text-muted">
            {t('st.plans.fees.marginMeta', {
              rate: formatBps(sample.bps),
              cardPct: formatBps(seed.cardPctBps),
              cardFixed: money(seed.cardFixedMinor)
            })}
          </span>
        </div>
        {absorbStripeFees ? (
          <>
            <p className="m-0 font-medium">
              {analysis.breakevenMinor !== null && Number.isFinite(analysis.breakevenMinor)
                ? t('st.plans.fees.breakeven', { amount: money(analysis.breakevenMinor) })
                : t('st.plans.fees.neverBreaksEven')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {analysis.samples.map((s) => (
                <div key={s.orderMinor} className="rounded-sm bg-surface p-2">
                  <div className="font-semibold">{money(s.orderMinor)} {t('st.plans.fees.sampleOrder')}</div>
                  <div className={s.platformNetMinor < 0 ? 'font-semibold text-danger' : 'font-semibold text-success'}>
                    {t('st.plans.fees.platformNet')}: {s.platformNetMinor < 0 ? `−${money(-s.platformNetMinor)}` : `+${money(s.platformNetMinor)}`}
                  </div>
                  <div className="text-muted">{t('st.plans.fees.sellerKeeps')}: {money(s.sellerNetMinor)}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="m-0 text-muted">{t('st.plans.fees.sellerPaysStripe')}</p>
        )}
      </div>

      {analysis.risk === 'negative' ? (
        <Notice tone="warning" role="alert" title={t('st.plans.fees.negativeMarginTitle', { rate: formatBps(sample.bps) })}>
          {t('st.plans.fees.negativeMarginBody')}
        </Notice>
      ) : analysis.risk === 'thin' && analysis.breakevenMinor !== null ? (
        <Notice tone="warning" role="alert" title={t('st.plans.fees.thinMarginTitle', { rate: formatBps(sample.bps), breakeven: money(analysis.breakevenMinor) })}>
          {t('st.plans.fees.thinMarginBody')}
        </Notice>
      ) : null}
    </div>
  );
}
