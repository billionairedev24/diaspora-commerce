'use client';

import { EMPTY_NAVIGATION, type ProductSummary } from '@afrotransact/api-client';
import { useFormatters, useLocale } from '@afrotransact/i18n/react';
import { CaretDown, Check, ImagePlaceholder, MagnifyingGlass, Stars } from '@afrotransact/ui';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Fragment, type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';

import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { searchHref, searchQueries, siteQueries } from '@/lib/api/queries';
import { useFeatures } from '@/lib/features/FeaturesProvider';
import { launchedNavigation } from '@/lib/features/flags';
import { productHref } from '@/lib/links';
import { departmentLabel } from '@/lib/nav/labels';

import styles from './SearchBox.module.css';

type Option = { kind: 'phrase'; text: string; department: string | null; typed: number } | { kind: 'product'; product: ProductSummary };
type DeptOption = { value: string; label: string; href: string | null };

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Header search with typeahead: phrases (the first scoped to a department) plus up to five products. */
export function SearchBox() {
  const fmt = useFormatters();
  const t = useT();
  const locale = useLocale();
  const { data: navData } = useQuery(siteQueries.navigation(browserApi()));
  const feat = useFeatures();
  const departments = launchedNavigation(navData ?? EMPTY_NAVIGATION, feat).all;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const listId = `sb${useId().replace(/:/g, '')}`;
  const deptListId = `${listId}-dept`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const deptBtnRef = useRef<HTMLButtonElement>(null);
  const onResults = pathname === '/s';
  const urlQuery = onResults ? (params.get('q') ?? '') : '';
  const urlDept = onResults ? (params.get('dept') ?? '') : '';
  const [query, setQuery] = useState(urlQuery);
  const [dept, setDept] = useState(urlDept);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [deptOpen, setDeptOpen] = useState(false);
  const [deptActive, setDeptActive] = useState(-1);
  const debounced = useDebounced(query.trim(), 120);
  const { data } = useQuery({ ...searchQueries.suggestions(browserApi(), debounced), enabled: open && debounced.length > 0 });

  useEffect(() => {
    setQuery(urlQuery);
    setDept(urlDept);
  }, [pathname, urlQuery, urlDept]);

  useEffect(() => {
    if (!deptOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setDeptOpen(false);
        setDeptActive(-1);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [deptOpen]);

  const deptOptions = useMemo<DeptOption[]>(
    () => [
      { value: '', label: t('header.all'), href: null },
      ...departments.map((d) => ({ value: d.name, label: departmentLabel(d, locale, t), href: d.href ?? null }))
    ],
    [departments, locale, t]
  );

  const selectedDeptLabel = deptOptions.find((o) => o.value === dept)?.label ?? (dept || t('header.all'));
  const deptOptId = (i: number) => `${deptListId}-${i}`;

  const openDeptMenu = () => {
    const idx = Math.max(
      0,
      deptOptions.findIndex((o) => o.value === dept)
    );
    setOpen(false);
    setActive(-1);
    setDeptOpen(true);
    setDeptActive(idx);
  };

  const pickDepartment = (opt: DeptOption) => {
    setDept(opt.value);
    setDeptOpen(false);
    setDeptActive(-1);
    const text = query.trim();
    if (!text && opt.href) {
      router.push(opt.href);
      return;
    }
    router.push(searchHref({ q: text, department: opt.value || null }));
  };

  const onDeptKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = deptOptions.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!deptOpen) {
        openDeptMenu();
      } else if (n) {
        setDeptActive((i) => (i + 1) % n);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!deptOpen) {
        openDeptMenu();
      } else if (n) {
        setDeptActive((i) => (i - 1 + n) % n);
      }
    } else if (e.key === 'Home' && deptOpen && n) {
      e.preventDefault();
      setDeptActive(0);
    } else if (e.key === 'End' && deptOpen && n) {
      e.preventDefault();
      setDeptActive(n - 1);
    } else if (e.key === 'Escape' && deptOpen) {
      e.preventDefault();
      setDeptOpen(false);
      setDeptActive(-1);
      deptBtnRef.current?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (deptOpen) {
        e.preventDefault();
        const chosen = deptOptions[deptActive];
        if (chosen) pickDepartment(chosen);
      }
    } else if (e.key === 'Tab' && deptOpen) {
      setDeptOpen(false);
      setDeptActive(-1);
    }
  };

  const options = useMemo<Option[]>(() => {
    if (!data || !query.trim()) return [];
    const typed = query.trim().toLowerCase();
    return [
      ...data.phrases.map((p) => ({ kind: 'phrase' as const, text: p.text, department: p.department, typed: p.text.toLowerCase().startsWith(typed) ? typed.length : 0 })),
      ...data.products.map((product) => ({ kind: 'product' as const, product }))
    ];
  }, [data, query]);

  const go = (o: Option | null) => {
    setOpen(false);
    setActive(-1);
    if (o?.kind === 'product') {
      setQuery('');
      router.push(productHref(o.product.atin));
      return;
    }
    const text = o ? o.text : query.trim();
    const department = o ? o.department : dept || null;
    if (!text && !o && department) {
      const match = departments.find((d) => d.name === department);
      if (match?.href) {
        router.push(match.href);
        return;
      }
    }
    router.push(searchHref({ q: text, department }));
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const n = options.length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % n);
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      setActive((a) => (a - 1 + n) % n);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    } else if (e.key === 'Enter' && open && active >= 0 && options[active]) {
      e.preventDefault();
      go(options[active] ?? null);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(null);
  };

  const show = open && options.length > 0;
  const phrases = options.filter((o) => o.kind === 'phrase');
  const products = options.filter((o) => o.kind === 'product');
  const optId = (i: number) => `${listId}-${i}`;

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <form role="search" className={styles.form} onSubmit={submit}>
        <button
          ref={deptBtnRef}
          type="button"
          className={styles.dept}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={deptOpen}
          aria-controls={deptListId}
          aria-label={t('header.department')}
          aria-activedescendant={deptOpen && deptActive >= 0 ? deptOptId(deptActive) : undefined}
          onClick={() => {
            if (deptOpen) {
              setDeptOpen(false);
              setDeptActive(-1);
            } else {
              openDeptMenu();
            }
          }}
          onKeyDown={onDeptKey}
        >
          <span className={styles.deptLabel}>{selectedDeptLabel}</span>
          <CaretDown size={12} className={styles.deptCaret} aria-hidden />
        </button>
        <input
          className={styles.input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setDeptOpen(false);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setDeptOpen(false);
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
          placeholder={t('header.searchPlaceholder')}
          aria-label={t('header.search')}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={listId}
          aria-activedescendant={show && active >= 0 ? optId(active) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          name="q"
        />
        <button type="submit" className={styles.submit} aria-label={t('header.search')}>
          <MagnifyingGlass size={20} aria-hidden />
        </button>
      </form>
      {deptOpen && (
        <ul id={deptListId} role="listbox" className={styles.deptList} aria-label={t('header.department')}>
          {deptOptions.map((o, i) => {
            const selected = o.value === dept;
            return (
              <li
                key={o.value || '__all'}
                id={deptOptId(i)}
                role="option"
                aria-selected={selected}
                data-active={i === deptActive ? 'true' : undefined}
                className={styles.deptOption}
                onMouseEnter={() => setDeptActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickDepartment(o)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pickDepartment(o);
                  }
                }}
              >
                <span className={styles.deptCheck} aria-hidden>
                  {selected ? <Check size={14} /> : null}
                </span>
                <span>{o.label}</span>
              </li>
            );
          })}
        </ul>
      )}
      {show && (
        <ul id={listId} role="listbox" className={styles.list} aria-label={t('search.suggestions')}>
          {phrases.length > 0 && (
            <li role="presentation" className={styles.head}>
              {t('search.suggestions')}
            </li>
          )}
          {phrases.map((o, i) =>
            o.kind === 'phrase' ? (
              <li
                key={`p-${o.text}-${o.department ?? ''}-${i}`}
                id={optId(i)}
                role="option"
                aria-selected={i === active}
                className={styles.option}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(o);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <MagnifyingGlass className={styles.optionIcon} aria-hidden />
                <span className={styles.phrase}>
                  {o.text.slice(0, o.typed)}
                  <strong>{o.text.slice(o.typed)}</strong>
                </span>
                {o.department && <span className={styles.scope}>{t('search.in', { department: o.department })}</span>}
              </li>
            ) : null
          )}
          {products.length > 0 && (
            <li role="presentation" className={styles.head}>
              {t('search.products')}
            </li>
          )}
          {products.map((o, j) => {
            if (o.kind !== 'product') return null;
            const i = phrases.length + j;
            const p = o.product;
            const details: ReactNode[] = [];
            if (p.brand) details.push(p.brand);
            if (p.department) details.push(p.department);
            if (p.reviewCount > 0) {
              details.push(<Stars key="rating" rating={p.rating} reviewCount={p.reviewCount} size={11} reviewsLabel={(c) => t('pdp.ratings', { count: c })} ratingLabel={(r) => t('card.rating', { rating: r })} locale={fmt.tag} />);
            }
            if (!p.inStock) details.push(t('search.unavailable'));
            return (
              <li
                key={p.atin}
                id={optId(i)}
                role="option"
                aria-selected={i === active}
                className={`${styles.option} ${styles.product}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(o);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className={styles.thumb}>
                  <ImagePlaceholder alt="" src={p.imageUrl} />
                </span>
                <span>
                  <span className={styles.pname}>{p.title}</span>
                  {details.length > 0 && (
                    <span className={styles.pmeta}>
                      {details.map((d, k) => (
                        <Fragment key={k}>
                          {k > 0 && ' · '}
                          {d}
                        </Fragment>
                      ))}
                    </span>
                  )}
                </span>
                <strong className={styles.price}>{fmt.money(p.priceMinor, p.currency)}</strong>
              </li>
            );
          })}
          <li role="presentation" className={styles.foot}>
            {t('search.hint')}
          </li>
        </ul>
      )}
    </div>
  );
}
