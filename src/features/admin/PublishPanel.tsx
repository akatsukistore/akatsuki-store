import { useState, type ReactElement, type SyntheticEvent } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  KeyIcon,
  RefreshIcon,
  SendIcon,
  TrashIcon,
} from "@/components/Icons";
import { StatusBanner, type StatusBannerTone } from "@/components/StatusBanner";
import { parseStoreData } from "@/domain/schema";
import type { StoreData } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import {
  clearStoredGitHubConfig,
  getStoredGitHubConfig,
  publishStoreDataToGitHub,
  saveStoredGitHubConfig,
  type GitHubConfig,
} from "@/services/githubPublisher";
import {
  getConfigClearedMessage,
  getConfigSavedMessage,
} from "./adminHelpers";
import { BackupPanel } from "./BackupPanel";

export interface PublishPanelProps {
  draft: StoreData;
  isDraft: boolean;
  hasUnsavedChanges: boolean;
  onSaveDraft: () => void;
  onDiscardDraft: () => Promise<void>;
  onImportData: (nextData: StoreData) => void;
  onNavigateStorefront: () => void;
}

interface FeedbackMessage {
  tone: StatusBannerTone;
  message: string;
  issues?: readonly string[] | undefined;
}

export function PublishPanel({
  draft,
  isDraft,
  hasUnsavedChanges,
  onSaveDraft,
  onDiscardDraft,
  onImportData,
  onNavigateStorefront,
}: PublishPanelProps): ReactElement {
  const { locale, t } = useI18n();
  const [githubConfig, setGitHubConfig] = useState<GitHubConfig>(() =>
    getStoredGitHubConfig(),
  );
  const [confirmingDiscard, setConfirmingDiscard] = useState<boolean>(false);
  const [confirmingClearGithub, setConfirmingClearGithub] =
    useState<boolean>(false);
  const [isDiscarding, setIsDiscarding] = useState<boolean>(false);
  const [githubFeedback, setGitHubFeedback] = useState<FeedbackMessage | null>(
    null,
  );
  const [isPublishing, setIsPublishing] = useState<boolean>(false);

  const handleConfirmDiscard = async (): Promise<void> => {
    setIsDiscarding(true);
    try {
      await onDiscardDraft();
      setConfirmingDiscard(false);
    } finally {
      setIsDiscarding(false);
    }
  };

  const handleSaveGitHubConfig = (): void => {
    saveStoredGitHubConfig(githubConfig);
    setGitHubConfig(getStoredGitHubConfig());
    setGitHubFeedback({
      tone: "info",
      message: getConfigSavedMessage(locale),
    });
  };

  const handleClearGitHubConfig = (): void => {
    clearStoredGitHubConfig();
    setGitHubConfig(getStoredGitHubConfig());
    setConfirmingClearGithub(false);
    setGitHubFeedback({
      tone: "info",
      message: getConfigClearedMessage(locale),
    });
  };

  const handlePublishGitHub = async (
    event: SyntheticEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setGitHubFeedback(null);

    const validated = parseStoreData(draft);
    if (!validated.success) {
      setGitHubFeedback({
        tone: "error",
        message: t("admin.publish.error", { message: validated.error }),
        issues: validated.issues.length > 1 ? validated.issues : undefined,
      });
      return;
    }

    setIsPublishing(true);
    try {
      const result = await publishStoreDataToGitHub({
        ...githubConfig,
        data: validated.data,
      });
      setGitHubFeedback({
        tone: "success",
        message: t("admin.publish.success", {
          sha: result.commitSha.slice(0, 7),
        }),
      });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : "Unknown GitHub error";
      setGitHubFeedback({
        tone: "error",
        message: t("admin.publish.error", { message }),
      });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <div className="admin-panel__head-copy">
          <h2 className="admin-panel__title">{t("admin.publish.title")}</h2>
        </div>
      </div>

      {/* Section 1: Local Draft Preview */}
      <section className="admin-section">
        <h3 className="admin-section__title">{t("admin.saveDraft")}</h3>
        <p className="admin-section__subtitle">{t("admin.draftSaved")}</p>

        <div className="admin-inline-actions">
          <button
            type="button"
            className={
              hasUnsavedChanges
                ? "admin-btn admin-btn--primary"
                : "admin-btn admin-btn--secondary"
            }
            disabled={!hasUnsavedChanges}
            onClick={onSaveDraft}
          >
            <CheckIcon size={16} />
            <span>{t("admin.saveDraft")}</span>
          </button>

          <button
            type="button"
            className="admin-btn admin-btn--obsidian"
            onClick={onNavigateStorefront}
          >
            <ArrowLeftIcon size={16} />
            <span>{t("admin.backToStore")}</span>
          </button>

          {isDraft || hasUnsavedChanges ? (
            <button
              type="button"
              className="admin-btn admin-btn--danger"
              disabled={isDiscarding}
              onClick={() => {
                setConfirmingDiscard((current) => !current);
              }}
            >
              <RefreshIcon size={16} />
              <span>{t("admin.discardDraft")}</span>
            </button>
          ) : null}
        </div>

        {confirmingDiscard ? (
          <div className="admin-confirm-bar" role="alert">
            <p className="admin-confirm-bar__text">
              {t("admin.discardConfirm")}
            </p>
            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                disabled={isDiscarding}
                onClick={() => {
                  void handleConfirmDiscard();
                }}
              >
                {t("admin.discardDraft")}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={isDiscarding}
                onClick={() => {
                  setConfirmingDiscard(false);
                }}
              >
                {t("admin.catalog.cancel")}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Section 2: JSON Backup & Import */}
      <BackupPanel
        data={draft}
        onImportData={onImportData}
        inputId="admin-json-import-input"
      />

      {/* Section 3: Direct GitHub Publish */}
      <section className="admin-section">
        <h3 className="admin-section__title">
          {t("admin.publish.githubTitle")}
        </h3>
        <p className="admin-section__subtitle">
          {t("admin.publish.githubSubtitle")}
        </p>

        <form
          className="admin-form-grid"
          onSubmit={(event) => {
            void handlePublishGitHub(event);
          }}
        >
          <div className="admin-form-grid admin-form-grid--two">
            <div className="admin-field">
              <label htmlFor="gh-owner" className="admin-field__label">
                {t("admin.publish.owner")}
              </label>
              <input
                id="gh-owner"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={githubConfig.owner}
                onChange={(event) => {
                  const value = event.target.value;
                  setGitHubConfig((prev) => ({ ...prev, owner: value }));
                }}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="gh-repo" className="admin-field__label">
                {t("admin.publish.repo")}
              </label>
              <input
                id="gh-repo"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={githubConfig.repo}
                onChange={(event) => {
                  const value = event.target.value;
                  setGitHubConfig((prev) => ({ ...prev, repo: value }));
                }}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="gh-branch" className="admin-field__label">
                {t("admin.publish.branch")}
              </label>
              <input
                id="gh-branch"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={githubConfig.branch}
                onChange={(event) => {
                  const value = event.target.value;
                  setGitHubConfig((prev) => ({ ...prev, branch: value }));
                }}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="gh-path" className="admin-field__label">
                {t("admin.publish.filePath")}
              </label>
              <input
                id="gh-path"
                type="text"
                className="admin-input admin-input--mono ltr-value"
                value={githubConfig.path}
                onChange={(event) => {
                  const value = event.target.value;
                  setGitHubConfig((prev) => ({ ...prev, path: value }));
                }}
              />
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="gh-token" className="admin-field__label">
              {t("admin.publish.token")}
            </label>
            <input
              id="gh-token"
              type="password"
              autoComplete="off"
              className="admin-input admin-input--mono ltr-value"
              value={githubConfig.token}
              onChange={(event) => {
                const value = event.target.value;
                setGitHubConfig((prev) => ({ ...prev, token: value }));
              }}
            />
            <span className="admin-field__hint">
              {t("admin.publish.tokenHint")}
            </span>
          </div>

          <div className="admin-inline-actions">
            <button
              type="submit"
              className="admin-btn admin-btn--primary"
              disabled={isPublishing}
            >
              <SendIcon size={16} />
              <span>
                {isPublishing
                  ? t("admin.publish.publishing")
                  : t("admin.publish.publishButton")}
              </span>
            </button>

            <button
              type="button"
              className="admin-btn admin-btn--secondary"
              disabled={isPublishing}
              onClick={handleSaveGitHubConfig}
            >
              <KeyIcon size={16} />
              <span>{t("admin.publish.saveConfig")}</span>
            </button>

            <button
              type="button"
              className="admin-btn admin-btn--danger"
              disabled={isPublishing}
              onClick={() => {
                setConfirmingClearGithub((current) => !current);
              }}
            >
              <TrashIcon size={16} />
              <span>{t("admin.publish.clearConfig")}</span>
            </button>
          </div>

          {confirmingClearGithub ? (
            <div className="admin-confirm-bar" role="alert">
              <p className="admin-confirm-bar__text">
                {t("admin.confirmClearGithub")}
              </p>
              <div className="admin-inline-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--primary"
                  onClick={handleClearGitHubConfig}
                >
                  {t("admin.publish.clearConfig")}
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  onClick={() => {
                    setConfirmingClearGithub(false);
                  }}
                >
                  {t("admin.catalog.cancel")}
                </button>
              </div>
            </div>
          ) : null}
        </form>

        {githubFeedback ? (
          <div>
            <StatusBanner
              tone={githubFeedback.tone}
              surface="light"
              message={githubFeedback.message}
            />
            {githubFeedback.issues && githubFeedback.issues.length > 0 ? (
              <ul className="admin-issues-list">
                {githubFeedback.issues.map((issue, idx) => (
                  <li key={`${issue}-${idx}`}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
