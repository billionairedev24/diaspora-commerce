'use client';

import { isApiError, siteQueries } from '@afrotransact/api-client';
import { Button, MapPin, TextField } from '@afrotransact/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { usePathname, useSearchParams } from 'next/navigation';
import { type FormEvent, type ReactNode, useState } from 'react';

import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';

import styles from './NotAvailableHere.module.css';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * The shopper's place is not served yet: say so in plain words and take an email so we can tell them when we are. It stands in for
 * the shop's pages as soon as the place is known (never let someone browse, fill a cart and fill in checkout only to fail at the
 * end); the header stays so the place can be changed, and help, account and order pages stay reachable. Renders its children when the
 * place is served or still unknown.
 */
const OPEN_PATHS = ['/p', '/cart', '/help', '/about', '/careers', '/orders', '/account', '/legal', '/gift-cards'];

export function SiteLocationGate({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '';
  if (OPEN_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return <>{children}</>;
  return <NotAvailableHere source="site">{children}</NotAvailableHere>;
}

export function NotAvailableHere({ children, source }: { children: ReactNode; source: 'site' | 'checkout' }) {
  const api = browserApi();
  const loc = useQuery(siteQueries.deliveryLocation(api));
  const searchParams = useSearchParams();
  if (source === 'checkout' && searchParams?.get('quote')) return <>{children}</>;
  if (!loc.data || loc.data.serviceable) return <>{children}</>;
  return <NotAvailableCard city={loc.data.city || loc.data.label} message={loc.data.message} source={source} />;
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
          <button type="button" className="link-button" onClick={() => document.getElementById('header-location')?.click()}>
            {t('na.change')}
          </button>
          <p className={styles.fine}>{t('na.fine')}</p>
        </form>
      )}
    </section>
  );
}
