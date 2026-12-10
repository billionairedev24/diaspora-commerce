'use client';

import { staffQueries } from '@afrotransact/api-client';
import { Button } from '@afrotransact/ui';
import { useQueries, useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ResourceTable } from '@/components/resources/ResourceTable';
import { staffApi } from '@/lib/api';

/** What waits for a person in the catalog, as one queue: pick the kind of item, each with how many are waiting. */
export const REVIEW_TYPES = [
  { resource: 'moderation', label: 'Listings and reviews', status: 'PENDING' },
  { resource: 'change-requests', label: 'Change requests', status: 'PENDING' },
  { resource: 'wrong-matches', label: 'Wrong matches', status: 'PENDING' },
  { resource: 'duplicate-pages', label: 'Duplicate pages', status: 'PENDING' },
  { resource: 'held-images', label: 'Held images', status: undefined }
] as const;

type ReviewType = (typeof REVIEW_TYPES)[number];

function useWaiting(t: ReviewType): number | null {
  const api = staffApi();
  const q = useQuery({ ...staffQueries.page(api, t.resource, { status: t.status, page: 0, size: 1 }), staleTime: 30_000 });
  return q.data ? q.data.total : null;
}

/** The total over every kind (the tab's number). */
export function useReviewTotal(enabled: boolean): number {
  const api = staffApi();
  const results = useQueries({
    queries: REVIEW_TYPES.map((t) => ({ ...staffQueries.page(api, t.resource, { status: t.status, page: 0, size: 1 }), staleTime: 30_000, enabled }))
  });
  return results.reduce((n, r) => n + (r.data?.total ?? 0), 0);
}

function TypeButton({ type, active, onPick }: { type: ReviewType; active: boolean; onPick: () => void }) {
  const n = useWaiting(type);
  return (
    <Button size="sm" variant={active ? 'secondary' : 'neutral'} aria-pressed={active} onClick={onPick}>
      {type.label}
      {n !== null && n > 0 ? ` (${n.toLocaleString()})` : ''}
    </Button>
  );
}

export function ReviewQueue({ initial }: { initial?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get('type') ?? initial;
  const current = REVIEW_TYPES.find((t) => t.resource === requested) ?? REVIEW_TYPES[0];
  const pick = (resource: string) => {
    const next = new URLSearchParams(params.toString());
    next.set('tab', 'review');
    next.set('type', resource);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Kind of item" className="flex flex-wrap gap-1.5">
        {REVIEW_TYPES.map((t) => (
          <TypeButton key={t.resource} type={t} active={t.resource === current.resource} onPick={() => pick(t.resource)} />
        ))}
      </div>
      <ResourceTable key={current.resource} resource={current.resource} urlPrefix={current.resource} statusFilter={current.resource !== 'held-images'} defaultStatus={current.status} />
    </div>
  );
}
