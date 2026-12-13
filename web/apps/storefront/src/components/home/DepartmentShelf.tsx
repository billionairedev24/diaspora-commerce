import { type SiteDepartment } from '@afrotransact/api-client';

import { HandoffLink as Link } from '@/components/shell/HandoffLink';
import { getLocale, getT } from '@/i18n/server';
import { searchHref } from '@/lib/api/queries';
import { departmentLabel } from '@/lib/nav/labels';

import styles from './DepartmentShelf.module.css';
import { HomePhoto } from './modules/HomePhoto';

/**
 * "Shop by category" right under the hero: a photo tile for every department that has something to buy, so the home page always
 * says what the store sells, whatever the rest of the page has to show today. Nothing is drawn when no department has products.
 */
export async function DepartmentShelf({ departments }: { departments: SiteDepartment[] }) {
  const t = await getT();
  const locale = await getLocale();
  const shown = departments.filter((d) => d.count > 0).slice(0, 8);
  if (shown.length === 0) return null;
  return (
    <section className={styles.shelf} aria-labelledby="home-departments">
      <div className={styles.head}>
        <h2 id="home-departments" className={styles.title}>
          {t('home.departments')}
        </h2>
        <Link href={searchHref({})} className={styles.all}>
          {t('home.allProducts')}
        </Link>
      </div>
      <ul className={styles.grid}>
        {shown.map((d) => (
          <li key={d.key}>
            <Link href={d.href ?? searchHref({ department: d.name })} className={styles.tile}>
              <HomePhoto src={d.imageUrl ?? undefined} ratio="4 / 3" />
              <span className={styles.name}>{departmentLabel(d, locale, t)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
