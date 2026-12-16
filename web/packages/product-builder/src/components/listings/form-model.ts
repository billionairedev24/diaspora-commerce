import {
  addValues,
  type AddValuesResult,
  type AttributeDef,
  categoryClosed,
  type CategoryNode,
  type CategoryTaxStatus,
  checkFacts,
  type FactValue,
  type FitNote,
  type ImageCheck,
  type ItemCondition,
  type ListingDocument,
  type ListingFulfilment,
  type ListingRuleField,
  type ListingRules,
  type PictureRules,
  type ProductDraft,
  type ProductTypeSchema,
  type SellerProductDetail,
  type SizeChart,
  sizesMissingFromChart,
  STRICT_PICTURE_RULES,
  taxQuestionsOf,
  valueKey,
  type VariantInput
} from '@afrotransact/api-client';

import { type MessageKey } from '../../i18n/t';

/* Pure state and rules of the one-step product form (S307): which sections a product type shows, the variant matrix,
   validation with field ids (the readiness panel links to them), the catalog submission and the draft payload.
   What a category asks (required, optional, hidden ...) is read from catalog's listing rules (GET /v1/seller/catalog/listing-rules):
   this file only interprets the statuses, it holds no rule data of its own; catalog validates every submission again.
   Without rules (not loaded yet) the form behaves as before. Messages are i18n keys. */

export interface FormImage {
  id: string;
  /** What the form shows: a local object URL while uploading, then the stored URL. */
  previewUrl: string;
  url: string | null;
  /** Media's asset id of a photo we are still checking: it has no public URL yet, so the listing refers to it by id (S390). */
  assetId?: string | null;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  /** `rejected`: the image rules did not accept it (deleted by media, no URL); `held`: waiting for our review; `low`: under the main image size. */
  status: 'uploading' | 'ready' | 'low' | 'error' | 'rejected' | 'held';
  /** Why an upload failed, in plain words (which step, and what the browser or server said). */
  errorDetail?: string;
  /** Optional alternative text (what the picture shows), stored with the image. */
  alt: string;
  /** The slot media judged it for (MAIN is strict) and what the image rules found, by code (S388). Absent for images stored before the rules. */
  slot?: 'MAIN' | 'OTHER';
  verdict?: 'PASS' | 'WARN' | 'HOLD' | 'REJECT' | null;
  checks?: ImageCheck[];
}

export interface VariantRow {
  sku: string;
  gtin: string;
  price: string;
  compareAt: string;
  qty: string;
  /** id of one of the product's images ('' = the product's main image). */
  image: string;
  /** The box of this variant as shipped (typed in the form's units); empty = starts from the first variant's package. */
  pkg: PackageInput;
}

export interface PackageInput {
  length: string;
  width: string;
  height: string;
  weight: string;
}

/** Units the seller types the package in; the catalog stores inches and pounds. */
export interface PackageUnits {
  size: 'in' | 'cm';
  weight: 'lb' | 'kg';
}
export const SIZE_UNITS: PackageUnits['size'][] = ['in', 'cm'];
export const WEIGHT_UNITS: PackageUnits['weight'][] = ['lb', 'kg'];

/** A document uploaded on the form (permit, brand authorization ...); the approval engine reviews it. */
export interface FormDocument {
  kind: ListingDocument['kind'];
  url: string | null;
  fileName: string;
  contentType: string;
  bytes: number;
  /** The expiry date the document states (insurance, permits), yyyy-mm-dd; '' when none. */
  expiresOn: string;
  status: 'uploading' | 'ready' | 'error';
}

export interface FormState {
  categoryId: string | null;
  categoryPath: string;
  productType: string | null;
  /** A requested category (the product waits for its approval). */
  request: { id: string; path: string; reference: string } | null;
  title: string;
  attrs: Record<string, string>;
  /** Unit of each NUMBER attribute with units ("months"). */
  units: Record<string, string>;
  description: string;
  condition: ItemCondition;
  keywords: string;
  images: FormImage[];
  /** No manufacturer barcode (handmade, private label): every variant is GTIN-exempt. */
  noGtin: boolean;
  hasVariants: boolean;
  theme: string;
  selected: Record<string, string[]>;
  rows: Record<string, VariantRow>;
  single: VariantRow;
  fulfilment: ListingFulfilment;
  pkgUnits: PackageUnits;
  /** The dangerous goods answer where the category asks ('' = not answered). */
  dangerousGoods: '' | 'yes' | 'no';
  /** Rule field id to the reason the seller cannot provide a "required or exemption" field. */
  exemptions: Record<string, string>;
  /** The label photo (ingredients and nutrition panel, Supplement Facts, Drug Facts): a typed image slot. */
  labelImage: FormImage | null;
  /** Documents by kind (rule field id). */
  documents: Record<string, FormDocument>;
  shipFromId: string;
  handlingDays: string;
  preorder: boolean;
  /** The size chart of a sized product type ('' = none yet). */
  sizeChartId: string;
  /** How the sizes fit; '' = the chart's own note. */
  fitNote: FitNote | '';
  /** Answers to the category's product questions per variant position (0 for a product without variations): question key to answer text ('yes', '8.5', a choice value). */
  facts: Record<string, Record<string, string>>;
  /** "Your listing": the seller's own answers (sold hot, heated by you ...) by question key. */
  behaviour: Record<string, string>;
}

export const FIT_NOTES: FitNote[] = ['RUNS_SMALL', 'TRUE_TO_SIZE', 'RUNS_LARGE'];

export const emptyPackage = (): PackageInput => ({ length: '', width: '', height: '', weight: '' });
export const emptyRow = (): VariantRow => ({ sku: '', gtin: '', price: '', compareAt: '', qty: '', image: '', pkg: emptyPackage() });

export const emptyForm = (): FormState => ({
  categoryId: null, categoryPath: '', productType: null, request: null, title: '', attrs: {}, units: {}, description: '', condition: 'NEW', keywords: '',
  images: [], noGtin: false, hasVariants: false, theme: '', selected: {}, rows: {}, single: emptyRow(), fulfilment: 'SELLER',
  pkgUnits: { size: 'in', weight: 'lb' }, dangerousGoods: '', exemptions: {}, labelImage: null, documents: {}, shipFromId: '', handlingDays: '2', preorder: false, sizeChartId: '', fitNote: '', facts: {}, behaviour: {}
});

/** What the add-product search (S382) hands to a new product: the name typed in the search box and its category chip, or the barcode that found no page. */
export interface ProductFormStart {
  gtin?: string;
  noGtin?: boolean;
  brand?: string;
  /** The name typed in "What are you selling?". */
  title?: string;
  /** The category chip, when there is one. */
  category?: { id: string; path: string; productType: string };
}
/** A new form that starts from the add-product search: the name and the category chip, or the barcode, are filled in. */
export function withStart(s: FormState, start?: ProductFormStart): FormState {
  if (!start) return s;
  const base = start.category ? withCategory(s, start.category) : s;
  return { ...base, title: start.title?.trim() ?? base.title, noGtin: start.noGtin === true,
    attrs: start.brand?.trim() ? { ...base.attrs, brand: start.brand.trim() } : base.attrs, single: { ...base.single, gtin: start.noGtin ? '' : (start.gtin ?? '') } };
}

export const MAX_IMAGES = 10;
/** The strict standard's numbers: the main image's longest side in pixels (shoppers zoom), the share of the frame the product fills, and how many extra photos sell best. The numbers in force come from the picture rules (usePictureRules); these are what shows before they load. */
export const MIN_IMAGE_PX = 1000;
export const MAIN_FILL_PERCENT = 85;
export const EXTRA_PHOTOS_TARGET = 7;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export const MAX_KEYWORDS = 20;
export const MAX_DESCRIPTION = 5000;
export const MAX_VARIANTS = 200;
export const CONDITIONS: ItemCondition[] = ['NEW', 'RENEWED', 'USED_LIKE_NEW', 'USED_VERY_GOOD', 'USED_GOOD', 'USED_ACCEPTABLE'];

/* ── Category ── */

export interface CategoryLeaf {
  id: string;
  name: string;
  path: string;
  /** The code of the category above the product type (dairy-eggs): what the listing rules are asked for. */
  categoryCode: string;
  productType: string;
  /** The tax gate of the category above (absent = open). */
  taxStatus?: CategoryTaxStatus | undefined;
}

/** Every product-type leaf of the tree (what the category search finds). */
export function leavesOf(tree: CategoryNode[]): CategoryLeaf[] {
  const out: CategoryLeaf[] = [];
  const walk = (nodes: CategoryNode[], parent?: CategoryNode) =>
    nodes.forEach((n) => {
      if (n.level === 'PRODUCT_TYPE' && n.productType) {
        // A category with one product type of its own name is chosen as the category (no repeated name in the path).
        const alone = parent && parent.children.length === 1 && parent.name === n.name;
        out.push({ id: n.id, name: n.name, path: alone ? parent.path : n.path, categoryCode: parent?.code ?? n.code, productType: n.productType, ...(parent?.taxStatus ? { taxStatus: parent.taxStatus } : {}) });
      }
      walk(n.children, n);
    });
  walk(tree);
  return out;
}

/** Leaves whose path contains every word of the query (case- and accent-insensitive). */
export function searchLeaves(leaves: CategoryLeaf[], query: string, limit = 8): CategoryLeaf[] {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return leaves.filter((l) => words.every((w) => fold(l.path).includes(w))).slice(0, limit);
}

/** The brand choice (name, registry id, no-brand reason) carried to another category; the brand field re-validates it there. */
const pickBrand = (attrs: Record<string, string>): Record<string, string> =>
  Object.fromEntries(['brand', 'brand_id', 'brand_reason'].flatMap((k) => (attrs[k] ? [[k, attrs[k]]] : [])));

/** Choosing another category resets what depends on the product type. */
export function withCategory(s: FormState, leaf: { id: string; path: string; productType: string } | null, request: FormState['request'] = null): FormState {
  return { ...s, categoryId: leaf?.id ?? null, categoryPath: request?.path ?? leaf?.path ?? '', productType: request ? 'custom' : (leaf?.productType ?? null), request,
    attrs: pickBrand(s.attrs), units: {}, theme: '', selected: {}, rows: {}, hasVariants: false,
    // A size chart belongs to a product type (shoes, dresses): another type starts without one.
    ...(s.productType === (request ? 'custom' : (leaf?.productType ?? null)) ? {} : { sizeChartId: '', fitNote: '' as const }) };
}

/* ── Listing rules (read from catalog, never copied here) ── */

/** What the rules code asks for a category that has none of its own (a requested category): catalog answers the general goods rules. */
export const GENERAL_RULES_CODE = 'general';

/** The category code to ask the rules for: the category above the chosen product type; a requested category uses the general goods rules. */
export const rulesCodeOf = (s: Pick<FormState, 'categoryId' | 'request'>, tree: CategoryNode[] | undefined): string => {
  if (s.request || !tree || !s.categoryId) return s.request ? GENERAL_RULES_CODE : '';
  return leavesOf(tree).find((l) => l.id === s.categoryId)?.categoryCode || GENERAL_RULES_CODE;
};

/** The status of a field in this category; undefined when the rules are not loaded (the form then keeps its earlier behaviour). */
export const statusOf = (rules: ListingRules | undefined, id: string): ListingRuleField['status'] | undefined =>
  rules ? (rules.fields.find((f) => f.id === id)?.status ?? 'hidden') : undefined;
export const isHidden = (rules: ListingRules | undefined, id: string) => statusOf(rules, id) === 'hidden';
export const isShown = (rules: ListingRules | undefined, id: string) => !rules || statusOf(rules, id) !== 'hidden';
/** The rule field with this id. */
export const ruleField = (rules: ListingRules | undefined, id: string): ListingRuleField | undefined => rules?.fields.find((f) => f.id === id);
/** True for every physical product (all kinds except digital, gift cards and services): a package per variant is asked. */
export const isPhysical = (rules: ListingRules | undefined) => isShown(rules, 'package_size') && Boolean(rules);
/** The product details the rules own (net weight, servings, shelf life, storage, ingredients, allergens, material, model, age grade) that this category asks. */
export const ruleAttributeFields = (rules: ListingRules | undefined): ListingRuleField[] =>
  rules ? rules.fields.filter((f) => f.attributeKey && f.id !== 'brand' && f.status !== 'hidden') : [];
/** The document slots this category shows. */
export const ruleDocuments = (rules: ListingRules | undefined): ListingRuleField[] => (rules ? rules.fields.filter((f) => f.control === 'document' && f.status !== 'hidden') : []);
const replaced = (rules: ListingRules | undefined, key: string) => Boolean(rules?.replacedAttributeKeys.includes(key));

/* ── Sections ── */

export type SectionKey = 'basics' | 'images' | 'offer' | 'details' | 'facts' | 'variants' | 'sizeGuide' | 'fulfilment' | 'compliance';

/** The sections the form shows for a product type, in page order: Basics, Photos, Price & stock, Details, Variants,
    Size guide (sized product types only), Shipping & fulfilment, Compliance (Variants, Size guide and Compliance only when the product type has them). */
export function sectionsFor(type: ProductTypeSchema | undefined, rules?: ListingRules): SectionKey[] {
  if (!type) return ['basics', 'images'];
  const attrs = (section: AttributeDef['section']) => attributesIn(type, section, rules).length > 0;
  const out: SectionKey[] = ['basics', 'images', 'offer'];
  if (attrs('DETAILS') || ruleAttributeFields(rules).length) out.push('details');
  if (variantQuestions(type).length) out.push('facts');
  if (type.themes.length) out.push('variants');
  if (type.traits.sizing && isShown(rules, 'sizes')) out.push('sizeGuide');
  out.push('fulfilment');
  const legacyCompliance = rules ? attrs('FOOD') || attrs('REGULATED') : type.traits.food || attrs('FOOD') || type.traits.regulated || attrs('REGULATED');
  if (legacyCompliance || ruleDocuments(rules).length) out.push('compliance');
  return out;
}

/** Attributes shown in a section (brand is a basic field); the ones the listing rules own are not asked twice. */
export const attributesIn = (type: ProductTypeSchema | undefined, section: AttributeDef['section'], rules?: ListingRules) =>
  (type?.attributes ?? []).filter((a) => a.section === section && a.key !== 'brand' && !a.taxFact && !replaced(rules, a.key));

/** The category's tax questions about the product itself (answered per variant) and about how this seller sells it ("Your listing"). */
export const variantQuestions = (type: ProductTypeSchema | undefined) => taxQuestionsOf(type?.attributes ?? []).filter((a) => a.owner !== 'OFFER');
/**
 * The old "your shop is a bakery" question is hidden: Food service becomes a verified seller capability (permit and expiry,
 * granted through approval) that replaces it. The field stays in the data until the approval engine supplies the capability;
 * until then a food service category (seller-baked food) answers it as yes.
 */
export const HIDDEN_BEHAVIOUR_FACTS: readonly string[] = ['seller_is_bakery'];
export const behaviourQuestions = (type: ProductTypeSchema | undefined) => taxQuestionsOf(type?.attributes ?? []).filter((a) => a.owner === 'OFFER' && !HIDDEN_BEHAVIOUR_FACTS.includes(a.key));

/** The answers of one variant position and the seller's own answers together (a question may depend on either). */
export const answersOf = (s: Pick<FormState, 'facts' | 'behaviour'>, index: number): Record<string, string> => ({ ...(s.facts[String(index)] ?? {}), ...s.behaviour });

/** The brand attribute of a product type: the Brand field is shown only when the type defines it (a book has an author, not a brand). */
export function brandOf(type: ProductTypeSchema | undefined, rules?: ListingRules): AttributeDef | undefined {
  const own = type?.attributes.find((a) => a.kind === 'BRAND') ?? type?.attributes.find((a) => a.key === 'brand');
  if (!rules) return own;
  const status = statusOf(rules, 'brand');
  if (status === 'hidden') return undefined;
  const base: AttributeDef = own ?? { key: 'brand', label: 'Brand', options: [], required: false, multiline: false, kind: 'BRAND', units: [], section: 'DETAILS', help: null, taxFact: false, evidence: false, optionLabels: {} };
  // The category's rule decides: `required` must name a brand (no way out), `required_or_exemption` is a brand or a reason
  // ("No brand", "Handmade"), `optional` may stay empty and also offers the reasons. The server applies the same rule.
  const named = status === 'required';
  return { ...base, kind: 'BRAND', required: named || status === 'required_or_exemption', options: named ? [] : ['UNBRANDED', 'HANDMADE'] };
}

/** Up to `limit` filled-in attributes for the shopper preview, brand / author first (what a search result line shows). */
export function previewAttributes(type: ProductTypeSchema | undefined, s: FormState, limit = 4): { label: string; value: string }[] {
  const defs = [...(type?.attributes ?? [])].sort((a, b) => Number(b.key === 'brand' || b.key === 'author') - Number(a.key === 'brand' || a.key === 'author'));
  return defs
    .filter((a) => !a.taxFact)
    .map((a) => ({ label: a.label, value: attrValue(a, s.attrs[a.key] ?? '', s.units[a.key]) }))
    .filter((x) => x.value !== '' && x.value !== undefined)
    .slice(0, limit);
}

/* ── Variants ── */

/** Variant combinations of the chosen theme (cartesian product of the selected options). */
export function combos(type: ProductTypeSchema | undefined, s: FormState): string[][] {
  const theme = type?.themes.find((t) => t.name === s.theme);
  if (!theme) return [];
  return theme.dimensions
    .reduce<string[][]>((acc, d) => {
      const opts = s.selected[d.name] ?? [];
      return acc.flatMap((c) => opts.map((o) => [...c, o]));
    }, [[]])
    .filter((c) => c.length === theme.dimensions.length);
}

export const comboKey = (c: string[]) => c.join(' / ');

/** Short stable hash of a variant key: sizes the seller writes can differ only by punctuation ("A/B", "A B"), which `slug` flattens. */
function hash36(v: string): string {
  let h = 5381;
  for (const ch of v) h = (Math.imul(h, 33) ^ (ch.codePointAt(0) ?? 0)) >>> 0;
  return h.toString(36);
}

const slug = (v: string) => v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A SKU from the title and a variant's options ("ANKARA-WRAP-M-GOLD"), at most 40 characters. */
export function suggestSku(title: string, options: string[] = []): string {
  const base = slug(title).split('-').filter(Boolean).slice(0, 3).join('-') || 'SKU';
  return [base, ...options.map((o) => slug(o).slice(0, 6))].filter(Boolean).join('-').slice(0, 40);
}

/** Fills the empty SKUs of the matrix (or of the single offer) from the title. */
export function fillSkus(type: ProductTypeSchema | undefined, s: FormState): FormState {
  if (!s.hasVariants) return s.single.sku.trim() ? s : { ...s, single: { ...s.single, sku: suggestSku(s.title) } };
  const rows = { ...s.rows };
  combos(type, s).forEach((c) => {
    const k = comboKey(c);
    const r = rows[k] ?? emptyRow();
    if (!r.sku.trim()) rows[k] = { ...r, sku: suggestSku(s.title, c) };
  });
  return { ...s, rows };
}

/** Copies a price, compare-at price or quantity to every variant. */
export function applyToAll(type: ProductTypeSchema | undefined, s: FormState, field: 'price' | 'compareAt' | 'qty', value: string): FormState {
  const rows = { ...s.rows };
  combos(type, s).forEach((c) => {
    const k = comboKey(c);
    rows[k] = { ...(rows[k] ?? emptyRow()), [field]: value };
  });
  return { ...s, rows };
}

/** Adds sizes or colours the seller typed or pasted to a dimension. Spaces around a slash are closed up ("S / M" becomes
    "S/M"), because the matrix names a variant "Size / Colour" and the two must stay apart. */
export function addOwnValues(selected: readonly string[], suggestions: readonly string[], text: string): AddValuesResult {
  return addValues(selected, suggestions, text.replace(/\s*\/\s*/g, '/'));
}

/* ── Validation ── */

/** GS1 mod-10 check digit (GTIN-8/12/13/14; ISBN-13 uses the same rule). */
export function gtinOk(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split('').map(Number);
  const check = d.pop() ?? -1;
  const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Minor units of a typed price ("$1,299.50" → 129950); null when empty or not a positive amount. */
export function priceMinor(v: string): number | null {
  const t = v.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100);
  return n > 0 ? n : null;
}

const positive = (v: string) => {
  const n = Number(v.trim());
  return v.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A typed package in the catalog's inches and pounds, whatever units it was typed in; null unless all four are positive numbers. */
export function packageOf(pkg: PackageInput, units: PackageUnits): { lengthIn: number; widthIn: number; heightIn: number; weightLb: number } | null {
  const [l, w, h, wt] = [pkg.length, pkg.width, pkg.height, pkg.weight].map(positive);
  if (l == null || w == null || h == null || wt == null) return null;
  const inch = (n: number) => round2(units.size === 'cm' ? n / CM_PER_IN : n);
  return { lengthIn: inch(l), widthIn: inch(w), heightIn: inch(h), weightLb: round2(units.weight === 'kg' ? wt * LB_PER_KG : wt) };
}

/** One conversion for every screen: shown to people with at most one decimal (whole numbers drop the ".0"). */
export const CM_PER_IN = 2.54;
export const LB_PER_KG = 2.2046226;
export function showNumber(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
/** "= 27.6 in" / "= 55.1 lb": what the typed value is in the other unit, or '' when it is not a positive number. */
export function otherUnit(value: string, unit: 'in' | 'cm' | 'lb' | 'kg'): string {
  const n = positive(value);
  if (n == null) return '';
  if (unit === 'cm') return `${showNumber(n / CM_PER_IN)} in`;
  if (unit === 'in') return `${showNumber(n * CM_PER_IN)} cm`;
  if (unit === 'kg') return `${showNumber(n * LB_PER_KG)} lb`;
  return `${showNumber(n / LB_PER_KG)} kg`;
}

export const packageFilled = (pkg: PackageInput) => Object.values(pkg).some((v) => v.trim() !== '');

/** The rows the form submits, in order: the variants of the matrix, or the one row of a product without variations ('' key). */
export function rowsOf(s: FormState, type: ProductTypeSchema | undefined): { key: string; row: VariantRow }[] {
  if (s.hasVariants && type?.themes.length) return combos(type, s).slice(0, MAX_VARIANTS).map((c) => ({ key: comboKey(c), row: s.rows[comboKey(c)] ?? emptyRow() }));
  return [{ key: '', row: s.single }];
}

/** The package a row starts from when it has none of its own: the first variant's (copy-down default). */
export function firstPackage(s: FormState, type: ProductTypeSchema | undefined): PackageInput {
  return rowsOf(s, type)[0]?.row.pkg ?? emptyPackage();
}

/** Copies the first variant's package to every variant (the form's "Same package for all" action). */
export function copyPackageDown(type: ProductTypeSchema | undefined, s: FormState): FormState {
  const first = firstPackage(s, type);
  const rows = { ...s.rows };
  combos(type, s).forEach((c) => {
    rows[comboKey(c)] = { ...(rows[comboKey(c)] ?? emptyRow()), pkg: { ...first } };
  });
  return { ...s, rows };
}

export const keywordsOf = (v: string) => v.split(',').map((k) => k.trim()).filter(Boolean);

export interface Problem {
  key: MessageKey;
  vars?: Record<string, string | number>;
  section: SectionKey;
  /** Short name of the field for the readiness panel: a message, or a variant / attribute name (plus a message). */
  label: MessageKey | { text: string; key?: MessageKey };
}

/** Field id → problem. Field ids are DOM ids, so the readiness panel can link to them. */
export type Problems = Record<string, Problem>;

export const fieldId = {
  category: 'pf-category',
  title: 'pf-title',
  brand: 'pf-brand',
  description: 'pf-description',
  keywords: 'pf-keywords',
  images: 'pf-images',
  attr: (key: string) => `pf-attr-${key}`,
  fact: (index: number, key: string) => `pf-fact-${index}-${key}`,
  behaviour: (key: string) => `pf-beh-${key}`,
  sku: 'pf-sku',
  gtin: 'pf-gtin',
  price: 'pf-price',
  compareAt: 'pf-compare-at',
  qty: 'pf-qty',
  theme: 'pf-theme',
  variant: (k: string, field: Exclude<keyof VariantRow, 'pkg'>) => `pf-var-${slug(k).toLowerCase()}-${hash36(k)}-${field}`,
  sizeChart: 'pf-size-chart',
  fitNote: 'pf-fit-note',
  pkg: 'pf-pkg',
  /** The package of one variant row ('' = the single row of a product without variations). */
  rowPkg: (k: string) => (k === '' ? 'pf-pkg' : `pf-pkg-${slug(k).toLowerCase()}-${hash36(k)}`),
  labelPhoto: 'pf-label-photo',
  dangerous: 'pf-dangerous',
  document: (kind: string) => `pf-doc-${kind}`,
  exemption: (id: string) => `pf-exempt-${id}`,
  shipFrom: 'pf-ship-from',
  handling: 'pf-handling'
} as const;

/** Every problem of the form (empty = ready to publish). */
export interface ValidateOptions {
  requireShipFrom?: boolean;
  lockedSkus?: string[];
  /** The chosen size chart once loaded: its rows must cover the sizes the variants sell. Skipped while it loads. */
  sizeChart?: Pick<SizeChart, 'id' | 'name' | 'rows' | 'retired'> | null;
  /** The chart the live listing already uses: retiring it later does not block saving other changes. */
  linkedSizeChartId?: string | null;
  /** The tax gate of the chosen category: a closed one cannot take a submission (the seller can still save a draft). */
  categoryStatus?: CategoryTaxStatus | null | undefined;
  /** What the category asks of a listing (catalog's listing rules); absent while loading. */
  rules?: ListingRules | undefined;
  /** The picture rules in force (how many photos, how large): the strict standard while they load. */
  pictures?: PictureRules | undefined;
}

/** The size values the variants sell, in matrix order (empty when the product has no size axis). */
export function soldSizes(s: FormState, type: ProductTypeSchema | undefined): string[] {
  const sizing = type?.traits.sizing;
  const theme = type?.themes.find((t) => t.name === s.theme);
  const at = theme?.dimensions.findIndex((d) => d.name === sizing?.sizeDimension) ?? -1;
  if (!sizing || !s.hasVariants || at < 0) return [];
  return combos(type, s).map((c) => c[at] ?? '').filter(Boolean);
}

export function validateForm(s: FormState, type: ProductTypeSchema | undefined, opts: ValidateOptions = {}): Problems {
  const p: Problems = {};
  const rules = opts.rules;
  const add = (id: string, section: SectionKey, label: Problem['label'], key: MessageKey, vars?: Problem['vars']) => {
    if (!p[id]) p[id] = { key, vars, section, label };
  };
  if (!s.request && (!s.categoryId || !s.productType)) add(fieldId.category, 'basics', 'sc.pf.field.category', 'sc.pf.err.category');
  if (categoryClosed(opts.categoryStatus)) add(fieldId.category, 'basics', 'sc.pf.field.category', `sc.pf.categoryGate.${opts.categoryStatus}` as MessageKey);
  const title = s.title.trim();
  if (title.length < 10) add(fieldId.title, 'basics', 'sc.pf.field.title', title ? 'sc.pf.err.titleShort' : 'sc.pf.err.required');
  else if (title.length > 200) add(fieldId.title, 'basics', 'sc.pf.field.title', 'sc.pf.err.titleLong');
  const brandDef = brandOf(type, rules);
  if (brandDef?.required && !(s.attrs.brand ?? '').trim() && !(s.attrs.brand_reason ?? '').trim()) add(fieldId.brand, 'basics', 'sc.pf.field.brand', 'sc.pf.err.required');
  if (rules && (statusOf(rules, 'description') === 'required' || statusOf(rules, 'description') === 'required_or_exemption') && !s.description.trim()) add(fieldId.description, 'basics', 'sc.pf.field.description', 'sc.pf.err.required');
  if (s.description.length > MAX_DESCRIPTION) add(fieldId.description, 'basics', 'sc.pf.field.description', 'sc.pf.err.descriptionLong');
  const kws = keywordsOf(s.keywords);
  if (kws.length > MAX_KEYWORDS) add(fieldId.keywords, 'basics', 'sc.pf.field.keywords', 'sc.pf.err.keywordsMany');
  else if (kws.some((k) => k.length > 40)) add(fieldId.keywords, 'basics', 'sc.pf.field.keywords', 'sc.pf.err.keywordLong');

  const main = s.images[0];
  const pictures = opts.pictures ?? STRICT_PICTURE_RULES;
  const minPx = pictures.knobs.minLongSidePx;
  if (s.images.length < pictures.knobs.minImages) {
    add(fieldId.images, 'images', 'sc.pf.field.images', pictures.knobs.minImages === 1 ? 'sc.pf.err.imagesNone' : 'sc.pf.err.imagesFew', { min: pictures.knobs.minImages });
  } else if (s.images.some((i) => i.status === 'uploading')) add(fieldId.images, 'images', 'sc.pf.field.images', 'sc.pf.err.imagesUploading');
  else if (s.images.some((i) => i.status === 'error')) add(fieldId.images, 'images', 'sc.pf.field.images', 'sc.pf.err.imagesFailed');
  // The main image decides: a rejected one blocks Submit, one under 1000 px says so, one we are still checking and cannot attach yet waits.
  else if (main?.status === 'rejected') add(fieldId.images, 'images', 'sc.pf.field.images', 'sc.pf.err.imagesMainRejected');
  else if (main?.status === 'low') add(fieldId.images, 'images', 'sc.pf.field.images', 'sc.pf.err.imagesMainSmall', { px: minPx });
  else if (main?.status === 'held' && !main.url && !main.assetId) add(fieldId.images, 'images', 'sc.pf.field.images', 'sc.pf.err.imagesHeldNoUrl');

  // The label photo is its own typed slot: product pictures never stand in for it.
  const label = statusOf(rules, 'label_photo');
  if (label && label !== 'hidden') {
    if (s.labelImage?.status === 'uploading') add(fieldId.labelPhoto, 'images', 'sc.pf.field.labelPhoto', 'sc.pf.err.imagesUploading');
    else if (s.labelImage?.status === 'error') add(fieldId.labelPhoto, 'images', 'sc.pf.field.labelPhoto', 'sc.pf.err.imagesFailed');
    else if (!s.labelImage?.url && !s.labelImage?.assetId && (label === 'required' || (label === 'required_or_exemption' && !(s.exemptions.label_photo ?? '').trim()))) {
      add(fieldId.labelPhoto, 'images', 'sc.pf.field.labelPhoto', label === 'required' ? 'sc.pf.err.labelPhoto' : 'sc.pf.err.labelPhotoOrReason');
    }
  }

  type?.attributes.forEach((a) => {
    if (a.key === 'brand' || a.taxFact || replaced(rules, a.key)) return;
    const v = (s.attrs[a.key] ?? '').trim();
    const section: SectionKey = a.section === 'DETAILS' ? 'details' : 'compliance';
    if (!v) {
      if (a.required) add(fieldId.attr(a.key), section, { text: a.label }, 'sc.pf.err.required');
      return;
    }
    if (a.kind === 'ENUM' && a.options.length && !a.options.includes(v)) add(fieldId.attr(a.key), section, { text: a.label }, 'sc.pf.err.chooseOption');
    if (a.kind === 'NUMBER' && positive(v) === null) add(fieldId.attr(a.key), section, { text: a.label }, 'sc.pf.err.number');
  });
  // The questions the rules own (net weight, servings, shelf life, storage, ingredients, allergens, material, model, age grade).
  ruleAttributeFields(rules).forEach((f) => {
    const key = f.attributeKey ?? f.id;
    const id = fieldId.attr(key);
    const v = (s.attrs[key] ?? '').trim();
    if (!v) {
      if (f.status === 'required') add(id, 'details', { text: f.label }, 'sc.pf.err.required');
      else if (f.status === 'required_or_exemption' && !(s.exemptions[f.id] ?? '').trim()) add(id, 'details', { text: f.label }, 'sc.pf.err.requiredOrReason');
      return;
    }
    if (f.control === 'measure' && positive(v) === null) add(id, 'details', { text: f.label }, 'sc.pf.err.number');
    else if (f.control === 'whole_number' && !(/^\d+$/.test(v) && Number(v) > 0)) add(id, 'details', { text: f.label }, 'sc.pf.err.whole');
    else if (f.control === 'choice' && f.options.length && !f.options.includes(v)) add(id, 'details', { text: f.label }, 'sc.pf.err.chooseOption');
    else if (f.control === 'multi_choice' && v !== 'None' && !v.split(',').map((x) => x.trim()).every((x) => f.options.includes(x))) add(id, 'details', { text: f.label }, 'sc.pf.err.chooseOption');
  });
  if (statusOf(rules, 'dangerous_goods') === 'required' && s.dangerousGoods === '') add(fieldId.dangerous, 'fulfilment', 'sc.pf.field.dangerous', 'sc.pf.err.dangerous');

  // Price, stock, identifiers and fulfilment appear once the product type is known.
  if (!type) return p;
  const gtinRule = type?.identifierRule === 'isbn' ? 'sc.pf.err.isbn' : 'sc.pf.err.gtin';
  const idStatus = statusOf(rules, 'product_id');
  const barcodeAsked = idStatus !== 'hidden';
  // A required barcode has no exemption; an optional one may stay empty but must be right when given.
  const noGtin = s.noGtin && idStatus !== 'required';
  const qtyAsked = !isHidden(rules, 'quantity');
  const physical = isPhysical(rules);
  const first = firstPackage(s, type);
  const checkRow = (r: VariantRow, ids: Record<'sku' | 'gtin' | 'price' | 'compareAt' | 'qty', string>, key: string, section: SectionKey, name: string | null, skus: Set<string>) => {
    const lbl = (k: MessageKey): Problem['label'] => (name ? { text: name, key: k } : k);
    const sku = r.sku.trim().toUpperCase();
    if (sku && !/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) add(ids.sku, section, lbl('sc.pf.field.sku'), 'sc.pf.err.skuFormat');
    else if (sku && skus.has(sku)) add(ids.sku, section, lbl('sc.pf.field.sku'), 'sc.pf.err.skuDuplicate');
    if (sku) skus.add(sku);
    const code = r.gtin.trim();
    if (barcodeAsked && !noGtin) {
      if (code ? !gtinOk(code) : idStatus !== 'optional') add(ids.gtin, section, lbl('sc.pf.field.gtin'), code ? gtinRule : 'sc.pf.err.gtinMissing');
    }
    const price = priceMinor(r.price);
    if (price === null) add(ids.price, section, lbl('sc.pf.field.price'), r.price.trim() ? 'sc.pf.err.price' : 'sc.pf.err.priceRequired');
    if (r.compareAt.trim()) {
      const cmp = priceMinor(r.compareAt);
      if (cmp === null) add(ids.compareAt, section, lbl('sc.pf.field.compareAt'), 'sc.pf.err.price');
      else if (price !== null && cmp <= price) add(ids.compareAt, section, lbl('sc.pf.field.compareAt'), 'sc.pf.err.compareAt');
    }
    if (qtyAsked && (!/^\d+$/.test(r.qty.trim()) || Number(r.qty) > 100_000)) add(ids.qty, section, lbl('sc.pf.field.qty'), 'sc.pf.err.qty');
    if (physical || (!rules && (s.fulfilment === 'AFROTRANSACT' || packageFilled(r.pkg)))) {
      // Every physical variant needs its package: its own, or the first variant's.
      const own = packageFilled(r.pkg);
      const pkg = packageOf(own ? r.pkg : first, s.pkgUnits);
      const id = fieldId.rowPkg(key);
      if (!pkg) add(id, 'fulfilment', name ? { text: name, key: 'sc.pf.field.package' } : 'sc.pf.field.package', own || packageFilled(first) ? 'sc.pf.err.package' : 'sc.pf.err.packageRequired');
      else if (pkg.lengthIn > 108 || pkg.widthIn > 108 || pkg.heightIn > 108 || pkg.weightLb > 150) add(id, 'fulfilment', name ? { text: name, key: 'sc.pf.field.package' } : 'sc.pf.field.package', 'sc.pf.err.packageLimits');
    }
  };
  const skus = new Set<string>();
  if (s.hasVariants && type?.themes.length) {
    const list = combos(type, s);
    if (!s.theme) add(fieldId.theme, 'variants', 'sc.pf.field.theme', 'sc.pf.err.theme');
    else if (!list.length) add(fieldId.theme, 'variants', 'sc.pf.field.theme', 'sc.pf.err.options');
    else if (list.length > MAX_VARIANTS) add(fieldId.theme, 'variants', 'sc.pf.field.theme', 'sc.pf.err.tooManyVariants', { max: MAX_VARIANTS });
    list.slice(0, MAX_VARIANTS).forEach((c) => {
      const k = comboKey(c);
      const ids = { sku: fieldId.variant(k, 'sku'), gtin: fieldId.variant(k, 'gtin'), price: fieldId.variant(k, 'price'), compareAt: fieldId.variant(k, 'compareAt'), qty: fieldId.variant(k, 'qty') };
      checkRow(s.rows[k] ?? emptyRow(), ids, k, 'variants', k, skus);
    });
    const kept = new Set(list.map((c) => (s.rows[comboKey(c)]?.sku ?? '').trim().toUpperCase()));
    if ((opts.lockedSkus ?? []).some((sku) => !kept.has(sku.toUpperCase()))) add(fieldId.theme, 'variants', 'sc.pf.field.theme', 'sc.pf.err.liveVariants');
  } else {
    checkRow(s.single, { sku: fieldId.sku, gtin: fieldId.gtin, price: fieldId.price, compareAt: fieldId.compareAt, qty: fieldId.qty }, '', 'offer', null, skus);
    if ((opts.lockedSkus ?? []).length > 1) add(fieldId.theme, 'offer', 'sc.pf.field.theme', 'sc.pf.err.liveVariants');
  }

  validateFacts(s, type, add);

  const sizing = type.traits.sizing;
  if (sizing && isShown(rules, 'sizes')) {
    const chart = opts.sizeChart;
    const chartRequired = rules ? statusOf(rules, 'sizes') === 'required' : sizing.sizeChartRequired;
    if (!s.sizeChartId) {
      if (chartRequired) add(fieldId.sizeChart, 'sizeGuide', 'sc.pf.field.sizeChart', 'sc.pf.err.sizeChartRequired');
    } else if (chart && chart.id === s.sizeChartId) {
      if (chart.retired && opts.linkedSizeChartId !== chart.id) add(fieldId.sizeChart, 'sizeGuide', 'sc.pf.field.sizeChart', 'sc.pf.err.sizeChartRetired', { name: chart.name });
      else {
        const missing = sizesMissingFromChart(chart, sizing, soldSizes(s, type).map((size) => ({ options: { [sizing.sizeDimension]: size } }))).map((m) => m.size);
        if (missing.length) add(fieldId.sizeChart, 'sizeGuide', 'sc.pf.field.sizeChart', 'sc.pf.err.sizeRows', { sizes: missing.join(', '), name: chart.name, count: missing.length });
      }
    }
  }

  if (s.fulfilment === 'SELLER') {
    if (!isHidden(rules, 'handling_days') && (!/^\d+$/.test(s.handlingDays.trim()) || Number(s.handlingDays) < 1 || Number(s.handlingDays) > 30)) add(fieldId.handling, 'fulfilment', 'sc.pf.field.handling', 'sc.pf.err.handling');
    if (opts.requireShipFrom && !isHidden(rules, 'ship_from') && !s.shipFromId) add(fieldId.shipFrom, 'fulfilment', 'sc.pf.field.shipFrom', 'sc.pf.err.shipFrom');
  }
  return p;
}

/** The positions of the variants the form submits (one for a product without variations). */
export const variantCount = (s: FormState, type: ProductTypeSchema | undefined): number => (s.hasVariants && type?.themes.length ? Math.min(combos(type, s).length, MAX_VARIANTS) : 1);

type AddProblem = (id: string, section: SectionKey, label: Problem['label'], key: MessageKey, vars?: Problem['vars']) => void;

/** The category's tax questions, answered like the server checks them: wrong answers and missing ones, per variant and for "Your listing". */
function validateFacts(s: FormState, type: ProductTypeSchema, add: AddProblem) {
  const defs = taxQuestionsOf(type.attributes);
  if (!defs.length) return;
  const wrong = { yesNo: 'sc.pf.err.factYesNo', number: 'sc.pf.err.number', whole: 'sc.pf.err.factWhole', percent: 'sc.pf.err.factPercent', choice: 'sc.pf.err.chooseOption' } as const;
  const n = variantCount(s, type);
  for (let i = 0; i < n; i++) {
    const r = checkFacts(defs, answersOf(s, i));
    const place = (key: string) => {
      const def = defs.find((d) => d.key === key);
      return def?.owner === 'OFFER' ? { id: fieldId.behaviour(key), section: 'offer' as const } : { id: fieldId.fact(i, key), section: 'facts' as const };
    };
    Object.entries(r.problems).forEach(([key, why]) => {
      const def = defs.find((d) => d.key === key);
      if (def) add(place(key).id, place(key).section, { text: def.label }, wrong[why]);
    });
    // Proof files cannot be attached before the item exists: the item's page asks for them once it is saved.
    r.missing.forEach((key) => {
      const def = defs.find((d) => d.key === key);
      if (def && def.kind !== 'FILE' && !HIDDEN_BEHAVIOUR_FACTS.includes(key)) add(place(key).id, place(key).section, { text: def.label }, 'sc.pf.err.required');
    });
  }
}

/** Order of the readiness panel: the order of the sections on the page. */
export function orderedProblems(p: Problems, sections: SectionKey[]): [string, Problem][] {
  const rank = (k: SectionKey) => {
    const i = sections.indexOf(k);
    return i < 0 ? 99 : i;
  };
  return Object.entries(p).sort((a, b) => rank(a[1].section) - rank(b[1].section));
}

/* ── Completion and listing quality ── */

export interface SectionStatus {
  /** Required items still open in the section. */
  missing: number;
  state: 'complete' | 'incomplete';
}

/** Per section: how many required things are still open (the navigator shows a check or "N to do"). */
export function sectionStatus(sections: SectionKey[], problems: Problems): Record<SectionKey, SectionStatus> {
  const out = {} as Record<SectionKey, SectionStatus>;
  sections.forEach((k) => {
    const missing = Object.values(problems).filter((p) => p.section === k).length;
    out[k] = { missing, state: missing === 0 ? 'complete' : 'incomplete' };
  });
  return out;
}

export interface QualityItem {
  id: string;
  section: SectionKey;
  label: Problem['label'];
  /** Required items block submission; recommended ones only raise the score. */
  required: boolean;
  done: boolean;
  /** Shown for recommended items that are not done. */
  tip?: MessageKey;
}

/** The checklist behind the quality score: every required field of the form (done = no problem) plus two recommendations
    (a description, three or more images). */
export function qualityItems(s: FormState, type: ProductTypeSchema | undefined, problems: Problems, rules?: ListingRules): QualityItem[] {
  const items: QualityItem[] = [];
  const req = (id: string, section: SectionKey, label: Problem['label'], done = !problems[id]) => items.push({ id, section, label, required: true, done });
  req(fieldId.category, 'basics', 'sc.pf.field.category');
  req(fieldId.title, 'basics', 'sc.pf.field.title');
  const brand = brandOf(type, rules);
  if (brand?.required) req(fieldId.brand, 'basics', { text: brand.label });
  if (rules && statusOf(rules, 'description') === 'required') req(fieldId.description, 'basics', 'sc.pf.field.description');
  req(fieldId.images, 'images', 'sc.pf.field.images');
  if (statusOf(rules, 'label_photo') === 'required' || statusOf(rules, 'label_photo') === 'required_or_exemption') req(fieldId.labelPhoto, 'images', 'sc.pf.field.labelPhoto');
  type?.attributes.forEach((a) => {
    if (a.key === 'brand' || !a.required || a.taxFact || replaced(rules, a.key)) return;
    req(fieldId.attr(a.key), a.section === 'DETAILS' ? 'details' : 'compliance', { text: a.label });
  });
  ruleAttributeFields(rules).forEach((f) => {
    if (f.status === 'required' || f.status === 'required_or_exemption') req(fieldId.attr(f.attributeKey ?? f.id), 'details', { text: f.label });
  });
  if (type) {
    if (s.hasVariants && type.themes.length) {
      const bad = Object.keys(problems).some((id) => id === fieldId.theme || id.startsWith('pf-var-') || id.startsWith('pf-pkg'));
      req(fieldId.theme, 'variants', 'sc.pf.field.theme', !bad);
    } else {
      req(fieldId.sku, 'offer', 'sc.pf.field.sku');
      if (!s.noGtin && !isHidden(rules, 'product_id') && statusOf(rules, 'product_id') !== 'optional') req(fieldId.gtin, 'offer', type.identifierRule === 'isbn' ? 'sc.pf.field.isbn' : 'sc.pf.field.gtin');
      req(fieldId.price, 'offer', 'sc.pf.field.price');
      if (!isHidden(rules, 'quantity')) req(fieldId.qty, 'offer', 'sc.pf.field.qty');
    }
    const sizeRequired = rules ? statusOf(rules, 'sizes') === 'required' : type.traits.sizing?.sizeChartRequired;
    if (type.traits.sizing && sizeRequired) req(fieldId.sizeChart, 'sizeGuide', 'sc.pf.field.sizeChart');
    if (statusOf(rules, 'dangerous_goods') === 'required') req(fieldId.dangerous, 'fulfilment', 'sc.pf.field.dangerous');
    if (isPhysical(rules) && !(s.hasVariants && type.themes.length)) req(fieldId.rowPkg(''), 'fulfilment', 'sc.pf.field.package');
    else if (!rules && s.fulfilment === 'AFROTRANSACT') req(fieldId.rowPkg(''), 'fulfilment', 'sc.pf.field.package');
    if (s.fulfilment === 'SELLER' && !isHidden(rules, 'handling_days')) req(fieldId.handling, 'fulfilment', 'sc.pf.field.handling');
  }
  items.push({ id: fieldId.description, section: 'basics', label: 'sc.pf.field.description', required: false, done: s.description.trim().length >= 40, tip: 'sc.pf.tip.description' });
  items.push({ id: fieldId.images, section: 'images', label: 'sc.pf.field.images', required: false, done: s.images.filter((i) => i.url || i.assetId).length >= 3, tip: 'sc.pf.tip.images' });
  if (type?.traits.sizing && isShown(rules, 'sizes') && !(rules ? statusOf(rules, 'sizes') === 'required' : type.traits.sizing.sizeChartRequired)) {
    items.push({ id: fieldId.sizeChart, section: 'sizeGuide', label: 'sc.pf.field.sizeChart', required: false, done: Boolean(s.sizeChartId), tip: 'sc.pf.tip.sizeChart' });
  }
  return items;
}

export interface QualityGroup {
  section: SectionKey;
  /** What blocks submitting in this section. */
  problems: [string, Problem][];
  /** Recommended items of this section that are not done yet. */
  tips: QualityItem[];
}

/** The quality panel's content grouped by form section, in page order; a section with nothing to do is left out.
    Problems and tips of a section the page does not show (a server message) come last. */
export function groupQuality(problems: [string, Problem][], tips: QualityItem[], sections: SectionKey[]): QualityGroup[] {
  const keys = [...sections, ...[...problems.map(([, p]) => p.section), ...tips.map((i) => i.section)].filter((k) => !sections.includes(k))];
  return [...new Set(keys)]
    .map((section) => ({ section, problems: problems.filter(([, p]) => p.section === section), tips: tips.filter((i) => i.section === section) }))
    .filter((g) => g.problems.length > 0 || g.tips.length > 0);
}

/** 0–100: the share of checklist items that are done. */
export const qualityScore = (items: QualityItem[]) => (items.length ? Math.round((100 * items.filter((i) => i.done).length) / items.length) : 0);

/** Server field errors ("title", "variants[1].packaging", "labelPhoto", "attributes.shelf", "variants") → form field ids.
    `rowKeys` are the variant keys in submission order, so an error on variants[i] lands on that row's field. */
export function serverFieldId(field: string, rowKeys: string[] = []): string {
  if (field.startsWith('attributes.')) return fieldId.attr(field.slice('attributes.'.length));
  const fact = /^variants\[(\d+)\]\.taxFacts\.(.+)$/.exec(field);
  if (fact) return fieldId.fact(Number(fact[1]), fact[2] ?? '');
  if (field.startsWith('sellerBehaviour.')) return fieldId.behaviour(field.slice('sellerBehaviour.'.length));
  const row = /^variants\[(\d+)\]\.(sellerSku|gtin|packaging|price|quantity|compareAtPrice)$/.exec(field);
  if (row) {
    const key = rowKeys[Number(row[1])];
    const kind = row[2];
    if (kind === 'packaging') return fieldId.rowPkg(key ?? '');
    if (key === undefined || key === '') return ({ sellerSku: fieldId.sku, gtin: fieldId.gtin, price: fieldId.price, quantity: fieldId.qty, compareAtPrice: fieldId.compareAt } as Record<string, string>)[kind ?? ''] ?? fieldId.sku;
    const col = ({ sellerSku: 'sku', gtin: 'gtin', price: 'price', quantity: 'qty', compareAtPrice: 'compareAt' } as const)[kind as 'sellerSku'];
    return fieldId.variant(key, col);
  }
  // Catalog reports a size the chart has no row for as variants[i].options.Size: it is fixed in the size guide section.
  if (/^variants\[\d+\]\.options\.Size$/i.test(field)) return fieldId.sizeChart;
  const map: Record<string, string> = {
    title: fieldId.title, images: fieldId.images, categoryId: fieldId.category, category: fieldId.category, variationTheme: fieldId.theme, variants: fieldId.theme,
    labelPhoto: fieldId.labelPhoto, dangerousGoods: fieldId.dangerous, 'listing.dangerousGoods': fieldId.dangerous,
    'listing.packaging': fieldId.rowPkg(''), 'listing.description': fieldId.description, 'listing.keywords': fieldId.keywords, 'listing.handlingDays': fieldId.handling,
    'listing.shipFromId': fieldId.shipFrom, 'listing.sizeChartId': fieldId.sizeChart, 'listing.fitNote': fieldId.fitNote, sizeChartId: fieldId.sizeChart, description: fieldId.description, keywords: fieldId.keywords, handlingDays: fieldId.handling, packaging: fieldId.rowPkg('')
  };
  return map[field] ?? fieldId.title;
}

/* ── Submission ── */

function splitMeasure(raw: string, units: readonly string[]): { value: string; unit: string } | null {
  if (!units.length) return null;
  const m = /^(-?\d+(?:[.,]\d+)?)\s*(.*)$/.exec(raw.trim());
  const unit = m?.[2]?.trim();
  if (!m || !unit) return null;
  const canonical = units.find((u) => u.toLowerCase() === unit.toLowerCase());
  return canonical ? { value: (m[1] ?? '').replace(',', '.'), unit: canonical } : null;
}

function attrValue(a: AttributeDef | undefined, v: string, unit: string | undefined): string {
  const text = v.trim();
  if (!text || a?.kind !== 'NUMBER' || !a.units.length) return text;
  if (!unit && !/^-?\d+(?:[.,]\d+)?$/.test(text)) return text;
  return `${text} ${unit || a.units[0]}`;
}

/** A picture the catalog can take: stored (public URL) or still being checked (asset id); never a rejected one. */
const sendable = (i: FormImage): boolean => i.status !== 'rejected' && Boolean(i.url || i.assetId);

/** The catalog submission (call when validateForm is empty). Answers to questions the category does not ask are not sent. */
export function toProductDraft(s: FormState, type: ProductTypeSchema | undefined, draftId?: string | null, rules?: ListingRules): ProductDraft {
  const image = (id: string) => s.images.find((i) => i.id === id && i.url && i.status !== 'rejected');
  /** A photo we are still checking has no public URL: it goes by its media asset id and the listing waits until it is cleared. */
  const imageInput = (i: FormImage) => i.url
    ? { url: i.url, width: i.width, height: i.height, bytes: i.bytes, contentType: i.contentType, ...(i.alt.trim() ? { alt: i.alt.trim() } : {}) }
    : { url: '', assetId: i.assetId ?? '', contentType: '', ...(i.alt.trim() ? { alt: i.alt.trim() } : {}) };
  const defs = taxQuestionsOf(type?.attributes ?? []);
  const factsOf = (index: number): Record<string, FactValue> => checkFacts(defs.filter((d) => d.owner !== 'OFFER'), answersOf(s, index)).facts;
  const behaviourOf = (): Record<string, FactValue> => {
    const facts = checkFacts(defs, answersOf(s, 0)).facts;
    // Food service answers the hidden bakery question as yes (the seller bakes or cooks what is sold).
    if (rules?.kind === 'SFD' && defs.some((d) => d.key === 'seller_is_bakery' && d.owner === 'OFFER') && 'utensils_provided' in facts && facts.utensils_provided === true) facts.seller_is_bakery = true;
    return facts;
  };
  const idStatus = statusOf(rules, 'product_id');
  const physical = isPhysical(rules) || (!rules && s.fulfilment === 'AFROTRANSACT');
  const first = firstPackage(s, type);
  const variant = (r: VariantRow, options: Record<string, string>, index: number): VariantInput => {
    const img = r.image ? image(r.image) : undefined;
    const compare = r.compareAt.trim() ? priceMinor(r.compareAt) : null;
    const pkg = physical || packageFilled(r.pkg) ? packageOf(packageFilled(r.pkg) ? r.pkg : first, s.pkgUnits) : null;
    // A hidden product id sends no barcode; a required one has no exemption.
    const barcode = idStatus === 'hidden' || (s.noGtin && idStatus !== 'required') || (idStatus === 'optional' && !r.gtin.trim()) ? { gtinExempt: true } : { gtin: r.gtin.trim(), gtinExempt: false };
    return {
      options,
      ...(r.sku.trim() ? { sellerSku: r.sku.trim().toUpperCase() } : {}),
      ...(Object.keys(factsOf(index)).length ? { taxFacts: factsOf(index) } : {}),
      ...barcode,
      priceMinor: priceMinor(r.price) ?? 0,
      ...(compare ? { compareAtMinor: compare } : {}),
      quantity: Number(r.qty || '0'),
      ...(img?.url ? { images: [imageInput(img)] } : {}),
      ...(pkg ? { packaging: pkg } : {})
    };
  };
  const theme = type?.themes.find((t) => t.name === s.theme);
  const variants =
    s.hasVariants && theme
      ? combos(type, s).map((c, index) => variant(s.rows[comboKey(c)] ?? emptyRow(), Object.fromEntries(theme.dimensions.map((d, i) => [d.name, c[i] ?? ''])), index))
      : [variant(s.single, {}, 0)];
  const packaging = variants[0]?.packaging ?? null;
  const ruleFields = ruleAttributeFields(rules);
  const keep = (k: string) => {
    if (!type) return true;
    if (k === 'brand_id' || k === 'brand_reason') return Boolean(brandOf(type, rules));
    if (ruleFields.some((f) => f.attributeKey === k)) return true;
    if (k === 'brand') return Boolean(brandOf(type, rules));
    return type.attributes.some((a) => a.key === k && !a.taxFact) && !replaced(rules, k);
  };
  const attrValueOf = (k: string, v: string) => {
    const f = ruleFields.find((x) => x.attributeKey === k);
    if (f) return f.control === 'measure' && f.units.length && v.trim() ? `${v.trim()} ${s.units[k] || f.units[0]}` : v.trim();
    return attrValue(type?.attributes.find((a) => a.key === k), v, s.units[k]);
  };
  const exemptions = Object.fromEntries(Object.entries(s.exemptions).filter(([id, why]) => why.trim() && id !== 'brand' && statusOf(rules, id) === 'required_or_exemption').map(([id, why]) => [id, why.trim()]));
  const documents = ruleDocuments(rules).flatMap((f) => {
    const d = s.documents[f.id];
    return d?.url && d.status === 'ready' ? [{ kind: d.kind, url: d.url, fileName: d.fileName, contentType: d.contentType, bytes: d.bytes, ...(d.expiresOn ? { expiresOn: d.expiresOn } : {}) }] : [];
  });
  const showLabel = !isHidden(rules, 'label_photo');
  return {
    ...(s.request ? { categoryRequestId: s.request.id } : { categoryId: s.categoryId ?? '' }),
    title: s.title.trim(),
    attributes: Object.fromEntries(
      Object.entries(s.attrs)
        .filter(([k, v]) => v.trim() !== '' && keep(k))
        .map(([k, v]) => [k, attrValueOf(k, v)])
    ),
    images: [...s.images.filter(sendable).map(imageInput), ...(showLabel && s.labelImage && sendable(s.labelImage) ? [{ ...imageInput(s.labelImage), role: 'LABEL' as const }] : [])],
    variationTheme: s.hasVariants && theme ? theme.name : '',
    variants,
    ...(type?.traits.preorder ? { preorderEligible: s.preorder } : {}),
    listing: {
      ...(s.description.trim() ? { description: s.description.trim() } : {}),
      // Condition is fixed to New where the category does not ask for it.
      condition: isHidden(rules, 'condition') ? 'NEW' : s.condition,
      keywords: keywordsOf(s.keywords),
      fulfilment: s.fulfilment,
      packaging,
      ...(s.fulfilment === 'SELLER' ? { handlingDays: Number(s.handlingDays) || 2, shipFromId: s.shipFromId || null } : {}),
      // Only sized product types carry a chart: catalog refuses one on any other type.
      ...(type?.traits.sizing && isShown(rules, 'sizes') ? { sizeChartId: s.sizeChartId || null, fitNote: s.fitNote || null } : {}),
      ...(Object.keys(behaviourOf()).length && defs.some((d) => d.owner === 'OFFER') ? { sellerBehaviour: Object.fromEntries(Object.entries(behaviourOf()).filter(([k]) => defs.find((d) => d.key === k)?.owner === 'OFFER')) } : {}),
      ...(statusOf(rules, 'dangerous_goods') && !isHidden(rules, 'dangerous_goods') && s.dangerousGoods ? { dangerousGoods: s.dangerousGoods === 'yes' } : {}),
      ...(documents.length ? { documents } : {}),
      ...(Object.keys(exemptions).length ? { exemptions } : {})
    },
    ...(draftId ? { draftId } : {})
  };
}

/** A stored "12 months" of a rule-owned measure (shelf life, net weight) as the form holds it: the number, and its unit apart. Idempotent. */
export function splitMeasures(s: FormState, rules: ListingRules | undefined): FormState {
  const fields = ruleAttributeFields(rules).filter((f) => f.control === 'measure' && f.units.length);
  if (!fields.length) return s;
  const attrs = { ...s.attrs };
  const units = { ...s.units };
  let changed = false;
  fields.forEach((f) => {
    const key = f.attributeKey ?? f.id;
    const split = splitMeasure(attrs[key] ?? '', f.units);
    if (split) {
      attrs[key] = split.value;
      units[key] = split.unit;
      changed = true;
    }
  });
  return changed ? { ...s, attrs, units } : s;
}

/* ── Edit and drafts ── */

const money = (minor: number | null) => (minor ? (minor / 100).toFixed(2) : '');

/** The form of an existing listing (edit). */
export function fromDetail(d: SellerProductDetail, type: ProductTypeSchema | undefined): FormState {
  const attrs: Record<string, string> = {};
  const units: Record<string, string> = {};
  Object.entries(d.attributes).forEach(([k, v]) => {
    const def = type?.attributes.find((a) => a.key === k);
    const split = def?.kind === 'NUMBER' ? splitMeasure(v, def.units) : null;
    if (split) {
      attrs[k] = split.value;
      units[k] = split.unit;
    } else attrs[k] = v;
  });
  const toImage = (im: SellerProductDetail['images'][number], i: number): FormImage => im.held && im.assetId
    // A photo we are still checking: no public URL yet, the listing keeps its asset id.
    ? { id: `img-${i}`, previewUrl: '', url: null, assetId: im.assetId, width: 0, height: 0, bytes: 0, contentType: '', status: 'held', verdict: 'HOLD', alt: im.alt ?? '' }
    : { id: `img-${i}`, previewUrl: im.url, url: im.url, width: im.width ?? 0, height: im.height ?? 0, bytes: im.bytes ?? 0,
      contentType: im.contentType ?? '', status: 'ready', alt: im.alt ?? '' };
  const labelOf = d.images.find((im) => im.role === 'LABEL');
  const images: FormImage[] = d.images.filter((im) => im.role !== 'LABEL').map(toImage);
  const listingPkg = d.listing.packaging;
  const pkgText = (p: { lengthIn: number; widthIn: number; heightIn: number; weightLb: number } | null | undefined): PackageInput =>
    p ? { length: String(p.lengthIn), width: String(p.widthIn), height: String(p.heightIn), weight: String(p.weightLb) } : emptyPackage();
  const rowOf = (v: SellerProductDetail['variants'][number]): VariantRow => {
    const img = v.images[0] ? images.find((i) => i.url === v.images[0]?.url) : undefined;
    let image = img?.id ?? '';
    if (v.images[0] && !img) {
      const extra: FormImage = { id: `img-${images.length}`, previewUrl: v.images[0].url, url: v.images[0].url, width: v.images[0].width ?? 0, height: v.images[0].height ?? 0,
        bytes: v.images[0].bytes ?? 0, contentType: v.images[0].contentType, status: 'ready', alt: v.images[0].alt ?? '' };
      images.push(extra);
      image = extra.id;
    }
    // A listing saved before packages were per variant starts every variant from the listing's package.
    return { sku: v.sellerSku, gtin: v.gtin ?? '', price: money(v.priceMinor), compareAt: money(v.compareAtMinor), qty: String(v.quantity), image, pkg: pkgText(v.packaging ?? listingPkg) };
  };
  const theme = type?.themes.find((t) => t.name === d.variationTheme);
  const hasVariants = Boolean(d.variationTheme && theme);
  const selected: Record<string, string[]> = {};
  const rows: Record<string, VariantRow> = {};
  if (hasVariants && theme) {
    theme.dimensions.forEach((dim) => {
      const sold = d.variants.map((v) => v.options[dim.name] ?? '').filter(Boolean);
      const listed = dim.options.filter((o) => sold.includes(o));
      // The seller's own sizes and colours are kept (once each, in the order they were sold) where the dimension allows them.
      const own = dim.allowCustomValues ? sold.filter((v, i) => !dim.options.some((o) => valueKey(o) === valueKey(v)) && sold.findIndex((x) => valueKey(x) === valueKey(v)) === i) : [];
      selected[dim.name] = [...listed, ...own];
    });
    d.variants.forEach((v) => {
      rows[comboKey(theme.dimensions.map((dim) => v.options[dim.name] ?? ''))] = rowOf(v);
    });
  }
  const first = d.variants[0];
  return {
    categoryId: d.categoryId, categoryPath: d.categoryPath, productType: d.productType,
    request: d.categoryRequestId ? { id: d.categoryRequestId, path: d.categoryPath, reference: '' } : null,
    title: d.title, attrs, units, description: d.listing.description ?? '', condition: d.listing.condition, keywords: d.listing.keywords.join(', '), images,
    noGtin: d.variants.every((v) => v.gtinExempt), hasVariants, theme: hasVariants ? d.variationTheme : '', selected, rows,
    single: !hasVariants && first ? rowOf(first) : emptyRow(), fulfilment: d.listing.fulfilment === 'AFROTRANSACT' ? 'AFROTRANSACT' : 'SELLER',
    pkgUnits: { size: 'in', weight: 'lb' },
    dangerousGoods: d.listing.dangerousGoods == null ? '' : d.listing.dangerousGoods ? 'yes' : 'no',
    exemptions: { ...(d.listing.exemptions ?? {}) },
    labelImage: labelOf ? { ...toImage(labelOf, 0), id: 'img-label' } : null,
    documents: Object.fromEntries((d.listing.documents ?? []).map((x) => [x.kind, { kind: x.kind, url: x.url, fileName: x.fileName ?? '', contentType: x.contentType, bytes: x.bytes ?? 0, expiresOn: x.expiresOn ?? '', status: 'ready' as const }])),
    shipFromId: d.listing.shipFromId ?? '', handlingDays: String(d.listing.handlingDays || 2), preorder: d.preorderEligible,
    sizeChartId: d.listing.sizeChartId ?? '', fitNote: d.listing.fitNote ?? '',
    facts: Object.fromEntries(d.variants.map((v, i) => [String(i), answerText(v.taxFacts)])),
    behaviour: answerText(d.listing.sellerBehaviour)
  };
}

/** Stored answers as the form holds them: yes/no for booleans, plain text otherwise. */
const answerText = (facts: Record<string, FactValue> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(facts ?? {}).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)]));

/** What a draft stores: the form without upload state (images that never finished uploading are dropped). */
export function toDraftPayload(s: FormState): Record<string, unknown> {
  return {
    v: 1, ...s,
    images: s.images.filter(sendable).map((i) => (i.url
      ? { ...i, previewUrl: i.url, status: i.status === 'low' ? 'low' : 'ready' }
      : { ...i, previewUrl: '', status: 'held' })),
    labelImage: s.labelImage && sendable(s.labelImage) ? (s.labelImage.url ? { ...s.labelImage, previewUrl: s.labelImage.url, status: 'ready' } : { ...s.labelImage, previewUrl: '', status: 'held' }) : null,
    documents: Object.fromEntries(Object.entries(s.documents).filter(([, d]) => d.status === 'ready'))
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const strMap = (v: unknown): Record<string, string> => (isRecord(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')) : {});
const rowFrom = (v: unknown): VariantRow => {
  const r = isRecord(v) ? v : {};
  const pkg = isRecord(r.pkg) ? r.pkg : {};
  return { sku: str(r.sku), gtin: str(r.gtin), price: str(r.price), compareAt: str(r.compareAt), qty: str(r.qty), image: str(r.image), pkg: { length: str(pkg.length), width: str(pkg.width), height: str(pkg.height), weight: str(pkg.weight) } };
};

const imageFrom = (i: Record<string, unknown>, n: number): FormImage => str(i.url) === '' && str(i.assetId) !== ''
  ? { id: str(i.id, `img-${n}`), previewUrl: '', url: null, assetId: str(i.assetId), width: 0, height: 0, bytes: 0, contentType: '', status: 'held', verdict: 'HOLD', alt: str(i.alt) }
  : {
    id: str(i.id, `img-${n}`), previewUrl: str(i.url), url: str(i.url), width: Number(i.width) || 0, height: Number(i.height) || 0, bytes: Number(i.bytes) || 0,
    contentType: str(i.contentType, 'image/jpeg'), status: i.status === 'low' ? 'low' : 'ready', alt: str(i.alt)
  };

/** A saved draft back into the form (unknown or damaged fields fall back to empty). */
export function fromDraftPayload(payload: Record<string, unknown>): FormState {
  const e = emptyForm();
  const p = payload;
  const images = Array.isArray(p.images) ? p.images.filter(isRecord).filter((i) => typeof i.url === 'string' || typeof i.assetId === 'string').slice(0, MAX_IMAGES).map(imageFrom) : [];
  const req = isRecord(p.request) ? { id: str(p.request.id), path: str(p.request.path), reference: str(p.request.reference) } : null;
  // A draft saved before packages were per variant keeps its one package as the starting package of every variant.
  const legacyPkg = isRecord(p.pkg) ? { length: str(p.pkg.length), width: str(p.pkg.width), height: str(p.pkg.height), weight: str(p.pkg.weight) } : null;
  const units = isRecord(p.pkgUnits) ? p.pkgUnits : {};
  const selected: Record<string, string[]> = {};
  if (isRecord(p.selected)) Object.entries(p.selected).forEach(([k, v]) => {
    if (Array.isArray(v)) selected[k] = v.filter((x): x is string => typeof x === 'string');
  });
  const rows: Record<string, VariantRow> = {};
  const withPkg = (r: VariantRow): VariantRow => (legacyPkg && !packageFilled(r.pkg) ? { ...r, pkg: { ...legacyPkg } } : r);
  if (isRecord(p.rows)) Object.entries(p.rows).forEach(([k, v]) => {
    rows[k] = withPkg(rowFrom(v));
  });
  const labelImage = isRecord(p.labelImage) && typeof p.labelImage.url === 'string' ? imageFrom(p.labelImage, 0) : null;
  const documents: Record<string, FormDocument> = {};
  if (isRecord(p.documents)) Object.entries(p.documents).forEach(([k, v]) => {
    if (isRecord(v) && typeof v.url === 'string') {
      documents[k] = { kind: str(v.kind, k) as FormDocument['kind'], url: v.url, fileName: str(v.fileName), contentType: str(v.contentType, 'application/pdf'), bytes: Number(v.bytes) || 0, expiresOn: str(v.expiresOn), status: 'ready' };
    }
  });
  return {
    ...e,
    categoryId: typeof p.categoryId === 'string' ? p.categoryId : null,
    categoryPath: str(p.categoryPath),
    productType: typeof p.productType === 'string' ? p.productType : null,
    request: req?.id ? req : null,
    title: str(p.title),
    attrs: strMap(p.attrs),
    units: strMap(p.units),
    description: str(p.description),
    condition: CONDITIONS.includes(p.condition as ItemCondition) ? (p.condition as ItemCondition) : 'NEW',
    keywords: str(p.keywords),
    images,
    noGtin: p.noGtin === true,
    hasVariants: p.hasVariants === true,
    theme: str(p.theme),
    selected,
    rows,
    single: withPkg(rowFrom(p.single)),
    fulfilment: p.fulfilment === 'AFROTRANSACT' ? 'AFROTRANSACT' : 'SELLER',
    dangerousGoods: p.dangerousGoods === 'yes' || p.dangerousGoods === 'no' ? p.dangerousGoods : '',
    exemptions: strMap(p.exemptions),
    labelImage,
    documents,
    pkgUnits: { size: units.size === 'cm' ? 'cm' : 'in', weight: units.weight === 'kg' ? 'kg' : 'lb' },
    shipFromId: str(p.shipFromId),
    handlingDays: str(p.handlingDays, '2'),
    preorder: p.preorder === true,
    sizeChartId: str(p.sizeChartId),
    fitNote: FIT_NOTES.find((f) => f === p.fitNote) ?? '',
    facts: isRecord(p.facts) ? Object.fromEntries(Object.entries(p.facts).map(([k, v]) => [k, strMap(v)])) : {},
    behaviour: strMap(p.behaviour)
  };
}

/** Whether the form holds anything worth autosaving. */
export const worthSaving = (s: FormState) => Boolean(s.categoryId || s.request || s.title.trim() || s.images.some((i) => i.url));
