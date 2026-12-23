import type { ReactElement } from "react";
import { AlertTriangleIcon, CheckIcon, InfoIcon } from "./Icons";

export type StatusBannerTone = "error" | "success" | "info" | "warning";
export type StatusBannerSurface = "light" | "dark";

export interface StatusBannerAction {
  label: string;
  onClick: () => void;
}

export interface StatusBannerProps {
  tone: StatusBannerTone;
  surface: StatusBannerSurface;
  message: string;
  action?: StatusBannerAction | undefined;
  className?: string | undefined;
  id?: string | undefined;
}

function renderToneIcon(tone: StatusBannerTone): ReactElement {
  if (tone === "success") {
    return <CheckIcon size={18} className="status-banner__icon" />;
  }
  if (tone === "info") {
    return <InfoIcon size={18} className="status-banner__icon" />;
  }
  return <AlertTriangleIcon size={18} className="status-banner__icon" />;
}

export function StatusBanner({
  tone,
  surface,
  message,
  action,
  className,
  id,
}: StatusBannerProps): ReactElement {
  const role = tone === "error" ? "alert" : "status";
  const ariaLive = tone === "error" ? "assertive" : "polite";
  const classes = [
    "status-banner",
    `status-banner--${surface}`,
    `status-banner--${tone}`,
    className,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ");

  return (
    <div
      {...(id ? { id } : {})}
      className={classes}
      role={role}
      aria-live={ariaLive}
    >
      <div className="status-banner__content">
        {renderToneIcon(tone)}
        <p className="status-banner__message">{message}</p>
      </div>
      {action ? (
        <button
          type="button"
          className="status-banner__action"
          onClick={action.onClick}
        >
          <span className="status-banner__action-label">{action.label}</span>
        </button>
      ) : null}
    </div>
  );
}
