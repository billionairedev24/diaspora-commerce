'use client';

import { type ModuleKey, type NavGroup, type OrgSummary, type SellerSession } from '@afrotransact/api-client';
import { cx, Menu, MenuGroup, MenuItem } from '@afrotransact/ui';
import { CaretDown, CaretUp, CaretUpDown, Check, Gear } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n/t';
import { MODULE_ICONS } from '@/lib/modules';
import { hrefOf } from '@/lib/routes';
import { useFeatures } from '@/lib/runtime-config';

/** Modules that live under Settings now (shown there, not in the sidebar). */
const SETTINGS_MODULES = new Set<ModuleKey>(['team']);
/** Sellers keep their own stock: AfroTransact never holds it, so there is no Inventory page. Quantity is edited in Listings. */
const HIDDEN_MODULES = new Set<ModuleKey>(['inventory']);

/** The sidebar's groups without the modules that moved into Settings; a group left empty is dropped. */
export function sidebarGroups(session: SellerSession): NavGroup[] {
  const hide = session.approved ? new Set([...SETTINGS_MODULES, ...HIDDEN_MODULES]) : HIDDEN_MODULES;
  return session.navGroups.map((g) => ({ ...g, modules: g.modules.filter((m) => !hide.has(m.key)) })).filter((g) => g.modules.length > 0);
}

function SettingsLink({ session, rail = false }: { session: SellerSession; rail?: boolean }) {
  const t = useT();
  const current = /^\/settings(\/|$)/.test(usePathname());
  if (!session.approved) return null;
  const label = t('sc.settings.title');
  if (rail) {
    return (
      <div className="border-t border-border pt-2">
        <Link
          href="/settings"
          aria-current={current ? 'page' : undefined}
          title={label}
          className={cx('relative flex size-11 items-center justify-center rounded-sm text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline', current && 'bg-gold-100 hover:bg-gold-100')}
        >
          <Gear size={20} aria-hidden weight={current ? 'fill' : 'regular'} />
          <span className="at-visually-hidden">{label}</span>
        </Link>
      </div>
    );
  }
  return (
    <Link
      href="/settings"
      data-tour="nav-settings"
      aria-current={current ? 'page' : undefined}
      className={cx(
        'flex h-[34px] items-center gap-3 rounded-sm pr-3 pl-4 text-md text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline pointer-coarse:h-11',
        current ? 'bg-gold-100 font-bold hover:bg-gold-100' : 'font-normal'
      )}
    >
      <Gear size={18} aria-hidden weight={current ? 'fill' : 'regular'} />
      <span className="flex-1 truncate">{label}</span>
    </Link>
  );
}

function orgSub(o: OrgSummary): string {
  const kind = o.kind === 'PROVIDER' ? 'Service provider' : 'Seller';
  return o.approved ? `${kind} · ${o.roleLabel}` : `${kind} · application ${o.status === 'INFO_REQUESTED' ? 'needs info' : o.status === 'DRAFT' ? 'in progress' : 'in review'}`;
}

/** Org switcher: every seller and provider organisation of the member (sellers vs providers vs both). */
export function OrgSwitcher({ session, onSwitch, busy }: { session: SellerSession; onSwitch: (orgId: string) => void; busy: boolean }) {
  const t = useT();
  const { services } = useFeatures();
  const active = session.activeOrg;
  if (!active) return null;
  const sellers = session.orgs.filter((o) => o.kind === 'SELLER');
  const providers = services ? session.orgs.filter((o) => o.kind === 'PROVIDER') : [];
  const visibleCount = sellers.length + providers.length;
  const trigger = (
    <button
      type="button"
      aria-label={`Switch organisation (current: ${active.name})`}
      aria-busy={busy || undefined}
      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left hover:bg-surface-hover"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <strong className="truncate text-md">{active.name}</strong>
        <span className="truncate text-xs text-muted">{orgSub(active)}</span>
      </span>
      {visibleCount > 1 ? <CaretUpDown size={16} aria-hidden className="flex-none text-muted" /> : null}
    </button>
  );
  if (visibleCount < 2) return trigger;
  const item = (o: OrgSummary) => (
    <MenuItem key={o.id} icon={o.id === active.id ? <Check size={16} aria-hidden /> : <span className="inline-block w-4" />} onSelect={() => onSwitch(o.id)}>
      <span className="flex flex-col">
        <span>{o.name}</span>
        <span className="text-xs text-muted">{orgSub(o)}</span>
      </span>
    </MenuItem>
  );
  return (
    <Menu trigger={trigger} align="start" width={260} label={t('sc.sidebar.organisations')}>
      {sellers.length ? (
        <MenuGroup label={t('sc.sidebar.sellerCenter')}>
          <div className="px-3 pt-1 pb-0.5 text-2xs font-bold tracking-[0.08em] text-muted uppercase">{t('sc.sidebar.sellerCenter')}</div>
          {sellers.map(item)}
        </MenuGroup>
      ) : null}
      {providers.length ? (
        <MenuGroup label={t('sc.sidebar.providerHub')}>
          <div className="px-3 pt-1 pb-0.5 text-2xs font-bold tracking-[0.08em] text-muted uppercase">{t('sc.sidebar.providerHub')}</div>
          {providers.map(item)}
        </MenuGroup>
      ) : null}
    </Menu>
  );
}

function NavGroupSection({ group, active, single }: { group: NavGroup; active: ModuleKey | null; single: boolean }) {
  const t = useT();
  const holdsActive = group.modules.some((m) => m.key === active);
  // Collapsed by default except the group holding the current page; every group folds on click.
  const [openState, setOpen] = useState<boolean | null>(null);
  const open = single || (openState ?? holdsActive);
  const hasBadge = group.modules.some((m) => (m.badge ?? 0) > 0);
  const listId = `nav-${group.key}`;
  return (
    <div className="flex flex-col gap-0.5 pb-2">
      {single ? null : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className="flex h-8 items-center gap-2 rounded-sm px-2 text-left text-2xs font-bold tracking-[0.08em] text-muted uppercase hover:bg-surface-hover"
        >
          <span className="flex-1">{group.label}</span>
          {!open && hasBadge ? <span aria-label={t('sc.sidebar.needsAttention')} className="size-1.5 rounded-pill bg-gold-500" /> : null}
          {open ? <CaretUp size={12} aria-hidden /> : <CaretDown size={12} aria-hidden />}
        </button>
      )}
      <ul id={listId} hidden={!open} className="m-0 flex list-none flex-col gap-0.5 p-0">
        {group.modules.map((m) => {
          const Icon = MODULE_ICONS[m.key];
          const current = m.key === active;
          return (
            <li key={m.key}>
              <Link
                href={hrefOf(m.key)}
                data-tour={`nav-${m.key}`}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'flex h-[34px] items-center gap-3 rounded-sm pr-3 pl-4 text-md text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline pointer-coarse:h-11',
                  current ? 'bg-gold-100 font-bold hover:bg-gold-100' : 'font-normal'
                )}
              >
                <Icon size={18} aria-hidden weight={current ? 'fill' : 'regular'} />
                <span className="flex-1 truncate">{m.label}</span>
                {m.badge ? <span className="min-w-5 rounded-pill bg-gold-500 px-1.5 text-center text-2xs font-bold text-ink-1000">{m.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Grouped sidebar: collapsible groups, role-aware entries, org switcher on top, access note at the bottom. */
export function Sidebar({ session, active, onSwitch, switching }: { session: SellerSession; active: ModuleKey | null; onSwitch: (orgId: string) => void; switching: boolean }) {
  const t = useT();
  const groups = sidebarGroups(session);
  const single = groups.length === 1;
  return (
    <nav aria-label={t('sc.sidebar.backOffice')} data-tour="sidebar" className="flex h-full flex-col gap-0.5 px-3 pt-4 pb-[calc(1rem+var(--at-chat-fab-clear,0px))]">
      <div className="pb-3" data-tour="org-switcher">
        <OrgSwitcher session={session} onSwitch={onSwitch} busy={switching} />
      </div>
      {groups.map((g) => (
        <NavGroupSection key={`${session.activeOrg?.id}-${g.key}`} group={g} active={active} single={single} />
      ))}
      <SettingsLink session={session} />
      <p className="mt-auto px-2 pt-3 text-2xs leading-normal text-subtle">
        {t('sc.sidebar.access')} <strong>{session.activeOrg?.roleLabel ?? '—'}</strong>
        <br />
        {session.accessNote}
      </p>
    </nav>
  );
}

/** Icon rail (tablets): the organisation's modules, one icon each, grouped by a rule; names as tooltips. */
export function SidebarRail({ session, active }: { session: SellerSession; active: ModuleKey | null }) {
  const t = useT();
  return (
    <nav aria-label={t('sc.sidebar.backOffice')} className="flex flex-col gap-2 px-2 pt-3 pb-[calc(0.75rem+var(--at-chat-fab-clear,0px))]">
      {sidebarGroups(session).map((g, gi) => (
        <ul key={`${session.activeOrg?.id}-${g.key}`} aria-label={g.label} className={cx('m-0 flex list-none flex-col items-center gap-1 p-0', gi > 0 && 'border-t border-border pt-2')}>
          {g.modules.map((m) => {
            const Icon = MODULE_ICONS[m.key];
            const current = m.key === active;
            return (
              <li key={m.key}>
                <Link
                  href={hrefOf(m.key)}
                  aria-current={current ? 'page' : undefined}
                  title={m.label}
                  className={cx('relative flex size-11 items-center justify-center rounded-sm text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline', current && 'bg-gold-100 hover:bg-gold-100')}
                >
                  <Icon size={20} aria-hidden weight={current ? 'fill' : 'regular'} />
                  <span className="at-visually-hidden">{m.badge ? `${m.label} (${m.badge})` : m.label}</span>
                  {m.badge ? <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-pill bg-gold-500" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
      <SettingsLink session={session} rail />
    </nav>
  );
}
