/**
 * Pure helpers to match an address against a route pattern.
 * Pattern: "/:club_id/events/:event_id"  —  Address: "/club-1/events/42".
 */

export type Params = Record<string, string>;

function splitPath(path: string): string[] {
  return path.split("/").filter(Boolean);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Returns the parameters if `pathname` matches `pattern`, otherwise null. */
export function matchPath(pattern: string, pathname: string): Params | null {
  const patternParts = splitPath(pattern);
  const pathParts = splitPath(pathname);
  if (patternParts.length !== pathParts.length) return null;

  const params: Params = {};
  for (let i = 0; i < patternParts.length; i++) {
    const expected = patternParts[i];
    const actual = pathParts[i];
    if (expected.startsWith(":")) {
      params[expected.slice(1)] = safeDecode(actual);
    } else if (expected !== actual) {
      return null;
    }
  }
  return params;
}

/** How specific a pattern is: its number of fixed (non-parameter) parts. */
export function patternSpecificity(pattern: string): number {
  return splitPath(pattern).filter((part) => !part.startsWith(":")).length;
}

/**
 * Fills a pattern with parameter values: ("/:club_id/members", { club_id: "a" }) → "/a/members".
 * Returns null if a parameter has no value (for example a Leader without department).
 */
export function buildPath(pattern: string, params: Record<string, string | null | undefined>): string | null {
  const parts: string[] = [];
  for (const part of splitPath(pattern)) {
    if (part.startsWith(":")) {
      const value = params[part.slice(1)];
      if (!value) return null;
      parts.push(encodeURIComponent(value));
    } else {
      parts.push(part);
    }
  }
  return "/" + parts.join("/");
}

/** A menu entry is current for its own address and for any address below it. */
export function isPathActive(to: string, currentPath: string): boolean {
  return currentPath === to || currentPath.startsWith(to + "/");
}
