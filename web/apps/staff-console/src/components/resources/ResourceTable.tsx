'use client';

import { type FieldValue, isApiError, type OneTimeSecret, type ResourceKey, type ResourceRow, staffKeys, staffQueries } from '@afrotransact/api-client';
import { DataTable, rowActionsColumn, type TableExportRequest, useTableState } from '@afrotransact/data-table';
import { Button, Dialog, useToast } from '@afrotransact/ui';
import { Plus } from '@phosphor-icons/react/ssr';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { OrgDepartmentsSection } from '@/components/departments/OrgDepartmentsSection';
import { OrderSheet } from '@/components/orders/OrderSheet';
import { ErrorState, problemMessage } from '@/components/ui/States';
import { useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { idempotencyKey } from '@/lib/format';
import { useSheetUrl } from '@/lib/use-sheet-url';

import { BULK_ACTIONS, BulkActions } from './BulkActions';
import { Cell, columnLabel, DeviceCell } from './cells';
import { FormFields } from './FormFields';
import { RecordSheet } from './RecordSheet';
import { RevealDialog } from './RevealDialog';

/**
 * Server-driven table of one resource on the shared DataTable: columns, rows and the create form come from the BFF; one
 * search over every column and any sort run on the BFF (?q=, ?sort=); rows can be selected for bulk actions and
 * exports; clicking a row opens its detail sheet (?open=<id>, so other pages can link to a record). Pages that show
 * several resource tables (tabs) give each a URL prefix. `statusFilter` adds one chip per status the BFF names (the
 * review queue of referrals is one tap away); it is off for tables that do not need it.
 */
export function ResourceTable({
  resource,
  urlPrefix,
  statusFilter = false,
  defaultStatus = '',
  fixedStatus
}: {
  resource: ResourceKey;
  urlPrefix?: string;
  statusFilter?: boolean;
  defaultStatus?: string;
  /** A status always sent and never shown as chips (the same table filtered for one page, like Customers). */
  fixedStatus?: string;
}) {
  const t = useT();
  const api = staffApi();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sheet = useSheetUrl('open', ['do']);
  const openId = sheet.value;
  const state = useTableState({ searchParams: params, prefix: urlPrefix });
  const [creating, setCreating] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [createError, setCreateError] = useState<string | null>(null);
  /** A secret the new record came with (a new OAuth client secret): shown once, kept out of the query cache. */
  const [reveal, setReveal] = useState<{ recordId: string; secret: OneTimeSecret } | null>(null);

  const statusParam = urlPrefix ? `${urlPrefix}.status` : 'status';
  const status = fixedStatus ?? (statusFilter ? (params.get(statusParam) ?? defaultStatus) : '');
  const setStatus = (value: string) => {
    const next = new URLSearchParams(params.toString());
    // A table with a default tab keeps an explicit choice in the URL ("All" must not fall back to the default).
    if (value || defaultStatus) next.set(statusParam, value || 'ALL');
    else next.delete(statusParam);
    next.delete(urlPrefix ? `${urlPrefix}.page` : 'page');
    next.delete('open');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const query = useQuery({
    ...staffQueries.page(api, resource, { q: state.q || undefined, status: status || undefined, sort: state.sort, page: state.pagination.pageIndex, size: state.pagination.pageSize, cursor: state.cursor }),
    placeholderData: keepPreviousData
  });
  const data = query.data;

  const setOpen = (id: string | null) => (id ? sheet.open(id) : sheet.close());

  const create = useMutation({
    mutationFn: (values: Record<string, FieldValue>) => api.createRecord(resource, values, idempotencyKey()),
    onSuccess: (r) => {
      const { reveal: secret, ...sheet } = r;
      qc.setQueryData(staffKeys.record(resource, r.id), sheet);
      if (secret) setReveal({ recordId: r.id, secret });
      void qc.invalidateQueries({ queryKey: staffKeys.resource(resource) });
      setCreating(false);
      toast.show(t('st.resourceTable.created', { title: r.title }));
      setOpen(r.id);
    },
    onError: (e) => {
      setCreateErrors(isApiError(e) ? e.fieldErrors : {});
      setCreateError(problemMessage(e));
    }
  });

  /** Opens the record's sheet with one of its actions already started (the row menu's entry): ?open=<id>&do=<action>. */
  const openWithAction = (id: string, action: string) => sheet.open(id, { do: action });
  const clearAction = () => {
    if (params.has('do')) sheet.update({ do: null });
  };
  const hasRowActions = (data?.rows ?? []).some((r) => (r.actions?.length ?? 0) > 0);

  const columns = useMemo<ColumnDef<ResourceRow>[]>(
    () => [
      ...(data?.columns ?? []).map((c): ColumnDef<ResourceRow> => ({
        id: c.key,
        accessorFn: (r: ResourceRow) => r.cells[c.key] ?? undefined,
        header: columnLabel(t, c),
        // The BFF sends widths as shares of the table; ~12px per percent fills a 1,200px table.
        size: Math.max(72, c.width * 12),
        enableSorting: c.sortable !== false,
        meta: { label: columnLabel(t, c), kind: c.kind === 'duration' ? 'number' : c.kind, align: c.kind === 'money' || c.kind === 'number' || c.kind === 'percent' ? 'end' : 'start' },
        cell: ({ row }) =>
          c.key === 'device' ? <DeviceCell value={row.original.cells[c.key]} /> : <Cell kind={c.kind} value={row.original.cells[c.key]} tone={row.original.tone} />
      })),
      // The row's "⋯" menu: what the BFF says this staff member may do to this record now (Suspend… / Reinstate…).
      ...(hasRowActions
        ? [
            rowActionsColumn<ResourceRow>({
              header: t('st.rows.actionsHeader'),
              name: (r) => String(r.cells[data?.columns[0]?.key ?? ''] ?? r.id),
              label: (r) => t('st.rows.actionsFor', { name: String(r.cells[data?.columns[0]?.key ?? ''] ?? r.id) }),
              items: (r) => (r.actions ?? []).map((a) => ({ label: a.label, danger: a.tone === 'danger', onSelect: () => openWithAction(r.id, a.key) }))
            })
          ]
        : [])
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- openWithAction only reads the current URL when a menu entry is chosen
    [data?.columns, hasRowActions, t]
  );

  const onExport = async (req: TableExportRequest) => {
    const job = await api.createExport({ resource, format: req.format, q: req.q || undefined, sort: req.sort, ids: req.ids.length ? req.ids : undefined, columns: req.columns }, idempotencyKey());
    void qc.invalidateQueries({ queryKey: staffKeys.exports() });
    return job;
  };

  return (
    <div className="flex flex-col gap-3">
      <DataTable<ResourceRow>
        id={`staff.${resource}`}
        label={data?.title ?? resource}
        columns={columns}
        data={data?.rows ?? []}
        getRowId={(r) => r.id}
        // Ticking rows is offered only when something can be done with them: an action, a delete, or an export of just those rows.
        enableSelection={Boolean(BULK_ACTIONS[resource]) || Boolean(data?.exportable) || (data?.rows ?? []).some((r) => r.actions?.some((x) => x.key === 'delete'))}
        rowLabel={(r) => String(r.cells[data?.columns[0]?.key ?? ''] ?? r.id)}
        state={state}
        mode="server"
        paging={data && data.total === null ? 'cursor' : 'pages'}
        total={data?.total ?? null}
        nextCursor={data?.nextCursor ?? null}
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : undefined}
        partial={data?.partial}
        searchPlaceholder={data?.searchPlaceholder}
        onRowClick={(r) => setOpen(r.id)}
        activeRowId={openId}
        empty={t('st.resourceTable.empty')}
        bulkActions={(rows, clear) => <BulkActions resource={resource} rows={rows} onDone={clear} />}
        onExport={data?.exportable ? onExport : undefined}
        exportsHref="/exports"
        toolbar={
          <>
            {statusFilter && data && data.facets.length > 0 ? (
              <div role="group" aria-label={t('st.resourceTable.status')} className="flex max-w-full gap-1 overflow-x-auto max-[479px]:flex-nowrap max-[479px]:pb-1 min-[480px]:flex-wrap [&>button]:shrink-0">
                {(data.facets.some((f) => f.value === 'ALL') ? data.facets : [{ value: '', label: t('st.resourceTable.allStatuses') }, ...data.facets]).map((f) => (
                  <Button key={f.value} size="sm" variant={status === f.value ? 'secondary' : 'neutral'} aria-pressed={status === f.value} onClick={() => setStatus(f.value)}>
                    {f.label}
                  </Button>
                ))}
              </div>
            ) : null}
            {data?.canCreate && data.createForm ? (
            <Button
              size="sm"
              icon={<Plus size={14} aria-hidden />}
              onClick={() => {
                setCreateErrors({});
                setCreateError(null);
                setCreating(true);
              }}
            >
              {t('st.resourceTable.new')}
            </Button>
            ) : null}
          </>
        }
        footer={
          data?.exportable ? (
            <p className="m-0 text-xs text-subtle">
              Exports cover the search and sort, or only the selected rows. Excel and PDF files open with a summary of charts; large exports build on the server and are
              listed under <Link href="/exports">{t('st.resourceTable.exports')}</Link>.
            </p>
          ) : null
        }
      />
      {resource === 'orders' ? (
        <OrderSheet id={openId} onClose={() => setOpen(null)} />
      ) : (
        <RecordSheet
          resource={resource}
          id={openId}
          onClose={() => setOpen(null)}
          sharedOpen={urlPrefix !== undefined}
          autoAction={params.get('do')}
          onAutoActionDone={clearAction}
          extra={resource === 'organisations' && openId ? <OrgDepartmentsSection orgId={openId} /> : undefined}
        />
      )}
      {/* Shown once the new record's sheet is open, so the dialog sits above the sheet and clicking in it never closes the sheet. */}
      <RevealDialog secret={reveal && reveal.recordId === openId ? reveal.secret : null} onClose={() => setReveal(null)} />
      {data?.createForm ? (
        <Dialog open={creating} onOpenChange={setCreating} title={data.createForm.title} width={480}>
          <FormFields form={data.createForm} busy={create.isPending} serverErrors={createErrors} error={createError} onCancel={() => setCreating(false)} onSubmit={(v) => create.mutate(v)} />
        </Dialog>
      ) : null}
    </div>
  );
}
