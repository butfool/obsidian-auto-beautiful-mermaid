import { afterEach, describe, expect, it, vi } from "vitest";

import { mountMermaidBlock, TOOLBAR_IDLE_MS } from "./main";

function mount(buttons?: { get: () => boolean; set: (hidden: boolean) => void }): HTMLElement {
  const host = document.createElement("div");
  const { container } = mountMermaidBlock({
    host,
    source: "graph TD\n A --> B",
    modes: ["source"],
    getMode: () => "source",
    setMode: () => {},
    renderers: {},
    ...(buttons ? { buttons } : {}),
  });
  return container;
}

describe("toolbar collapse toggle", () => {
  it("starts expanded with a label for the next action", () => {
    const toggle = mount().querySelector(".abm-toolbar-buttons");
    const block = mount();
    expect(block.dataset.buttons).toBe("shown");
    expect(toggle?.getAttribute("aria-label")).toBe("Hide toolbar buttons");
  });

  it("hides the buttons and offers to bring them back", () => {
    const calls: boolean[] = [];
    const block = mount({ get: () => false, set: (hidden) => calls.push(hidden) });
    const toggle = block.querySelector<HTMLButtonElement>(".abm-toolbar-buttons")!;

    toggle.click();

    expect(block.dataset.buttons).toBe("hidden");
    expect(toggle.getAttribute("aria-label")).toBe("Show toolbar buttons");
    expect(calls).toEqual([true]);

    toggle.click();

    expect(block.dataset.buttons).toBe("shown");
    expect(calls).toEqual([true, false]);
  });

  it("starts collapsed when the block was collapsed before", () => {
    const block = mount({ get: () => true, set: () => {} });
    expect(block.dataset.buttons).toBe("hidden");
    expect(block.querySelector(".abm-toolbar-buttons")?.getAttribute("aria-label")).toBe(
      "Show toolbar buttons",
    );
  });
});

describe("toolbar reveal", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts hidden", () => {
    expect(mount().dataset.toolbar).toBeUndefined();
  });

  it("appears while the pointer moves and stays while it keeps moving", () => {
    vi.useFakeTimers();
    const block = mount();

    block.dispatchEvent(new PointerEvent("pointermove"));
    expect(block.dataset.toolbar).toBe("shown");

    vi.advanceTimersByTime(TOOLBAR_IDLE_MS - 100);
    block.dispatchEvent(new PointerEvent("pointermove"));
    vi.advanceTimersByTime(TOOLBAR_IDLE_MS - 100);
    expect(block.dataset.toolbar).toBe("shown");
  });

  it("fades once the pointer rests", () => {
    vi.useFakeTimers();
    const block = mount();

    block.dispatchEvent(new PointerEvent("pointermove"));
    vi.advanceTimersByTime(TOOLBAR_IDLE_MS + 1);
    expect(block.dataset.toolbar).toBeUndefined();
  });

  it("hides as soon as the pointer leaves", () => {
    vi.useFakeTimers();
    const block = mount();

    block.dispatchEvent(new PointerEvent("pointermove"));
    block.dispatchEvent(new PointerEvent("pointerleave"));
    expect(block.dataset.toolbar).toBeUndefined();
  });

  it("never hides under a focused control", () => {
    vi.useFakeTimers();
    const block = mount();

    block.dispatchEvent(new PointerEvent("pointermove"));
    block.dispatchEvent(new FocusEvent("focusin"));
    vi.advanceTimersByTime(5000);
    expect(block.dataset.toolbar).toBe("shown");
  });
});
