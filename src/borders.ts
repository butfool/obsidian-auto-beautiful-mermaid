/**
 * Border treatments a mounted block can wear. The chosen value lands on the
 * block as `data-border`; styles.css owns the strokes and padding, so switching
 * the style never rebuilds a diagram.
 *
 * Borders only ever draw strokes — fills belong to the background setting, so
 * the two choices stay independent.
 */
export const BORDER_STYLES = ["none", "hairline", "dashed", "double", "accent", "glow"] as const;

export type BorderStyle = (typeof BORDER_STYLES)[number];

/** Settings labels, in the order the dropdown lists them. */
export const BORDER_LABELS: Record<BorderStyle, string> = {
  none: "None",
  hairline: "Hairline",
  dashed: "Dashed",
  double: "Double",
  accent: "Accent bar",
  glow: "Glow",
};

export const DEFAULT_BORDER_STYLE: BorderStyle = "none";

/** Empty means "the style's own theme colour": accent for accent/glow, border otherwise. */
export const DEFAULT_BORDER_COLOR = "";

/** Narrow an unknown settings value to a known style. */
export function isBorderStyle(value: unknown): value is BorderStyle {
  return typeof value === "string" && (BORDER_STYLES as readonly string[]).includes(value);
}
