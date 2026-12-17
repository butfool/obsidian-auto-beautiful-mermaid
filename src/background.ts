/**
 * Backdrop painted behind a mounted block. The style lands on the container as
 * `data-bg`; a custom colour becomes `--abm-bg`. styles.css owns the paint, so
 * changing either never rebuilds a diagram.
 */
export const BACKGROUND_STYLES = ["none", "dots", "grid", "solid"] as const;

export type BackgroundStyle = (typeof BACKGROUND_STYLES)[number];

/** Settings labels, in dropdown order. */
export const BACKGROUND_LABELS: Record<BackgroundStyle, string> = {
  none: "None",
  dots: "Dots",
  grid: "Grid",
  solid: "Solid colour",
};

export const DEFAULT_BACKGROUND_STYLE: BackgroundStyle = "none";

/** Empty means "follow the theme" (`--background-secondary`). */
export const DEFAULT_BACKGROUND_COLOR = "";

/** Narrow an unknown settings value to a known style. */
export function isBackgroundStyle(value: unknown): value is BackgroundStyle {
  return typeof value === "string" && (BACKGROUND_STYLES as readonly string[]).includes(value);
}

/**
 * Normalise a user-entered colour to `#rrggbb`, or return null when it is not a
 * colour at all. `#abc` expands; surrounding whitespace is ignored. An empty
 * string is valid and means "theme default".
 */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "") return DEFAULT_BACKGROUND_COLOR;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(trimmed);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  const long = /^#[0-9a-f]{6}$/i.exec(trimmed);
  return long ? trimmed.toLowerCase() : null;
}
