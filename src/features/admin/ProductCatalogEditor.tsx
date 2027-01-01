import {
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
} from "react";
import {
  ImageIcon,
  LayersIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import {
  resolvePlayerIdFormat,
  sanitizeAssetUrl,
} from "@/domain/catalog";
import type {
  FulfillmentType,
  IdFormatType,
  Offer,
  Product,
  ProductSection,
} from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { compressImageToDataUrl } from "@/services/imageProcessor";
import { ChevronDownIcon, ChevronUpIcon } from "./AdminIcons";
import {
  createEmptyOffer,
  createEmptyProduct,
  getMoveDownLabel,
  getMoveUpLabel,
  getUntitledProductLabel,
  reorderItems,
} from "./adminHelpers";

export interface ProductCatalogEditorProps {
  products: readonly Product[];
  onChange: (nextProducts: Product[]) => void;
}

const PRODUCT_IMAGE_MAX_DIMENSION = 500;

function isFulfillmentType(value: string): value is FulfillmentType {
  return value === "id" || value === "user" || value === "email";
}

function isProductSection(value: string): value is ProductSection {
  return value === "games" || value === "live" || value === "cards";
}

function isIdFormatType(value: string): value is IdFormatType {
  return (
    value === "numeric" || value === "alphanumeric" || value === "free"
  );
}

function parseAliasesInput(text: string): string[] {
  const seen = new Set<string>();
  const aliases: string[] = [];
  for (const part of text.split(/[,\u060c]/)) {
    const alias = part.trim();
    const key = alias.toLowerCase();
    if (alias.length > 0 && !seen.has(key)) {
      seen.add(key);
      aliases.push(alias);
    }
  }
  return aliases.slice(0, 20);
}

interface ProductAliasesInputProps {
  productIndex: number;
  aliases: readonly string[] | undefined;
  onAliasesChange: (aliases: string[]) => void;
}

function ProductAliasesInput({
  productIndex,
  aliases,
  onAliasesChange,
}: ProductAliasesInputProps): ReactElement {
  const { t } = useI18n();
  // Local text state so typing a trailing comma is not reformatted away;
  // the parent remounts this input per product via key.
  const [text, setText] = useState<string>(() => (aliases ?? []).join(", "));

  return (
    <div className="admin-field">
      <label
        htmlFor={`product-aliases-${productIndex}`}
        className="admin-field__label"
      >
        {t("admin.catalog.aliases")}
      </label>
      <input
        id={`product-aliases-${productIndex}`}
        type="text"
        className="admin-input"
        value={text}
        placeholder={t("admin.catalog.aliasesPlaceholder")}
        onChange={(event) => {
          const nextText = event.target.value;
          setText(nextText);
          onAliasesChange(parseAliasesInput(nextText));
        }}
      />
      <span className="admin-field__hint">
        {t("admin.catalog.aliasesHint")}
      </span>
    </div>
  );
}

interface ProductServerFieldInputProps {
  productIndex: number;
  product: Product;
  onChange: (patch: Pick<Product, "serverOptions" | "serverInput">) => void;
}

function ProductServerFieldInput({
  productIndex,
  product,
  onChange,
}: ProductServerFieldInputProps): ReactElement {
  const { t } = useI18n();
  const mode =
    (product.serverOptions?.length ?? 0) > 0
      ? "options"
      : product.serverInput === "typed"
        ? "typed"
        : "none";
  const [text, setText] = useState<string>(() =>
    (product.serverOptions ?? [])
      .map((option) =>
        option.value === option.label
          ? option.value
          : `${option.value} | ${option.label}`,
      )
      .join("\n"),
  );
  return (
    <div className="admin-field">
      <label
        htmlFor={`product-server-mode-${productIndex}`}
        className="admin-field__label"
      >
        {t("admin.catalog.serverMode")}
      </label>
      <span className="admin-select-wrap">
        <select
          id={`product-server-mode-${productIndex}`}
          className="admin-select"
          value={mode}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "typed") {
              onChange({ serverOptions: undefined, serverInput: "typed" });
            } else if (next === "options") {
              onChange({
                serverOptions:
                  product.serverOptions && product.serverOptions.length > 0
                    ? product.serverOptions
                    : [{ value: "Asia", label: "Asia" }],
                serverInput: undefined,
              });
            } else {
              onChange({ serverOptions: undefined, serverInput: undefined });
            }
          }}
        >
          <option value="none">{t("admin.catalog.serverModeNone")}</option>
          <option value="typed">{t("admin.catalog.serverModeTyped")}</option>
          <option value="options">
            {t("admin.catalog.serverModeOptions")}
          </option>
        </select>
        <ChevronDownIcon size={16} className="admin-select-wrap__icon" />
      </span>
      {mode === "options" ? (
        <>
          <textarea
            className="admin-input"
            rows={4}
            aria-label={t("admin.catalog.serverModeOptions")}
            value={text}
            onChange={(event) => {
              const nextText = event.target.value;
              setText(nextText);
              const options = nextText
                .split("\n")
                .map((line) => line.trim())
                .filter((line) => line.length > 0)
                .slice(0, 30)
                .map((line) => {
                  const [value, label] = line.split("|").map((s) => s.trim());
                  return { value: value ?? line, label: label || value || line };
                });
              onChange({
                serverOptions: options.length > 0 ? options : undefined,
                serverInput: undefined,
              });
            }}
          />
          <span className="admin-field__hint">
            {t("admin.catalog.serverOptionsHint")}
          </span>
        </>
      ) : null}
    </div>
  );
}

export function ProductCatalogEditor({
  products,
  onChange,
}: ProductCatalogEditorProps): ReactElement {
  const { locale, t } = useI18n();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(
    products.length > 0 ? 0 : null,
  );
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState<number | null>(
    null,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const fileInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const getFulfillmentLabel = (type: FulfillmentType): string => {
    if (type === "user") {
      return t("order.fulfillmentUserLabel");
    }
    if (type === "email") {
      return t("order.fulfillmentEmailLabel");
    }
    return t("order.fulfillmentIdLabel");
  };

  const updateProductAt = (
    index: number,
    updater: (product: Product) => Product,
  ): void => {
    const next = products.map((item, idx) =>
      idx === index ? updater(item) : item,
    );
    onChange(next);
  };

  const handleAddProduct = (): void => {
    const newProduct = createEmptyProduct(products);
    const nextProducts = [...products, newProduct];
    onChange(nextProducts);
    setExpandedIndex(nextProducts.length - 1);
    setConfirmDeleteIndex(null);
    setUploadError(null);
  };

  const handleConfirmDeleteProduct = (index: number): void => {
    const nextProducts = products.filter((_, idx) => idx !== index);
    onChange(nextProducts);
    setConfirmDeleteIndex(null);
    setUploadError(null);

    if (expandedIndex === null) {
      return;
    }
    if (expandedIndex === index) {
      setExpandedIndex(nextProducts.length > 0 ? Math.min(index, nextProducts.length - 1) : null);
    } else if (expandedIndex > index) {
      setExpandedIndex(expandedIndex - 1);
    }
  };

  const handleImageUpload = async (
    productIndex: number,
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setUploadError(null);
    setUploadingIndex(productIndex);
    try {
      const compressedDataUrl = await compressImageToDataUrl(
        file,
        PRODUCT_IMAGE_MAX_DIMENSION,
      );
      updateProductAt(productIndex, (product) => ({
        ...product,
        imageUrl: compressedDataUrl,
      }));
    } catch (caught: unknown) {
      const message =
        caught instanceof Error
          ? caught.message
          : t("validation.receiptProcessingFailed");
      setUploadError(message);
    } finally {
      setUploadingIndex(null);
    }
  };

  const handleAddOffer = (productIndex: number): void => {
    updateProductAt(productIndex, (product) => ({
      ...product,
      offers: [...product.offers, createEmptyOffer(product.offers)],
    }));
  };

  const handleOfferFieldChange = (
    productIndex: number,
    offerIndex: number,
    field: keyof Pick<Offer, "label" | "price" | "compareAtPrice">,
    value: string,
  ): void => {
    updateProductAt(productIndex, (product) => ({
      ...product,
      offers: product.offers.map((offer, idx) => {
        if (idx !== offerIndex) {
          return offer;
        }
        if (field === "compareAtPrice") {
          return {
            ...offer,
            compareAtPrice: value.trim() ? value : undefined,
          };
        }
        return { ...offer, [field]: value };
      }),
    }));
  };

  const handleRemoveOffer = (productIndex: number, offerIndex: number): void => {
    updateProductAt(productIndex, (product) => ({
      ...product,
      offers: product.offers.filter((_, idx) => idx !== offerIndex),
    }));
  };

  const handleMoveOffer = (
    productIndex: number,
    fromIndex: number,
    toIndex: number,
  ): void => {
    updateProductAt(productIndex, (product) => ({
      ...product,
      offers: reorderItems(product.offers, fromIndex, toIndex),
    }));
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <div className="admin-panel__head-copy">
          <h2 className="admin-panel__title">{t("admin.catalog.title")}</h2>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={handleAddProduct}
        >
          <PlusIcon size={16} />
          <span>{t("admin.catalog.addProduct")}</span>
        </button>
      </div>

      {uploadError ? (
        <StatusBanner
          tone="error"
          surface="light"
          message={uploadError}
        />
      ) : null}

      {products.length === 0 ? (
        <div className="admin-empty">
          <LayersIcon size={28} />
          <p className="admin-empty__text">{t("admin.catalog.empty")}</p>
        </div>
      ) : (
        <div className="admin-catalog-list">
          {(() => {
            const seenProductIds = new Map<string, number>();
            return products.map((product, productIndex) => {
              const isExpanded = expandedIndex === productIndex;
              const isConfirmingDelete = confirmDeleteIndex === productIndex;
              const safePreviewUrl = sanitizeAssetUrl(product.imageUrl);
              const displayName =
                product.name.trim() || getUntitledProductLabel(locale);
              const trimmedId = product.id.trim();
              const baseKey =
                trimmedId.length > 0 ? trimmedId : `untitled-${productIndex}`;
              const occurrence = seenProductIds.get(baseKey) ?? 0;
              seenProductIds.set(baseKey, occurrence + 1);
              const productKey =
                occurrence === 0 ? baseKey : `${baseKey}--${occurrence}`;
              const fileInputId = `admin-product-artwork-${productKey}`;

              return (
                <article key={productKey} className="admin-product-row">
                  <div className="admin-product-summary">
                    <div className="admin-product-summary__identity">
                      <div className="admin-product-thumb">
                        {safePreviewUrl ? (
                          <img
                            src={safePreviewUrl}
                            alt={displayName}
                            loading="lazy"
                            decoding="async"
                            className="admin-product-thumb__img"
                          />
                        ) : (
                          <ImageIcon size={20} />
                        )}
                      </div>
                      <div className="admin-product-meta">
                        <h3 className="admin-product-meta__name">
                          {displayName}
                        </h3>
                        <div className="admin-product-meta__sub">
                          {product.publisher.trim() ? (
                            <span>{product.publisher}</span>
                          ) : null}
                          <span className="admin-tag">
                            {getFulfillmentLabel(product.fulfillmentType)}
                          </span>
                          <span className="admin-tag">
                            {t(
                              product.section === "live"
                                ? "catalog.sectionLive"
                                : product.section === "cards"
                                  ? "catalog.sectionCards"
                                  : "catalog.sectionGames",
                            )}
                          </span>
                          {product.featured ? (
                            <span className="admin-tag">
                              {t("catalog.featuredBadge")}
                            </span>
                          ) : null}
                          <span className="admin-tag tabular-nums">
                            {t("catalog.offersCount", {
                              count: product.offers.length,
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="admin-inline-actions">
                      <button
                        type="button"
                        className={
                          isExpanded
                            ? "admin-btn admin-btn--obsidian"
                            : "admin-btn admin-btn--secondary"
                        }
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setExpandedIndex(isExpanded ? null : productIndex);
                          setConfirmDeleteIndex(null);
                        }}
                      >
                        {isExpanded
                          ? t("admin.closeEditor")
                          : t("admin.catalog.editProduct")}
                      </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      onClick={() => {
                        setConfirmDeleteIndex(
                          isConfirmingDelete ? null : productIndex,
                        );
                      }}
                    >
                      <TrashIcon size={16} />
                      <span>{t("admin.catalog.deleteProduct")}</span>
                    </button>
                  </div>
                </div>

                {isConfirmingDelete ? (
                  <div className="admin-confirm-bar" role="alert">
                    <p className="admin-confirm-bar__text">
                      {t("admin.catalog.deleteConfirm", { name: displayName })}
                    </p>
                    <div className="admin-inline-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--primary"
                        onClick={() => {
                          handleConfirmDeleteProduct(productIndex);
                        }}
                      >
                        {t("admin.catalog.deleteProduct")}
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        onClick={() => {
                          setConfirmDeleteIndex(null);
                        }}
                      >
                        {t("admin.catalog.cancel")}
                      </button>
                    </div>
                  </div>
                ) : null}

                {isExpanded ? (
                  <div className="admin-product-editor">
                    <div className="admin-form-grid admin-form-grid--two">
                      <div className="admin-field">
                        <label
                          htmlFor={`product-name-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.productName")}
                        </label>
                        <input
                          id={`product-name-${productIndex}`}
                          type="text"
                          className="admin-input"
                          value={product.name}
                          onChange={(event) => {
                            const value = event.target.value;
                            updateProductAt(productIndex, (current) => ({
                              ...current,
                              name: value,
                            }));
                          }}
                        />
                      </div>

                      <div className="admin-field">
                        <label
                          htmlFor={`product-publisher-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.publisher")}
                        </label>
                        <input
                          id={`product-publisher-${productIndex}`}
                          type="text"
                          className="admin-input"
                          value={product.publisher}
                          onChange={(event) => {
                            const value = event.target.value;
                            updateProductAt(productIndex, (current) => ({
                              ...current,
                              publisher: value,
                            }));
                          }}
                        />
                      </div>

                      <div className="admin-field">
                        <label
                          htmlFor={`product-id-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.productId")}
                        </label>
                        <input
                          id={`product-id-${productIndex}`}
                          type="text"
                          className="admin-input admin-input--mono ltr-value"
                          value={product.id}
                          onChange={(event) => {
                            const value = event.target.value;
                            updateProductAt(productIndex, (current) => ({
                              ...current,
                              id: value,
                            }));
                          }}
                        />
                      </div>

                      <div className="admin-field">
                        <label
                          htmlFor={`product-fulfillment-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.fulfillmentType")}
                        </label>
                        <span className="admin-select-wrap">
                          <select
                            id={`product-fulfillment-${productIndex}`}
                            className="admin-select"
                            value={product.fulfillmentType}
                            onChange={(event) => {
                              const nextType = event.target.value;
                              if (isFulfillmentType(nextType)) {
                                updateProductAt(productIndex, (current) => ({
                                  ...current,
                                  fulfillmentType: nextType,
                                }));
                              }
                            }}
                          >
                            <option value="id">
                              {t("order.fulfillmentIdLabel")}
                            </option>
                            <option value="user">
                              {t("order.fulfillmentUserLabel")}
                            </option>
                            <option value="email">
                              {t("order.fulfillmentEmailLabel")}
                            </option>
                          </select>
                          <ChevronDownIcon
                            size={16}
                            className="admin-select-wrap__icon"
                          />
                        </span>
                      </div>
                      <div className="admin-field">
                        <label
                          htmlFor={`product-section-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.section")}
                        </label>
                        <span className="admin-select-wrap">
                          <select
                            id={`product-section-${productIndex}`}
                            className="admin-select"
                            value={product.section ?? "games"}
                            onChange={(event) => {
                              const nextSection = event.target.value;
                              if (isProductSection(nextSection)) {
                                updateProductAt(productIndex, (current) => ({
                                  ...current,
                                  section: nextSection,
                                }));
                              }
                            }}
                          >
                            <option value="games">
                              {t("catalog.sectionGames")}
                            </option>
                            <option value="live">
                              {t("catalog.sectionLive")}
                            </option>
                            <option value="cards">
                              {t("catalog.sectionCards")}
                            </option>
                          </select>
                          <ChevronDownIcon
                            size={16}
                            className="admin-select-wrap__icon"
                          />
                        </span>
                      </div>

                      <div className="admin-field">
                        <span className="admin-field__label">
                          {t("admin.catalog.featured")}
                        </span>
                        <label className="admin-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(product.featured)}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              updateProductAt(productIndex, (current) => ({
                                ...current,
                                featured: checked,
                              }));
                            }}
                          />
                          <span>{t("catalog.featuredBadge")}</span>
                        </label>
                      </div>

                      <div className="admin-field">
                        <span className="admin-field__label">
                          {t("admin.catalog.available")}
                        </span>
                        <label className="admin-checkbox">
                          <input
                            type="checkbox"
                            checked={product.available !== false}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              updateProductAt(productIndex, (current) => ({
                                ...current,
                                available: checked,
                              }));
                            }}
                          />
                          <span>{t("admin.catalog.availableLabel")}</span>
                        </label>
                      </div>
                    </div>

                    <div className="admin-form-grid">
                      <ProductAliasesInput
                        key={productKey}
                        productIndex={productIndex}
                        aliases={product.aliases}
                        onAliasesChange={(aliases) => {
                          updateProductAt(productIndex, (current) => ({
                            ...current,
                            aliases,
                          }));
                        }}
                      />
                    </div>

                    <div className="admin-form-grid">
                      <ProductServerFieldInput
                        key={`server-${productKey}`}
                        productIndex={productIndex}
                        product={product}
                        onChange={(patch) => {
                          updateProductAt(productIndex, (current) => ({
                            ...current,
                            ...patch,
                          }));
                        }}
                      />
                    </div>

                    {(["description", "howTo"] as const).map((field) => (
                      <div className="admin-form-grid" key={field}>
                        <div className="admin-field">
                          <span className="admin-field__label">
                            {t(field === "description" ? "admin.catalog.description" : "admin.catalog.howTo")}
                          </span>
                          {(["ar", "en", "fr"] as const).map((loc) => (
                            <textarea
                              key={loc}
                              className="admin-input"
                              rows={3}
                              aria-label={`${field}-${loc}`}
                              value={product[field]?.[loc] ?? ""}
                              onChange={(event) => {
                                const value = event.target.value;
                                updateProductAt(productIndex, (current) => ({
                                  ...current,
                                  [field]: {
                                    ar: current[field]?.ar ?? "",
                                    en: current[field]?.en ?? "",
                                    fr: current[field]?.fr ?? "",
                                    [loc]: value,
                                  },
                                }));
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="admin-form-grid admin-form-grid--two">
                      <div className="admin-field">
                        <label
                          htmlFor={`product-id-format-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.idFormat")} —{" "}
                          {t("admin.catalog.idFormatType")}
                        </label>
                        <span className="admin-select-wrap">
                          <select
                            id={`product-id-format-${productIndex}`}
                            className="admin-select"
                            value={resolvePlayerIdFormat(product).type}
                            onChange={(event) => {
                              const nextType = event.target.value;
                              if (isIdFormatType(nextType)) {
                                updateProductAt(productIndex, (current) => ({
                                  ...current,
                                  idFormat: {
                                    ...resolvePlayerIdFormat(current),
                                    type: nextType,
                                  },
                                }));
                              }
                            }}
                          >
                            <option value="numeric">
                              {t("admin.catalog.idFormatNumeric")}
                            </option>
                            <option value="alphanumeric">
                              {t("admin.catalog.idFormatAlphanumeric")}
                            </option>
                            <option value="free">
                              {t("admin.catalog.idFormatFree")}
                            </option>
                          </select>
                          <ChevronDownIcon
                            size={16}
                            className="admin-select-wrap__icon"
                          />
                        </span>
                        <span className="admin-field__hint">
                          {t("admin.catalog.idFormatHint")}
                        </span>
                      </div>

                      <div className="admin-field">
                        <label
                          htmlFor={`product-id-min-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.idMinLength")}
                        </label>
                        <input
                          id={`product-id-min-${productIndex}`}
                          type="number"
                          min={1}
                          max={64}
                          className="admin-input admin-input--mono ltr-value tabular-nums"
                          value={resolvePlayerIdFormat(product).minLength}
                          onChange={(event) => {
                            const parsed = Number.parseInt(
                              event.target.value,
                              10,
                            );
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              updateProductAt(productIndex, (current) => {
                                const format =
                                  resolvePlayerIdFormat(current);
                                return {
                                  ...current,
                                  idFormat: {
                                    ...format,
                                    minLength: parsed,
                                    maxLength: Math.max(
                                      format.maxLength,
                                      parsed,
                                    ),
                                  },
                                };
                              });
                            }
                          }}
                        />
                      </div>

                      <div className="admin-field">
                        <label
                          htmlFor={`product-id-max-${productIndex}`}
                          className="admin-field__label"
                        >
                          {t("admin.catalog.idMaxLength")}
                        </label>
                        <input
                          id={`product-id-max-${productIndex}`}
                          type="number"
                          min={1}
                          max={128}
                          className="admin-input admin-input--mono ltr-value tabular-nums"
                          value={resolvePlayerIdFormat(product).maxLength}
                          onChange={(event) => {
                            const parsed = Number.parseInt(
                              event.target.value,
                              10,
                            );
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              updateProductAt(productIndex, (current) => {
                                const format =
                                  resolvePlayerIdFormat(current);
                                return {
                                  ...current,
                                  idFormat: {
                                    ...format,
                                    maxLength: Math.max(
                                      parsed,
                                      format.minLength,
                                    ),
                                  },
                                };
                              });
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="admin-media-row">
                      <div className="admin-media-preview">
                        {safePreviewUrl ? (
                          <img
                            src={safePreviewUrl}
                            alt={displayName}
                            loading="lazy"
                            decoding="async"
                            className="admin-media-preview__img"
                          />
                        ) : (
                          <ImageIcon size={28} />
                        )}
                      </div>

                      <div className="admin-media-controls">
                        <div className="admin-field">
                          <label
                            htmlFor={`product-image-${productIndex}`}
                            className="admin-field__label"
                          >
                            {t("admin.catalog.imageUrl")}
                          </label>
                          <input
                            id={`product-image-${productIndex}`}
                            type="text"
                            className="admin-input admin-input--mono ltr-value"
                            value={product.imageUrl}
                            onChange={(event) => {
                              const value = event.target.value;
                              updateProductAt(productIndex, (current) => ({
                                ...current,
                                imageUrl: value,
                              }));
                            }}
                          />
                        </div>

                        <div className="admin-inline-actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--secondary"
                            disabled={uploadingIndex === productIndex}
                            onClick={() => {
                              fileInputRefs.current.get(productKey)?.click();
                            }}
                          >
                            <UploadIcon size={16} />
                            <span>
                              {uploadingIndex === productIndex
                                ? t("admin.publish.publishing")
                                : t("admin.catalog.uploadArtwork")}
                            </span>
                          </button>
                          <input
                            ref={(node) => {
                              if (node) {
                                fileInputRefs.current.set(productKey, node);
                              } else {
                                fileInputRefs.current.delete(productKey);
                              }
                            }}
                            id={fileInputId}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="admin-file-input"
                            tabIndex={-1}
                            aria-hidden="true"
                            disabled={uploadingIndex === productIndex}
                            onChange={(event) => {
                              void handleImageUpload(productIndex, event);
                            }}
                          />

                          {product.imageUrl.length > 0 ? (
                            <button
                              type="button"
                              className="admin-btn admin-btn--danger"
                              onClick={() => {
                                updateProductAt(productIndex, (current) => ({
                                  ...current,
                                  imageUrl: "",
                                }));
                              }}
                            >
                              <TrashIcon size={16} />
                              <span>{t("order.receiptRemoveCta")}</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="admin-offers-block">
                      <div className="admin-offers-block__head">
                        <h4 className="admin-section__title">
                          {t("admin.catalog.offersTitle")}
                        </h4>
                        <button
                          type="button"
                          className="admin-btn admin-btn--secondary"
                          onClick={() => {
                            handleAddOffer(productIndex);
                          }}
                        >
                          <PlusIcon size={16} />
                          <span>{t("admin.catalog.addOffer")}</span>
                        </button>
                      </div>

                      {product.offers.length === 0 ? (
                        <StatusBanner
                          tone="warning"
                          surface="light"
                          message={t("admin.catalog.validationError")}
                        />
                      ) : (
                        <div className="admin-offers-list">
                          {product.offers.map((offer, offerIndex) => (
                            <div
                              key={offer.id}
                              className="admin-offer-row"
                            >
                              <div className="admin-field">
                                <label
                                  htmlFor={`offer-label-${productIndex}-${offerIndex}`}
                                  className="admin-field__label"
                                >
                                  {t("admin.catalog.offerLabel")}
                                </label>
                                <input
                                  id={`offer-label-${productIndex}-${offerIndex}`}
                                  type="text"
                                  className="admin-input"
                                  value={offer.label}
                                  onChange={(event) => {
                                    handleOfferFieldChange(
                                      productIndex,
                                      offerIndex,
                                      "label",
                                      event.target.value,
                                    );
                                  }}
                                />
                              </div>

                              <div className="admin-field">
                                <label
                                  htmlFor={`offer-price-${productIndex}-${offerIndex}`}
                                  className="admin-field__label"
                                >
                                  {t("admin.catalog.offerPrice")}
                                </label>
                                <input
                                  id={`offer-price-${productIndex}-${offerIndex}`}
                                  type="text"
                                  className="admin-input admin-input--mono ltr-value tabular-nums"
                                  value={offer.price}
                                  onChange={(event) => {
                                    handleOfferFieldChange(
                                      productIndex,
                                      offerIndex,
                                      "price",
                                      event.target.value,
                                    );
                                  }}
                                />
                              </div>

                              <div className="admin-field">
                                <label
                                  htmlFor={`offer-compare-${productIndex}-${offerIndex}`}
                                  className="admin-field__label"
                                >
                                  {t("admin.catalog.offerCompareAtPrice")}
                                </label>
                                <input
                                  id={`offer-compare-${productIndex}-${offerIndex}`}
                                  type="text"
                                  className="admin-input admin-input--mono ltr-value tabular-nums"
                                  value={offer.compareAtPrice ?? ""}
                                  onChange={(event) => {
                                    handleOfferFieldChange(
                                      productIndex,
                                      offerIndex,
                                      "compareAtPrice",
                                      event.target.value,
                                    );
                                  }}
                                />
                              </div>

                              <div className="admin-offer-row__actions">
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--secondary admin-btn--icon"
                                  aria-label={getMoveUpLabel(locale)}
                                  title={getMoveUpLabel(locale)}
                                  disabled={offerIndex === 0}
                                  onClick={() => {
                                    handleMoveOffer(
                                      productIndex,
                                      offerIndex,
                                      offerIndex - 1,
                                    );
                                  }}
                                >
                                  <ChevronUpIcon size={16} />
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--secondary admin-btn--icon"
                                  aria-label={getMoveDownLabel(locale)}
                                  title={getMoveDownLabel(locale)}
                                  disabled={
                                    offerIndex === product.offers.length - 1
                                  }
                                  onClick={() => {
                                    handleMoveOffer(
                                      productIndex,
                                      offerIndex,
                                      offerIndex + 1,
                                    );
                                  }}
                                >
                                  <ChevronDownIcon size={16} />
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--danger admin-btn--icon"
                                  aria-label={t("admin.catalog.removeOffer")}
                                  title={t("admin.catalog.removeOffer")}
                                  onClick={() => {
                                    handleRemoveOffer(productIndex, offerIndex);
                                  }}
                                >
                                  <TrashIcon size={16} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </article>
            );
            });
          })()}
        </div>
      )}
    </div>
  );
}
