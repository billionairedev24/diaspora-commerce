'use client';

import { type StaffAiTierLimits, type StaffPlanFeeMode, staffPlanKeys, staffPlanQueries } from '@afrotransact/api-client';
import { Button, Select, TextField, useToast } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Card } from '@/components/ui/Card';
import { ErrorState, problemMessage, Spinner } from '@/components/ui/States';
import { StatusPill } from '@/components/ui/StatusPill';
import { useT } from '@/i18n/t';
import { dateTime } from '@/lib/format';

import { plansApi, usePlanRights } from './kit';

const TIERS = ['essentials', 'growth', 'pro'] as const;

type AiDraft = Record<(typeof TIERS)[number], { dailyMessages: string; dailyWritings: string }>;

function aiDraftOf(limits: StaffAiTierLimits): AiDraft {
  return {
    essentials: { dailyMessages: String(limits.essentials.dailyMessages), dailyWritings: String(limits.essentials.dailyWritings) },
    growth: { dailyMessages: String(limits.growth.dailyMessages), dailyWritings: String(limits.growth.dailyWritings) },
    pro: { dailyMessages: String(limits.pro.dailyMessages), dailyWritings: String(limits.pro.dailyWritings) }
  };
}

function parseAiDraft(draft: AiDraft): StaffAiTierLimits | null {
  const out = {} as StaffAiTierLimits;
  for (const tier of TIERS) {
    const msgs = Number.parseInt(draft[tier].dailyMessages.trim(), 10);
    const writes = Number.parseInt(draft[tier].dailyWritings.trim(), 10);
    if (!Number.isInteger(msgs) || msgs < 0 || msgs > 5000) return null;
    if (!Number.isInteger(writes) || writes < 0 || writes > 1000) return null;
    out[tier] = { dailyMessages: msgs, dailyWritings: writes };
  }
  return out;
}

/**
 * Plans & billing › Settings: platform default plan-fee collection mode and configurable daily Lola / AI listing writer quotas per tier.
 */
export function SettingsPanel() {
  const t = useT();
  const qc = useQueryClient();
  const toast = useToast();
  const { manage } = usePlanRights();
  const q = useQuery(staffPlanQueries.settings(plansApi()));
  const [draftMode, setDraftMode] = useState<StaffPlanFeeMode | null>(null);
  const [draftAi, setDraftAi] = useState<AiDraft | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: { planFeeCollectionDefault: StaffPlanFeeMode; aiLimits: StaffAiTierLimits }) => plansApi().updateBillingSettings(body),
    onSuccess: (s) => {
      qc.setQueryData(staffPlanKeys.settings(), s);
      void qc.invalidateQueries({ queryKey: staffPlanKeys.plans() });
      setDraftMode(null);
      setDraftAi(null);
      setAiError(null);
      toast.show(t('st.plans.settings.saved'));
    },
    onError: (e) => toast.show(problemMessage(e), 'error')
  });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  const modeValue = draftMode ?? s.planFeeCollectionDefault;
  const aiValue = draftAi ?? aiDraftOf(s.aiLimits);
  const aiChanged = draftAi !== null && JSON.stringify(parseAiDraft(draftAi)) !== JSON.stringify(s.aiLimits);
  const changed = modeValue !== s.planFeeCollectionDefault || aiChanged;

  const setTierField = (tier: (typeof TIERS)[number], field: 'dailyMessages' | 'dailyWritings', v: string) => {
    setAiError(null);
    setDraftAi((prev) => {
      const base = prev ?? aiDraftOf(s.aiLimits);
      return { ...base, [tier]: { ...base[tier], [field]: v } };
    });
  };

  return (
    <Card title={t('st.plans.settings.title')}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex flex-col gap-1" data-testid="kill-switch">
          <span className="text-xs font-semibold text-muted">{t('st.plans.settings.killSwitch')}</span>
          <span className="flex items-center gap-2">
            <StatusPill tone={s.earningsCollectionEnabled ? 'good' : 'warn'}>{s.earningsCollectionEnabled ? t('st.plans.settings.on') : t('st.plans.settings.off')}</StatusPill>
          </span>
          <span className="text-xs text-muted">{t('st.plans.settings.killSwitchHelp')}</span>
        </div>
        <form
          className="flex max-w-2xl flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = parseAiDraft(aiValue);
            if (!parsed) {
              setAiError(t('st.plans.settings.badAiLimit'));
              return;
            }
            save.mutate({ planFeeCollectionDefault: modeValue, aiLimits: parsed });
          }}
        >
          <Select id="settings-plan-fee-default" label={t('st.plans.settings.default')} value={modeValue} disabled={!manage}
            help={t('st.plans.settings.defaultHelp')} onChange={(e) => setDraftMode(e.currentTarget.value as StaffPlanFeeMode)}
            options={(['EARNINGS_FIRST', 'CARD'] as const).map((m) => ({ value: m, label: t(`st.plans.planFee.${m}`) }))} />
          <fieldset className="m-0 flex flex-col gap-3 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-semibold">{t('st.plans.settings.aiTitle')}</legend>
            <p className="m-0 text-xs text-muted">{t('st.plans.settings.aiHelp')}</p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {TIERS.map((tier) => (
                <div key={tier} className="flex flex-col gap-2 rounded-sm bg-surface-muted p-2.5">
                  <strong className="text-xs uppercase text-muted">{t(`st.plans.lola.${tier.toUpperCase()}` as 'st.plans.lola.ESSENTIALS')}</strong>
                  <TextField
                    id={`ai-${tier}-messages`}
                    label={t('st.plans.settings.dailyMessages')}
                    inputMode="numeric"
                    disabled={!manage}
                    value={aiValue[tier].dailyMessages}
                    onChange={(e) => setTierField(tier, 'dailyMessages', e.currentTarget.value)}
                  />
                  <TextField
                    id={`ai-${tier}-writings`}
                    label={t('st.plans.settings.dailyWritings')}
                    inputMode="numeric"
                    disabled={!manage}
                    value={aiValue[tier].dailyWritings}
                    onChange={(e) => setTierField(tier, 'dailyWritings', e.currentTarget.value)}
                  />
                </div>
              ))}
            </div>
            {aiError ? <p role="alert" className="m-0 text-xs text-danger">{aiError}</p> : null}
          </fieldset>
          {s.updatedAt ? <span className="text-xs text-muted">{t('st.plans.settings.updated', { who: s.updatedBy ?? '—', date: dateTime(s.updatedAt) })}</span> : null}
          {manage ? (
            <div>
              <Button type="submit" disabled={!changed} loading={save.isPending}>{t('st.plans.settings.save')}</Button>
            </div>
          ) : null}
        </form>
      </div>
    </Card>
  );
}
