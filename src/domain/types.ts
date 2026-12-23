export type FulfillmentType = "id" | "user" | "email";

export type CategoryFilter = "all" | FulfillmentType;

export type Locale = "ar" | "en" | "fr";

export interface Offer {
  id: string;
  label: string;
  price: string;
}

export interface Product {
  id: string;
  name: string;
  publisher: string;
  fulfillmentType: FulfillmentType;
  imageUrl: string;
  offers: Offer[];
}

export interface PaymentMethod {
  id: string;
  name: string;
  accountLabel: string;
  value: string;
}

export interface StoreData {
  schemaVersion: number;
  name: string;
  whatsapp: string;
  logoUrl: string;
  backdropUrl: string;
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
