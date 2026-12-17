/**
 * Clipboard helpers behind the toolbar's copy buttons.
 *
 * Every function is capability-detected: Electron's clipboard is not always
 * reachable (jsdom, older hosts, a denied permission), and a failed copy must
 * surface as a button state rather than an exception in the render path.
 */

/** The SVG currently on screen: the active slot first, then any rendered slot. */
export function visibleSvg(container: HTMLElement): SVGSVGElement | null {
  const mode = container.dataset.mode;
  if (mode && mode !== "source" && mode !== "all") {
    const active = container.querySelector<SVGSVGElement>(`.abm-view-${mode} svg`);
    if (active) return active;
  }
  return container.querySelector<SVGSVGElement>(".abm-view:not(.abm-view-source) svg");
}

/** Serialise an SVG for the clipboard or a file, keeping the namespace intact. */
export function serializeSvg(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  if (!copy.getAttribute("xmlns")) copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  return new XMLSerializer().serializeToString(copy);
}

export async function copySource(source: string): Promise<void> {
  await writeText(source);
}

/**
 * Copy the diagram as an SVG image, so it pastes into Word, Notion or Figma as
 * a vector. Falls back to plain text of the markup when image clipboard items
 * are unavailable.
 */
export async function copySvg(svg: SVGSVGElement): Promise<void> {
  const markup = serializeSvg(svg);
  const clipboard = navigator.clipboard;
  if (clipboard?.write && typeof ClipboardItem !== "undefined") {
    try {
      const blob = new Blob([markup], { type: "image/svg+xml" });
      await clipboard.write([
        new ClipboardItem({ "image/svg+xml": blob, "text/plain": new Blob([markup], { type: "text/plain" }) }),
      ]);
      return;
    } catch {
      // Fall through: some platforms accept text but not image/svg+xml.
    }
  }
  await writeText(markup);
}

/** Copy the diagram rasterised at `scale`× its on-screen size. */
export async function copyPng(svg: SVGSVGElement, scale = 2): Promise<void> {
  const blob = await svgToPngBlob(svg, scale);
  const clipboard = navigator.clipboard;
  if (!clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Image clipboard is unavailable");
  }
  await clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

/**
 * Canvas geometry for a PNG export.
 *
 * A fitted diagram is drawn narrower than the SVG's own coordinate space, so
 * measuring the displayed box alone would export a blurry picture: take the
 * larger of the displayed size and the intrinsic size, then apply `scale`.
 * `scale` shrinks when the result would exceed the canvas limit.
 */
export function pngSize(
  svg: SVGSVGElement,
  scale = 2,
): { width: number; height: number; scale: number } {
  const box = svg.getBoundingClientRect();
  const intrinsic = intrinsicSize(svg);
  const width = Math.max(1, Math.round(Math.max(box.width, intrinsic.width)));
  const height = Math.max(1, Math.round(Math.max(box.height, intrinsic.height)));
  const limit = MAX_CANVAS_SIDE / Math.max(width, height);
  const applied = Math.min(scale, limit);
  return { width, height, scale: applied < 1 ? 1 : applied };
}

/** Chrome refuses canvases wider or taller than this. */
const MAX_CANVAS_SIDE = 8192;

/**
 * Size the SVG declares for itself, in CSS pixels. `viewBox` is read from the
 * attribute rather than `baseVal` so the helper also works where the SVG API is
 * missing.
 */
function intrinsicSize(svg: SVGSVGElement): { width: number; height: number } {
  const viewBox = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (viewBox?.length === 4 && viewBox.every(Number.isFinite)) {
    return { width: Math.abs(viewBox[2]) || 0, height: Math.abs(viewBox[3]) || 0 };
  }
  return {
    width: Number.parseFloat(svg.getAttribute("width") ?? "") || 0,
    height: Number.parseFloat(svg.getAttribute("height") ?? "") || 0,
  };
}

/**
 * Rasterise an SVG through a canvas. Rendering through an `<img>` keeps the
 * markup inert, so nothing in a diagram can run while it is being converted.
 */
export async function svgToPngBlob(svg: SVGSVGElement, scale = 2): Promise<Blob> {
  const size = pngSize(svg, scale);
  const source = serializeSvg(svg)
    .replace(/<svg\b([^>]*?)\swidth="[^"]*"/, "<svg$1")
    .replace(/<svg\b([^>]*?)\sheight="[^"]*"/, "<svg$1")
    .replace(/<svg\b/, `<svg width="${size.width}" height="${size.height}"`);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  const image = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(size.width * size.scale);
  canvas.height = Math.round(size.height * size.scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not encode PNG");
  return blob;
}

/** Plain-text copy. Obsidian's Electron renderer always exposes this API. */
export async function writeText(text: string): Promise<void> {
  const clipboard = navigator.clipboard;
  if (!clipboard?.writeText) throw new Error("Clipboard is unavailable");
  await clipboard.writeText(text);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not rasterise the diagram"));
    image.src = url;
  });
}
