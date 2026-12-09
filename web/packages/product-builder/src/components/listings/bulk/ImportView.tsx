'use client';

import { type ImportRowImage, isApiError, pollWhile, type ProductImport, type ProductImportRow, type ProductImportRowPage, sellerKeys, sellerQueries, type SpreadsheetFormat } from '@afrotransact/api-client';
import { DataTable, useTableState } from '@afrotransact/data-table';
import { Button, Checkbox, cx, Menu, MenuItem, useToast } from '@afrotransact/ui';
import { CaretDown, CheckCircle, DownloadSimple, FileCsv, ImageBroken, LinkSimple, MicrosoftExcelLogo, WarningCircle, XCircle } from '@phosphor-icons/react/ssr';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useT } from '../../../i18n/t';
import { useSellerApi } from '../../../lib/api';
import { download } from '../../../lib/export/table';
import { dateTime } from '../../../lib/format';
import { useSeller } from '../../../lib/session';
import { HostLink } from '../../HostLink';
import { Notice } from '../../ui/Notice';
import { PageHeader } from '../../ui/PageHeader';
import { ErrorState, problemMessage, Spinner } from '../../ui/States';
import { StatusPill } from '../../ui/StatusPill';
import { cellProblems, heldWhyKey, imageCheckText, importable, modeLabelKey, phaseOf, previewColumns, progress } from './bulk-model';

const PAGE = 200;
const POLL_MS = 1500;

/** Every row of an upload (optionally only those with errors), fetched page by page (at most 5,000 rows). */
async function allRows(load: (page: number) => Promise<ProductImportRowPage>): Promise<ProductImportRow[]> {
  const first = await load(0);
  const rows = [...first.items];
  for (let p = 1; p * PAGE < first.total; p++) rows.push(...(await load(p)).items);
  return rows;
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className="flex flex-col rounded-sm border border-border bg-surface px-3 py-2">
      <span className="text-xs text-muted">{label}</span>
      <strong className={cx('text-2xl', tone === 'good' && 'text-success', tone === 'warn' && 'text-warning', tone === 'bad' && 'text-danger')}>{value.toLocaleString()}</strong>
    </div>
  );
}

/** One upload (S308, S393, S394): validation summary, the preview table with per-cell errors (errors-only filter), the error
    report, then the background import with progress; completed imports show what was created, updated, added as offers, held
    or skipped. A held row is valid but not for sale yet: it says why in plain words and is never live. */
export function ImportView({ importId }: { importId: string }) {
  const api = useSellerApi();
  const t = useT();
  const qc = useQueryClient();
  const toast = useToast();
  const { orgId, can } = useSeller();
  const editable = can('listings');
  const [errorsOnly, setErrorsOnly] = useState(false);
  // Polls while the import runs, as a background request (it never counts as the seller being active).
  const job = useQuery(sellerQueries.importJob(api, orgId, importId, pollWhile(POLL_MS, (d) => d?.status === 'QUEUED' || d?.status === 'RUNNING')));
  const imp = job.data;
  const phase = imp ? phaseOf(imp) : 'review';
  // The same file sent before: show when, and offer that result (the import below is "run it again").
  const earlier = useQuery({ ...sellerQueries.importJob(api, orgId, imp?.sameFileAs ?? ''), enabled: Boolean(imp?.sameFileAs) });
  const rowsQuery = useQuery({
    queryKey: [...sellerKeys.importJob(orgId, importId), 'all-rows', errorsOnly ? 'ERROR' : 'ALL', imp?.status ?? '', imp?.processedRows ?? 0],
    queryFn: ({ signal }) => allRows((page) => api.listImportRows(importId, { ...(errorsOnly ? { status: 'ERROR' as const } : {}), page, size: PAGE }, signal)),
    enabled: Boolean(imp),
    placeholderData: (prev) => prev
  });
  const state = useTableState({ prefix: 'rows', defaultPageSize: 50, syncUrl: false });

  // Tell the seller when a running import finishes (large imports also email and push).
  const wasRunning = useRef(false);
  useEffect(() => {
    if (!imp) return;
    if (phase === 'running') wasRunning.current = true;
    else if (wasRunning.current && phase === 'done') {
      wasRunning.current = false;
      void qc.invalidateQueries({ queryKey: sellerKeys.listings(orgId) });
      void qc.invalidateQueries({ queryKey: sellerKeys.imports(orgId) });
      toast.show(doneTitle(t, imp));
    }
  }, [imp, phase, qc, orgId, toast, t]);

  const start = useMutation({
    mutationFn: (validOnly: boolean) => api.startImport(importId, validOnly),
    onSuccess: (i: ProductImport) => {
      qc.setQueryData(sellerKeys.importJob(orgId, importId), i);
      void qc.invalidateQueries({ queryKey: sellerKeys.imports(orgId) });
    },
    onError: (e) => toast.show(isApiError(e) ? problemMessage(e) : t('sc.bulk.startFailed'), 'error')
  });
  const report = useMutation({
    mutationFn: (format: SpreadsheetFormat) => api.downloadImportReport(importId, format),
    onSuccess: (f) => download(f.blob, f.fileName),
    onError: (e) => toast.show(problemMessage(e), 'error')
  });

  const header = useMemo(() => imp?.header ?? [], [imp?.header]);
  const columns = useMemo<ColumnDef<ProductImportRow>[]>(() => {
    const statusLabel = (r: ProductImportRow) => (phase === 'review' || r.outcome === 'PENDING' ? t(`sc.bulk.row.${r.status}`) : t(`sc.bulk.outcome.${r.outcome}`));
    const tone = (r: ProductImportRow) => (r.outcome === 'CREATED' || r.outcome === 'UPDATED' || r.outcome === 'OFFER_CREATED' || (r.outcome === 'PENDING' && r.status === 'VALID') ? 'good' : r.outcome === 'HELD' ? 'warn' : r.status === 'ERROR' || r.outcome === 'FAILED' ? 'bad' : r.status === 'WARNING' ? 'warn' : 'info');
    const fixed: ColumnDef<ProductImportRow>[] = [
      { id: 'rowNumber', accessorFn: (r) => r.rowNumber, header: t('sc.bulk.col.row'), size: 84, meta: { kind: 'number', label: t('sc.bulk.col.row') } },
      { id: 'status', accessorFn: statusLabel, header: t('sc.bulk.col.status'), size: 120, meta: { kind: 'status' }, cell: ({ row }) => <StatusPill tone={tone(row.original)}>{statusLabel(row.original)}</StatusPill> },
      ...(imp?.mode === 'OFFER' || imp?.mode === 'PRICE_QTY' ? [{
        id: 'atin', accessorFn: (r: ProductImportRow) => r.atin ?? '', header: t('sc.bulk.col.atin'), size: 130, meta: { kind: 'mono' as const },
        cell: ({ row }: { row: { original: ProductImportRow } }) => (row.original.atin ? <span className="font-mono text-xs" data-testid="row-atin">{row.original.atin}</span> : <span className="text-xs text-muted">—</span>)
      } satisfies ColumnDef<ProductImportRow>] : []),
      {
        id: 'images', accessorFn: (r) => r.images.length, header: t('sc.bulk.col.images'), size: 170, enableSorting: false, meta: { label: t('sc.bulk.col.images') },
        cell: ({ row }) => <RowImages images={row.original.images} t={t} />
      },
      {
        id: 'problems', accessorFn: (r) => r.messages.map((m) => `${m.column ?? ''} ${m.message}`).join(' '), header: t('sc.bulk.col.problems'), size: 320, enableSorting: false,
        cell: ({ row }) => row.original.messages.length || row.original.outcomeNote ? (
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs">
            {row.original.messages.map((m, i) => (
              <li key={i} className={m.severity === 'ERROR' ? 'text-danger' : 'text-warning'}>
                {m.column ? <strong>{m.column.replace(/\s*\*$/, '')}: </strong> : null}{m.message}
              </li>
            ))}
            {row.original.outcome === 'HELD'
              ? <li className="text-warning" data-testid="held-why">{t(heldWhyKey(row.original.outcomeNote))}</li>
              : row.original.outcomeNote ? <li className="text-muted">{row.original.outcomeNote}</li> : null}
          </ul>
        ) : <span className="text-xs text-muted">—</span>
      }
    ];
    const cells: ColumnDef<ProductImportRow>[] = previewColumns(header).map((c) => ({
      id: `c${c.index}`, accessorFn: (r) => r.cells[c.index] ?? '', header: c.label, size: c.label.toLowerCase() === 'title' ? 240 : 140, meta: { label: c.label },
      cell: ({ row }) => {
        const problems = cellProblems(row.original).get(c.index);
        const v = row.original.cells[c.index] ?? '';
        if (!problems) return <span className="line-clamp-2 text-sm">{v}</span>;
        const bad = problems.some((p) => p.severity === 'ERROR');
        return (
          <span className={cx('flex flex-col rounded-xs px-1', bad ? 'bg-danger-bg' : 'bg-warning-bg')} data-cell-error={bad ? 'true' : undefined} title={problems.map((p) => p.message).join(' · ')}>
            <span className="line-clamp-2 text-sm">{v || <em className="text-muted">{t('sc.bulk.blank')}</em>}</span>
            <span className={cx('text-2xs', bad ? 'text-danger' : 'text-warning')}>{problems[0]?.message}</span>
          </span>
        );
      }
    }));
    return [...fixed, ...cells];
  }, [header, phase, t, imp?.mode]);

  if (job.isError) return <ErrorState error={job.error} onRetry={() => void job.refetch()} />;
  if (!imp) return <Spinner label={t('sc.bulk.loading')} />;

  const okRows = importable(imp);
  const reportMenu = (
    <Menu label={t('sc.bulk.report')} trigger={<Button variant="neutral" size="sm" loading={report.isPending}><DownloadSimple size={16} aria-hidden /> {t('sc.bulk.report')} <CaretDown size={12} aria-hidden /></Button>}>
      <MenuItem icon={<MicrosoftExcelLogo size={16} aria-hidden />} onSelect={() => report.mutate('xlsx')}>{t('sc.bulk.excel')}</MenuItem>
      <MenuItem icon={<FileCsv size={16} aria-hidden />} onSelect={() => report.mutate('csv')}>{t('sc.bulk.csv')}</MenuItem>
    </Menu>
  );

  return (
    <>
      <PageHeader title={imp.fileName} description={t('sc.bulk.importMeta', { reference: imp.reference, mode: t(modeLabelKey(imp.mode)), when: dateTime(imp.createdAt), who: imp.uploadedByName ?? '—' })}
        actions={<>
          <HostLink href="/listings/bulk/history" className="text-sm">{t('sc.bulk.historyLink')}</HostLink>
          {reportMenu}
        </>} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="import-stats">
        <Stat label={t('sc.bulk.stat.rows')} value={imp.totalRows} />
        <Stat label={t('sc.bulk.stat.valid')} value={imp.validRows} tone="good" />
        <Stat label={t('sc.bulk.stat.warnings')} value={imp.warningRows} tone={imp.warningRows ? 'warn' : undefined} />
        <Stat label={t('sc.bulk.stat.errors')} value={imp.errorRows} tone={imp.errorRows ? 'bad' : undefined} />
        {imp.heldRows ? <Stat label={t('sc.bulk.stat.held')} value={imp.heldRows} tone="warn" /> : null}
      </div>
      {phase === 'review' && earlier.data ? (
        <Notice tone="info" title={t('sc.bulk.sameFile.title', { date: dateTime(earlier.data.createdAt) })}
          action={<HostLink href={`/listings/bulk/${encodeURIComponent(earlier.data.id)}`} className="text-sm" data-testid="same-file-link">{t('sc.bulk.sameFile.show')}</HostLink>}>
          {t('sc.bulk.sameFile.body')}
        </Notice>
      ) : null}
      {imp.fileWarnings.map((w) => <Notice key={w} tone="warning" title={t('sc.bulk.fileWarning')}>{w}</Notice>)}

      {phase === 'review' ? (
        imp.errorRows > 0 ? (
          <Notice tone="danger" role="alert" icon="shield" title={t('sc.bulk.hasErrors', { count: imp.errorRows })}
            action={editable ? (
              <span className="flex flex-wrap gap-2">
                <HostLink href="/listings/bulk" className="text-sm">{t('sc.bulk.reupload')}</HostLink>
                <Button size="sm" disabled={okRows === 0} loading={start.isPending} onClick={() => start.mutate(true)} data-testid="import-valid">
                  {t('sc.bulk.importValid', { count: okRows })}
                </Button>
              </span>
            ) : undefined}>
            {t('sc.bulk.hasErrorsBody')}
          </Notice>
        ) : (
          <Notice tone="success" title={t('sc.bulk.allValid', { products: imp.productCount })}
            action={editable ? <Button size="sm" loading={start.isPending} onClick={() => start.mutate(false)} data-testid="import-all">{t('sc.bulk.importAll', { count: okRows })}</Button> : undefined}>
            {allValidBody(t, imp)}
          </Notice>
        )
      ) : null}

      {phase === 'running' ? (
        <div className="flex flex-col gap-1 rounded-md border border-border bg-surface p-4" role="status" aria-live="polite">
          <strong>{t('sc.bulk.running', { done: imp.processedRows, total: imp.validOnly ? okRows : imp.totalRows })}</strong>
          <div className="h-2 overflow-hidden rounded-pill bg-surface-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress(imp)} aria-label={t('sc.bulk.progress')}>
            <div className="h-full bg-gold-500 transition-[width]" style={{ width: `${progress(imp)}%` }} />
          </div>
          <span className="text-xs text-muted">{t('sc.bulk.runningHint')}</span>
        </div>
      ) : null}

      {phase === 'done' || phase === 'failed' ? (
        <Notice tone={phase === 'failed' || imp.failedRows || imp.heldRows ? 'warning' : 'success'} title={phase === 'failed' ? t('sc.bulk.failed') : doneTitle(t, imp)}
          action={<HostLink href="/listings" className="text-sm">{t('sc.bulk.toListings')}</HostLink>}>
          <span className="inline-flex flex-wrap gap-x-3">
            {imp.mode === 'OFFER' ? (
              <span data-testid="done-offers"><CheckCircle size={14} aria-hidden className="text-success" /> {t('sc.bulk.doneOffers', { count: imp.offersCreated ?? 0 })}</span>
            ) : imp.mode === 'PRICE_QTY' ? (
              <span><CheckCircle size={14} aria-hidden className="text-success" /> {t('sc.bulk.doneOffersChanged', { count: imp.updatedProducts })}</span>
            ) : (
              <span><CheckCircle size={14} aria-hidden className="text-success" /> {t('sc.bulk.doneCreated', { count: imp.createdProducts })}</span>
            )}
            {imp.heldRows ? <span data-testid="done-held"><WarningCircle size={14} aria-hidden className="text-warning" /> {t('sc.bulk.doneHeld', { count: imp.heldRows })}</span> : null}
            {imp.mode !== 'OFFER' && imp.mode !== 'PRICE_QTY' && imp.updatedProducts ? <span><CheckCircle size={14} aria-hidden className="text-success" /> {t('sc.bulk.doneUpdated', { count: imp.updatedProducts })}</span> : null}
            {imp.failedRows ? <span><XCircle size={14} aria-hidden className="text-danger" /> {t('sc.bulk.doneFailed', { count: imp.failedRows })}</span> : null}
            {imp.errorRows ? <span><WarningCircle size={14} aria-hidden className="text-warning" /> {t('sc.bulk.doneSkipped', { count: imp.errorRows })}</span> : null}
          </span>
        </Notice>
      ) : null}

      <DataTable<ProductImportRow>
        id="seller.import-rows"
        label={t('sc.bulk.rowsLabel')}
        columns={columns}
        data={rowsQuery.data ?? []}
        mode="client"
        getRowId={(r) => String(r.rowNumber)}
        state={state}
        loading={rowsQuery.isPending}
        fetching={rowsQuery.isFetching}
        enableSelection={false}
        rowTestId="import-row"
        searchPlaceholder={t('sc.bulk.search')}
        error={rowsQuery.isError ? <ErrorState error={rowsQuery.error} onRetry={() => void rowsQuery.refetch()} /> : undefined}
        toolbar={<Checkbox label={t('sc.bulk.errorsOnly')} checked={errorsOnly} disabled={imp.errorRows === 0} onChange={(e) => setErrorsOnly(e.target.checked)} />}
        empty={errorsOnly ? t('sc.bulk.noErrors') : t('sc.bulk.noRows')}
        noMatches={t('sc.bulk.noMatches')}
      />
    </>
  );
}

const IMAGE_TONE: Record<ImportRowImage['state'], string> = {
  FOUND: 'border-success', LINK: 'border-border', HELD: 'border-warning', MISSING: 'border-danger', BAD_LINK: 'border-danger'
};

/** The row's images: library thumbnails, links copied at import, and what is held, missing or broken. */
function RowImages({ images, t }: { images: readonly ImportRowImage[]; t: ReturnType<typeof useT> }) {
  if (!images.length) return <span className="text-xs text-muted">{t('sc.bulk.img.none')}</span>;
  const shown = images.slice(0, 4);
  const problem = images.find((i) => i.state === 'MISSING' || i.state === 'BAD_LINK' || i.state === 'HELD');
  // The same plain words as the product form's image cards (sc.img.check.<code>, S391), never wording of its own.
  const finding = problem?.check ? imageCheckText(t, problem.check) : null;
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-1">
        {shown.map((i) => (
          <span key={`${i.slot}-${i.ref}`} title={`${i.slot} · ${i.ref} · ${t(`sc.bulk.img.${i.state}`)}${i.check ? ` · ${imageCheckText(t, i.check)}` : i.message ? ` · ${i.message}` : ''}`}
            className={cx('flex h-9 w-9 items-center justify-center overflow-hidden rounded-xs border-2 bg-surface-sunken text-muted', IMAGE_TONE[i.state])}>
            {i.url
              ? <img src={i.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              : i.state === 'LINK' ? <LinkSimple size={14} aria-hidden /> : <ImageBroken size={14} aria-hidden />}
          </span>
        ))}
        {images.length > shown.length ? <span className="text-xs text-muted">+{images.length - shown.length}</span> : null}
      </span>
      {problem ? (
        <span className={cx('text-2xs', problem.check?.level === 'HOLD' ? 'text-warning' : 'text-danger')} data-testid="row-image-problem" data-check={problem.check?.code}>
          {finding ?? `${t(`sc.bulk.img.${problem.state}`)}: ${problem.ref}`}
        </span>
      ) : null}
    </span>
  );
}

/** The finished import's headline, by mode: products created and updated, offers added and held, or offers updated. */
function doneTitle(t: ReturnType<typeof useT>, imp: ProductImport): string {
  if (imp.mode === 'OFFER') return t('sc.bulk.doneOffer', { added: imp.offersCreated ?? 0, held: imp.heldRows ?? 0 });
  if (imp.mode === 'PRICE_QTY') return t('sc.bulk.donePriceQty', { updated: imp.updatedProducts });
  return t('sc.bulk.done', { created: imp.createdProducts, updated: imp.updatedProducts });
}

/** What starting the import does, by mode. */
function allValidBody(t: ReturnType<typeof useT>, imp: ProductImport): string {
  if (imp.mode === 'OFFER') return t('sc.bulk.allValidOffer');
  if (imp.mode === 'PRICE_QTY') return t('sc.bulk.allValidPriceQty');
  return imp.mode === 'UPDATE' ? t('sc.bulk.allValidUpdate') : t('sc.bulk.allValidCreate');
}
