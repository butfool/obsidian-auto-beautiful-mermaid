import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  BORDER_LABELS,
  BORDER_STYLES,
  DEFAULT_BORDER_STYLE,
  isBorderStyle,
  type BorderStyle,
} from "./borders";
import { mountMermaidBlock } from "./main";

describe("border styles", () => {
  it("labels every style", () => {
    for (const style of BORDER_STYLES) expect(BORDER_LABELS[style]).toBeTruthy();
  });

  it("accepts only known styles", () => {
    for (const style of BORDER_STYLES) expect(isBorderStyle(style)).toBe(true);
    for (const value of [undefined, null, "", "outline", "CARD", 3]) {
      expect(isBorderStyle(value)).toBe(false);
    }
  });

  it("defaults to none", () => {
    expect(DEFAULT_BORDER_STYLE).toBe("none");
    expect(isBorderStyle(DEFAULT_BORDER_STYLE)).toBe(true);
  });
});

/**
 * A style whose selector is missing renders the block unwrapped, so the CSS and
 * the option list must stay in sync — the same contract the mode slots have.
 */
describe("styles.css paints every border style", () => {
  // Vitest runs with the repository root as cwd.
  const css = readFileSync("styles.css", "utf8");

  it("has a rule per style", () => {
    const painted = BORDER_STYLES.filter((style: BorderStyle) => style !== DEFAULT_BORDER_STYLE);
    const missing = painted.filter((style) => !css.includes(`.abm-block[data-border="${style}"]`));
    expect(missing).toEqual([]);
  });

  it("leaves the default style undecorated", () => {
    expect(css).not.toContain(`[data-border="${DEFAULT_BORDER_STYLE}"] {`);
  });

  /**
   * Borders draw strokes only; a fill here would override the Background
   * setting and make one option silently change the other.
   */
  it("never paints a background", () => {
    const borderRules = css.match(/\.abm-block\[data-border="[a-z]+"\][^{]*\{[^}]*\}/g) ?? [];
    expect(borderRules.length).toBeGreaterThan(0);
    // `var(--background-modifier-border)` is a colour, not a fill: look for the
    // property, not the word.
    const painted = borderRules.filter((rule) => /[;{\s]background(-color|-image)?:/.test(rule));
    expect(painted).toEqual([]);
  });

  it("draws with the picked colour, falling back to the theme", () => {
    expect(css).toContain("var(--abm-border, var(--background-modifier-border))");
    expect(css).toContain("var(--abm-border, var(--interactive-accent))");
  });
});

describe("mountMermaidBlock borders", () => {
  const mount = (border?: { style: BorderStyle; color: string }): HTMLElement => {
    const host = document.createElement("div");
    const { container } = mountMermaidBlock({
      host,
      source: "graph TD\n A --> B",
      modes: ["source"],
      getMode: () => "source",
      setMode: () => {},
      renderers: {},
      ...(border ? { border } : {}),
    });
    return container;
  };

  it("carries the configured style on the container", () => {
    expect(mount({ style: "glow", color: "" }).dataset.border).toBe("glow");
  });

  it("stores a picked colour as a custom property", () => {
    expect(
      mount({ style: "hairline", color: "#334455" }).style.getPropertyValue("--abm-border"),
    ).toBe("#334455");
  });

  it("leaves the property unset when the colour follows the theme", () => {
    expect(mount({ style: "hairline", color: "" }).style.getPropertyValue("--abm-border")).toBe("");
  });

  it("falls back to none", () => {
    expect(mount().dataset.border).toBe(DEFAULT_BORDER_STYLE);
  });
});
