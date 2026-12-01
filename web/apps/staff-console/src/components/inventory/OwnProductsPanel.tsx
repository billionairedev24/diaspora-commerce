'use client';

import {
  type CatalogProduct,
  type CatalogVariant,
  offerBlocker,
  type OwnOffer,
  ownProductKeys,
  ownProductQueries,
  type OwnProductsApi,
  type OwnReceiptInput,
  productNeedsExpiry,
  validateOwnReceipt,
  variantLabel
} from '@afrotransact/api-client';
import { Button, Dialog, DialogActions, Select, Sheet, TextField, useToast } from '@afrotransact/ui';
import { type MutationFunction, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { ErrorState, problemMessage, Spinner } from '@/components/ui/States';
import { StatusPill } from '@/components/ui/StatusPill';
import { staffApi } from '@/lib/api';
import { idempotencyKey, money, toMinor } from '@/lib/format';

import { smallButton, todayIso, useHubAccess } from './shared';

/** The AfroTransact products routes of the staff BFF (/v1/staff/own/**). */
function useOwn(): OwnProductsApi {
  return staffApi().own;
}

/** A mutation that toasts its outcome and refreshes the AfroTransact products data. */
function useOwnMutation<TVars, TData>(fn: MutationFunction<TData, TVars>, success: (data: TData) => string, onDone?: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ownProductKeys.all });
      toast.show(success(data));
      onDone?.();
    },
    onError: (e) => toast.show(problemMessage(e), 'error')
  });
}

/** One row of the list: an AfroTransact offer with its catalog product and variant. */
interface Row {
  offer: OwnOffer;
  product?: CatalogProduct;
  variant?: CatalogVariant;
}

/**
 * Inventory › AfroTransact products: what AfroTransact sells itself, as AfroTransact Retail (no commission), without the
 * Retail (1P) purchasing module. Each row is a catalog variant with AfroTransact's price and its stock; "Add a product"
 * picks a live catalog product and variant and prices it; "Receive stock" puts counted units on a fulfilment centre's
 * shelf (lot and expiry when the product needs them). The BFF forces AfroTransact Retail as seller and owner.
 */
export function OwnProductsPanel() {
  const api = useOwn();
  const { inventoryEdit } = useHubAccess();
  const offers = useQuery(ownProductQueries.offers(api));
  const productIds = useMemo(() => [...new Set((offers.data?.items ?? []).map((o) => o.productId).filter((x): x is string => Boolean(x)))], [offers.data]);
  const products = useQueries({ queries: productIds.map((id) => ownProductQueries.product(api, id)) });
  const stock = useQuery(ownProductQueries.stock(api));
  const [adding, setAdding] = useState(false);
  const [pricing, setPricing] = useState<Row | null>(null);
  const [receiving, setReceiving] = useState<Row | null>(null);

  const byId = new Map<string, CatalogProduct>();
  products.forEach((q) => q.data && byId.set(q.data.id, q.data));
  const onHand = new Map<string, number>();
  (stock.data?.items ?? []).forEach((p) => onHand.set(p.sku, (onHand.get(p.sku) ?? 0) + p.onHand));
  const rows: Row[] = (offers.data?.items ?? [])
    .filter((o) => o.status !== 'WITHDRAWN')
    .map((offer) => {
      const product = offer.productId ? byId.get(offer.productId) : undefined;
      return { offer, product, variant: product?.variants.find((v) => v.atin === offer.atin) };
    })
    .sort((a, b) => (a.product?.title ?? a.offer.atin).localeCompare(b.product?.title ?? b.offer.atin));

  return (
    <div className="flex flex-col gap-4" data-testid="own-products">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="m-0 max-w-[80ch] text-sm text-muted">
          What AfroTransact sells itself, as AfroTransact Retail: no commission, Fulfilled by AfroTransact. Add a live catalog product and give it a price, then
          receive the stock you have at a fulfilment centre. Shoppers can buy a product once it has a price, stock and approved tax details.
        </p>
        {inventoryEdit ? <Button onClick={() => setAdding(true)}>Add a product</Button> : null}
      </div>
      {offers.isPending ? <Spinner /> : null}
      {offers.isError ? <ErrorState error={offers.error} onRetry={() => void offers.refetch()} /> : null}
      {offers.data && rows.length === 0 ? (
        <p className="m-0 rounded-md border border-dashed border-border p-6 text-center text-sm text-muted">
          AfroTransact doesn't sell any products yet. Use <strong>Add a product</strong> to start.
        </p>
      ) : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="at-table text-sm" aria-label="AfroTransact products">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Variant</th>
                <th scope="col" className="text-right">
                  Price
                </th>
                <th scope="col" className="text-right">
                  On hand
                </th>
                <th scope="col">Status</th>
                {inventoryEdit ? <th scope="col">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const blocker = offerBlocker(r.offer);
                return (
                  <tr key={r.offer.id}>
                    <td>{r.product?.title ?? <span className="text-muted">{r.offer.productAtin ?? r.offer.atin}</span>}</td>
                    <td>{r.variant ? variantLabel(r.variant) : r.offer.atin}</td>
                    <td className="text-right tabular-nums">{money(r.offer.priceMinor, r.offer.currency)}</td>
                    <td className="text-right tabular-nums">{onHand.get(r.offer.atin) ?? 0}</td>
                    <td>{blocker ? <StatusPill tone="warn">{blocker}</StatusPill> : <StatusPill tone="good">On sale</StatusPill>}</td>
                    {inventoryEdit ? (
                      <td>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={smallButton} onClick={() => setReceiving(r)}>
                            Receive stock
                          </button>
                          <button type="button" className={smallButton} onClick={() => setPricing(r)}>
                            Change price
                          </button>
                          <OfferStateButton offer={r.offer} />
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <AddProductSheet open={adding} onClose={() => setAdding(false)} existing={new Set(rows.map((r) => r.offer.atin))} />
      <PriceDialog row={pricing} onClose={() => setPricing(null)} />
      <ReceiveDialog row={receiving} onClose={() => setReceiving(null)} />
    </div>
  );
}

function OfferStateButton({ offer }: { offer: OwnOffer }) {
  const api = useOwn();
  const paused = offer.status === 'PAUSED';
  const run = useOwnMutation(
    () => api.setOfferState(offer.id, paused ? 'resume' : 'pause'),
    () => (paused ? 'Back on sale.' : 'Paused: shoppers no longer see this offer.')
  );
  return (
    <button type="button" className={smallButton} disabled={run.isPending} onClick={() => run.mutate(undefined)}>
      {paused ? 'Resume' : 'Pause'}
    </button>
  );
}

/** Add a product: search live catalog products, pick a variant, give it AfroTransact's price. */
function AddProductSheet({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: Set<string> }) {
  const api = useOwn();
  const [q, setQ] = useState('');
  const [productId, setProductId] = useState('');
  const [atin, setAtin] = useState('');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const search = useQuery({ ...ownProductQueries.search(api, q), enabled: open && q.trim().length >= 2 });
  const product = useQuery({ ...ownProductQueries.product(api, productId), enabled: open && Boolean(productId) });
  const reset = () => {
    setQ('');
    setProductId('');
    setAtin('');
    setPrice('');
    setErrors({});
  };
  const create = useOwnMutation(
    () => api.createOffer({ atin, priceMinor: toMinor(price) }),
    () => 'Added. Receive stock to put it on sale.',
    () => {
      reset();
      onClose();
    }
  );
  const submit = () => {
    const e: Record<string, string> = {};
    if (!atin) e.atin = 'Choose the variant to sell';
    const minor = toMinor(price);
    if (Number.isNaN(minor) || minor <= 0) e.price = 'Enter a price in USD above zero';
    setErrors(e);
    if (Object.keys(e).length === 0) create.mutate(undefined);
  };
  const variants = product.data?.variants ?? [];
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onClose();
        }
      }}
      title="Add a product AfroTransact sells"
      description="Pick a live catalog product and variant, then set AfroTransact's price."
    >
      <div className="flex flex-col gap-4" data-testid="own-add-product">
        <TextField label="Find a product" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, brand or barcode" help="At least 2 characters." />
        {search.isFetching ? <Spinner /> : null}
        {search.isError ? <ErrorState error={search.error} onRetry={() => void search.refetch()} /> : null}
        {search.data ? (
          search.data.items.length === 0 ? (
            <p className="m-0 text-sm text-muted">No live product matches. A brand-new product is created in the catalog first.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Matching products">
              {search.data.items.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={productId === p.id}
                    className={`w-full rounded-md border px-3 py-2 text-left text-sm ${productId === p.id ? 'border-gold-500 bg-gold-50' : 'border-border hover:bg-surface-muted'}`}
                    onClick={() => {
                      setProductId(p.id);
                      setAtin('');
                    }}
                  >
                    {p.title}
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {productId && product.isPending ? <Spinner /> : null}
        {product.data ? (
          <>
            <Select
              label="Variant"
              value={atin}
              onChange={(e) => setAtin(e.target.value)}
              error={errors.atin}
              options={[
                { value: '', label: 'Choose…' },
                ...variants.map((v) => ({ value: v.atin, label: existing.has(v.atin) ? `${variantLabel(v)} (already sold by AfroTransact)` : variantLabel(v), disabled: existing.has(v.atin) }))
              ]}
            />
            <TextField label="AfroTransact's price (USD)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} placeholder="12.99" />
            <Button onClick={submit} disabled={create.isPending}>
              Add product
            </Button>
          </>
        ) : null}
      </div>
    </Sheet>
  );
}

/** Change AfroTransact's price on one variant (the offer's version guards against a lost update). */
function PriceDialog({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const api = useOwn();
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | undefined>();
  const save = useOwnMutation(
    () => api.reprice(row!.offer.id, { priceMinor: toMinor(price), version: row!.offer.version }),
    (o) => `New price ${money(o.priceMinor, o.currency)}.`,
    () => {
      setPrice('');
      onClose();
    }
  );
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(o) => !o && onClose()}
      title="Change price"
      description={row ? `${row.product?.title ?? row.offer.atin}${row.variant ? ` · ${variantLabel(row.variant)}` : ''} · now ${money(row.offer.priceMinor, row.offer.currency)}` : undefined}
    >
      <TextField label="New price (USD)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} error={error} placeholder="12.99" />
      <DialogActions>
        <Button variant="neutral" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={save.isPending}
          onClick={() => {
            const minor = toMinor(price);
            if (Number.isNaN(minor) || minor <= 0) return setError('Enter a price in USD above zero');
            setError(undefined);
            save.mutate(undefined);
          }}
        >
          Save price
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Receive counted units of one variant onto a fulfilment centre's shelf, straight away (no purchase order). */
function ReceiveDialog({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const api = useOwn();
  const nodes = useQuery({ ...ownProductQueries.nodes(api), enabled: row !== null });
  const [form, setForm] = useState({ nodeId: '', qty: '', lotNo: '', mfgDate: '', expDate: '', unitCost: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // One key per opened dialog: a double click or a retry after a timeout never receives the stock twice.
  const [key, setKey] = useState(() => idempotencyKey());
  const needsExpiry = productNeedsExpiry(row?.product);
  const close = () => {
    setForm({ nodeId: '', qty: '', lotNo: '', mfgDate: '', expDate: '', unitCost: '' });
    setErrors({});
    setKey(idempotencyKey());
    onClose();
  };
  const input = (): OwnReceiptInput => ({
    atin: row?.offer.atin ?? '',
    nodeId: form.nodeId,
    qty: Number(form.qty),
    lotNo: form.lotNo.trim(),
    mfgDate: form.mfgDate || undefined,
    expDate: form.expDate || undefined,
    unitCostMinor: form.unitCost ? toMinor(form.unitCost) : undefined
  });
  const receive = useOwnMutation(
    () => api.receive(input(), key),
    (r) => (r.replayed ? 'Already received.' : `${form.qty} units received.`),
    close
  );
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(o) => !o && close()}
      width={520}
      title="Receive stock"
      description={row ? `${row.product?.title ?? row.offer.atin}${row.variant ? ` · ${variantLabel(row.variant)}` : ''}` : undefined}
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3" data-testid="own-receive">
        <Select
          label="Fulfilment centre"
          value={form.nodeId}
          onChange={set('nodeId')}
          error={errors.nodeId}
          options={[{ value: '', label: nodes.isPending ? 'Loading…' : 'Choose…' }, ...(nodes.data ?? []).filter((n) => n.active).map((n) => ({ value: n.id, label: n.name }))]}
        />
        <TextField label="Units counted" inputMode="numeric" value={form.qty} onChange={set('qty')} error={errors.qty} />
        <TextField label="Lot / batch" value={form.lotNo} onChange={set('lotNo')} error={errors.lotNo} help="As printed on the pack, or your own reference." />
        <TextField label={needsExpiry ? 'Expires on' : 'Expires on (optional)'} type="date" min={todayIso()} value={form.expDate} onChange={set('expDate')} error={errors.expDate} />
        <TextField label="Made on (optional)" type="date" max={todayIso()} value={form.mfgDate} onChange={set('mfgDate')} error={errors.mfgDate} />
        <TextField label="Cost per unit (USD, optional)" inputMode="decimal" value={form.unitCost} onChange={set('unitCost')} error={errors.unitCost} help="What AfroTransact paid, for margins." />
      </div>
      <DialogActions>
        <Button variant="neutral" onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={receive.isPending}
          onClick={() => {
            const e = validateOwnReceipt(input(), needsExpiry, todayIso());
            setErrors(e);
            if (Object.keys(e).length === 0) receive.mutate(undefined);
          }}
        >
          Receive
        </Button>
      </DialogActions>
    </Dialog>
  );
}
