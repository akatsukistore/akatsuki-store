export type FulfillmentType = "id" | "user" | "email";

export type ProductSection = "games" | "live" | "cards";

export type CategoryFilter = "all" | ProductSection;

/**
 * How a product reaches the customer, derived from its fulfillmentType:
 * "direct" top-ups (id/user) go straight to the account, while
 * "email-code" products (email) are codes sent to the customer's email.
 */
export type DeliveryType = "direct" | "email-code";

export type DeliveryFilter = "all" | DeliveryType;

export type Locale = "ar" | "en" | "fr";

export interface Offer {
  id: string;
  label: string;
  price: string;
  compareAtPrice?: string | undefined;
}

export type IdFormatType = "numeric" | "alphanumeric" | "free";

export interface PlayerIdFormat {
  type: IdFormatType;
  minLength: number;
  maxLength: number;
}

export const DEFAULT_PLAYER_ID_FORMAT: PlayerIdFormat = {
  type: "alphanumeric",
  minLength: 4,
  maxLength: 20,
};

export interface LocalizedText {
  ar: string;
  en: string;
  fr: string;
}

export interface ServerOption {
  value: string;
  label: string;
}

export type ServerInputMode = "typed";

export interface Product {
  id: string;
  name: string;
  publisher: string;
  fulfillmentType: FulfillmentType;
  section?: ProductSection | undefined;
  featured?: boolean | undefined;
  available?: boolean | undefined;
  idFormat?: PlayerIdFormat | undefined;
  aliases?: string[] | undefined;
  description?: LocalizedText | undefined;
  howTo?: LocalizedText | undefined;
  serverOptions?: ServerOption[] | undefined;
  serverInput?: ServerInputMode | undefined;
  imageUrl: string;
  offers: Offer[];
}

export interface StoreAnnouncement {
  ar: string;
  en: string;
  fr: string;
}

export type PaymentCurrency = "DZD" | "USD";

export interface PaymentMethod {
  id: string;
  name: string;
  accountLabel: string;
  value: string;
  currency?: PaymentCurrency | undefined;
}

export interface StoreData {
  schemaVersion: number;
  name: string;
  whatsapp: string;
  logoUrl: string;
  backdropUrl: string;
  usdRateDzd?: number | undefined;
  announcement?: StoreAnnouncement | undefined;
  products: Product[];
  paymentMethods: PaymentMethod[];
  bannedIdentifiers: string[];
}

export interface OrderSubmission {
  productName: string;
  offerLabel: string;
  offerPrice: string;
  fulfillmentType: FulfillmentType;
  accountIdentifier: string;
  /** Required for code-by-email products; mirrors accountIdentifier there. */
  customerEmail?: string | undefined;
  server?: string | undefined;
  customerPhone: string;
  paymentMethodName: string;
  paymentCurrency?: PaymentCurrency | undefined;
  usdAmount?: number | undefined;
  usdRateDzd?: number | undefined;
  receiptFileName: string;
}

export type OrderValidationField =
  | "product"
  | "offer"
  | "accountIdentifier"
  | "customerEmail"
  | "server"
  | "customerPhone"
  | "paymentMethod"
  | "receipt"
  | "banned";

export type OrderValidationErrorCode =
  | "productRequired"
  | "offerRequired"
  | "accountRequired"
  | "serverRequired"
  | "emailRequired"
  | "invalidEmail"
  | "idInvalidChars"
  | "idTooShort"
  | "idTooLong"
  | "phoneRequired"
  | "phoneInvalid"
  | "paymentMethodRequired"
  | "receiptRequired"
  | "identifierBanned";

export interface OrderValidationError {
  field: OrderValidationField;
  code: OrderValidationErrorCode;
  params?: Readonly<Record<string, string | number>> | undefined;
}
