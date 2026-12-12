'use client';

import { isApiError, siteQueries } from '@afrotransact/api-client';
import { Button, MapPin, TextField } from '@afrotransact/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useState } from 'react';

import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';

import styles from './NotAvailableHere.module.css';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * The shopper's place is not served yet: say so in plain words and take an email so we can tell them when we are. Shown instead of
 * the cart's and checkout's steps (never let someone fill in everything only to fail at the end). Renders nothing when the place is
 * served or still unknown.
 */
export function NotAvailableHere({ children, source }: { children: ReactNode; source: 'cart' | 'checkout' }) {
  // The cart stays usable (the shopper can still change or remove items) with the notice above it; checkout is replaced by it.
  const api = browserApi();
  const loc = useQuery(siteQueries.deliveryLocation(api));
  if (!loc.data || loc.data.serviceable) return <>{children}</>;
  const card = <NotAvailableCard city={loc.data.city || loc.data.label} message={loc.data.message} source={source} />;
  return source === 'cart' ? (
    <>
      {card}
      {children}
    </>
  ) : (
    card
  );
}

function NotAvailableCard({ city, message, source }: { city: string; message?: string; source: string }) {
  const t = useT();
  const api = browserApi();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api.notifyWhenAvailable({ email: email.trim(), name: name.trim() || undefined, source }),
    onError: (e) => setError(isApiError(e) ? (e.fieldErrors.email ?? e.message) : t('auth.genericError'))
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!EMAIL.test(email.trim())) {
      setError(t('na.emailInvalid'));
      return;
    }
    save.mutate();
  };
  return (
    <section className={styles.card} aria-labelledby="na-title" data-testid="not-available-here">
      <MapPin className={styles.pin} weight="fill" aria-hidden />
      <h1 id="na-title" className={styles.title}>
        {t('na.title', { city })}
      </h1>
      <p className={styles.lead}>{message || t('na.lead')}</p>
      {save.isSuccess ? (
        <p className={styles.thanks} role="status" data-testid="not-available-thanks">
          {t('na.thanks', { email: email.trim(), city })}
        </p>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <p className={styles.ask}>{t('na.ask')}</p>
          <TextField label={t('na.name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
          <TextField label={t('na.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} autoComplete="email" maxLength={254} required />
          <Button type="submit" size="lg" loading={save.isPending} data-testid="not-available-submit">
            {t('na.cta')}
          </Button>
          <p className={styles.fine}>{t('na.fine')}</p>
        </form>
      )}
    </section>
  );
}
