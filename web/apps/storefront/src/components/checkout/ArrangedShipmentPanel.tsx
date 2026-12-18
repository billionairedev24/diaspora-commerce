'use client';

import { accountQueries, type Address, shopperQueries } from '@afrotransact/api-client';
import { Button, buttonClassName, Plus } from '@afrotransact/ui';
import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AddressDialog } from '@/components/account/AddressDialog';
import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { LOGIN_START_PATH } from '@/lib/links';

import { AskForQuote } from './AskForQuote';
import styles from './DeliveryQuotes.module.css';

export interface ArrangedShipmentPanelProps {
  lines: Array<{ variantAtin: string; quantity: number }>;
  onRequested?: (id: string) => void;
}

const addressLabel = (a: Address) => `${a.name} — ${a.line1}, ${a.city}, ${a.state} ${a.zip}`;

/**
 * Opt-in arranged shipment request panel used on Product and Cart pages when standard delivery is unavailable to
 * the shopper's destination. Handles guest sign-in prompt, saved address selection, inline new address creation,
 * and submitting the quote request for those exact items without adding unshippable items to the cart.
 */
export function ArrangedShipmentPanel({ lines, onRequested }: ArrangedShipmentPanelProps) {
  const t = useT();
  const api = browserApi();
  const pathname = usePathname() ?? '/';
  const { data: me, isPending: meLoading } = useQuery(accountQueries.me(api));
  const signedIn = !!me?.authenticated;
  const { data: addresses = [], isPending: addrLoading } = useQuery({
    ...shopperQueries.addresses(api),
    enabled: signedIn
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addrOpen, setAddrOpen] = useState(false);

  const chosen = useMemo(
    () => addresses.find((a) => a.id === selectedId) ?? addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses, selectedId]
  );

  if (meLoading || (signedIn && addrLoading)) return null;

  if (!signedIn) {
    const loginHref = `${LOGIN_START_PATH}?${new URLSearchParams({ returnTo: pathname }).toString()}`;
    return (
      <div className={styles.box} data-testid="arranged-shipment-signin">
        <p className={styles.boxTitle}>{t('dq.arranged.title')}</p>
        <p className={styles.text}>{t('dq.arranged.signInHint')}</p>
        <div className={styles.actions}>
          <a href={loginHref} className={buttonClassName({ size: 'sm' })}>
            {t('dq.ask.signIn')}
          </a>
        </div>
      </div>
    );
  }

  if (!chosen) {
    return (
      <div className={styles.box} data-testid="arranged-shipment-no-address">
        <p className={styles.boxTitle}>{t('dq.arranged.title')}</p>
        <p className={styles.text}>{t('dq.arranged.addAddressHint')}</p>
        <div className={styles.actions}>
          <Button type="button" size="sm" onClick={() => setAddrOpen(true)} data-testid="arranged-add-address">
            <Plus aria-hidden /> {t('co.addAddress')}
          </Button>
        </div>
        <AddressDialog open={addrOpen} onOpenChange={setAddrOpen} address={null} onSaved={(a) => setSelectedId(a.id)} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--at-space-2)' }} data-testid="arranged-shipment-panel">
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--at-text-xs)' }}>
        <span>{t('dq.arranged.deliverTo')}</span>
        <select
          className="at-select"
          value={chosen.id}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label={t('dq.arranged.deliverTo')}
        >
          {addresses.map((a) => (
            <option key={a.id} value={a.id}>
              {addressLabel(a)}
            </option>
          ))}
        </select>
      </label>
      <div>
        <button type="button" className="link-button" style={{ fontSize: 'var(--at-text-xs)' }} onClick={() => setAddrOpen(true)}>
          <Plus aria-hidden /> {t('co.addAddress')}
        </button>
      </div>
      <AskForQuote
        addressId={chosen.id}
        place={`${chosen.city}, ${chosen.state} ${chosen.zip}`}
        lines={lines}
        onRequested={onRequested}
      />
      <AddressDialog open={addrOpen} onOpenChange={setAddrOpen} address={null} onSaved={(a) => setSelectedId(a.id)} />
    </div>
  );
}
