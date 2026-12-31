'use client';

import { type PayoutAutomation, type PayoutRunReport, staffPayoutKeys, staffPayoutQueries } from '@afrotransact/api-client';
import { Button, Checkbox, Dialog, TextField, useToast } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';

import { ErrorState, problemMessage, Spinner } from '@/components/ui/States';
import { type MessageKey, type Translator, useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { useStaff } from '@/lib/session';

type T = Translator<MessageKey>;
type Settings = PayoutAutomation['settings'];

const MIN_REASON = 15;
const dollars = (minor: number | null | undefined) => (minor == null ? '' : (minor / 100).toFixed(2));
const cents = (text: string) => (/^\d+(\.\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text) * 100) : NaN);
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

/** What the settings let out, in words: the values a second person is asked to approve. */
function summary(t: T, s: Settings): [string, string][] {
  return [
    [t('st.autopay.reportOnly'), s.reportOnly ? t('st.autopay.yes') : t('st.autopay.no')],
    [t('st.autopay.minimum'), money(s.minimumMinor)],
    [t('st.autopay.reviewLimit'), s.reviewLimitMinor == null ? t('st.autopay.noLimit') : money(s.reviewLimitMinor)],
    [t('st.autopay.newSellerDays'), String(s.newSellerDays)],
    [t('st.autopay.bankDays'), String(s.bankChangeDays)],
    [t('st.autopay.skipDisputes'), s.skipDisputes ? t('st.autopay.yes') : t('st.autopay.no')],
    [t('st.autopay.schedule'), `${s.cron} · ${s.zone}`]
  ];
}

function Terms({ items }: { items: [string, string][] }) {
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="m-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A change and why: every change to how money leaves is recorded with a reason. */
function ReasonDialog({ title, description, onClose, onConfirm, pending, error, t }: {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  pending: boolean;
  error: unknown;
  t: T;
}) {
  const [reason, setReason] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length >= MIN_REASON) onConfirm(reason.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={title} description={description} closeLabel={t('st.autopay.cancel')}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <TextField id="autopay-reason" label={t('st.autopay.reasonLabel', { min: MIN_REASON })} value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
        {error ? <p role="alert" className="m-0 text-sm text-danger">{problemMessage(error)}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="neutral" onClick={onClose}>{t('st.autopay.cancel')}</Button>
          <Button type="submit" loading={pending} disabled={reason.trim().length < MIN_REASON}>{t('st.autopay.confirm')}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function ConditionsForm({ settings, onSubmit, t }: { settings: Settings; onSubmit: (c: Parameters<ReturnType<typeof staffApi>['payouts']['setConditions']>[0]) => void; t: T }) {
  const [f, setF] = useState(() => ({
    reportOnly: settings.reportOnly, minimum: dollars(settings.minimumMinor), limit: dollars(settings.reviewLimitMinor),
    newSellerDays: String(settings.newSellerDays), bankDays: String(settings.bankChangeDays), skipDisputes: settings.skipDisputes
  }));
  const [bad, setBad] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = {
      reportOnly: f.reportOnly, minimumMinor: cents(f.minimum), reviewLimitMinor: f.limit.trim() ? cents(f.limit) : null,
      newSellerDays: whole(f.newSellerDays), bankChangeDays: whole(f.bankDays), skipDisputes: f.skipDisputes
    };
    const invalid = [body.minimumMinor, body.reviewLimitMinor ?? 0, body.newSellerDays, body.bankChangeDays].some(Number.isNaN);
    setBad(invalid);
    if (!invalid) onSubmit(body);
  };
  const text = (key: 'minimum' | 'limit' | 'newSellerDays' | 'bankDays', label: MessageKey) => (
    <TextField id={`autopay-${key}`} label={t(label)} inputMode="decimal" value={f[key]} onChange={(e) => { const v = e.currentTarget.value; setF((x) => ({ ...x, [key]: v })); }} />
  );
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Checkbox label={t('st.autopay.reportOnlyHelp')} checked={f.reportOnly} onChange={(e) => { const v = e.currentTarget.checked; setF((x) => ({ ...x, reportOnly: v })); }} />
      <div className="grid grid-cols-2 gap-x-3 md:grid-cols-4">
        {text('minimum', 'st.autopay.minimum')}
        {text('limit', 'st.autopay.reviewLimitHelp')}
        {text('newSellerDays', 'st.autopay.newSellerDays')}
        {text('bankDays', 'st.autopay.bankDays')}
      </div>
      <Checkbox label={t('st.autopay.skipDisputes')} checked={f.skipDisputes} onChange={(e) => { const v = e.currentTarget.checked; setF((x) => ({ ...x, skipDisputes: v })); }} />
      {bad ? <p role="alert" className="m-0 text-sm text-danger">{t('st.autopay.badNumber')}</p> : null}
      <div><Button type="submit">{t('st.autopay.saveConditions')}</Button></div>
    </form>
  );
}

function ScheduleForm({ settings, onSubmit, t }: { settings: Settings; onSubmit: (cron: string, zone: string) => void; t: T }) {
  const [cron, setCron] = useState(settings.cron);
  const [zone, setZone] = useState(settings.zone);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(cron.trim(), zone.trim()); }} className="flex flex-col gap-2">
      <div className="grid gap-x-3 md:grid-cols-2">
        <TextField id="autopay-cron" label={t('st.autopay.cron')} value={cron} onChange={(e) => setCron(e.currentTarget.value)} />
        <TextField id="autopay-zone" label={t('st.autopay.zone')} value={zone} onChange={(e) => setZone(e.currentTarget.value)} />
      </div>
      <p className="m-0 text-xs text-muted">{t('st.autopay.cronHelp')}</p>
      <div><Button type="submit">{t('st.autopay.saveSchedule')}</Button></div>
    </form>
  );
}

function Report({ report, t }: { report: PayoutRunReport; t: T }) {
  if (!report.lines.length) return <p className="m-0 text-sm text-muted">{t('st.autopay.nobody')}</p>;
  return (
    <div className="overflow-x-auto">
      <table aria-label={t('st.autopay.report')} className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="py-1">{t('st.autopay.col.seller')}</th>
            <th>{t('st.autopay.col.outcome')}</th>
            <th>{t('st.autopay.col.why')}</th>
            <th className="text-right">{t('st.autopay.col.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {report.lines.map((l) => (
            <tr key={l.orgId} className="border-t border-border/50">
              <td className="py-1">{l.orgName ?? t('st.autopay.unnamed')}</td>
              <td>{t(`st.autopay.outcome.${l.outcome}` as MessageKey)}</td>
              <td>{l.reason ? t(`st.autopay.why.${l.reason}` as MessageKey) : '—'}</td>
              <td className="text-right tabular-nums">{money(l.amountMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Ask = { title: string; description: string; run: (reason: string) => Promise<unknown> } | null;

/**
 * Automatic payouts. Off by default and reporting only. Switching automatic or on request takes effect at once; a change that lets more
 * money out waits for a second person (payments enforces it); the schedule is a developer setting.
 */
export function PayoutAutomationView() {
  const t = useT();
  const api = staffApi().payouts;
  const qc = useQueryClient();
  const toast = useToast();
  const { session, can, hasPermission } = useStaff();
  const configure = can('payouts', 'EDIT') && hasPermission('payments:configure');
  const developer = session.roles.some((r) => r.key === 'platform.developer');
  const approver = hasPermission('payouts:approve');
  const q = useQuery(staffPayoutQueries.overview(api));
  const history = useQuery(staffPayoutQueries.history(api));
  const latest = useQuery({ ...staffPayoutQueries.latestRun(api), enabled: approver });
  const [ask, setAsk] = useState<Ask>(null);
  const preview = useMutation({ mutationFn: () => api.preview() });
  const refresh = () => void qc.invalidateQueries({ queryKey: staffPayoutKeys.all });
  const change = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => { setAsk(null); refresh(); toast.show(t('st.autopay.saved')); },
    onError: refresh
  });

  if (q.isPending) return <Spinner center={false} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const { settings, pending, nextRuns } = q.data;
  const open = (a: Ask) => { change.reset(); setAsk(a); };
  const other = settings.mode === 'AUTOMATIC' ? 'ON_REQUEST' : 'AUTOMATIC';
  const paying = settings.mode === 'AUTOMATIC' && !settings.reportOnly;

  return (
    <section aria-labelledby="autopay-title" className="flex flex-col gap-4" data-testid="payout-automation">
      <h2 id="autopay-title" className="m-0 text-md font-bold">{t('st.autopay.title')}</h2>
      <p className="m-0 max-w-[80ch] text-sm text-muted">{t('st.autopay.intro')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <strong data-testid="autopay-state">
          {paying ? t('st.autopay.state.paying') : settings.reportOnly ? t('st.autopay.state.reporting') : t('st.autopay.state.onRequest')}
        </strong>
        <span className="text-sm text-muted">{t(`st.autopay.mode.${settings.mode}` as MessageKey)}</span>
        {configure ? (
          <Button size="sm" variant="neutral" onClick={() => open({ title: t(`st.autopay.switch.${other}` as MessageKey), description: t('st.autopay.switchHelp'), run: (reason) => api.setMode(other, reason, settings.version) })}>
            {t(`st.autopay.switch.${other}` as MessageKey)}
          </Button>
        ) : null}
      </div>
      {nextRuns.length ? <p className="m-0 text-sm text-muted">{t('st.autopay.next', { when: nextRuns.map((n) => dateTime(n)).join(' · ') })}</p> : null}

      {pending ? (
        <div className="flex flex-col gap-2 rounded-sm border border-border p-3" data-testid="autopay-pending">
          <strong>{t('st.autopay.pending', { who: pending.proposedBy, when: dateTime(pending.proposedAt) })}</strong>
          <p className="m-0 text-sm">{pending.reason}</p>
          <Terms items={summary(t, pending.proposed)} />
          {change.isError && !ask ? <p role="alert" className="m-0 text-sm text-danger">{problemMessage(change.error)}</p> : null}
          {configure ? (
            <div className="flex gap-2">
              <Button size="sm" loading={change.isPending} onClick={() => change.mutate(() => api.decide(pending.id, true))}>{t('st.autopay.approve')}</Button>
              <Button size="sm" variant="neutral" onClick={() => change.mutate(() => api.decide(pending.id, false))}>{t('st.autopay.reject')}</Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <h3 className="m-0 text-base font-semibold">{t('st.autopay.conditions')}</h3>
      {configure ? (
        <ConditionsForm key={settings.version} settings={settings} t={t}
          onSubmit={(c) => open({ title: t('st.autopay.saveConditions'), description: t('st.autopay.secondPerson'), run: (reason) => api.setConditions(c, reason, settings.version) })} />
      ) : (
        <Terms items={summary(t, settings)} />
      )}

      {developer ? (
        <>
          <h3 className="m-0 text-base font-semibold">{t('st.autopay.schedule')}</h3>
          <ScheduleForm key={settings.version} settings={settings} t={t}
            onSubmit={(cron, zone) => open({ title: t('st.autopay.saveSchedule'), description: t('st.autopay.secondPerson'), run: (reason) => api.setSchedule(cron, zone, reason, settings.version) })} />
        </>
      ) : null}

      {approver ? (
        <>
          <h3 className="m-0 text-base font-semibold">{t('st.autopay.report')}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="neutral" loading={preview.isPending} onClick={() => preview.mutate()}>{t('st.autopay.preview')}</Button>
            <span className="text-sm text-muted">
              {preview.data ? t('st.autopay.previewNow') : latest.data?.run ? t(latest.data.run.reportOnly ? 'st.autopay.lastReport' : 'st.autopay.lastRun', { when: dateTime(latest.data.run.startedAt) }) : t('st.autopay.noRun')}
            </span>
          </div>
          {preview.isError ? <ErrorState error={preview.error} onRetry={() => preview.mutate()} /> : null}
          {preview.data ? <Report report={preview.data} t={t} /> : latest.data?.run ? <Report report={latest.data} t={t} /> : null}
        </>
      ) : null}

      {history.data?.length ? (
        <>
          <h3 className="m-0 text-base font-semibold">{t('st.autopay.history')}</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {history.data.map((c) => (
              <li key={c.id}>
                <span className="text-muted">{dateTime(c.changedAt)}</span> · {c.changedBy}
                {c.approvedBy ? ` · ${t('st.autopay.approvedBy', { who: c.approvedBy })}` : ''} · {c.reason}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {ask ? (
        <ReasonDialog key={ask.title} title={ask.title} description={ask.description} t={t} pending={change.isPending} error={change.error}
          onClose={() => setAsk(null)} onConfirm={(reason) => change.mutate(() => ask.run(reason))} />
      ) : null}
    </section>
  );
}
