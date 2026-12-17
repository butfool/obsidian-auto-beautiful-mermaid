import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { isDiagramRenderer, type DiagramRenderer } from "./diagram-view";

/**
 * Every renderer slot lives in the markdown mount as `.abm-view-<mode>` and stays
 * hidden until `styles.css` reveals it for the container's `data-mode`. A mode
 * without that rule renders a blank block, so the two lists must stay in sync.
 */
describe("styles.css reveals every renderer slot", () => {
  // Vitest runs with the repository root as cwd.
  const css = readFileSync("styles.css", "utf8");
  const modes = ["beautiful", "pele", "system", "mermaid", "elk", "custom"] as const;

  it("covers each DiagramRenderer", () => {
    for (const mode of modes) {
      expect(isDiagramRenderer(mode)).toBe(true);
      expect(css).toContain(`.abm-view-${mode}`);
    }
  });

  it("adds a visibility rule per mode", () => {
    const missing = modes.filter(
      (mode: DiagramRenderer) => !css.includes(`[data-mode="${mode}"] .abm-view-${mode}`),
    );
    expect(missing).toEqual([]);
  });
});

/**
 * `data-zoom` has the same failure mode as `data-mode`: a mode without a rule in
 * styles.css leaves the block unscaled (see src/inline-zoom.ts).
 */
describe("styles.css implements every inline zoom mode", () => {
  const css = readFileSync("styles.css", "utf8");

  it("has a scale rule per mode", () => {
    const missing = (["fit", "contain"] as const).filter(
      (zoom) => !css.includes(`[data-zoom="${zoom}"] .abm-container svg`),
    );
    expect(missing).toEqual([]);
  });

  it("caps the view height from the block's custom property", () => {
    expect(css).toContain('[data-zoom][data-zoom-cap="1"] .abm-view:not(.abm-view-source)');
    expect(css).toContain("max-height: var(--abm-max-h)");
  });
});

/**
 * Obsidian paints a plain `<button>` with `--interactive-normal`, which turned
 * the toolbar's zoom button into a filled pill next to the flat icon buttons.
 * Every toolbar control must opt out of that default.
 */
describe("styles.css flattens every toolbar control", () => {
  const css = readFileSync("styles.css", "utf8");
  const controls = ["abm-mode-select", "abm-toolbar-open", "abm-toolbar-zoom"];

  it("resets background and border for each control", () => {
    const block =
      /\.abm-block \.abm-mode-select,\n(?:\.abm-block \.[a-z-]+,\n)*\s*\.abm-block \.abm-toolbar-[a-z]+ \{[^}]*\}/
        .exec(css)?.[0] ?? "";
    for (const control of controls) expect(block).toContain(`.abm-block .${control}`);
    expect(block).toContain("background-color: transparent");
    expect(block).toContain("border: 0");
  });
});

/**
 * The collapse toggle must survive its own rule: if the hidden state took the
 * whole corner down, nothing would be left to expand the buttons again.
 */
describe("styles.css keeps the collapse toggle", () => {
  const css = readFileSync("styles.css", "utf8");

  it("hides the panels but never the toggle chip", () => {
    const rule = /\.abm-block\[data-buttons="hidden"\][^{]*\{[^}]*\}/.exec(css)?.[0] ?? "";
    expect(rule).toContain('.abm-block[data-buttons="hidden"] .abm-toolbar,');
    expect(rule).toContain('.abm-block[data-buttons="hidden"] .abm-toolbar-secondary');
    expect(rule).not.toContain("abm-toolbar-toggle");
    expect(rule).not.toContain("abm-toolbar-top");
  });
});
