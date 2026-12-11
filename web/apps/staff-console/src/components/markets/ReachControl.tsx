'use client';

import { type ResourceRow, staffKeys } from '@afrotransact/api-client';
import { Button, TextField, useToast } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { problemMessage } from '@/components/ui/States';
import { staffApi } from '@/lib/api';

const PAGE = 100;

/** Every place's reach, keyed by the place ("state:US:TX", "city:US:TX:Houston"): read page by page (a page is at most 100 rows). */
export function useReach(): { rows: Map<string, ResourceRow>; failed: boolean } {
  const api = staffApi();
  const q = useQuery({
    queryKey: [...staffKeys.resource('delivery-reach'), 'all'],
    staleTime: 15_000,
    queryFn: async ({ signal }) => {
      const out: ResourceRow[] = [];
      for (let page = 0; page < 50; page++) {
        const p = await api.listResource('delivery-reach', { page, size: PAGE }, signal);
        out.push(...p.rows);
        if (p.rows.length < PAGE || out.length >= (p.total ?? out.length)) break;
      }
      return out;
    }
  });
  return { rows: new Map((q.data ?? []).map((r) => [r.id, r])), failed: q.isError };
}

/**
 * How far AfroTransact goes from a place: shown on its row and set there, not in a table of its own. A state that covers every city is measured
 * from our depots, a listed city from itself; beyond it a shopper is offered a quote or a call. Empty means no reach.
 */
export function ReachControl({ id, place, reach, canEdit }: { id: string; place: string; reach: ReturnType<typeof useReach>; canEdit: boolean }) {
  const api = staffApi();
  const qc = useQueryClient();
  const toast = useToast();
  const row = reach.rows.get(id);
  const miles = row ? String(row.cells.miles ?? '') : '';
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const bad = draft.trim() !== '' && !/^[0-9]{1,3}$/.test(draft.trim()) ? 'Use a number of miles, 1 to 200.' : undefined;
  const save = useMutation({
    mutationFn: (value: string) => api.updateRecord('delivery-reach', id, { miles: value.trim() }, null),
    onSuccess: async (_d, value) => {
      toast.show(value.trim() ? `${place}: we go ${value.trim()} miles` : `${place}: no reach`);
      setOpen(false);
      await qc.invalidateQueries({ queryKey: staffKeys.resource('delivery-reach') });
    },
    onError: (e) => toast.show(problemMessage(e), 'error')
  });
  if (reach.failed) return <span className="text-xs text-danger">Could not load how far we go. Reload the page to try again.</span>;
  if (!row) return null;
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs" data-testid="reach-control">
      {open ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!bad) save.mutate(draft);
          }}
        >
          <TextField label={`How far we go from ${row.cells.from ?? 'here'} (miles)`} value={draft} error={bad} inputMode="numeric" placeholder="50" onChange={(e) => setDraft(e.currentTarget.value)} className="w-40" />
          <Button size="sm" type="submit" loading={save.isPending} disabled={!!bad}>
            Save
          </Button>
          {miles ? (
            <Button size="sm" variant="neutral" type="button" onClick={() => save.mutate('')} disabled={save.isPending}>
              Remove reach
            </Button>
          ) : null}
          <Button size="sm" variant="neutral" type="button" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <span className={miles ? 'font-semibold text-text' : 'text-muted'}>{miles ? `We go ${miles} mi from ${String(row.cells.from)}` : 'No delivery reach yet'}</span>
          {canEdit ? (
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-link underline"
              aria-label={`${miles ? 'Change' : 'Set'} how far we go from ${place}`}
              onClick={() => {
                setDraft(miles);
                setOpen(true);
              }}
            >
              {miles ? 'Change' : 'Set distance'}
            </button>
          ) : null}
        </>
      )}
    </span>
  );
}
