import { type HomeBlock } from '@afrotransact/api-client';
import { cookies } from 'next/headers';

import { HandoffLink as Link } from '@/components/shell/HandoffLink';
import { getT } from '@/i18n/server';
import { searchHref } from '@/lib/api/queries';
import { serverApi } from '@/lib/api/server';

import { COMMUNITY_COOKIE, CommunityChips } from './CommunityChips';
import styles from './CommunityTable.module.css';
import { RailSection } from './HomeSections';

/**
 * The home page's community entry: "What's on your table this week?" with the communities that are live, then, for the
 * remembered community, a short banner and a rail of what can be cooked now. Without a choice it is only the chips (the
 * rest of the page is unchanged). The cookie is matched against the live list, never trusted.
 */
export async function CommunityTable({ block }: { block: HomeBlock }) {
  const cells = (block.cells ?? []).filter((c) => c.key);
  if (cells.length === 0) return null;
  const t = await getT();
  const jar = await cookies();
  const saved = jar.get(COMMUNITY_COOKIE)?.value ?? null;
  const current = cells.find((c) => c.key === saved) ?? null;
  let items: Awaited<ReturnType<Awaited<ReturnType<typeof serverApi>>['search']>>['hits'] = [];
  if (current) {
    try {
      const api = await serverApi();
      const page = await api.search({ q: '', department: null, community: current.labels?.en || current.label, fulfilment: null, sellerKind: null, minRating: null, price: null, maxDays: null, sort: 'relevance', page: 0, size: 12 } as Parameters<typeof api.search>[0]);
      items = page.hits;
    } catch {
      items = [];
    }
  }
  const see = current ? searchHref({ community: current.labels?.en || current.label }) : null;
  return (
    <section className={styles.table} aria-labelledby="community-table-h" data-testid="community-table">
      <h2 id="community-table-h" className={styles.title}>
        {t('home.community.title')}
      </h2>
      <CommunityChips
        chips={cells.map((c) => ({ key: c.key as string, label: c.label }))}
        selected={current ? (current.key as string) : null}
        allLabel={t('home.community.all')}
        groupLabel={t('home.community.title')}
      />
      {current && see ? (
        <>
          <div className={styles.banner}>
            <div>
              <h3 className={styles.bannerTitle}>{t('home.community.banner', { community: current.label })}</h3>
              <p className={styles.bannerText}>{t('home.community.bannerText', { community: current.label })}</p>
            </div>
            <Link href={see} className={styles.cta}>
              {t('home.community.shop', { community: current.label })}
            </Link>
          </div>
          {items.length > 0 ? <RailSection rail={{ id: `community-${current.key}`, title: t('home.community.rail'), href: see, items }} /> : null}
        </>
      ) : null}
    </section>
  );
}
