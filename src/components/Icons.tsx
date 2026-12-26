import type { ReactElement, ReactNode, SVGProps } from "react";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: number | undefined;
  title?: string | undefined;
}

interface BaseIconProps extends IconProps {
  directional?: boolean | undefined;
  children: ReactNode;
}

function joinClassNames(
  base: string | undefined,
  extra: string | undefined
): string | undefined {
  if (base && extra) {
    return `${base} ${extra}`;
  }
  return base ?? extra;
}

function BaseIcon({
  size = 18,
  title,
  directional = false,
  className,
  children,
  ...rest
}: BaseIconProps): ReactElement {
  const mergedClassName = joinClassNames(
    directional ? "icon-directional" : undefined,
    className
  );
  const hasTitle = Boolean(title);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="square"
      strokeLinejoin="miter"
      focusable="false"
      aria-hidden={hasTitle ? undefined : true}
      role={hasTitle ? "img" : undefined}
      {...(mergedClassName ? { className: mergedClassName } : {})}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function CheckIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 12.5L9.5 17.5L19.5 6.5" />
    </BaseIcon>
  );
}

export function CopyIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="9" y="9" width="11" height="11" />
      <path d="M5 15H4V4H15V5" />
    </BaseIcon>
  );
}

export function UploadIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 15.5V4" />
      <path d="M7 9L12 4L17 9" />
      <path d="M4 16V20H20V16" />
    </BaseIcon>
  );
}

export function AlertTriangleIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 3L21.5 20H2.5L12 3Z" />
      <path d="M12 9.5V13.5" />
      <path d="M12 16.75V17" />
    </BaseIcon>
  );
}

export function SendIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon directional {...props}>
      <path d="M21 4L3 11L10 13.5L12.5 20.5L21 4Z" />
      <path d="M10 13.5L21 4" />
    </BaseIcon>
  );
}

export function ArrowLeftIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon directional {...props}>
      <path d="M19 12H5" />
      <path d="M11 6L5 12L11 18" />
    </BaseIcon>
  );
}

export function PlusIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 4V20" />
      <path d="M4 12H20" />
    </BaseIcon>
  );
}

export function TrashIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M4 6H20" />
      <path d="M9 6V3.5H15V6" />
      <path d="M6 6L7 20.5H17L18 6" />
      <path d="M10 10.5V16.5" />
      <path d="M14 10.5V16.5" />
    </BaseIcon>
  );
}

export function DownloadIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 4V15.5" />
      <path d="M7 10.5L12 15.5L17 10.5" />
      <path d="M4 16V20H20V16" />
    </BaseIcon>
  );
}

export function ShieldBanIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 3L4.5 6V12C4.5 16.5 7.7 19.8 12 21.5C16.3 19.8 19.5 16.5 19.5 12V6L12 3Z" />
      <path d="M7.5 7.5L16.5 16.5" />
    </BaseIcon>
  );
}

export function SettingsIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M21.1 10.5L21.1 13.5L18.5 13.6L17.7 15.5L19.5 17.4L17.4 19.5L15.5 17.7L13.6 18.5L13.5 21.1L10.5 21.1L10.4 18.5L8.5 17.7L6.6 19.5L4.5 17.4L6.3 15.5L5.5 13.6L2.9 13.5L2.9 10.5L5.5 10.4L6.3 8.5L4.5 6.6L6.6 4.5L8.5 6.3L10.4 5.5L10.5 2.9L13.5 2.9L13.6 5.5L15.5 6.3L17.4 4.5L19.5 6.6L17.7 8.5L18.5 10.4Z" />
      <circle cx="12" cy="12" r="3" />
    </BaseIcon>
  );
}

export function ExternalLinkIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon directional {...props}>
      <path d="M14 4H20V10" />
      <path d="M20 4L10.5 13.5" />
      <path d="M18 14V20H4V6H10" />
    </BaseIcon>
  );
}

export function KeyIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="3" y="8" width="7.5" height="7.5" />
      <path d="M10.5 11.75H21V15.5" />
      <path d="M17 11.75V14.75" />
    </BaseIcon>
  );
}

export function ImageIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M3 16.5L8.5 11L13.5 15.5L16.5 12.5L21 17" />
      <rect x="15" y="7.5" width="2" height="2" />
    </BaseIcon>
  );
}

export function CloseIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M5 5L19 19" />
      <path d="M19 5L5 19" />
    </BaseIcon>
  );
}

export function RefreshIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M19.75 12A7.75 7.75 0 1 1 17.3 6.35" />
      <path d="M19.5 3.5V7.5H15.5" />
    </BaseIcon>
  );
}

export function LayersIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 3L21 7.5L12 12L3 7.5L12 3Z" />
      <path d="M3 12L12 16.5L21 12" />
      <path d="M3 16.5L12 21L21 16.5" />
    </BaseIcon>
  );
}

export function CreditCardIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="5" width="19" height="14" />
      <path d="M2.5 9.5H21.5" />
      <path d="M6 14.5H10.5" />
    </BaseIcon>
  );
}

export function PhoneIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M5 4H9L10.5 8.5L8 10.5C9.3 13.1 10.9 14.7 13.5 16L15.5 13.5L20 15V19C20 19.6 19.6 20 19 20C10.7 20 4 13.3 4 5C4 4.4 4.4 4 5 4Z" />
    </BaseIcon>
  );
}

export function UserIdIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="4.5" width="19" height="15" />
      <rect x="6" y="8" width="4" height="4" />
      <path d="M5.5 16C6 14.2 7 13.5 8 13.5C9 13.5 10 14.2 10.5 16" />
      <path d="M13.5 9.5H18.5" />
      <path d="M13.5 13.5H17.5" />
    </BaseIcon>
  );
}

export function MailIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="3" y="5" width="18" height="14" />
      <path d="M3 6L12 13L21 6" />
    </BaseIcon>
  );
}

export function SmartphoneIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="6" y="2.5" width="12" height="19" />
      <path d="M6 5.5H18" />
      <path d="M10.5 18H13.5" />
    </BaseIcon>
  );
}

export function InfoIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" />
      <path d="M12 11V16.5" />
      <path d="M12 7.5V7.75" />
    </BaseIcon>
  );
}

export function SearchIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5L21 21" />
    </BaseIcon>
  );
}

export function ZapIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M13 2.5L4.5 13.5H11L9.5 21.5L19 10H12.5L13 2.5Z" />
    </BaseIcon>
  );
}

export function ShieldCheckIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M12 3L4.5 6V12C4.5 16.5 7.7 19.8 12 21.5C16.3 19.8 19.5 16.5 19.5 12V6L12 3Z" />
      <path d="M8.5 12L11 14.5L15.5 9.5" />
    </BaseIcon>
  );
}

export function MessageIcon(props: IconProps): ReactElement {
  return (
    <BaseIcon {...props}>
      <path d="M21 12C21 16.4 17 20 12 20C10.7 20 9.5 19.8 8.4 19.3L3.5 20.5L4.8 15.9C3.7 14.8 3 13.5 3 12C3 7.6 7 4 12 4C17 4 21 7.6 21 12Z" />
    </BaseIcon>
  );
}
