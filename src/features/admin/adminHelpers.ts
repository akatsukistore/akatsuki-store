import type {
  Locale,
  Offer,
  PaymentMethod,
  Product,
  StoreData,
} from "@/domain/types";

export type AdminSectionId =
  | "catalog"
  | "payments"
  | "settings"
  | "bans"
  | "publish";

export function cloneStoreData(data: StoreData): StoreData {
  return {
    schemaVersion: data.schemaVersion,
    name: data.name,
    whatsapp: data.whatsapp,
    logoUrl: data.logoUrl,
    backdropUrl: data.backdropUrl,
    usdRateDzd: data.usdRateDzd,
    announcement: data.announcement ? { ...data.announcement } : undefined,
    products: data.products.map((product) => ({
      ...product,
      aliases: product.aliases ? [...product.aliases] : undefined,
      description: product.description ? { ...product.description } : undefined,
      howTo: product.howTo ? { ...product.howTo } : undefined,
      idFormat: product.idFormat ? { ...product.idFormat } : undefined,
      serverOptions: product.serverOptions
        ? product.serverOptions.map((option) => ({ ...option }))
        : undefined,
      serverInput: product.serverInput,
      offers: product.offers.map((offer) => ({ ...offer })),
    })),
    paymentMethods: data.paymentMethods.map((method) => ({ ...method })),
    bannedIdentifiers: [...data.bannedIdentifiers],
  };
}

export function areStoreDataEqual(a: StoreData, b: StoreData): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function createUniqueId(
  prefix: string,
  existingIds: readonly string[],
): string {
  const taken = new Set(existingIds);
  let counter = existingIds.length + 1;
  let candidate = `${prefix}-${counter}`;
  while (taken.has(candidate)) {
    counter += 1;
    candidate = `${prefix}-${counter}`;
  }
  return candidate;
}

export function createEmptyOffer(existingOffers: readonly Offer[]): Offer {
  return {
    id: createUniqueId(
      "offer",
      existingOffers.map((offer) => offer.id),
    ),
    label: "",
    price: "",
  };
}

export function createEmptyProduct(
  existingProducts: readonly Product[],
): Product {
  const id = createUniqueId(
    "product",
    existingProducts.map((product) => product.id),
  );
  return {
    id,
    name: "",
    publisher: "",
    fulfillmentType: "id",
    section: "games",
    featured: false,
    available: true,
    idFormat: { type: "alphanumeric", minLength: 4, maxLength: 20 },
    aliases: [],
    imageUrl: "",
    offers: [
      {
        id: `${id}-offer-1`,
        label: "",
        price: "",
      },
    ],
  };
}

export function createEmptyPaymentMethod(
  existingMethods: readonly PaymentMethod[],
): PaymentMethod {
  return {
    id: createUniqueId(
      "payment",
      existingMethods.map((method) => method.id),
    ),
    name: "",
    accountLabel: "",
    value: "",
    currency: "DZD",
  };
}

export function reorderItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }

  const next = [...items];
  const moved = next[fromIndex];
  const target = next[toIndex];
  if (moved === undefined || target === undefined) {
    return [...items];
  }

  next[fromIndex] = target;
  next[toIndex] = moved;
  return next;
}

export function hasDuplicateBan(
  bannedIdentifiers: readonly string[],
  candidate: string,
): boolean {
  const normalizedCandidate = candidate.trim().toLowerCase();
  if (normalizedCandidate.length === 0) {
    return false;
  }

  return bannedIdentifiers.some(
    (entry) => entry.trim().toLowerCase() === normalizedCandidate,
  );
}

const MOVE_UP_LABELS: Readonly<Record<Locale, string>> = {
  ar: "نقل الباقة إلى الأعلى",
  en: "Move offer up",
  fr: "Monter l'offre",
};

const MOVE_DOWN_LABELS: Readonly<Record<Locale, string>> = {
  ar: "نقل الباقة إلى الأسفل",
  en: "Move offer down",
  fr: "Descendre l'offre",
};

const CONFIG_SAVED_LABELS: Readonly<Record<Locale, string>> = {
  ar: "تم حفظ إعدادات GitHub في هذا المتصفح.",
  en: "GitHub configuration saved in this browser.",
  fr: "Configuration GitHub enregistree dans ce navigateur.",
};

const CONFIG_CLEARED_LABELS: Readonly<Record<Locale, string>> = {
  ar: "تم مسح إعدادات GitHub المحفوظة.",
  en: "Saved GitHub configuration cleared.",
  fr: "Configuration GitHub effacee.",
};

const NEW_PRODUCT_FALLBACK: Readonly<Record<Locale, string>> = {
  ar: "منتج جديد",
  en: "Untitled product",
  fr: "Nouveau produit",
};

export function getMoveUpLabel(locale: Locale): string {
  return MOVE_UP_LABELS[locale];
}

export function getMoveDownLabel(locale: Locale): string {
  return MOVE_DOWN_LABELS[locale];
}

export function getConfigSavedMessage(locale: Locale): string {
  return CONFIG_SAVED_LABELS[locale];
}

export function getConfigClearedMessage(locale: Locale): string {
  return CONFIG_CLEARED_LABELS[locale];
}

export function getUntitledProductLabel(locale: Locale): string {
  return NEW_PRODUCT_FALLBACK[locale];
}
