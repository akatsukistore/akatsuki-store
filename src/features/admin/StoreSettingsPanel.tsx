import {
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
} from "react";
import { ImageIcon, TrashIcon, UploadIcon } from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import { sanitizeAssetUrl } from "@/domain/catalog";
import {
  convertDzdToUsd,
  formatUsdAmount,
  getUsdRateDzd,
} from "@/domain/currency";
import type { StoreAnnouncement, StoreData } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { compressImageToDataUrl } from "@/services/imageProcessor";
import { BackupPanel } from "./BackupPanel";

export type StoreSettingsPatch = Partial<
  Pick<
    StoreData,
    | "name"
    | "whatsapp"
    | "logoUrl"
    | "backdropUrl"
    | "usdRateDzd"
    | "announcement"
  >
>;

export interface StoreSettingsPanelProps {
  name: string;
  whatsapp: string;
  logoUrl: string;
  backdropUrl: string;
  usdRateDzd?: number | undefined;
  announcement?: StoreAnnouncement | undefined;
  onChange: (patch: StoreSettingsPatch) => void;
  /** Full current draft, used by the backup panel when provided. */
  backupData?: StoreData | undefined;
  onImportData?: ((nextData: StoreData) => void) | undefined;
}

const LOGO_MAX_DIMENSION = 300;
const BACKDROP_MAX_DIMENSION = 1000;

export function StoreSettingsPanel({
  name,
  whatsapp,
  logoUrl,
  backdropUrl,
  usdRateDzd,
  announcement,
  onChange,
  backupData,
  onImportData,
}: StoreSettingsPanelProps): ReactElement {
  const { t } = useI18n();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<
    "logoUrl" | "backdropUrl" | null
  >(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const backdropFileInputRef = useRef<HTMLInputElement | null>(null);

  const [rateInput, setRateInput] = useState<string>(() =>
    String(getUsdRateDzd(usdRateDzd)),
  );
  const parsedRate = Number(rateInput.replace(",", "."));
  const rateIsValid = Number.isFinite(parsedRate) && parsedRate > 0;

  const safeLogoUrl = sanitizeAssetUrl(logoUrl);
  const safeBackdropUrl = sanitizeAssetUrl(backdropUrl);

  const handleImageUpload = async (
    field: "logoUrl" | "backdropUrl",
    maxDimension: number,
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setUploadError(null);
    setUploadingField(field);
    try {
      const compressedDataUrl = await compressImageToDataUrl(
        file,
        maxDimension,
      );
      onChange({ [field]: compressedDataUrl });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error
          ? caught.message
          : t("validation.receiptProcessingFailed");
      setUploadError(message);
    } finally {
      setUploadingField(null);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <div className="admin-panel__head-copy">
          <h2 className="admin-panel__title">{t("admin.settings.title")}</h2>
        </div>
      </div>

      {uploadError ? (
        <StatusBanner tone="error" surface="light" message={uploadError} />
      ) : null}

      <div className="admin-form-grid admin-form-grid--two">
        <div className="admin-field">
          <label htmlFor="admin-store-name" className="admin-field__label">
            {t("admin.settings.storeName")}
          </label>
          <input
            id="admin-store-name"
            type="text"
            className="admin-input"
            value={name}
            onChange={(event) => {
              onChange({ name: event.target.value });
            }}
          />
        </div>

        <div className="admin-field">
          <label htmlFor="admin-store-whatsapp" className="admin-field__label">
            {t("admin.settings.whatsapp")}
          </label>
          <input
            id="admin-store-whatsapp"
            type="tel"
            className="admin-input admin-input--mono ltr-value tabular-nums"
            value={whatsapp}
            onChange={(event) => {
              onChange({ whatsapp: event.target.value });
            }}
          />
          <span className="admin-field__hint">
            {t("admin.settings.whatsappHint")}
          </span>
        </div>
      </div>

      <div className="admin-form-grid admin-form-grid--two">
        <div className="admin-field">
          <label htmlFor="admin-usd-rate" className="admin-field__label">
            {t("admin.settings.usdRate")}
          </label>
          <input
            id="admin-usd-rate"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            className="admin-input admin-input--mono ltr-value tabular-nums"
            value={rateInput}
            aria-invalid={!rateIsValid}
            onChange={(event) => {
              const next = event.target.value;
              setRateInput(next);
              const parsed = Number(next.replace(",", "."));
              if (Number.isFinite(parsed) && parsed > 0) {
                onChange({ usdRateDzd: parsed });
              }
            }}
          />
          <span className="admin-field__hint">
            {rateIsValid
              ? t("admin.settings.usdRateHint", {
                  usd: formatUsdAmount(convertDzdToUsd(300, parsedRate)),
                })
              : t("admin.settings.usdRateInvalid")}
          </span>
        </div>
      </div>

      <section className="admin-section">
        <h3 className="admin-section__title">
          {t("admin.settings.announcement")}
        </h3>
        <p className="admin-field__hint">
          {t("admin.settings.announcementHint")}
        </p>
        <div className="admin-form-grid">
          {(
            [
              ["ar", "admin.settings.announcementAr"],
              ["en", "admin.settings.announcementEn"],
              ["fr", "admin.settings.announcementFr"],
            ] as const
          ).map(([localeCode, labelKey]) => (
            <div className="admin-field" key={localeCode}>
              <label
                htmlFor={`admin-announcement-${localeCode}`}
                className="admin-field__label"
              >
                {t(labelKey)}
              </label>
              <input
                id={`admin-announcement-${localeCode}`}
                type="text"
                maxLength={280}
                className="admin-input"
                value={announcement?.[localeCode] ?? ""}
                onChange={(event) => {
                  onChange({
                    announcement: {
                      ar: announcement?.ar ?? "",
                      en: announcement?.en ?? "",
                      fr: announcement?.fr ?? "",
                      [localeCode]: event.target.value,
                    },
                  });
                }}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-media-row">
          <div className="admin-media-preview">
            {safeLogoUrl ? (
              <img
                src={safeLogoUrl}
                alt={t("admin.settings.logoUrl")}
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
              <label htmlFor="admin-store-logo" className="admin-field__label">
                {t("admin.settings.logoUrl")}
              </label>
              <input
                id="admin-store-logo"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={logoUrl}
                onChange={(event) => {
                  onChange({ logoUrl: event.target.value });
                }}
              />
            </div>

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={uploadingField === "logoUrl"}
                onClick={() => {
                  logoFileInputRef.current?.click();
                }}
              >
                <UploadIcon size={16} />
                <span>
                  {uploadingField === "logoUrl"
                    ? t("admin.publish.publishing")
                    : t("admin.settings.uploadImage")}
                </span>
              </button>
              <input
                ref={logoFileInputRef}
                id="admin-store-logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="admin-file-input"
                tabIndex={-1}
                aria-hidden="true"
                disabled={uploadingField === "logoUrl"}
                onChange={(event) => {
                  void handleImageUpload("logoUrl", LOGO_MAX_DIMENSION, event);
                }}
              />

              {logoUrl.length > 0 ? (
                <button
                  type="button"
                  className="admin-btn admin-btn--danger"
                  onClick={() => {
                    onChange({ logoUrl: "" });
                  }}
                >
                  <TrashIcon size={16} />
                  <span>{t("order.receiptRemoveCta")}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-media-row">
          <div className="admin-media-preview admin-media-preview--wide">
            {safeBackdropUrl ? (
              <img
                src={safeBackdropUrl}
                alt={t("admin.settings.backdropUrl")}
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
                htmlFor="admin-store-backdrop"
                className="admin-field__label"
              >
                {t("admin.settings.backdropUrl")}
              </label>
              <input
                id="admin-store-backdrop"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={backdropUrl}
                onChange={(event) => {
                  onChange({ backdropUrl: event.target.value });
                }}
              />
            </div>

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={uploadingField === "backdropUrl"}
                onClick={() => {
                  backdropFileInputRef.current?.click();
                }}
              >
                <UploadIcon size={16} />
                <span>
                  {uploadingField === "backdropUrl"
                    ? t("admin.publish.publishing")
                    : t("admin.settings.uploadImage")}
                </span>
              </button>
              <input
                ref={backdropFileInputRef}
                id="admin-store-backdrop-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="admin-file-input"
                tabIndex={-1}
                aria-hidden="true"
                disabled={uploadingField === "backdropUrl"}
                onChange={(event) => {
                  void handleImageUpload(
                    "backdropUrl",
                    BACKDROP_MAX_DIMENSION,
                    event,
                  );
                }}
              />

              {backdropUrl.length > 0 ? (
                <button
                  type="button"
                  className="admin-btn admin-btn--danger"
                  onClick={() => {
                    onChange({ backdropUrl: "" });
                  }}
                >
                  <TrashIcon size={16} />
                  <span>{t("order.receiptRemoveCta")}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {backupData && onImportData ? (
        <BackupPanel
          data={backupData}
          onImportData={onImportData}
          inputId="admin-settings-backup-import-input"
        />
      ) : null}
    </div>
  );
}
