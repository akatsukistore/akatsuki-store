import { useState, type ReactElement, type SyntheticEvent } from "react";
import { ShieldBanIcon, TrashIcon } from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import { useI18n } from "@/i18n/I18nContext";
import { hasDuplicateBan } from "./adminHelpers";

export interface BanListEditorProps {
  bannedIdentifiers: readonly string[];
  onChange: (nextBans: string[]) => void;
}

export function BanListEditor({
  bannedIdentifiers,
  onChange,
}: BanListEditorProps): ReactElement {
  const { t } = useI18n();
  const [candidate, setCandidate] = useState<string>("");
  const [duplicateWarning, setDuplicateWarning] = useState<boolean>(false);

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = candidate.trim();
    if (trimmed.length === 0) {
      return;
    }

    if (hasDuplicateBan(bannedIdentifiers, trimmed)) {
      setDuplicateWarning(true);
      return;
    }

    setDuplicateWarning(false);
    onChange([...bannedIdentifiers, trimmed]);
    setCandidate("");
  };

  const handleRemoveBan = (index: number): void => {
    const next = bannedIdentifiers.filter((_, idx) => idx !== index);
    onChange(next);
    setDuplicateWarning(false);
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <div className="admin-panel__head-copy">
          <h2 className="admin-panel__title">{t("admin.bans.title")}</h2>
          <p className="admin-panel__subtitle">{t("admin.bans.subtitle")}</p>
        </div>
      </div>

      <form className="admin-ban-form" onSubmit={handleSubmit}>
        <label htmlFor="admin-ban-input" className="sr-only">
          {t("admin.bans.inputPlaceholder")}
        </label>
        <input
          id="admin-ban-input"
          type="text"
          className="admin-input admin-input--mono ltr-value admin-ban-form__input"
          placeholder={t("admin.bans.inputPlaceholder")}
          value={candidate}
          onChange={(event) => {
            setCandidate(event.target.value);
            if (duplicateWarning) {
              setDuplicateWarning(false);
            }
          }}
        />
        <button
          type="submit"
          className="admin-btn admin-btn--primary"
          disabled={candidate.trim().length === 0}
        >
          <ShieldBanIcon size={16} />
          <span>{t("admin.bans.addBan")}</span>
        </button>
      </form>

      {duplicateWarning ? (
        <StatusBanner
          tone="warning"
          surface="light"
          message={t("admin.bans.duplicate")}
        />
      ) : null}

      {bannedIdentifiers.length === 0 ? (
        <div className="admin-empty">
          <ShieldBanIcon size={28} />
          <p className="admin-empty__text">{t("admin.bans.empty")}</p>
        </div>
      ) : (
        <ul className="admin-ban-list">
          {bannedIdentifiers.map((identifier, index) => (
            <li key={`${identifier}-${index}`} className="admin-ban-item">
              <span className="admin-ban-item__value ltr-value tabular-nums">
                {identifier}
              </span>
              <button
                type="button"
                className="admin-btn admin-btn--danger"
                onClick={() => {
                  handleRemoveBan(index);
                }}
              >
                <TrashIcon size={16} />
                <span>{t("admin.bans.removeBan")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
