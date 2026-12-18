import { z } from 'zod';

import { PreorderAttributionSchema, PreorderConfirmationSchema } from '../preorders';
import { AddressSchema, PaymentMethodSchema } from './account';
import { CartPackageSchema } from './cart';
import { ProductSummarySchema } from './catalog';
import { DeliveryFeeRuleRefSchema, MinorSchema } from './common';
import { CheckoutCreditSchema } from './credit';
import { RailSchema } from './home';
import { MembershipSavingsSchema, OrderMembershipWaiverSchema } from './membership';

/* Storefront account (address input, order detail & tracking, login & security), checkout, services &
   bookings and Lola — contracts/openapi/gateway-bff.yaml. */

const nullableString = z.string().nullable();

/* ── Addresses ─────────────────────────────────────────────────── */

export const AddressInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter the full name'),
  phone: z.string().trim().min(7, 'Enter a phone number'),
  line1: z.string().trim().min(1, 'Enter the street address'),
  line2: z.string().optional(),
  city: z.string().trim().min(1, 'Enter the city'),
  state: z.string().regex(/^[A-Z]{2}$/, 'Choose a state'),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/, 'Enter a valid ZIP code'),
  isDefault: z.boolean().optional(),
  /** The address suggestion the person picked; Google Maps then treats the address as found. */
  placeId: z.string().optional()
});
export type AddressInput = z.infer<typeof AddressInputSchema>;

/* ── Payments ──────────────────────────────────────────────────── */

export const SetupIntentSchema = z.object({ clientSecret: z.string(), publishableKey: z.string() });
export type SetupIntent = z.infer<typeof SetupIntentSchema>;

export const PaymentSheetKeysSchema = z.object({ customerId: z.string(), ephemeralKey: z.string(), publishableKey: z.string() });
export type PaymentSheetKeys = z.infer<typeof PaymentSheetKeysSchema>;

/* ── Orders ────────────────────────────────────────────────────── */

/** How a placed order's shipment reached the shopper (history keeps 'express' of any order placed before launch shipping). */
export const DeliveryMethodSchema = z.enum(['carrier', 'express', 'seller_ships', 'legacy_seller_shipped', 'afrotransact_delivery', 'pickup']);

/** Who moves a shipment. The apps say AfroTransact delivers, and show delivery proof, only for the AfroTransact modes. */
export const FulfilmentModeSchema = z.enum(['seller_ships', 'legacy_seller_shipped', 'afrotransact_delivery', 'fulfilled_by_afrotransact', 'pickup', 'preorder_run']);
export type FulfilmentMode = z.infer<typeof FulfilmentModeSchema>;

/** True when AfroTransact itself delivers (or hands over) this mode: the only modes that may show a proof of delivery. */
export const deliveredByAfroTransact = (mode: FulfilmentMode): boolean => mode === 'afrotransact_delivery' || mode === 'fulfilled_by_afrotransact' || mode === 'preorder_run';
export type DeliveryMethod = z.infer<typeof DeliveryMethodSchema>;

/** A delivery option the checkout page can show a package (launch shipping: no express, quote_required outside the zones). */
export const DeliveryOptionKeySchema = z.enum(['carrier', 'afrotransact_delivery', 'pickup', 'seller_ships', 'quote_required']);
export type DeliveryOptionKey = z.infer<typeof DeliveryOptionKeySchema>;

/** An option an order can be placed with: quote_required is never payable. */
export const PlaceableOptionSchema = z.enum(['carrier', 'afrotransact_delivery', 'pickup', 'seller_ships']);
export type PlaceableOption = z.infer<typeof PlaceableOptionSchema>;

export const TimelineEventSchema = z.object({ status: z.string(), label: z.string(), at: z.string() });
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const OrderLineViewSchema = z.object({
  lineId: z.string(),
  atin: z.string(),
  /** The product page's ATIN (atin is the variant's): "Rate this item" opens its reviews (S324). */
  productAtin: z.string().optional(),
  title: z.string(),
  imageUrl: nullableString,
  quantity: z.number().int(),
  unitPriceMinor: MinorSchema,
  itemsMinor: MinorSchema,
  /** Refunded on this line so far (returns, cancellations, claims). */
  refundedMinor: MinorSchema.optional()
});
export type OrderLineView = z.infer<typeof OrderLineViewSchema>;

/** Where a pickup shipment is collected (order page and confirmation). */
export const OrderPickupSchema = z.object({ id: z.string(), name: z.string(), address: z.string(), hours: z.string(), ready: z.string(), setBy: z.enum(['platform', 'seller']) });
export type OrderPickup = z.infer<typeof OrderPickupSchema>;

/** How AfroTransact handed a parcel over (a driver, or staff with a photo; who received it); the links last about five minutes. */
export const DeliveryProofSchema = z.object({
  method: z.enum(['CUSTOMER', 'SOMEONE_ELSE', 'SAFE_PLACE', 'PHOTO']),
  recipientName: nullableString,
  relationship: nullableString,
  safePlace: nullableString,
  photoUrl: nullableString,
  /** Every photo that can be shown right now, in order (staff may attach several); the first is photoUrl. */
  photoUrls: z.array(z.string()).default([]),
  signatureUrl: nullableString,
  at: z.string()
});
export type DeliveryProof = z.infer<typeof DeliveryProofSchema>;

export const ShipmentDetailSchema = z.object({
  shipmentId: z.string(),
  label: z.string(),
  status: z.string(),
  statusLabel: z.string(),
  items: z.string(),
  sellerName: z.string(),
  deliveryMethod: DeliveryMethodSchema,
  /** Who moves it (honest wording: AfroTransact is named only when it delivers). */
  fulfilmentMode: FulfilmentModeSchema,
  cancellable: z.boolean(),
  /** When Cancel stops being offered (before packing, inside the cancellation window); null when it is not offered. */
  cancellableUntil: z.string().nullable().optional(),
  carrier: nullableString,
  trackingNumber: nullableString,
  promisedFrom: nullableString,
  promisedBy: nullableString,
  deliveredAt: nullableString,
  /** How AfroTransact handed it over; null for seller-shipped, carrier, pickup and by-hand deliveries. */
  proof: DeliveryProofSchema.nullable().optional(),
  deliveryCode: nullableString,
  lines: z.array(OrderLineViewSchema),
  timeline: z.array(TimelineEventSchema),
  /** A problem can be reported (there is no self-service return); problemReportOnly: reporting is the only route. */
  returnable: z.boolean().optional(),
  returnWindowEndsAt: z.string().nullable().optional(),
  problemReportOnly: z.boolean().optional(),
  /** AfroTransact Delivery from the seller's store (S255), as charged at checkout. */
  localDelivery: z.object({ roadMiles: z.number().nullable(), durationMinutes: z.number().nullable(), chargeMinor: MinorSchema }).nullable().optional(),
  /** The delivery fee rule the shipping was charged by when the order was placed (later edits never change it). */
  deliveryFeeRule: DeliveryFeeRuleRefSchema.nullable().optional(),
  /** The shipping fee the shopper's membership waived on this shipment, with the tier and benefit (S323). */
  membershipWaiver: OrderMembershipWaiverSchema.nullable().optional(),
  /** Pickup shipments: where to collect it. */
  pickup: OrderPickupSchema.nullable().optional()
});
export type ShipmentDetail = z.infer<typeof ShipmentDetailSchema>;

export const OrderDetailSchema = z.object({
  orderNumber: z.string(),
  placedAt: z.string(),
  status: z.string(),
  currency: z.string(),
  itemsMinor: MinorSchema,
  shippingMinor: MinorSchema,
  taxMinor: MinorSchema,
  discountMinor: MinorSchema,
  totalMinor: MinorSchema,
  shipTo: z.string(),
  shippingAddress: z.object({ name: z.string(), line1: z.string(), line2: z.string(), city: z.string(), state: z.string(), zip: z.string() }).nullable(),
  shipments: z.array(ShipmentDetailSchema),
  /** What was charged and refunded (payments); absent when payments cannot answer. */
  payment: z
    .object({ status: z.string(), capturedMinor: MinorSchema, refundedMinor: MinorSchema, refundableMinor: MinorSchema, shippingTaxMinor: MinorSchema,
      /** The part paid with AfroTransact credit; the card paid the rest (S320). */
      creditMinor: MinorSchema.default(0),
      /** The card part of this order's refunds comes back as credit (staff chose it, with a reason; customers cannot choose). */
      cardRefundsAsCredit: z.boolean().default(false) })
    .optional()
});
export type OrderDetail = z.infer<typeof OrderDetailSchema>;

/* ── Login & security ──────────────────────────────────────────── */

export const LinkedAccountsSchema = z.object({
  accounts: z.array(z.object({ provider: z.string(), email: nullableString, canUnlink: z.boolean() })),
  hasPassword: z.boolean()
});
export type LinkedAccounts = z.infer<typeof LinkedAccountsSchema>;

export const SecurityOverviewSchema = z.object({
  mfa: z.object({
    totp: z.boolean(),
    /** Email codes are on: a code is emailed at sign-in. */
    emailOtp: z.boolean(),
    /** Always false while SMS codes are switched off. */
    sms: z.boolean(),
    smsPhone: nullableString,
    recoveryCodesLeft: z.number().int(),
    /** Mandatory for this person (staff, or their portal's Auth setting): the last factor cannot be turned off. */
    required: z.boolean(),
    mayDisable: z.boolean(),
    mayRemoveTotp: z.boolean(),
    mayRemoveEmailOtp: z.boolean(),
    mayRemoveSms: z.boolean(),
    /** Show the gentle, dismissable "Secure your account" reminder. */
    setupSuggested: z.boolean(),
    /** SMS codes are offered at all (feature flag, off by default): hide every SMS option when false. */
    smsAvailable: z.boolean()
  }),
  passkeys: z.array(z.object({ credentialId: z.string(), label: z.string(), createdAt: nullableString, lastUsedAt: nullableString })),
  trustedBrowsers: z.array(z.object({ id: z.string(), label: z.string(), createdAt: nullableString, expiresAt: nullableString })),
  sessions: z.array(z.object({ id: z.string(), clientName: z.string(), signedInAt: nullableString, lastActiveAt: nullableString, current: z.boolean() })),
  devices: z.array(z.object({ id: z.string(), platform: z.string(), deviceName: z.string(), lastSeenAt: nullableString })),
  linkedAccounts: LinkedAccountsSchema,
  passkeyRegistrationUrl: z.string()
});
export type SecurityOverview = z.infer<typeof SecurityOverviewSchema>;

export const TotpSetupSchema = z.object({ secret: z.string(), otpauthUri: z.string() });
export type TotpSetup = z.infer<typeof TotpSetupSchema>;

export const RecoveryCodesSchema = z.object({ recoveryCodes: z.array(z.string()) });
export type RecoveryCodes = z.infer<typeof RecoveryCodesSchema>;

export const NotificationPreferencesSchema = z.object({ email: z.boolean(), sms: z.boolean(), push: z.boolean(), marketingOptIn: z.boolean() });
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;

export const PasswordChangeSchema = z.object({ currentPassword: z.string().max(128).optional(), newPassword: z.string().min(12, 'Use at least 12 characters').max(128) });
export type PasswordChange = z.infer<typeof PasswordChangeSchema>;

/* ── Checkout ──────────────────────────────────────────────────── */

export const PickupPointSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  hours: z.string(),
  ready: z.string(),
  setBy: z.enum(['platform', 'seller']),
  /** carrier-gateway kind: AfroTransact counter or locker, or the seller's own location. */
  kind: z.enum(['PLATFORM_COUNTER', 'LOCKER', 'SELLER']).optional(),
  /** Straight-line miles from the delivery address; null when either isn't located. */
  distanceMiles: z.number().nullable().optional()
});
export type PickupPoint = z.infer<typeof PickupPointSchema>;

/** Why AfroTransact Delivery from a seller's store can't be quoted for the chosen address (S255). */
export const LocalDeliveryReasonSchema = z.enum(['OUT_OF_RANGE', 'UNAVAILABLE', 'PICKUP_UNAVAILABLE', 'ADDRESS_NOT_LOCATED', 'QUOTE_UNAVAILABLE']);
export type LocalDeliveryReason = z.infer<typeof LocalDeliveryReasonSchema>;
export const CheckoutLocalDeliverySchema = z.object({
  available: z.boolean(),
  chargeMinor: MinorSchema.nullable(),
  roadMiles: z.number().nullable(),
  durationMinutes: z.number().nullable(),
  fromCity: z.string(),
  unavailableReason: LocalDeliveryReasonSchema.nullable(),
  message: nullableString,
  maxRadiusMiles: z.number().nullable(),
  offerIds: z.array(z.string())
});
export type CheckoutLocalDelivery = z.infer<typeof CheckoutLocalDeliverySchema>;

export const CheckoutPackageSchema = CartPackageSchema.extend({
  pickupPoints: z.array(PickupPointSchema).optional(),
  /** Why the package has no pickup option (absent when it has one); machine-readable, the app words it for the shopper. */
  pickupUnavailableReason: z.enum(['NEEDS_ADDRESS', 'SELLER_NOT_ENABLED', 'TOO_FAR', 'OTHER_AREA', 'NO_PLATFORM_POINT', 'LOOKUP_FAILED']).optional(),
  /** The seller offers neither Seller pickup (for this address) nor Fulfilled by AfroTransact for this package: it can't be bought (never true while the pickup facts are unknown). */
  noFulfilment: z.boolean().optional(),
  /** Why the package can't be delivered (absent when it can): a seller's own Pick up offer, or an address delivery can't reach. */
  deliveryUnavailableReason: z.enum(['SELLER_PICKUP_ONLY', 'ADDRESS']).optional(),
  localDelivery: CheckoutLocalDeliverySchema.optional(),
  /** The part of this package's delivery fee the shopper's membership waives (S323); 0 or absent for none. */
  membershipWaivedMinor: MinorSchema.optional()
});
export type CheckoutPackage = z.infer<typeof CheckoutPackageSchema>;

export const CheckoutCouponSellerShareSchema = z.object({
  sellerOrgId: z.string(),
  sellerName: z.string().optional(),
  discountMinor: MinorSchema,
  funding: z.enum(['platform', 'seller'])
});
export type CheckoutCouponSellerShare = z.infer<typeof CheckoutCouponSellerShareSchema>;

export const CheckoutCouponSchema = z.object({
  code: z.string(),
  applicable: z.boolean(),
  rejection: z.string().nullable().optional(),
  message: z.string().optional(),
  discountMinor: MinorSchema,
  shippingDiscountMinor: MinorSchema,
  funding: z.enum(['platform', 'seller']).optional(),
  fundedByOrg: z.string().optional(),
  offerDiscounts: z
    .array(z.object({ offerId: z.string(), sellerOrgId: z.string().optional(), discountMinor: MinorSchema }))
    .optional(),
  sellerShares: z.array(CheckoutCouponSellerShareSchema).optional()
});
export type CheckoutCoupon = z.infer<typeof CheckoutCouponSchema>;

/** The tax estimate of one cart line: taxable, exempt, or blocked (no definite tax decision yet). */
export const CheckoutTaxLineSchema = z.object({
  lineId: z.string(),
  status: z.enum(['TAXABLE', 'EXEMPT', 'BLOCKED']),
  taxMinor: MinorSchema,
  /** The line's share of its package's delivery charge (allocated by item value). */
  shippingMinor: MinorSchema,
  /** Why an EXEMPT line carries no tax (tax-returns' stored decision, plain English); only a resolved exempt line has one. */
  exemptReason: z.string().optional()
});
export type CheckoutTaxLine = z.infer<typeof CheckoutTaxLineSchema>;

/**
 * A cart line that can't be sold yet. Checkout can't be placed while one remains; the shopper removes it. The server's
 * `message` is English: the storefront words it itself from `title` (no ids, no tax terms).
 */
export const CheckoutBlockedLineSchema = z.object({
  lineId: z.string(),
  offerId: z.string(),
  atin: z.string(),
  title: z.string(),
  packageId: z.string(),
  message: z.string(),
  action: z.literal('REMOVE')
});
export type CheckoutBlockedLine = z.infer<typeof CheckoutBlockedLineSchema>;

/** How the delivery charge was attributed to lines for the tax estimate (open legal decision until the tax adviser approves). */
export const ShippingTaxAllocationSchema = z.object({ method: z.enum(['PROPORTIONAL', 'FIRST_LINE']), approved: z.boolean(), note: z.string() });
export type ShippingTaxAllocation = z.infer<typeof ShippingTaxAllocationSchema>;

export const TaxEstimateStatusSchema = z.enum(['ESTIMATED', 'UNAVAILABLE', 'NEEDS_ADDRESS']);
export type TaxEstimateStatus = z.infer<typeof TaxEstimateStatusSchema>;

/**
 * Why there is no estimate. NEEDS_ZIP (with NEEDS_ADDRESS): show a ZIP code input. ADDRESS_INCOMPLETE: the chosen address has no
 * state or ZIP code, offer Edit address. BLOCKED_ITEMS: see blockedLines. SERVICE_UNAVAILABLE and FACTS_UNAVAILABLE: tax-returns or
 * catalog did not answer, show "We couldn't work out your tax right now. Try again." with a Retry button. NO_ITEMS: nothing selected.
 */
export const TaxUnavailableReasonSchema = z.enum(['NEEDS_ZIP', 'ADDRESS_INCOMPLETE', 'BLOCKED_ITEMS', 'SERVICE_UNAVAILABLE', 'FACTS_UNAVAILABLE', 'NO_ITEMS']);
export type TaxUnavailableReason = z.infer<typeof TaxUnavailableReasonSchema>;

export const CheckoutSummarySchema = z.object({
  packages: z.array(CheckoutPackageSchema),
  addresses: z.array(AddressSchema),
  paymentMethods: z.array(PaymentMethodSchema),
  subtotalMinor: MinorSchema,
  shippingMinor: MinorSchema,
  discountMinor: MinorSchema.default(0),
  shippingDiscountMinor: MinorSchema.default(0),
  coupon: CheckoutCouponSchema.nullish(),
  taxMinor: MinorSchema,
  taxRateLabel: z.string(),
  /**
   * What the tax row can say: ESTIMATED (show the amount, the same tax-returns quote orders asks for at order time; an all-exempt
   * basket is a real $0.00 with each line's reason), NEEDS_ADDRESS (a ZIP code input) or UNAVAILABLE (the retry state: never an
   * amount, never "$0.00", Place order blocked). The shopper is never told the tax is calculated later. A missing value is UNAVAILABLE.
   */
  taxEstimateStatus: TaxEstimateStatusSchema.default('UNAVAILABLE'),
  /** Why there is no estimate; absent when ESTIMATED. */
  taxUnavailableReason: TaxUnavailableReasonSchema.optional(),
  /** Where the estimate was worked out ("Houston, TX"); empty without an estimate. Shown next to "Estimated tax". */
  taxJurisdictionLabel: z.string().default(''),
  /** The ZIP code the estimate was worked out for. */
  taxZip: z.string().optional(),
  /**
   * Quote lock: a signed token for the tax and total shown, bound to the cart lines, address, delivery options and coupon, valid
   * until taxQuoteExpiresAt (15 minutes). Send it with Place order: orders then never charges more than totalMinor (409
   * CHECKOUT_TOTAL_CHANGED with the new numbers instead). Absent without an estimate. Refetch the summary when it expires.
   */
  taxQuoteId: z.string().optional(),
  taxQuoteExpiresAt: z.string().optional(),
  /** The estimate per cart line (mixed exempt/taxable baskets); empty without an estimate. */
  taxLines: z.array(CheckoutTaxLineSchema).default([]),
  shippingTaxAllocation: ShippingTaxAllocationSchema.nullish(),
  /** Lines that can't be sold yet (no definite tax decision): each is offered Remove; the order can't be placed meanwhile. */
  blockedLines: z.array(CheckoutBlockedLineSchema).default([]),
  /** False while a blocked line remains, a package is too far for standard delivery (quote_required) or the delivery fee is unknown. */
  canPlaceOrder: z.boolean().default(true),
  /** Plain words for what delivery stops the order (a quote_required package, or an unknown fee); absent otherwise. */
  deliveryBlockedReason: z.string().optional(),
  totalMinor: MinorSchema,
  currency: z.string(),
  sellerCount: z.number().int(),
  publishableKey: z.string().optional(),
  stripeCustomerId: z.string().optional(),
  crossSell: RailSchema.nullish(),
  /** What the shopper's AfroTransact credit would pay of this order; absent without credit (S320). */
  credit: CheckoutCreditSchema.nullish(),
  /** The delivery fee the membership waives on this order: shippingMinor stays as priced, totalMinor is lower by this (S323). */
  membershipWaivedMinor: MinorSchema.default(0),
  /** "Fee waived: membership", or for a shopper who is not a member "Join Plus to save $X on this order"; absent when there is nothing to say. */
  membership: MembershipSavingsSchema.nullish()
});
export type CheckoutSummary = z.infer<typeof CheckoutSummarySchema>;

/** The tax row for a ZIP code typed before an address exists (cart page, a new shopper): GET /v1/checkout/tax-estimate?zip=. */
export const CartTaxEstimateSchema = z.object({
  taxEstimateStatus: TaxEstimateStatusSchema,
  taxUnavailableReason: TaxUnavailableReasonSchema.optional(),
  taxMinor: MinorSchema,
  taxRateLabel: z.string(),
  taxJurisdictionLabel: z.string().default(''),
  taxZip: z.string().optional(),
  taxLines: z.array(CheckoutTaxLineSchema).default([]),
  blockedLines: z.array(CheckoutBlockedLineSchema).default([]),
  /**
   * Where the place came from: the shopper's saved address, the ZIP code sent, the delivery place they chose, the place the
   * edge detected, or the market's default; absent when there is no place yet.
   */
  taxPlaceSource: z.enum(['SAVED_ADDRESS', 'CHOSEN_PLACE', 'DETECTED_PLACE', 'DEFAULT_PLACE', 'ZIP']).optional(),
  /** ZIP (a real ZIP) or CITY (only the city was known; the ZIP is the city's representative one). */
  taxPlacePrecision: z.enum(['ZIP', 'CITY']).optional(),
  subtotalMinor: MinorSchema,
  shippingMinor: MinorSchema,
  /** Items + delivery + estimated tax, without a coupon or membership (not known yet). */
  totalMinor: MinorSchema,
  currency: z.string()
});
export type CartTaxEstimate = z.infer<typeof CartTaxEstimateSchema>;

export const DeliveryPreferencesSchema = z.object({
  handover: z.enum(['hand', 'door', 'desk']).optional(),
  safePlace: z.string().optional(),
  instructions: z.string().max(240).optional(),
  contact: z.enum(['text', 'call', 'none']).optional()
});
export type DeliveryPreferences = z.infer<typeof DeliveryPreferencesSchema>;

export const DeliverySelectionSchema = z.object({
  packageId: z.string(),
  option: PlaceableOptionSchema,
  pickupPointId: z.string().optional(),
  preferences: DeliveryPreferencesSchema.optional(),
  /** An agreed delivery quote used as this package's shipping charge (never for pickup); one use, this cart and address. */
  quoteId: z.string().max(64).optional()
});
export type DeliverySelection = z.infer<typeof DeliverySelectionSchema>;

export const WalletSchema = z.enum(['apple_pay', 'google_pay', 'link']);
export type Wallet = z.infer<typeof WalletSchema>;

export const PlaceOrderRequestSchema = z.object({
  addressId: z.string().min(1),
  paymentMethodId: z.string().optional(),
  wallet: WalletSchema.optional(),
  /** Paid with a new method from Stripe's Payment Element (deferred intent): confirmed with the order's client secret. */
  newPaymentMethod: z.boolean().optional(),
  /** With newPaymentMethod: keep it on the shopper's Stripe Customer (setup_future_usage=off_session). */
  savePaymentMethod: z.boolean().optional(),
  /** Pay with AfroTransact credit first; with enough credit no payment method is needed (S320). */
  useCredit: z.boolean().optional(),
  gift: z.boolean().optional(),
  couponCode: z.string().max(20).optional(),
  /** The summary's taxQuoteId: with it orders never charges more than the total that summary showed (409 CHECKOUT_TOTAL_CHANGED instead). */
  taxQuoteId: z.string().optional(),
  /** Optional approved delivery quote id when checking out quoted items directly without cart lines. */
  quoteId: z.string().optional(),
  deliverySelections: z.array(DeliverySelectionSchema),
  /** Last-touch channel (?src=&cr=&po= or the on-site pre-order placement), stored on the order (S273). */
  attribution: PreorderAttributionSchema.optional()
});
export type PlaceOrderRequest = z.infer<typeof PlaceOrderRequestSchema>;

export const OrderConfirmationSchema = z.object({
  orderNumber: z.string(),
  status: z.enum(['placed', 'awaiting_payment', 'processing', 'requires_action']),
  paymentClientSecret: nullableString.optional(),
  /** The part of the total paid with credit (S320). */
  creditMinor: MinorSchema.optional(),
  totalMinor: MinorSchema,
  currency: z.string(),
  shipments: z.array(z.object({ shipmentId: z.string(), label: z.string(), eta: z.string(), deliveryCode: nullableString.optional() })),
  /** Present when the order holds a pre-order package (the "You're in" confirmation). */
  preorder: PreorderConfirmationSchema.nullable().optional()
});
export type OrderConfirmation = z.infer<typeof OrderConfirmationSchema>;

/** The pay-now page of a late pre-order add (/orders/{orderNumber}/pay?token=…): AfroTransact's own page, where the
 *  customer confirms the order's existing PaymentIntent with Stripe Elements. No client secret once paid. */
export const PayLinkSchema = z.object({
  orderNumber: z.string(),
  status: z.enum(['awaiting_payment', 'paid']),
  totalMinor: MinorSchema,
  deliveryFeeMinor: MinorSchema,
  currency: z.string(),
  clientSecret: nullableString,
  publishableKey: z.string(),
  failureMessage: nullableString.optional(),
  expiresAt: nullableString.optional(),
  windowName: nullableString.optional(),
  deliversOn: nullableString.optional(),
  fulfilment: nullableString.optional(),
  lines: z.array(z.object({ title: z.string(), quantity: z.number().int(), totalMinor: MinorSchema }))
});
export type PayLink = z.infer<typeof PayLinkSchema>;

/* ── Services & bookings ───────────────────────────────────────── */

/** Services are in person only: the customer goes to the provider (IN_PERSON) or the provider comes to the customer (AT_HOME). */
export const ServiceModeSchema = z.enum(['IN_PERSON', 'AT_HOME']);
export type ServiceMode = z.infer<typeof ServiceModeSchema>;

export const ServicePolicySchema = z.object({ kind: z.string(), label: z.string(), text: z.string() });
export type ServicePolicy = z.infer<typeof ServicePolicySchema>;

export const ServiceMemberSchema = z.object({ id: z.string(), displayName: z.string() });

/** Comes to you (AT_CUSTOMER), you go to them (AT_PROVIDER) or both. There is no online delivery. */
export const ServiceDeliverySchema = z.enum(['AT_CUSTOMER', 'AT_PROVIDER', 'BOTH']);
export type ServiceDelivery = z.infer<typeof ServiceDeliverySchema>;

export const ServiceListingAreaSchema = z.object({
  baseCity: z.string(),
  baseState: z.string(),
  distanceMiles: z.number(),
  zone: z.string().optional(),
  /** Cities served, the visitor's own first. */
  serves: z.array(z.string())
});
export type ServiceListingArea = z.infer<typeof ServiceListingAreaSchema>;

export const ServiceListingSchema = z.object({
  serviceId: z.string(),
  orgId: z.string(),
  name: z.string(),
  providerName: z.string(),
  description: z.string(),
  category: z.string(),
  durationMinutes: z.number().int(),
  priceFromMinor: MinorSchema,
  depositMinor: MinorSchema,
  currency: z.string(),
  modes: z.array(ServiceModeSchema),
  /** 0 without reviews: show no rating at all. */
  rating: z.number(),
  ratingCount: z.number().int(),
  /** UTC instant; format it in the visitor's time zone. */
  nextAvailable: nullableString,
  location: z.string(),
  delivery: ServiceDeliverySchema.default('AT_PROVIDER'),
  imageUrl: z.string().default(''),
  area: ServiceListingAreaSchema.nullable().default(null)
});
export type ServiceListing = z.infer<typeof ServiceListingSchema>;

export const ServiceCoverageSchema = z.enum(['LOCAL', 'NONE', 'ANY']);
export type ServiceCoverage = z.infer<typeof ServiceCoverageSchema>;

export const ServiceSearchSchema = z.object({
  zip: z.string(),
  city: z.string(),
  state: z.string().default(''),
  zone: z.string().optional(),
  coverage: ServiceCoverageSchema.default('ANY'),
  services: z.array(ServiceListingSchema),
  /** Services per category at this place; categories without services are not listed. */
  categories: z.array(z.object({ category: z.string(), count: z.number().int().min(1) })).default([]),
  /** Miles searched for shops the shopper goes to; 0 = any distance. */
  radiusMiles: z.number().int().min(0).default(0),
  /** true = the category default applied, the shopper chose nothing. */
  radiusDefault: z.boolean().default(true)
});
export type ServiceSearch = z.infer<typeof ServiceSearchSchema>;

/** The distances a shopper can pick for shops they go to; the platform sets no limit. `any` = any distance. */
export const SERVICE_RADIUS_STEPS = [5, 10, 25, 50, 100, 'any'] as const;
export type ServiceRadius = (typeof SERVICE_RADIUS_STEPS)[number];

export const SERVICE_SORTS = ['NEAREST', 'SOONEST', 'PRICE', 'RATING'] as const;
export type ServiceSort = (typeof SERVICE_SORTS)[number];

export const ServiceDetailSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  providerName: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  durationMinutes: z.number().int(),
  priceMinor: MinorSchema,
  depositMinor: MinorSchema,
  balanceMinor: MinorSchema,
  currency: z.string(),
  modes: z.array(ServiceModeSchema),
  addOns: z.array(z.object({ id: z.string(), name: z.string(), priceMinor: MinorSchema, extraMinutes: z.number().int() })),
  policy: ServicePolicySchema,
  instantBooking: z.boolean(),
  team: z.array(ServiceMemberSchema)
});
export type ServiceDetail = z.infer<typeof ServiceDetailSchema>;

export const AvailableDaySchema = z.object({ date: z.string(), slots: z.number().int().min(0) });
export type AvailableDay = z.infer<typeof AvailableDaySchema>;

export const AvailableSlotSchema = z.object({ start: z.string(), end: z.string(), memberIds: z.array(z.string()) });
export type AvailableSlot = z.infer<typeof AvailableSlotSchema>;

export const BookingQuoteSchema = z.object({
  serviceId: z.string(),
  serviceName: z.string(),
  providerName: z.string(),
  durationMinutes: z.number().int(),
  priceMinor: MinorSchema,
  depositNowMinor: MinorSchema,
  balanceLaterMinor: MinorSchema,
  currency: z.string(),
  mode: z.string(),
  addOns: z.array(z.string()),
  policy: z.string(),
  policyText: z.string(),
  instantBooking: z.boolean(),
  providerAnswersWithinMinutes: z.number().int().nullable()
});
export type BookingQuote = z.infer<typeof BookingQuoteSchema>;

export const ProviderPageSchema = z.object({
  orgId: z.string(),
  displayName: z.string(),
  timeZone: z.string(),
  location: z.string(),
  policy: ServicePolicySchema,
  instantBooking: z.boolean(),
  team: z.array(ServiceMemberSchema),
  services: z.array(ServiceDetailSchema)
});
export type ProviderPage = z.infer<typeof ProviderPageSchema>;

/** A business's plain public page: made from its application, never edited as a page. */
export const BusinessPageSchema = z.object({
  slug: z.string(),
  kind: z.enum(['SELLER', 'PROVIDER']),
  name: z.string(),
  description: nullableString,
  /** #rrggbb, or null for the platform colour. */
  brandColor: nullableString,
  logoUrl: nullableString,
  contactEmail: nullableString,
  /** False until the business is approved: keep the page out of search engines. */
  indexable: z.boolean(),
  services: z.array(z.object({ serviceId: z.string(), name: z.string(), durationMinutes: z.number().int(), priceMinor: z.number().int(), currency: z.string() })),
  /** A seller's live products (at most twelve); empty for providers. */
  products: z.array(ProductSummarySchema)
});
export type BusinessPage = z.infer<typeof BusinessPageSchema>;

export const CancellationQuoteSchema = z.object({
  refundSharePercent: z.number().int(),
  depositMinor: MinorSchema,
  refundMinor: MinorSchema,
  keptMinor: MinorSchema,
  releaseHold: z.boolean(),
  policy: z.string(),
  explanation: z.string(),
  currency: z.string()
});
export type CancellationQuote = z.infer<typeof CancellationQuoteSchema>;

export const CustomerBookingSchema = z.object({
  id: z.string(),
  reference: z.string(),
  orgId: z.string(),
  status: z.string(),
  statusLabel: z.string(),
  startAt: z.string(),
  endAt: z.string(),
  proposedStartAt: nullableString,
  location: z.string(),
  notes: z.string(),
  service: z.object({
    serviceId: z.string(),
    name: z.string(),
    durationMinutes: z.number().int(),
    priceMinor: MinorSchema,
    depositMinor: MinorSchema,
    balanceMinor: MinorSchema,
    currency: z.string(),
    mode: z.string(),
    providerName: z.string(),
    memberName: z.string(),
    addOns: z.array(z.string())
  }),
  policy: ServicePolicySchema,
  payment: z.object({ state: z.string(), depositCapturedMinor: MinorSchema, refundedMinor: MinorSchema, balanceState: z.string() }),
  canCancel: z.boolean(),
  canReschedule: z.boolean(),
  canReview: z.boolean(),
  awaitingPayment: z.boolean()
});
export type CustomerBooking = z.infer<typeof CustomerBookingSchema>;

export const BookingRequestSchema = z.object({
  serviceId: z.string().min(1),
  memberId: z.string().optional(),
  startAt: z.string().min(1),
  mode: ServiceModeSchema,
  addOnIds: z.array(z.string()).max(20).optional(),
  location: z.string().max(300).optional(),
  notes: z.string().max(1000).optional()
});
export type BookingRequest = z.infer<typeof BookingRequestSchema>;

export const BookingCreatedSchema = z.object({
  booking: CustomerBookingSchema,
  payment: z.object({ clientSecret: z.string(), publishableKey: z.string() }).nullable()
});
export type BookingCreated = z.infer<typeof BookingCreatedSchema>;

export const BookingCancelledSchema = z.object({ booking: CustomerBookingSchema, applied: CancellationQuoteSchema });
export type BookingCancelled = z.infer<typeof BookingCancelledSchema>;

export const BookingReviewSchema = z.object({ bookingId: z.string(), rating: z.number().int(), text: z.string() });
export type BookingReview = z.infer<typeof BookingReviewSchema>;

/* ── Lola ──────────────────────────────────────────────────────── */

export const LolaChatRequestSchema = z.object({
  sessionId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).optional(),
  message: z.string().trim().min(1).max(4000),
  zip: z.string().regex(/^\d{5}$/).optional(),
  language: z.string().max(16).optional()
});
export type LolaChatRequest = z.infer<typeof LolaChatRequestSchema>;

export const LolaTurnSchema = z.object({ role: z.string(), content: z.string(), at: z.string() });
export type LolaTurn = z.infer<typeof LolaTurnSchema>;

export const LolaProductCardSchema = z.looseObject({
  atin: z.string(),
  title: z.string(),
  brand: z.string().optional(),
  sellerName: z.string().optional(),
  priceMinor: z.number(),
  currency: z.string().optional(),
  inStock: z.boolean().optional(),
  lowStock: z.boolean().optional(),
  deliveryDays: z.number().optional(),
  rating: z.number().optional(),
  imageUrl: z.string().nullable().optional()
});
export type LolaProductCard = z.infer<typeof LolaProductCardSchema>;

export const LolaProposalSchema = z.object({
  id: z.string(),
  type: z.enum(['ADD_TO_CART', 'CHECKOUT', 'BOOK_SERVICE', 'START_RETURN']),
  label: z.string(),
  payload: z.record(z.string(), z.unknown()),
  requiresConfirmation: z.boolean().optional()
});
export type LolaProposal = z.infer<typeof LolaProposalSchema>;

/** One server-sent event of a Lola turn (ai-gateway, relayed by the BFF). */
export const LolaEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('token'), data: z.object({ text: z.string() }) }),
  z.object({ type: z.literal('tool_call'), data: z.looseObject({ id: z.string().optional(), tool: z.string(), label: z.string() }) }),
  z.object({ type: z.literal('tool_result'), data: z.looseObject({ id: z.string().optional(), tool: z.string(), kind: z.string(), data: z.unknown() }) }),
  z.object({ type: z.literal('action_proposal'), data: z.object({ proposal: LolaProposalSchema }) }),
  z.object({ type: z.literal('handoff'), data: z.looseObject({ handoffId: z.string().optional(), reason: z.string().optional(), summary: z.string().optional() }) }),
  z.object({
    type: z.literal('done'),
    data: z.looseObject({
      sessionId: z.string(),
      message: z.string(),
      products: z.array(LolaProductCardSchema).default([]),
      proposals: z.array(LolaProposalSchema).default([]),
      suggestions: z.array(z.string()).default([])
    })
  }),
  z.object({ type: z.literal('error'), data: z.looseObject({ code: z.string(), detail: z.string().optional() }) })
]);
export type LolaEvent = z.infer<typeof LolaEventSchema>;
