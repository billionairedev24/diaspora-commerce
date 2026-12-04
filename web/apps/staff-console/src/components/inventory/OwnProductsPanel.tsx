"use client";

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
  variantLabel,
} from "@afrotransact/api-client";
import {
  DataTable,
  rowActionsColumn,
  useTableState,
} from "@afrotransact/data-table";
import {
  Button,
  buttonClassName,
  Combobox,
  Dialog,
  DialogActions,
  Select,
  Sheet,
  TextField,
  useToast,
} from "@afrotransact/ui";
import { Plus, UploadSimple } from "@phosphor-icons/react/ssr";
import {
  type MutationFunction,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { ErrorState, problemMessage, Spinner } from "@/components/ui/States";
import { StatusPill } from "@/components/ui/StatusPill";
import { staffApi } from "@/lib/api";
import { idempotencyKey, money, toMinor } from "@/lib/format";

import { todayIso, useHubAccess } from "./shared";

/** The AfroTransact products routes of the staff BFF (/v1/staff/own/**). */
function useOwn(): OwnProductsApi {
  return staffApi().own;
}

/** A mutation that toasts its outcome and refreshes the AfroTransact products data. */
function useOwnMutation<TVars, TData>(
  fn: MutationFunction<TData, TVars>,
  success: (data: TData) => string,
  onDone?: () => void,
) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ownProductKeys.all });
      toast.show(success(data));
      onDone?.();
    },
    onError: (e) => toast.show(problemMessage(e), "error"),
  });
}

/** One row of the list: an AfroTransact offer with its catalog product and variant. */
interface Row {
  offer: OwnOffer;
  product?: CatalogProduct;
  variant?: CatalogVariant;
  onHand: number;
}

const rowName = (r: Row) =>
  `${r.product?.title ?? r.offer.productAtin ?? r.offer.atin}${r.variant ? ` · ${variantLabel(r.variant)}` : ""}`;

/**
 * Inventory › AfroTransact products: what AfroTransact sells itself, as AfroTransact Retail (no commission), without the
 * Retail (1P) purchasing module. The shared table lists each variant AfroTransact sells with its price and stock; the
 * row's "⋯" menu receives stock, changes the price or pauses it. "Add a product" picks any live catalog product; one
 * that is not in the catalog yet is built in New product (Seller Center's builder, inside the admin portal), which
 * comes back here with the product chosen (?added=…) so it gets its price straight away.
 * The BFF forces AfroTransact Retail as seller and owner.
 */
export function OwnProductsPanel() {
  const api = useOwn();
  const { inventoryEdit } = useHubAccess();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const state = useTableState({ searchParams: params, prefix: "own" });
  const added = params.get("added") ?? "";
  const offers = useQuery(ownProductQueries.offers(api));
  const productIds = useMemo(
    () => [
      ...new Set(
        (offers.data?.items ?? [])
          .map((o) => o.productId)
          .filter((x): x is string => Boolean(x)),
      ),
    ],
    [offers.data],
  );
  const products = useQueries({
    queries: productIds.map((id) => ownProductQueries.product(api, id)),
  });
  const stock = useQuery(ownProductQueries.stock(api));
  const [adding, setAdding] = useState(false);
  const sheetOpen = adding || Boolean(added);
  const closeSheet = () => {
    setAdding(false);
    if (added) router.replace(`${pathname}?tab=own`, { scroll: false });
  };
  const [pricing, setPricing] = useState<Row | null>(null);
  const [receiving, setReceiving] = useState<Row | null>(null);
  const [toggling, setToggling] = useState<OwnOffer | null>(null);

  const byId = new Map<string, CatalogProduct>();
  products.forEach((q) => q.data && byId.set(q.data.id, q.data));
  const onHand = new Map<string, number>();
  (stock.data?.items ?? []).forEach((p) =>
    onHand.set(p.sku, (onHand.get(p.sku) ?? 0) + p.onHand),
  );
  const rows: Row[] = (offers.data?.items ?? [])
    .filter((o) => o.status !== "WITHDRAWN")
    .map((offer) => {
      const product = offer.productId ? byId.get(offer.productId) : undefined;
      return {
        offer,
        product,
        variant: product?.variants.find((v) => v.atin === offer.atin),
        onHand: onHand.get(offer.atin) ?? 0,
      };
    })
    .sort((a, b) => rowName(a).localeCompare(rowName(b)));

  const columns: ColumnDef<Row>[] = [
    {
      id: "product",
      header: "Product",
      accessorFn: (r) =>
        r.product?.title ?? r.offer.productAtin ?? r.offer.atin,
      size: 260,
      cell: ({ getValue }) => <strong>{String(getValue())}</strong>,
    },
    {
      id: "variant",
      header: "Variant",
      accessorFn: (r) => (r.variant ? variantLabel(r.variant) : r.offer.atin),
      size: 140,
    },
    {
      id: "atin",
      header: "ATIN",
      accessorFn: (r) => r.offer.atin,
      size: 130,
      meta: { kind: "mono" },
    },
    {
      id: "price",
      header: "Price",
      accessorFn: (r) => r.offer.priceMinor,
      size: 100,
      meta: { kind: "money", align: "end" },
      cell: ({ row }) =>
        money(row.original.offer.priceMinor, row.original.offer.currency),
    },
    {
      id: "onHand",
      header: "On hand",
      accessorFn: (r) => r.onHand,
      size: 90,
      meta: { kind: "number", align: "end" },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (r) =>
        offerBlocker({
          ...r.offer,
          availableQty: Math.max(r.offer.availableQty, r.onHand),
        }) ?? "On sale",
      size: 170,
      meta: { kind: "status" },
      cell: ({ getValue }) => (
        <StatusPill tone={getValue() === "On sale" ? "good" : "warn"}>
          {String(getValue())}
        </StatusPill>
      ),
    },
    rowActionsColumn<Row>({
      header: "Actions",
      name: rowName,
      items: (r) =>
        inventoryEdit
          ? [
              { label: "Receive stock", onSelect: () => setReceiving(r) },
              { label: "Change price", onSelect: () => setPricing(r) },
              {
                label:
                  r.offer.status === "PAUSED"
                    ? "Resume selling"
                    : "Pause selling",
                onSelect: () => setToggling(r.offer),
              },
            ]
          : [],
    }),
  ];

  return (
    <div className="flex flex-col gap-3" data-testid="own-products">
      <p className="m-0 max-w-[80ch] text-sm text-muted">
        What AfroTransact sells itself, as AfroTransact Retail: no commission,
        Fulfilled by AfroTransact. Shoppers can buy a product once it has a
        price, stock and approved tax details.
      </p>
      <DataTable<Row>
        id="staff.inventory.own"
        label="AfroTransact products"
        columns={columns}
        data={rows}
        getRowId={(r) => r.offer.id}
        rowLabel={rowName}
        rowTestId="own-row"
        state={state}
        mode="client"
        loading={offers.isPending}
        fetching={offers.isFetching || stock.isFetching}
        error={
          offers.isError ? (
            <ErrorState
              error={offers.error}
              onRetry={() => void offers.refetch()}
            />
          ) : undefined
        }
        searchPlaceholder="Search products"
        empty="AfroTransact doesn't sell any products yet."
        toolbar={
          inventoryEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/inventory/bulk"
                className={buttonClassName({ variant: "neutral", size: "sm" })}
              >
                <UploadSimple size={14} aria-hidden /> Bulk upload
              </Link>
              <Button
                size="sm"
                icon={<Plus size={14} aria-hidden />}
                onClick={() => setAdding(true)}
              >
                Add a product
              </Button>
            </div>
          ) : null
        }
      />
      <AddProductSheet
        open={sheetOpen}
        initialProductId={added}
        onClose={closeSheet}
        existing={new Set(rows.map((r) => r.offer.atin))}
      />
      <PriceDialog row={pricing} onClose={() => setPricing(null)} />
      <ReceiveDialog row={receiving} onClose={() => setReceiving(null)} />
      <OfferStateEffect offer={toggling} onDone={() => setToggling(null)} />
    </div>
  );
}

/** Pause or resume one offer when its menu item is chosen (the mutation outlives the closed menu). */
function OfferStateEffect({
  offer,
  onDone,
}: {
  offer: OwnOffer | null;
  onDone: () => void;
}) {
  const api = useOwn();
  const run = useOwnMutation(
    (o: OwnOffer) =>
      api.setOfferState(o.id, o.status === "PAUSED" ? "resume" : "pause"),
    (o) =>
      o.status === "PAUSED"
        ? "Paused: shoppers no longer see this product."
        : "Back on sale.",
  );
  const { mutate } = run;
  useEffect(() => {
    if (!offer) return;
    mutate(offer, { onSettled: onDone });
  }, [offer, mutate, onDone]);
  return null;
}

/**
 * Add a product: find a live catalog product (searched on the server as you type), pick a variant, give it
 * AfroTransact's price. A product that is not in the catalog is built in Seller Center's product builder first.
 */
function AddProductSheet({
  open,
  initialProductId,
  onClose,
  existing,
}: {
  open: boolean;
  initialProductId: string;
  onClose: () => void;
  existing: Set<string>;
}) {
  const api = useOwn();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [productId, setProductId] = useState(initialProductId);
  useEffect(() => {
    if (initialProductId) setProductId(initialProductId);
  }, [initialProductId]);
  const [atin, setAtin] = useState("");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const search = useQuery({
    ...ownProductQueries.search(api, q),
    enabled: open && q.trim().length >= 2,
  });
  const product = useQuery({
    ...ownProductQueries.product(api, productId),
    enabled: open && Boolean(productId),
  });
  const reset = () => {
    setQ("");
    setProductId("");
    setAtin("");
    setPrice("");
    setErrors({});
  };
  const create = useOwnMutation(
    () => api.createOffer({ atin, priceMinor: toMinor(price) }),
    () => "Added. Receive stock to put it on sale.",
    () => {
      reset();
      onClose();
    },
  );
  const submit = () => {
    const e: Record<string, string> = {};
    if (!productId) e.product = "Choose a product";
    else if (!atin) e.atin = "Choose the variant to sell";
    const minor = toMinor(price);
    if (Number.isNaN(minor) || minor <= 0)
      e.price = "Enter a price in USD above zero";
    setErrors(e);
    if (Object.keys(e).length === 0) create.mutate(undefined);
  };
  // The chosen product stays an option while a new search runs, so the field keeps showing it.
  const found = search.data?.items ?? [];
  const options = [
    ...(product.data && !found.some((p) => p.id === product.data.id)
      ? [product.data]
      : []),
    ...found,
  ].map((p) => ({
    value: p.id,
    label: p.title,
    description: [p.atin, p.productType?.replace(/_/g, " ")]
      .filter(Boolean)
      .join(" · "),
  }));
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
      title="Add a product"
      description="Pick a live catalog product and variant, then set AfroTransact's price."
    >
      <div className="flex flex-col gap-4" data-testid="own-add-product">
        <Combobox
          label="Product"
          placeholder="Search by name, brand or barcode"
          options={options}
          value={productId}
          onChange={(v) => {
            setProductId(v);
            setAtin("");
          }}
          onQueryChange={(text) => text && setQ(text)}
          error={errors.product}
          emptyLabel={
            q.trim().length < 2
              ? "Type at least 2 characters"
              : search.isFetching
                ? "Searching…"
                : "No live product matches"
          }
          footerAction={{
            label: "Not in the catalog? Create a new product",
            onSelect: () => router.push("/inventory/new-product"),
          }}
          help="A brand-new product is built once in New product, then comes back here for its price."
        />
        {search.isError ? (
          <ErrorState
            error={search.error}
            onRetry={() => void search.refetch()}
          />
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
                { value: "", label: "Choose…" },
                ...variants.map((v) => ({
                  value: v.atin,
                  label: existing.has(v.atin)
                    ? `${variantLabel(v)} (already sold by AfroTransact)`
                    : variantLabel(v),
                  disabled: existing.has(v.atin),
                })),
              ]}
            />
            <TextField
              label="AfroTransact's price (USD)"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              error={errors.price}
              placeholder="12.99"
            />
          </>
        ) : null}
        <DialogActions>
          <Button
            variant="neutral"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            Add product
          </Button>
        </DialogActions>
      </div>
    </Sheet>
  );
}

/** Change AfroTransact's price on one variant (the offer's version guards against a lost update). */
function PriceDialog({
  row,
  onClose,
}: {
  row: Row | null;
  onClose: () => void;
}) {
  const api = useOwn();
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | undefined>();
  const save = useOwnMutation(
    () =>
      api.reprice(row!.offer.id, {
        priceMinor: toMinor(price),
        version: row!.offer.version,
      }),
    (o) => `New price ${money(o.priceMinor, o.currency)}.`,
    () => {
      setPrice("");
      onClose();
    },
  );
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(o) => !o && onClose()}
      title="Change price"
      description={
        row
          ? `${row.product?.title ?? row.offer.atin}${row.variant ? ` · ${variantLabel(row.variant)}` : ""} · now ${money(row.offer.priceMinor, row.offer.currency)}`
          : undefined
      }
    >
      <TextField
        label="New price (USD)"
        inputMode="decimal"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        error={error}
        placeholder="12.99"
      />
      <DialogActions>
        <Button variant="neutral" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={save.isPending}
          onClick={() => {
            const minor = toMinor(price);
            if (Number.isNaN(minor) || minor <= 0)
              return setError("Enter a price in USD above zero");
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
function ReceiveDialog({
  row,
  onClose,
}: {
  row: Row | null;
  onClose: () => void;
}) {
  const api = useOwn();
  const nodes = useQuery({
    ...ownProductQueries.nodes(api),
    enabled: row !== null,
  });
  const [form, setForm] = useState({
    nodeId: "",
    qty: "",
    lotNo: "",
    mfgDate: "",
    expDate: "",
    unitCost: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // One key per opened dialog: a double click or a retry after a timeout never receives the stock twice.
  const [key, setKey] = useState(() => idempotencyKey());
  const needsExpiry = productNeedsExpiry(row?.product);
  const close = () => {
    setForm({
      nodeId: "",
      qty: "",
      lotNo: "",
      mfgDate: "",
      expDate: "",
      unitCost: "",
    });
    setErrors({});
    setKey(idempotencyKey());
    onClose();
  };
  const input = (): OwnReceiptInput => ({
    atin: row?.offer.atin ?? "",
    nodeId: form.nodeId,
    qty: Number(form.qty),
    lotNo: form.lotNo.trim(),
    mfgDate: form.mfgDate || undefined,
    expDate: form.expDate || undefined,
    unitCostMinor: form.unitCost ? toMinor(form.unitCost) : undefined,
  });
  const receive = useOwnMutation(
    () => api.receive(input(), key),
    (r) => (r.replayed ? "Already received." : `${form.qty} units received.`),
    close,
  );
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(o) => !o && close()}
      width={520}
      title="Receive stock"
      description={
        row
          ? `${row.product?.title ?? row.offer.atin}${row.variant ? ` · ${variantLabel(row.variant)}` : ""}`
          : undefined
      }
    >
      <div
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3"
        data-testid="own-receive"
      >
        <Select
          label="Fulfilment centre"
          value={form.nodeId}
          onChange={set("nodeId")}
          error={errors.nodeId}
          options={[
            { value: "", label: nodes.isPending ? "Loading…" : "Choose…" },
            ...(nodes.data ?? [])
              .filter((n) => n.active)
              .map((n) => ({ value: n.id, label: n.name })),
          ]}
        />
        <TextField
          label="Units counted"
          inputMode="numeric"
          value={form.qty}
          onChange={set("qty")}
          error={errors.qty}
        />
        <TextField
          label="Lot / batch"
          value={form.lotNo}
          onChange={set("lotNo")}
          error={errors.lotNo}
          help="As printed on the pack, or your own reference."
        />
        <TextField
          label={needsExpiry ? "Expires on" : "Expires on (optional)"}
          type="date"
          min={todayIso()}
          value={form.expDate}
          onChange={set("expDate")}
          error={errors.expDate}
        />
        <TextField
          label="Made on (optional)"
          type="date"
          max={todayIso()}
          value={form.mfgDate}
          onChange={set("mfgDate")}
          error={errors.mfgDate}
        />
        <TextField
          label="Cost per unit (USD, optional)"
          inputMode="decimal"
          value={form.unitCost}
          onChange={set("unitCost")}
          error={errors.unitCost}
          help="What AfroTransact paid, for margins."
        />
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
