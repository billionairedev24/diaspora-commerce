'use client';

import { isApiError, type StaffAssistantReply } from '@afrotransact/api-client';
import { Button, ChatComposer, ChatPanel, cx, dictationLang, MicButton, Sparkle, Spinner, useDictation } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { problemMessage } from '@/components/ui/States';
import { useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { recordHref } from '@/lib/modules';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];
  links?: StaffAssistantReply['links'];
  error?: boolean;
}

const CHIPS = ['queue', 'payouts', 'orders'] as const;
const STATUS_KEY = ['staff', 'assistant'] as const;

/** Lola for staff: ask about queues, orders and sellers' payouts. She only looks things up (with your own access) and offers a button to open the record. */
export function StaffLolaSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: STATUS_KEY, queryFn: ({ signal }) => staffApi().getAssistantStatus(signal), enabled: open, staleTime: 30_000 });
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
  const micReason = dictation.reason ? t(`st.lola.mic.${dictation.reason}` as never) : '';
  const micMessage = dictation.listening ? t('st.lola.mic.listening' as never) : micReason;
  const end = useRef<HTMLDivElement>(null);
  // A chat window, not a modal: the page behind stays usable. It folds away when the admin goes to another page (the conversation is kept) and on Escape.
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
  const ask = useMutation({
    mutationFn: (text: string) =>
      staffApi().askAssistant({
        message: text,
        history: messages.filter((m) => !m.error).slice(-12).map((m) => ({ role: m.role, content: m.text }))
      }),
    onSuccess: (r: StaffAssistantReply) => {
      qc.setQueryData(STATUS_KEY, r.status);
      setMessages((m) => [...m, { id: next.current++, role: 'assistant', text: r.answer, steps: r.steps.map((s) => s.label), links: r.links }]);
    },
    onError: (e) => {
      void qc.invalidateQueries({ queryKey: STATUS_KEY });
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
  return (
    <ChatPanel
      open={open}
      onOpenChange={onOpenChange}
      closeLabel={t('st.lola.minimise')}
      title={t('st.lola.title')}
      description={t('st.lola.description')}
      header={
        <>
          <span className="grid size-9 flex-none place-items-center rounded-pill bg-gold-500 text-xl text-[var(--at-ink-1000)]" aria-hidden>
            <Sparkle weight="fill" />
          </span>
          <span className="flex flex-1 flex-col leading-tight">
            <strong>{t('st.lola.title')}</strong>
            <span className="text-xs opacity-80">{t('st.lola.description')}</span>
          </span>
        </>
      }
    >
      <div className="flex h-full min-h-0 flex-col gap-3">
        {s ? (
          <div className="rounded-md bg-surface-muted px-3 py-2 text-xs" data-testid="lola-remaining">
            <span className="text-muted">{t('st.lola.remaining', { n: s.remaining, total: s.dailyMessages })}</span> · <span>{t('st.lola.readOnly')}</span>
          </div>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite" data-testid="lola-messages">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-3">
              <p className="m-0 flex items-start gap-2 text-sm">
                <Sparkle size={18} aria-hidden className="mt-0.5 shrink-0 text-gold-600" />
                <span>{t('st.lola.greeting')}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {CHIPS.map((c) => (
                  <Button key={c} size="sm" variant="neutral" disabled={ask.isPending || spent} onClick={() => send(t(`st.lola.chip.${c}`))}>
                    {t(`st.lola.chip.${c}`)}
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
              {m.links?.length ? (
                <div className="flex flex-col items-start gap-1">
                  {m.links.map((l, i) => {
                    const href = recordHref(l.resource, l.id);
                    return href ? (
                      <Link key={`${m.id}-l${i}`} href={href} onClick={() => onOpenChange(false)} className="inline-flex items-center rounded-pill border border-border px-3 py-1 text-sm font-semibold no-underline hover:no-underline">
                        {l.label}
                      </Link>
                    ) : null;
                  })}
                </div>
              ) : null}
            </div>
          ))}
          {ask.isPending ? (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Spinner /> {t('st.lola.thinking')}
            </div>
          ) : null}
          <div ref={end} />
        </div>
        <ChatComposer
          value={draft}
          onChange={setDraft}
          onSubmit={() => send(draft)}
          placeholder={spent ? t('st.lola.spent') : t('st.lola.placeholder')}
          ariaLabel={t('st.lola.placeholder')}
          sendLabel={t('st.lola.send')}
          disabled={spent}
          busy={ask.isPending}
          mic={
            <MicButton
              bare
              listening={dictation.listening}
              unavailable={dictation.unavailable}
              onToggle={toggleMic}
              startLabel={t('st.lola.mic.start')}
              stopLabel={t('st.lola.mic.stop')}
              reason={micReason}
            />
          }
        />
        <p className="m-0 min-h-4 text-xs text-muted" role="status" data-testid="lola-mic-status">
          {micMessage}
        </p>
      </div>
    </ChatPanel>
  );
}
