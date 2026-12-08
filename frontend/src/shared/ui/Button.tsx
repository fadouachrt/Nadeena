import type { ComponentProps } from "react";

/** Visual style of the button. */
export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

/** Size of the button. */
export type ButtonSize = "sm" | "md" | "lg";

/**
 * Props of Button: our own props + every native <button> attribute
 * (onClick, className, aria-label, form, name, value, ref, ...).
 */
export interface ButtonProps extends ComponentProps<"button"> {
  /** Visual style. Default: "primary". */
  variant?: ButtonVariant;
  /** Size. Default: "md". */
  size?: ButtonSize;
  /** Shows a spinner and blocks clicks. The children stay visible. Default: false. */
  loading?: boolean;
  /** Makes the button as wide as its container (for example the main button of a form). Default: false. */
  fullWidth?: boolean;
}

/**
 * Small spinning indicator shown while loading.
 * It is decorative (aria-hidden): the loading state is announced
 * to assistive technologies with aria-busy on the button.
 * The animation is built into the SVG, so it needs no CSS file.
 */
function Spinner() {
  return (
    <svg
      className="ui-btn__spinner"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        strokeOpacity="0.25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 12 12"
          to="360 12 12"
          dur="0.8s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
  );
}

/**
 * Reusable button.
 *
 * Styling is done with CSS class names (the stylesheet comes later):
 *   ui-btn  ui-btn--{variant}  ui-btn--{size}  [ui-btn--block]  [ui-btn--loading]
 *
 * Example:
 *   <Button variant="danger" size="sm" onClick={handleDelete}>Delete</Button>
 *   <Button type="submit" loading={isSaving}>Save</Button>
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled = false,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    "ui-btn",
    `ui-btn--${variant}`,
    `ui-btn--${size}`,
    fullWidth ? "ui-btn--block" : "",
    loading ? "ui-btn--loading" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...rest}
      type={type}
      className={classes}
      // A disabled <button> cannot be clicked or submitted, even with the keyboard.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export default Button;