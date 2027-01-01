import { z } from "zod";
import { sanitizeAssetUrl } from "./catalog";
import type { StoreData } from "./types";

const safeAssetUrlSchema = z
  .string()
  .trim()
  .min(1, "Asset URL is required")
  .refine((value) => sanitizeAssetUrl(value).length > 0, {
    message: "Asset URL must be a safe /assets/ path, https:// URL, or base64 image",
  });

export const fulfillmentTypeSchema = z.enum(["id", "user", "email"]);

export const productSectionSchema = z.enum(["games", "live", "cards"]);

export const offerSchema = z.object({
  id: z.string().trim().min(1, "Offer ID is required"),
  label: z.string().trim().min(1, "Offer label is required"),
  price: z.string().trim().min(1, "Offer price is required"),
  compareAtPrice: z
    .string()
    .trim()
    .min(1, "Compare-at price must not be empty")
    .optional(),
});

export const idFormatTypeSchema = z.enum(["numeric", "alphanumeric", "free"]);

export const playerIdFormatSchema = z
  .object({
    type: idFormatTypeSchema.default("alphanumeric"),
    minLength: z.number().int().min(1).max(64).default(4),
    maxLength: z.number().int().min(1).max(128).default(20),
  })
  .refine((format) => format.maxLength >= format.minLength, {
    message: "ID max length must be at least the min length",
  });

export const announcementSchema = z.object({
  ar: z.string().trim().max(280).default(""),
  en: z.string().trim().max(280).default(""),
  fr: z.string().trim().max(280).default(""),
});

export const localizedTextSchema = z.object({
  ar: z.string().trim().max(2000).default(""),
  en: z.string().trim().max(2000).default(""),
  fr: z.string().trim().max(2000).default(""),
});

export const serverOptionSchema = z.object({
  value: z.string().trim().min(1, "Server value is required").max(80),
  label: z.string().trim().min(1, "Server label is required").max(80),
});

export const productSchema = z.object({
  id: z.string().trim().min(1, "Product ID is required"),
  name: z.string().trim().min(1, "Product name is required"),
  publisher: z.string().trim().min(1, "Publisher is required"),
  fulfillmentType: fulfillmentTypeSchema,
  section: productSectionSchema.default("games"),
  featured: z.boolean().default(false),
  available: z.boolean().default(true),
  idFormat: playerIdFormatSchema.optional(),
  aliases: z
    .array(z.string().trim().min(1).max(60))
    .max(20)
    .default([]),
  description: localizedTextSchema.optional(),
  howTo: localizedTextSchema.optional(),
  serverOptions: z.array(serverOptionSchema).min(1).max(30).optional(),
  serverInput: z.literal("typed").optional(),
  imageUrl: safeAssetUrlSchema,
  offers: z.array(offerSchema).min(1, "Product must include at least one offer"),
});

export const paymentCurrencySchema = z.enum(["DZD", "USD"]);

export const paymentMethodSchema = z.object({
  id: z.string().trim().min(1, "Payment method ID is required"),
  name: z.string().trim().min(1, "Payment method name is required"),
  accountLabel: z.string().trim().min(1, "Account label is required"),
  value: z.string().trim().min(1, "Account value is required"),
  currency: paymentCurrencySchema.default("DZD"),
});

export const storeDataSchema = z.object({
  schemaVersion: z.number().int().positive("Schema version must be positive"),
  name: z.string().trim().min(1, "Store name is required"),
  whatsapp: z.string().trim().min(1, "WhatsApp number is required"),
  logoUrl: safeAssetUrlSchema,
  backdropUrl: safeAssetUrlSchema,
  usdRateDzd: z
    .number()
    .positive("USD rate must be a positive number")
    .default(271.99),
  announcement: announcementSchema.optional(),
  products: z.array(productSchema),
  paymentMethods: z.array(paymentMethodSchema),
  bannedIdentifiers: z.array(z.string().trim().min(1)),
});

export type ParseStoreDataResult =
  | {
      readonly success: true;
      readonly data: StoreData;
    }
  | {
      readonly success: false;
      readonly error: string;
      readonly issues: readonly string[];
    };

export function parseStoreData(input: unknown): ParseStoreDataResult {
  const result = storeDataSchema.safeParse(input);
  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  const issues = result.error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return `${path}${issue.message}`;
  });

  return {
    success: false,
    error: issues[0] ?? "Invalid store data schema",
    issues,
  };
}
