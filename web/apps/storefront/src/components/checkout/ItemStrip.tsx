import { type CheckoutSummary } from '@afrotransact/api-client';
import { ImagePlaceholder } from '@afrotransact/ui';

import styles from './Checkout.module.css';

const SHOWN = 4;

/** The items of the order as small photos with the quantity, so the shopper sees what they are paying for at every step. */
export function ItemStrip({ s, names = false }: { s: CheckoutSummary; names?: boolean }) {
  const lines = s.packages.flatMap((p) => p.lines);
  if (!lines.length) return null;
  const shown = lines.slice(0, SHOWN);
  const more = lines.length - shown.length;
  return (
    <ul className={names ? styles.stripNames : styles.strip} data-testid="item-strip" aria-label={lines.map((l) => `${l.quantity} × ${l.title}`).join(', ')}>
      {shown.map((l) => (
        <li key={l.lineId} className={styles.stripItem}>
          <span className={styles.stripPhoto}>
            <ImagePlaceholder src={l.imageUrl} alt="" className={styles.stripImg} />
            {l.quantity > 1 ? <span className={styles.stripQty}>{l.quantity}</span> : null}
          </span>
          {names ? <span className={styles.stripName}>{l.title}</span> : null}
        </li>
      ))}
      {more > 0 ? <li className={styles.stripMore}>+{more}</li> : null}
    </ul>
  );
}
