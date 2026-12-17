/**
 * Inline (in-note) diagram sizing: how an oversized diagram is scaled and how
 * the clipped view is scrolled.
 *
 * The modes map to CSS in styles.css, driven by `data-zoom` on `.abm-block` and
 * the `--abm-max-h` custom property:
 * - `fit`     — width fills the note, height follows the aspect ratio (default).
 * - `contain` — scaled down so the whole diagram fits inside the height cap;
 *               never scaled up.
 */

export type InlineZoom = "fit" | "contain";

/** Cycle order of the toolbar button. */
export const INLINE_ZOOMS: readonly InlineZoom[] = ["fit", "contain"];

export const INLINE_ZOOM_LABELS: Record<InlineZoom, string> = {
  fit: "Fit width",
  contain: "Contain",
};

export function isInlineZoom(value: unknown): value is InlineZoom {
  return typeof value === "string" && (INLINE_ZOOMS as readonly string[]).includes(value);
}

/** Next zoom mode for the toolbar button: Fit → Contain → Fit. */
export function cycleZoom(current: InlineZoom): InlineZoom {
  const index = INLINE_ZOOMS.indexOf(current);
  return INLINE_ZOOMS[(index + 1) % INLINE_ZOOMS.length];
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/**
 * Let the pointer drag the overflowed content of `el` (a view slot).
 *
 * Only engages when the slot actually scrolls, and never for events that start
 * on a link or button inside the diagram, so `click` targets stay clickable.
 * Pointer capture keeps a drag working when the cursor leaves the slot.
 *
 * Returns a function that re-checks whether the slot overflows and toggles the
 * `is-scrollable` class (CSS shows the grab cursor from it). Call it after a
 * render settles: the slot has no content at attach time.
 */
export function attachDragScroll(el: HTMLElement): () => void {
  let drag: { x: number; y: number; left: number; top: number; id: number } | null = null;

  const syncScrollable = (): void => {
    el.classList.toggle(
      "is-scrollable",
      el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
    );
  };

  el.addEventListener("pointerenter", syncScrollable);

  el.addEventListener("pointerdown", (event) => {
    syncScrollable();
    if (event.button !== 0 || drag) return;
    if (event.target instanceof Element && event.target.closest("a, button")) return;
    if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) return;
    drag = {
      x: event.clientX,
      y: event.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
      id: event.pointerId,
    };
    el.setPointerCapture(event.pointerId);
    el.classList.add("is-panning");
    event.preventDefault();
  });

  el.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const x = drag.left - (event.clientX - drag.x);
    const y = drag.top - (event.clientY - drag.y);
    const maxX = el.scrollWidth - el.clientWidth;
    const maxY = el.scrollHeight - el.clientHeight;
    el.scrollLeft = clamp(x, 0, maxX);
    el.scrollTop = clamp(y, 0, maxY);
    // Re-anchor when the browser clamped the scroll, so reversing the pointer
    // after hitting an edge responds immediately instead of jumping.
    if (el.scrollLeft !== x) drag.left = el.scrollLeft + (event.clientX - drag.x);
    if (el.scrollTop !== y) drag.top = el.scrollTop + (event.clientY - drag.y);
    event.preventDefault();
  });

  const end = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    el.classList.remove("is-panning");
    if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);

  return syncScrollable;
}
