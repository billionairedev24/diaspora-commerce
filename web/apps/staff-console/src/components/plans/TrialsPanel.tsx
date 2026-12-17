'use client';

import { staffPlanKeys, staffPlanQueries,type StaffTrialCampaign } from '@afrotransact/api-client';
import { DataTable, rowActionsColumn, useTableState } from '@afrotransact/data-table';
import { Button, ConfirmDelete, Select, Sheet, TextField, useToast } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, useMemo, useState } from 'react';

import { ErrorState, problemMessage } from '@/components/ui/States';
import { StatusPill } from '@/components/ui/StatusPill';
import { useT } from '@/i18n/t';
import { humanize, shortDate } from '@/lib/format';
import { useFeatures } from '@/lib/runtime-config';

import { errorsOf, intOf, plansApi, STATUS_TONE, type T, usePlanRights } from './kit';

const dayOf = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const isoOf = (day: string, end = false) => (day ? `${day}T${end ? '23:59:59' : '00:00:00'}Z` : null);
const parseList = (raw: string) => raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);

/** A campaign matches by promo code (entered on the onboarding Plan step) or by sign-up window; the longest trial wins. */
function CampaignDialog({ campaign, open, onClose, t }: { campaign: StaffTrialCampaign | null; open: boolean; onClose: () => void; t: T }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { services } = useFeatures();
  const plans = useQuery(staffPlanQueries.plans(plansApi()));
  const [f, setF] = useState(() => ({
    name: campaign?.name ?? '', promoCode: campaign?.promoCode ?? '', trialDays: String(campaign?.trialDays ?? 60), signupFrom: dayOf(campaign?.signupFrom ?? null),
    signupTo: dayOf(campaign?.signupTo ?? null), kind: campaign?.kind ?? '', eligiblePlans: campaign?.eligiblePlans ?? [], maxRedemptions: campaign?.maxRedemptions == null ? '' : String(campaign.maxRedemptions),
    targetType: campaign?.targetType ?? 'GENERIC', allowedEmails: (campaign?.allowedEmails ?? []).join(', '), allowedUserIds: (campaign?.allowedUserIds ?? []).join(', ')
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => {
      const targetType = f.targetType as 'GENERIC' | 'SPECIFIC';
      const body = {
        name: f.name.trim(), promoCode: f.promoCode.trim() || null, trialDays: intOf(f.trialDays) ?? 0, signupFrom: isoOf(f.signupFrom), signupTo: isoOf(f.signupTo, true),
        kind: (f.kind || null) as 'SELLER' | 'PROVIDER' | null, eligiblePlans: f.eligiblePlans, maxRedemptions: intOf(f.maxRedemptions),
        targetType, allowedEmails: targetType === 'SPECIFIC' ? parseList(f.allowedEmails) : [], allowedUserIds: targetType === 'SPECIFIC' ? parseList(f.allowedUserIds) : [],
        expectedVersion: campaign?.version ?? null
      };
      return campaign ? plansApi().updateCampaign(campaign.id, body) : plansApi().createCampaign(body);
    },
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: staffPlanKeys.campaigns() });
      toast.show(t('st.plans.campaignSaved', { name: c.name }));
      onClose();
    },
    onError: (e) => setErrors(errorsOf(e))
  });
  const set = (k: keyof typeof f) => (e: { currentTarget: { value: string } }) => {
    const v = e.currentTarget.value;
    setF((x) => ({ ...x, [k]: v }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    save.mutate();
  };
  const kindOptions = [
    { value: '', label: services ? t('st.plans.kind.ANY') : t('st.plans.kind.SELLER_ANY') },
    { value: 'SELLER', label: t('st.plans.kind.SELLER') },
    ...(services || f.kind === 'PROVIDER' ? [{ value: 'PROVIDER', label: t('st.plans.kind.PROVIDER') }] : [])
  ];
  const eligiblePlanChoices = (plans.data ?? [])
    .filter((p) => services || p.kind !== 'PROVIDER' || f.eligiblePlans.includes(p.code))
    .map((p) => ({ code: p.code, name: p.name }));
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={campaign ? t('st.plans.editCampaign') : t('st.plans.newCampaign')} description={t('st.plans.campaignHelp')} width={560} closeLabel={t('st.plans.close')}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-2">
        <TextField id="tc-name" label={t('st.plans.name')} value={f.name} error={errors.name} onChange={set('name')} />
        <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
          <TextField id="tc-code" label={t('st.plans.promoCode')} value={f.promoCode} error={errors.promoCode} onChange={(e) => {
            const v = e.currentTarget.value.toUpperCase();
            setF((x) => ({ ...x, promoCode: v }));
          }} />
          <TextField id="tc-days" label={t('st.plans.trialDays')} inputMode="numeric" value={f.trialDays} error={errors.trialDays} onChange={set('trialDays')} />
          <Select id="tc-target" label={t('st.plans.target')} value={f.targetType} error={errors.targetType} onChange={set('targetType')}
            options={[{ value: 'GENERIC', label: t('st.plans.target.GENERIC') }, { value: 'SPECIFIC', label: t('st.plans.target.SPECIFIC') }]} />
          <Select id="tc-kind" label={t('st.plans.kind')} value={f.kind} onChange={set('kind')} options={kindOptions} />
          <TextField id="tc-from" type="date" label={t('st.plans.signupFrom')} value={f.signupFrom} error={errors.signupFrom} onChange={set('signupFrom')} />
          <TextField id="tc-to" type="date" label={t('st.plans.signupTo')} value={f.signupTo} error={errors.signupTo} onChange={set('signupTo')} />
          <TextField id="tc-max" label={t('st.plans.maxRedemptions')} inputMode="numeric" value={f.maxRedemptions} error={errors.maxRedemptions} onChange={set('maxRedemptions')} />
        </div>
        {f.targetType === 'SPECIFIC' ? (
          <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-muted p-3">
            <TextField id="tc-emails" label={t('st.plans.allowedEmails')} help={t('st.plans.allowedEmailsHelp')} placeholder="seller@business.com" value={f.allowedEmails} error={errors.allowedEmails} onChange={set('allowedEmails')} />
            <TextField id="tc-uids" label={t('st.plans.allowedUserIds')} help={t('st.plans.allowedUserIdsHelp')} value={f.allowedUserIds} error={errors.allowedUserIds} onChange={set('allowedUserIds')} />
          </div>
        ) : null}
        <PlanPicker selected={f.eligiblePlans} onChange={(eligiblePlans) => setF((x) => ({ ...x, eligiblePlans }))} plans={eligiblePlanChoices} t={t} />
        {errors._ ? <p role="alert" className="m-0 text-sm text-danger">{errors._}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="neutral" onClick={onClose}>{t('st.plans.cancel')}</Button>
          <Button type="submit" loading={save.isPending}>{t('st.plans.save')}</Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Eligible plans (none ticked = every plan). */
export function PlanPicker({ selected, onChange, plans, t }: { selected: string[]; onChange: (codes: string[]) => void; plans: { code: string; name: string }[]; t: T }) {
  return (
    <fieldset className="m-0 flex flex-wrap gap-x-4 gap-y-1 border-0 p-0">
      <legend className="mb-1 text-sm font-semibold">{t('st.plans.eligiblePlans')}</legend>
      {plans.map((p) => (
        <label key={p.code} className="inline-flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={selected.includes(p.code)} onChange={(e) => onChange(e.currentTarget.checked ? [...selected, p.code] : selected.filter((c) => c !== p.code))} />
          {p.name}
        </label>
      ))}
    </fieldset>
  );
}

/** Trials & promotions: campaigns that lengthen the plan's default trial (sent to Stripe as the subscription's trial_end). */
export function TrialsPanel() {
  const t = useT();
  const qc = useQueryClient();
  const toast = useToast();
  const { manage } = usePlanRights();
  const campaigns = useQuery(staffPlanQueries.campaigns(plansApi()));
  const state = useTableState({ searchParams: useSearchParams(), prefix: 'trials' });
  const [editing, setEditing] = useState<{ campaign: StaffTrialCampaign | null } | null>(null);
  const [ending, setEnding] = useState<StaffTrialCampaign | null>(null);
  const status = useMutation({
    mutationFn: (v: { id: string; status: 'ACTIVE' | 'PAUSED' | 'ENDED' }) => plansApi().setCampaignStatus(v.id, v.status),
    onSuccess: () => void qc.invalidateQueries({ queryKey: staffPlanKeys.campaigns() }),
    onError: (e) => toast.show(problemMessage(e), 'error')
  });
  const columns = useMemo<ColumnDef<StaffTrialCampaign>[]>(() => [
    { id: 'name', accessorFn: (c) => c.name, header: t('st.plans.name'), size: 200, meta: { kind: 'strong' } },
    { id: 'promoCode', accessorFn: (c) => c.promoCode ?? '', header: t('st.plans.promoCode'), size: 130, meta: { kind: 'mono' }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.promoCode ?? '—'}</span> },
    { id: 'targetType', accessorFn: (c) => c.targetType, header: t('st.plans.audience'), size: 170,
      cell: ({ row }) => {
        const c = row.original;
        if (c.targetType !== 'SPECIFIC') return t('st.plans.audience.generic');
        const list = [...c.allowedEmails, ...c.allowedUserIds];
        return <span title={list.join(', ')}>{list.length === 1 ? list[0] : t('st.plans.audience.specific', { count: list.length })}</span>;
      } },
    { id: 'trialDays', accessorFn: (c) => c.trialDays, header: t('st.plans.trialDays'), size: 90, meta: { kind: 'number', align: 'end' } },
    { id: 'window', accessorFn: (c) => c.signupFrom ?? '', header: t('st.plans.signupWindow'), size: 200,
      cell: ({ row }) => (row.original.signupFrom || row.original.signupTo ? `${shortDate(row.original.signupFrom)} – ${shortDate(row.original.signupTo)}` : '—') },
    { id: 'eligiblePlans', accessorFn: (c) => c.eligiblePlans.join(', '), header: t('st.plans.eligiblePlans'), size: 200, cell: ({ row }) => row.original.eligiblePlans.join(', ') || t('st.plans.allPlans') },
    { id: 'redemptions', accessorFn: (c) => c.redemptions, header: t('st.plans.redemptions'), size: 120, meta: { kind: 'number', align: 'end' },
      cell: ({ row }) => (row.original.maxRedemptions ? `${row.original.redemptions} / ${row.original.maxRedemptions}` : String(row.original.redemptions)) },
    { id: 'status', accessorFn: (c) => c.status, header: t('st.plans.col.status'), size: 110, meta: { kind: 'status' }, cell: ({ row }) => <StatusPill tone={STATUS_TONE[row.original.status] ?? 'info'}>{humanize(row.original.status)}</StatusPill> },
    rowActionsColumn<StaffTrialCampaign>({
      header: t('st.plans.col.actions'),
      name: (c) => c.name,
      label: (c) => t('st.rows.actionsFor', { name: c.name }),
      items: (c) => [
        manage && { label: t('st.plans.edit'), onSelect: () => setEditing({ campaign: c }) },
        manage && c.status === 'ACTIVE' && { label: t('st.plans.pause'), onSelect: () => status.mutate({ id: c.id, status: 'PAUSED' }) },
        manage && c.status === 'PAUSED' && { label: t('st.plans.resume'), onSelect: () => status.mutate({ id: c.id, status: 'ACTIVE' }) },
        manage && c.status !== 'ENDED' && { label: t('st.plans.end'), danger: true, onSelect: () => setEnding(c) }
      ]
    })
  ], [t, manage, status]);
  return (
    <>
      <DataTable<StaffTrialCampaign> id="staff.plans.trials" label={t('st.plans.tab.trials')} columns={columns} data={campaigns.data ?? []} getRowId={(c) => c.id} rowLabel={(c) => c.name}
        state={state} mode="client" loading={campaigns.isPending} fetching={campaigns.isFetching} error={campaigns.isError ? <ErrorState error={campaigns.error} onRetry={() => void campaigns.refetch()} /> : undefined}
        toolbar={manage ? <Button size="sm" onClick={() => setEditing({ campaign: null })}>{t('st.plans.newCampaign')}</Button> : null} empty={t('st.plans.noCampaigns')} />
      <ConfirmDelete
        open={ending !== null}
        onOpenChange={(o) => (o ? undefined : setEnding(null))}
        title={t('st.plans.endTitle', { name: ending?.name ?? '' })}
        description={t('st.plans.endBody')}
        verb={t('st.plans.end')}
        cancelLabel={t('st.rows.cancel')}
        closeLabel={t('st.rows.close')}
        pending={status.isPending}
        onConfirm={async () => {
          if (ending) await status.mutateAsync({ id: ending.id, status: 'ENDED' }).catch(() => undefined);
          setEnding(null);
        }}
      />
      <CampaignDialog key={editing?.campaign?.id ?? (editing ? 'new' : 'none')} campaign={editing?.campaign ?? null} open={!!editing} onClose={() => setEditing(null)} t={t} />
    </>
  );
}
