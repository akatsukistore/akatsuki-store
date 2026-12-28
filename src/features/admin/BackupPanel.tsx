import {
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
} from "react";
import { DownloadIcon, UploadIcon } from "@/components/Icons";
import { StatusBanner, type StatusBannerTone } from "@/components/StatusBanner";
import type { StoreData } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import {
  backupFileName,
  parseBackup,
  readLastBackupExport,
  recordLastBackupExport,
  serializeBackup,
} from "./backup";

export interface BackupPanelProps {
  /** Full current draft/store data that export downloads and import replaces. */
  data: StoreData;
  onImportData: (nextData: StoreData) => void;
  inputId?: string | undefined;
}

interface FeedbackMessage {
  tone: StatusBannerTone;
  message: string;
  issues?: readonly string[] | undefined;
}

function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read JSON file"));
      }
    };
    reader.onerror = () => {
      reject(new Error("Failed to read JSON file"));
    };
    reader.readAsText(file);
  });
}

export function BackupPanel({
  data,
  onImportData,
  inputId = "admin-backup-import-input",
}: BackupPanelProps): ReactElement {
  const { locale, t } = useI18n();
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [lastExport, setLastExport] = useState<string | null>(
    readLastBackupExport,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatExportDate = (iso: string): string =>
    new Intl.DateTimeFormat(
      locale === "ar" ? "ar-DZ" : locale === "fr" ? "fr-DZ" : "en-GB",
      { dateStyle: "medium", timeStyle: "short" },
    ).format(new Date(iso));

  const handleExport = (): void => {
    setFeedback(null);
    try {
      const now = new Date();
      const blob = new Blob([serializeBackup(data)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = backupFileName(now);
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(objectUrl);
      setLastExport(recordLastBackupExport(now));
      setFeedback({ tone: "success", message: t("admin.backup.exportSuccess") });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : "Export failed";
      setFeedback({
        tone: "error",
        message: t("admin.backup.exportError", { message }),
      });
    }
  };

  const handleImport = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setFeedback(null);
    try {
      const text = await readFileText(file);
      const parsed = parseBackup(text);
      if (!parsed.success) {
        // Invalid backup: report and leave the current draft untouched.
        setFeedback({
          tone: "error",
          message: t("admin.backup.importError", { message: parsed.error }),
          issues: parsed.issues.length > 1 ? parsed.issues : undefined,
        });
        return;
      }

      const confirmed = window.confirm(
        t("admin.backup.importConfirm", {
          products: parsed.data.products.length,
          payments: parsed.data.paymentMethods.length,
        }),
      );
      if (!confirmed) {
        setFeedback({
          tone: "info",
          message: t("admin.backup.importCancelled"),
        });
        return;
      }

      onImportData(parsed.data);
      setFeedback({
        tone: "success",
        message: t("admin.backup.importSuccess"),
      });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : "Failed to read file";
      setFeedback({
        tone: "error",
        message: t("admin.backup.importError", { message }),
      });
    }
  };

  return (
    <section className="admin-section">
      <h3 className="admin-section__title">{t("admin.backup.title")}</h3>
      <p className="admin-section__subtitle">{t("admin.backup.subtitle")}</p>
      <p className="admin-field__hint">
        {lastExport
          ? t("admin.backup.lastExport", { date: formatExportDate(lastExport) })
          : t("admin.backup.neverExported")}
      </p>

      <div className="admin-inline-actions">
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={handleExport}
        >
          <DownloadIcon size={16} />
          <span>{t("admin.backup.exportJson")}</span>
        </button>

        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={() => {
            fileInputRef.current?.click();
          }}
        >
          <UploadIcon size={16} />
          <span>{t("admin.backup.importJson")}</span>
        </button>
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept=".json,application/json"
          className="admin-file-input"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            void handleImport(event);
          }}
        />
      </div>

      {feedback ? (
        <div>
          <StatusBanner
            tone={feedback.tone}
            surface="light"
            message={feedback.message}
          />
          {feedback.issues && feedback.issues.length > 0 ? (
            <ul className="admin-issues-list">
              {feedback.issues.map((issue, idx) => (
                <li key={`${issue}-${idx}`}>{issue}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
