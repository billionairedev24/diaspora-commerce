import { z } from 'zod';

export const ZipSchema = z.string().regex(/^\d{5}$/, 'Enter a valid 5-digit US ZIP code.');

export const DeliveryLocationSchema = z.object({
  zip: z.string(),
  city: z.string(),
  state: z.string(),
  /** Header value: the city, e.g. "Houston" (never the ZIP). */
  label: z.string(),
  serviceable: z.boolean(),
  /** Why the place is not served, in plain words (only when `serviceable` is false). */
  message: z.string().optional(),
  /** chosen: the shopper picked it; detected: approximated on the first visit (edge headers); default: the market's. */
  source: z.enum(['chosen', 'detected', 'default']).optional()
});
export type DeliveryLocation = z.infer<typeof DeliveryLocationSchema>;

export const PostalAddressSchema = z.object({
  line1: z.string(),
  line2: z.string().default(''),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
  country: z.string().default('US'),
  lat: z.number().nullable().default(null),
  lon: z.number().nullable().default(null)
});
export type PostalAddress = z.infer<typeof PostalAddressSchema>;

export const AddressSuggestionSchema = z.object({
  id: z.string(),
  label: z.string(),
  secondary: z.string(),
  address: PostalAddressSchema,
  source: z.enum(['google', 'osm', 'fixture', 'geo']),
  /** false: `address` holds the street line only (Google Places); resolve the suggestion when it is picked. */
  resolved: z.boolean().default(true)
});
export type AddressSuggestion = z.infer<typeof AddressSuggestionSchema>;

export const AddressSuggestionsSchema = z.object({
  suggestions: z.array(AddressSuggestionSchema),
  attribution: z.string(),
  /** Autocomplete session of this address entry: send it with the next keystrokes and the resolve (Google billing). */
  sessionToken: z.string().default('')
});
export type AddressSuggestions = z.infer<typeof AddressSuggestionsSchema>;

export const DeliveryCoverageAreaSchema = z.object({
  kind: z.enum(['CITY', 'ZONE', 'STATE']),
  name: z.string(),
  radiusMiles: z.number(),
  state: z.string().optional(),
  country: z.string().optional()
});
export type DeliveryCoverageArea = z.infer<typeof DeliveryCoverageAreaSchema>;

export const DeliveryPickupPointSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  readyHours: z.number()
});
export type DeliveryPickupPoint = z.infer<typeof DeliveryPickupPointSchema>;

export const DeliveryCoverageSchema = z.object({
  location: DeliveryLocationSchema,
  areas: z.array(DeliveryCoverageAreaSchema),
  pickupPoints: z.array(DeliveryPickupPointSchema),
  carrierNames: z.array(z.string()),
  carrierShippingEnabled: z.boolean().default(false)
});
export type DeliveryCoverage = z.infer<typeof DeliveryCoverageSchema>;
