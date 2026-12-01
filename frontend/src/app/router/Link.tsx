import type { ComponentProps, MouseEvent } from "react";
import { useNavigate } from "./useRouter";

export interface LinkProps extends Omit<ComponentProps<"a">, "href"> {
  /** Address to go to, for example "/club-1/members". */
  to: string;
  replace?: boolean;
}

/**
 * A normal <a href> (so "open in a new tab" works) that changes page without
 * reloading on a plain click.
 */
export function Link({ to, replace, onClick, target, ...rest }: LinkProps) {
  const navigate = useNavigate();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.defaultPrevented || event.button !== 0 || modified || (target && target !== "_self")) return;
    event.preventDefault();
    navigate(to, { replace });
  }

  return <a {...rest} href={to} target={target} onClick={handleClick} />;
}
