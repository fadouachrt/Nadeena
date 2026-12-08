import { getInitials } from "./initials";

export interface AvatarProps {
  /** Full name; the initials are drawn from it and it names the avatar for screen readers. */
  name: string;
  /** Diameter in px. Default: 36. */
  size?: number;
}

/** Round avatar with initials (indigo text on the light indigo tint), as in the design. */
export function Avatar({ name, size = 36 }: AvatarProps) {
  return (
    <span
      className="app-avatar"
      role="img"
      aria-label={name}
      style={{ width: size, height: size, fontSize: size <= 32 ? "0.6875rem" : "0.75rem" }}
    >
      {getInitials(name)}
    </span>
  );
}
