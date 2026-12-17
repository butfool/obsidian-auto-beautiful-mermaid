import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  BACKGROUND_LABELS,
  BACKGROUND_STYLES,
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_BACKGROUND_STYLE,
  isBackgroundStyle,
  normalizeHexColor,
  type BackgroundStyle,
} from "./background";
import { mountMermaidBlock } from "./main";

describe("background styles", () => {
  it("labels every style", () => {
    for (const style of BACKGROUND_STYLES) expect(BACKGROUND_LABELS[style]).toBeTruthy();
  });

  it("accepts only known styles", () => {
    for (const style of BACKGROUND_STYLES) expect(isBackgroundStyle(style)).toBe(true);
    for (const value of [undefined, null, "", "pattern", "DOTS", 1]) {
      expect(isBackgroundStyle(value)).toBe(false);
    }
  });

  it("defaults to none", () => {
    expect(DEFAULT_BACKGROUND_STYLE).toBe("none");
  });
});

describe("normalizeHexColor", () => {
  it("keeps a six-digit colour and lowercases it", () => {
    expect(normalizeHexColor("#A1B2C3")).toBe("#a1b2c3");
    expect(normalizeHexColor("  #0f0f0f ")).toBe("#0f0f0f");
  });

  it("expands the short form", () => {
    expect(normalizeHexColor("#abc")).toBe("#aabbcc");
  });

  it("treats empty as theme default", () => {
    expect(normalizeHexColor("")).toBe(DEFAULT_BACKGROUND_COLOR);
    expect(normalizeHexColor("   ")).toBe(DEFAULT_BACKGROUND_COLOR);
  });

  it("rejects anything that is not a colour", () => {
    for (const value of ["red", "#12345", "#gggggg", "rgb(0,0,0)", 42, null, undefined]) {
      expect(normalizeHexColor(value)).toBeNull();
    }
  });
});

/** A style with no CSS rule paints nothing, so the two lists must stay in sync. */
describe("styles.css paints every backdrop", () => {
  // Vitest runs with the repository root as cwd.
  const css = readFileSync("styles.css", "utf8");

  it("has a rule per style", () => {
    const painted = BACKGROUND_STYLES.filter(
      (style: BackgroundStyle) => style !== DEFAULT_BACKGROUND_STYLE,
    );
    const missing = painted.filter((style) => !css.includes(`.abm-block[data-bg="${style}"]`));
    expect(missing).toEqual([]);
  });

  it("falls back to the theme colour when no custom colour is set", () => {
    expect(css).toContain("var(--abm-bg, var(--background-secondary))");
  });
});

describe("mountMermaidBlock backdrops", () => {
  const mount = (background?: { style: BackgroundStyle; color: string }): HTMLElement => {
    const host = document.createElement("div");
    const { container } = mountMermaidBlock({
      host,
      source: "graph TD\n A --> B",
      modes: ["source"],
      getMode: () => "source",
      setMode: () => {},
      renderers: {},
      ...(background ? { background } : {}),
    });
    return container;
  };

  it("carries the configured style", () => {
    expect(mount({ style: "grid", color: "" }).dataset.bg).toBe("grid");
  });

  it("stores a picked colour as a custom property", () => {
    const el = mount({ style: "solid", color: "#1a2b3c" });
    expect(el.style.getPropertyValue("--abm-bg")).toBe("#1a2b3c");
  });

  it("leaves the property unset when the colour follows the theme", () => {
    const el = mount({ style: "solid", color: "" });
    expect(el.style.getPropertyValue("--abm-bg")).toBe("");
  });

  it("falls back to none", () => {
    expect(mount().dataset.bg).toBe(DEFAULT_BACKGROUND_STYLE);
  });
});
