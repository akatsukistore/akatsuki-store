export type FulfillmentType = "id" | "user" | "email";

export type ProductSection = "games" | "live" | "cards";

export type CategoryFilter = "all" | ProductSection;

export type Locale = "ar" | "en" | "fr";

export interface Offer {
  id: string;
  label: string;
  price: string;
  compareAtPrice?: string | undefined;
}

export interface Product {
  id: string;
  name: string;
  publisher: string;
  fulfillmentType: FulfillmentType;
  section?: ProductSection | undefined;
  featured?: boolean | undefined;
  imageUrl: string;
  offers: Offer[];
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
  | "customerPhone"
  | "paymentMethod"
  | "receipt"
  | "banned";

export type OrderValidationErrorCode =
  | "productRequired"
  | "offerRequired"
  | "accountRequired"
  | "invalidEmail"
  | "phoneRequired"
  | "phoneInvalid"
  | "paymentMethodRequired"
  | "receiptRequired"
  | "identifierBanned";

export interface OrderValidationError {
  field: OrderValidationField;
  code: OrderValidationErrorCode;
}
