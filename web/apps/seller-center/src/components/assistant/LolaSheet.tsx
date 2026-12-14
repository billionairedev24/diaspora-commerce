'use client';

import { type AssistantProposal, type AssistantReply, type AssistantStatus, isApiError, sellerKeys } from '@afrotransact/api-client';
import { Button, ChatComposer, CheckCircle, cx, dictationLang, MicButton, Sparkle, Spinner, useDictation, useToast, X } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { problemMessage } from '@/components/ui/States';
import { useT } from '@/i18n/t';
import { sellerApi } from '@/lib/api';
import { idempotencyKey } from '@/lib/format';
import { hrefOf } from '@/lib/routes';
import { useSeller } from '@/lib/session';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];
  proposals?: AssistantProposal[];
  error?: boolean;
}

const CHIPS = ['orders', 'stock', 'listings', 'payouts'] as const;

/** A change Lola prepared, as a button: nothing happens until the seller taps it, then the normal Seller Center call runs. */
function Proposal({ p }: { p: AssistantProposal }) {
  const t = useT();
  const qc = useQueryClient();
  const toast = useToast();
  const { orgId } = useSeller();
  const [done, setDone] = useState(false);
  const run = useMutation({
    mutationFn: async () => {
      const api = sellerApi();
      if (p.kind === 'SET_STOCK' && p.sku && p.quantity !== undefined) await api.adjustStock({ sku: p.sku, quantity: p.quantity, reason: 'STOCK_TAKE' }, idempotencyKey());
      else if (p.kind === 'NEXT_STEP' && p.orderNumber && p.shipmentId && p.step) await api.updateShipmentStatus(p.orderNumber, p.shipmentId, p.step, idempotencyKey());
    },
    onSuccess: () => {
      setDone(true);
      void qc.invalidateQueries({ queryKey: sellerKeys.org(orgId) });
      toast.show(t('sc.lola.done'));
    },
    onError: (e) => toast.show(problemMessage(e), 'error')
  });
  return (
    <Button size="sm" variant={done ? 'neutral' : 'primary'} disabled={done} loading={run.isPending} onClick={() => run.mutate()}>
      {done ? <CheckCircle size={16} weight="fill" aria-hidden /> : null} {p.label}
    </Button>
  );
}

/** Today's messages on the plan, and what the next plan gives. */
function Tier({ status }: { status: AssistantStatus }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1 rounded-md bg-surface-muted px-3 py-2 text-xs" data-testid="lola-tier">
      <span className="flex flex-wrap items-center gap-x-2">
        <strong>{status.limits.label}</strong>
        <span className="text-muted">{t('sc.lola.remaining', { n: status.remaining, total: status.limits.dailyMessages })}</span>
      </span>
      {status.upgrade && (status.remaining <= Math.ceil(status.limits.dailyMessages / 5) || status.tier === 'ESSENTIALS') ? (
        <span className="text-muted">
          {t('sc.lola.upgrade', { plan: status.upgrade.label })}{' '}
          <Link href={hrefOf('billing')} className="text-link">
            {t('sc.lola.seePlans')}
          </Link>
        </span>
      ) : null}
    </div>
  );
}

/** Lola for sellers: ask about orders, listings, stock and payouts and, on higher plans, fees; she prepares changes for you to confirm. */
export function LolaSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const qc = useQueryClient();
  const { orgId } = useSeller();
  const status = useQuery({ queryKey: sellerKeys.assistant(orgId), queryFn: ({ signal }) => sellerApi().getAssistantStatus(signal), enabled: open, staleTime: 30_000 });
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const next = useRef(1);
  // Dictation: the transcript fills the box for you to read and edit; it is never sent on its own.
  const dictationBase = useRef('');
  const dictation = useDictation({
    lang: dictationLang('en'),
    onTranscript: (transcript) => setDraft([dictationBase.current, transcript].filter(Boolean).join(' '))
  });
  const stopDictation = dictation.stop;
  useEffect(() => {
    if (!open) stopDictation();
  }, [open, stopDictation]);
  const toggleMic = () => {
    if (!dictation.listening) dictationBase.current = draft.trim();
    dictation.toggle();
  };
  const micReason = dictation.reason ? t(`sc.lola.mic.${dictation.reason}` as never) : '';
  const micMessage = dictation.listening ? t('sc.lola.mic.listening' as never) : micReason;
  const end = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  // A chat window, not a modal: the page behind stays usable. It folds away when the seller goes to another page (the conversation is kept) and on Escape.
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onOpenChange(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);
  const ask = useMutation({
    mutationFn: (text: string) =>
      sellerApi().askAssistant({
        message: text,
        history: messages.filter((m) => !m.error).slice(-16).map((m) => ({ role: m.role, content: m.text }))
      }),
    onSuccess: (r: AssistantReply) => {
      qc.setQueryData(sellerKeys.assistant(orgId), r.status);
      setMessages((m) => [...m, { id: next.current++, role: 'assistant', text: r.answer, steps: r.steps.map((s) => s.label), proposals: r.proposals }]);
    },
    onError: (e) => {
      void qc.invalidateQueries({ queryKey: sellerKeys.assistant(orgId) });
      setMessages((m) => [...m, { id: next.current++, role: 'assistant', text: isApiError(e) && e.problem.detail ? e.problem.detail : problemMessage(e), error: true }]);
    }
  });
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, ask.isPending]);

  const send = (text: string) => {
    const v = text.trim();
    if (!v || ask.isPending) return;
    stopDictation();
    setMessages((m) => [...m, { id: next.current++, role: 'user', text: v }]);
    setDraft('');
    ask.mutate(v);
  };
  const s = status.data;
  const spent = s ? s.remaining <= 0 : false;
  // Closed means folded away, not unmounted: the conversation above lives in this component and comes back when it is opened again.
  if (!open) return null;
  return (
    <section
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-label={t('sc.lola.title')}
      tabIndex={-1}
      data-testid="lola-window"
      className="fixed z-50 flex flex-col overflow-hidden border border-border bg-surface shadow-xl outline-none max-[479px]:inset-0 max-[479px]:rounded-none min-[480px]:right-4 min-[480px]:bottom-4 min-[480px]:h-[min(640px,calc(100dvh-2rem))] min-[480px]:w-[400px] min-[480px]:rounded-xl"
    >
      <header className="flex items-center gap-2 border-b border-border bg-surface-muted px-4 py-3">
        <Sparkle size={18} weight="fill" aria-hidden className="text-gold-600" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="m-0 text-md font-semibold leading-tight">{t('sc.lola.title')}</h2>
          <p className="m-0 truncate text-xs text-muted">{t('sc.lola.description')}</p>
        </div>
        <button type="button" onClick={() => onOpenChange(false)} aria-label={t('sc.lola.minimise')} className="inline-flex size-9 items-center justify-center rounded-pill border-0 bg-transparent text-text hover:bg-surface-hover">
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        {s ? <Tier status={s} /> : null}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite" data-testid="lola-messages">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-3">
              <p className="m-0 flex items-start gap-2 text-sm">
                <Sparkle size={18} aria-hidden className="mt-0.5 shrink-0 text-gold-600" />
                <span>{t('sc.lola.greeting')}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {CHIPS.filter((c) => c !== 'payouts' || !s || s.limits.tools.includes('payouts')).map((c) => (
                  <Button key={c} size="sm" variant="neutral" disabled={ask.isPending || spent} onClick={() => send(t(`sc.lola.chip.${c}`))}>
                    {t(`sc.lola.chip.${c}`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map((m) => (
            <div key={m.id} className={cx('flex flex-col gap-2', m.role === 'user' ? 'items-end' : 'items-start')}>
              {m.steps?.length ? (
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs text-muted">
                  {m.steps.map((label, i) => (
                    <li key={`${m.id}-${i}`}>· {label}</li>
                  ))}
                </ul>
              ) : null}
              <p className={cx('m-0 max-w-[85%] whitespace-pre-wrap rounded-md px-3 py-2 text-sm', m.role === 'user' ? 'bg-primary text-on-primary' : m.error ? 'bg-danger-bg text-danger' : 'bg-surface-muted')}>{m.text}</p>
              {m.proposals?.length ? (
                <div className="flex flex-col items-start gap-1">
                  {m.proposals.map((p, i) => (
                    <Proposal key={`${m.id}-p${i}`} p={p} />
                  ))}
                  <span className="text-xs text-muted">{t('sc.lola.tapToConfirm')}</span>
                </div>
              ) : null}
            </div>
          ))}
          {ask.isPending ? (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Spinner /> {t('sc.lola.thinking')}
            </div>
          ) : null}
          <div ref={end} />
        </div>
        <ChatComposer
          value={draft}
          onChange={setDraft}
          onSubmit={() => send(draft)}
          placeholder={spent ? t('sc.lola.spent') : t('sc.lola.placeholder')}
          ariaLabel={t('sc.lola.placeholder')}
          sendLabel={t('sc.lola.send')}
          disabled={spent}
          busy={ask.isPending}
          mic={
            <MicButton
              bare
              listening={dictation.listening}
              unavailable={dictation.unavailable}
              onToggle={toggleMic}
              startLabel={t('sc.lola.mic.start')}
              stopLabel={t('sc.lola.mic.stop')}
              reason={micReason}
            />
          }
        />
        <p className="m-0 min-h-4 text-xs text-muted" role="status" data-testid="lola-mic-status">
          {micMessage}
        </p>
      </div>
    </section>
  );
}
