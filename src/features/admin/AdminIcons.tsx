import type { ReactElement } from "react";
import type { IconProps } from "@/components/Icons";

export function ChevronUpIcon({
  size = 16,
  title,
  className,
  ...rest
}: IconProps): ReactElement {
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
      {...(className ? { className } : {})}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path d="M6 15L12 9L18 15" />
    </svg>
  );
}

export function ChevronDownIcon({
  size = 16,
  title,
  className,
  ...rest
}: IconProps): ReactElement {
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
      {...(className ? { className } : {})}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path d="M6 9L12 15L18 9" />
    </svg>
  );
}
