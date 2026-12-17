import { describe, expect, it } from "vitest";

import {
  attachDragScroll,
  cycleZoom,
  isInlineZoom,
  INLINE_ZOOM_LABELS,
  INLINE_ZOOMS,
} from "./inline-zoom";

describe("inline zoom", () => {
  it("cycles fit → contain → fit", () => {
    expect(cycleZoom("fit")).toBe("contain");
    expect(cycleZoom("contain")).toBe("fit");
  });

  it("accepts only known modes", () => {
    for (const mode of INLINE_ZOOMS) expect(isInlineZoom(mode)).toBe(true);
    expect(isInlineZoom("basis")).toBe(false);
    expect(isInlineZoom(undefined)).toBe(false);
  });

  it("labels every mode", () => {
    for (const mode of INLINE_ZOOMS) expect(INLINE_ZOOM_LABELS[mode]).toBeTruthy();
  });
});

/** jsdom has no layout, so the scroll geometry is stubbed onto the element. */
function slot(overflows: boolean): HTMLElement {
  const el = document.createElement("div");
  const define = (name: string, value: number): void => {
    Object.defineProperty(el, name, { value, configurable: true });
  };
  define("clientWidth", 200);
  define("clientHeight", 200);
  define("scrollWidth", overflows ? 600 : 200);
  define("scrollHeight", overflows ? 600 : 200);
  el.setPointerCapture = () => {};
  el.releasePointerCapture = () => {};
  el.hasPointerCapture = () => false;
  return el;
}

function pointer(type: string, x: number, y: number, target: EventTarget = document.body): void {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

describe("attachDragScroll", () => {
  it("pans the slot by the pointer delta", () => {
    const el = slot(true);
    const sync = attachDragScroll(el);
    sync();
    expect(el.classList.contains("is-scrollable")).toBe(true);

    pointer("pointerdown", 100, 150, el);
    pointer("pointermove", 60, 90, el);

    expect(el.scrollLeft).toBe(40);
    expect(el.scrollTop).toBe(60);
    expect(el.classList.contains("is-panning")).toBe(true);

    pointer("pointerup", 60, 90, el);
    expect(el.classList.contains("is-panning")).toBe(false);
  });

  it("clamps at the edges and re-anchors so reversing responds at once", () => {
    const el = slot(true);
    attachDragScroll(el);

    pointer("pointerdown", 100, 150, el);
    pointer("pointermove", 100, -1000, el); // far past the bottom edge
    expect(el.scrollTop).toBe(400);

    pointer("pointermove", 100, -990, el); // 10px back from the clamp responds at once
    expect(el.scrollTop).toBe(390);
  });

  it("ignores a drag that starts on a link", () => {
    const el = slot(true);
    attachDragScroll(el);
    const link = document.createElement("a");
    el.appendChild(link);

    pointer("pointerdown", 100, 150, link);
    pointer("pointermove", 60, 90, el);

    expect(el.scrollTop).toBe(0);
    expect(el.classList.contains("is-panning")).toBe(false);
  });

  it("does not claim a drag when nothing overflows", () => {
    const el = slot(false);
    const sync = attachDragScroll(el);
    sync();
    expect(el.classList.contains("is-scrollable")).toBe(false);

    pointer("pointerdown", 100, 150, el);
    pointer("pointermove", 60, 90, el);

    expect(el.scrollTop).toBe(0);
    expect(el.classList.contains("is-panning")).toBe(false);
  });
});
