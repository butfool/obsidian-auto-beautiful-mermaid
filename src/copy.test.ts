import { describe, expect, it, vi } from "vitest";

import { copySource, copySvg, pngSize, serializeSvg, visibleSvg, writeText } from "./copy";
import { mountMermaidBlock } from "./main";

/** jsdom has no layout, so the displayed box is stubbed per test. */
function svgWith(viewBox: string | null, shown: { width: number; height: number }): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  if (viewBox) svg.setAttribute("viewBox", viewBox);
  svg.getBoundingClientRect = () =>
    ({ width: shown.width, height: shown.height, x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) });
  return svg;
}

describe("pngSize", () => {
  it("exports the intrinsic size when the diagram is fitted smaller", () => {
    const size = pngSize(svgWith("0 0 900 300", { width: 450, height: 150 }));
    expect(size).toEqual({ width: 900, height: 300, scale: 2 });
  });

  it("exports the displayed size when the diagram is drawn larger", () => {
    const size = pngSize(svgWith("0 0 300 100", { width: 600, height: 200 }));
    expect(size).toEqual({ width: 600, height: 200, scale: 2 });
  });

  it("falls back to the width/height attributes without a viewBox", () => {
    const svg = svgWith(null, { width: 0, height: 0 });
    svg.setAttribute("width", "240");
    svg.setAttribute("height", "120");
    expect(pngSize(svg)).toEqual({ width: 240, height: 120, scale: 2 });
  });

  it("keeps the canvas inside the browser limit", () => {
    const size = pngSize(svgWith("0 0 6000 6000", { width: 6000, height: 6000 }));
    expect(size.scale).toBeLessThan(2);
    expect(size.width * size.scale).toBeLessThanOrEqual(8192);
  });

  it("never rasterises below 1×", () => {
    const size = pngSize(svgWith("0 0 20000 100", { width: 20000, height: 100 }));
    expect(size.scale).toBe(1);
  });
});

/** jsdom ships no clipboard; install one and hand back the write log. */
function stubClipboard(): string[] {
  const written: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        written.push(text);
      },
    },
  });
  return written;
}

describe("clipboard helpers", () => {
  it("writes plain text", async () => {
    const written = stubClipboard();
    await writeText("hello");
    expect(written).toEqual(["hello"]);
  });

  it("copies the fence source", async () => {
    const written = stubClipboard();
    await copySource("graph TD\n A --> B");
    expect(written).toEqual(["graph TD\n A --> B"]);
  });

  it("falls back to SVG markup when image clipboard items are missing", async () => {
    const written = stubClipboard();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.innerHTML = "<rect width='10' height='10'/>";

    await copySvg(svg);

    expect(written).toHaveLength(1);
    expect(written[0]).toContain("<svg");
    expect(written[0]).toContain("<rect");
  });

  it("rejects when no clipboard exists", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    await expect(writeText("x")).rejects.toThrow(/Clipboard/);
  });
});

describe("serializeSvg", () => {
  it("keeps the namespace so the markup stands alone", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const markup = serializeSvg(svg);
    expect(markup).toContain('xmlns="http://www.w3.org/2000/svg"');
  });
});

describe("visibleSvg", () => {
  const block = (mode: string): HTMLElement => {
    const el = document.createElement("div");
    el.dataset.mode = mode;
    el.innerHTML =
      '<div class="abm-view abm-view-beautiful"><svg id="b"></svg></div>' +
      '<div class="abm-view abm-view-system"><svg id="s"></svg></div>' +
      '<div class="abm-view abm-view-source"></div>';
    return el;
  };

  it("reads the active view", () => {
    expect(visibleSvg(block("system"))?.id).toBe("s");
  });

  it("falls back to any rendered view", () => {
    expect(visibleSvg(block("source"))?.id).toBe("b");
  });

  it("returns null when nothing is rendered", () => {
    const el = document.createElement("div");
    el.dataset.mode = "source";
    el.innerHTML = '<div class="abm-view abm-view-source"><pre></pre></div>';
    expect(visibleSvg(el)).toBeNull();
  });
});

describe("copy buttons", () => {
  const mount = (copy?: boolean): HTMLElement => {
    const host = document.createElement("div");
    const { container } = mountMermaidBlock({
      host,
      source: "graph TD\n A --> B",
      modes: ["source"],
      getMode: () => "source",
      setMode: () => {},
      renderers: {},
      ...(copy === undefined ? {} : { copy }),
    });
    return container;
  };

  it("offers source, SVG and PNG", () => {
    const labels = Array.from(mount().querySelectorAll(".abm-toolbar-copy")).map((button) =>
      button.getAttribute("aria-label"),
    );
    expect(labels).toEqual(["Copy source", "Copy as SVG", "Copy as PNG"]);
  });

  it("can be turned off", () => {
    expect(mount(false).querySelectorAll(".abm-toolbar-copy")).toHaveLength(0);
  });

  it("copies the fence and confirms on the button", async () => {
    const written = stubClipboard();
    const button = mount().querySelector<HTMLButtonElement>(".abm-toolbar-copy");

    button?.click();
    await vi.waitFor(() => expect(button?.dataset.state).toBe("done"));

    expect(written).toEqual(["graph TD\n A --> B"]);
  });

  it("marks a failed copy instead of throwing", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    const button = mount().querySelector<HTMLButtonElement>(".abm-toolbar-copy");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    button?.click();
    await vi.waitFor(() => expect(button?.dataset.state).toBe("error"));

    logged.mockRestore();
  });

  it("reports SVG copy as failed while only the source view is available", async () => {
    stubClipboard();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const buttons = mount().querySelectorAll<HTMLButtonElement>(".abm-toolbar-copy");

    buttons[1].click();
    await vi.waitFor(() => expect(buttons[1].dataset.state).toBe("error"));

    logged.mockRestore();
  });
});
