/**
 * Loading a Mermaid.js build that ships outside the plugin bundle.
 *
 * Mermaid's ESM entry resolves its own chunk URLs against `import.meta.url`
 * (Mermaid 13 derives a CDN base with `new URL("./", import.meta.url)`), and a
 * `blob:` URL cannot serve as a base for relative resolution. So the source is
 * rewritten before it is imported: every relative specifier becomes absolute
 * against the configured module URL, and `import.meta.url` is replaced by that
 * URL. Importing the rewritten source from a `blob:` then keeps the execution
 * inside the plugin's existing script policy instead of adding a new origin.
 */

const VERSION_ONLY = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const REMOTE = /^https?:\/\//i;

/** jsDelivr URL of a Mermaid version's ESM entry, matching its published dist. */
export function mermaidCdnUrl(version: string): string {
  return `https://cdn.jsdelivr.net/npm/mermaid@${version.replace(/^v/, "")}/dist/mermaid.esm.min.mjs`;
}

/**
 * Resolve the settings value into a module URL.
 *
 * A bare version (`13.0.0`, `v13.0.0`) expands to jsDelivr; any other
 * non-empty value is used verbatim after trimming. Empty input yields "".
 */
export function resolveMermaidModuleUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return "";
  return VERSION_ONLY.test(trimmed) ? mermaidCdnUrl(trimmed) : trimmed;
}

/** Whether a resolved URL can be fetched and imported (http/https only). */
export function isRemoteMermaidUrl(moduleUrl: string): boolean {
  return REMOTE.test(moduleUrl);
}

/**
 * Inline validation for the settings field. Returns an error message for input
 * that cannot be imported (local paths are not supported: the module's sibling
 * chunks must be reachable through the same absolute base), or nothing when the
 * value is acceptable.
 */
export function validateMermaidModuleInput(value: string): string | void {
  const trimmed = value.trim();
  if (trimmed === "" || VERSION_ONLY.test(trimmed)) return;
  if (!REMOTE.test(trimmed)) {
    return "Use a version such as 13.0.0, or an http(s) URL of mermaid.esm.min.mjs.";
  }
  try {
    new URL(trimmed);
  } catch {
    return "That is not a valid URL.";
  }
}

/**
 * Rewrite a Mermaid ESM entry so it can run from a `blob:` URL:
 *
 * - `from "./x"` / `export … from "./x"` / `import("./x")` become absolute URLs
 *   against `moduleUrl`, so sibling chunks load from the configured location.
 * - `import.meta.url` becomes the module URL literal, which is what Mermaid 13
 *   uses to derive the base of its lazily imported diagram chunks.
 *
 * Already-absolute specifiers and computed ones (`import(u("chunks/x.mjs"))`)
 * are left untouched.
 */
export function rewriteMermaidModuleSource(source: string, moduleUrl: string): string {
  const absolute = (specifier: string): string => {
    try {
      return new URL(specifier, moduleUrl).href;
    } catch {
      return specifier;
    }
  };

  return source
    .replace(
      /(\bfrom\s*)(["'])(\.{1,2}\/[^"']*)\2/g,
      (_match, keyword: string, quote: string, specifier: string) =>
        `${keyword}${quote}${absolute(specifier)}${quote}`,
    )
    .replace(
      /(\bimport\s*\(\s*)(["'])(\.{1,2}\/[^"']*)\2(\s*\))/g,
      (_match, call: string, quote: string, specifier: string, close: string) =>
        `${call}${quote}${absolute(specifier)}${quote}${close}`,
    )
    .replace(/\bimport\.meta\.url\b/g, () => JSON.stringify(moduleUrl));
}

/**
 * jsDelivr URL of the optional grid layout plugin.
 *
 * `layout: grid` (Mermaid 12.4+, where explicit `row`/`column` cells replace
 * layout-driven placement) needs `@mermaid-js/layout-grid` registered; Mermaid
 * ships it as a separate package from v13 on, and without it a grid diagram
 * silently falls back to the built-in layout with a `GRID_NOT_INSTALLED`
 * warning. Self-hosted builds and pre-13 versions get no plugin URL.
 */
export function gridPluginUrl(moduleUrl: string): string | null {
  const version = /mermaid@([^/]+)\//.exec(moduleUrl)?.[1];
  if (!version) return null;
  if (Number.parseInt(version, 10) < 13) return null;
  return `https://cdn.jsdelivr.net/npm/@mermaid-js/layout-grid@${version}/+esm`;
}

/** Short renderer label: the pinned version when known, else the source host. */
export function describeMermaidModule(moduleUrl: string): string {
  if (moduleUrl === "") return "";
  const version = /mermaid@([^/]+)\//.exec(moduleUrl)?.[1];
  if (version) return version;
  try {
    return new URL(moduleUrl).host;
  } catch {
    return "custom";
  }
}

/** The subset of a Mermaid module this plugin drives. */
export interface CustomMermaid {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<string | { svg?: string }>;
  /** Mermaid 13+ plugin registry, used to add the grid layout. */
  registerPlugins?(plugins: unknown[]): unknown;
}

/** Import one remote ESM module; injectable so tests stay offline. */
export type ModuleImporter = (url: string) => Promise<{ default?: unknown }>;

/**
 * Register the grid layout on a Mermaid 13+ engine when the pinned version has
 * one. Anything missing — no package for this version, blocked network, a
 * plugin built against another Mermaid — is dropped: the diagram then renders
 * with Mermaid's built-in layout instead of failing.
 */
async function registerGridLayouts(
  engine: CustomMermaid,
  moduleUrl: string,
  importModule: ModuleImporter,
): Promise<void> {
  const pluginUrl = gridPluginUrl(moduleUrl);
  if (!pluginUrl || typeof engine.registerPlugins !== "function") return;
  try {
    const grid = (await importModule(pluginUrl)).default;
    if (Array.isArray(grid) && grid.length > 0) await engine.registerPlugins(grid);
  } catch {
    // Optional layout: rendering still works without it.
  }
}

/**
 * Fetch, rewrite and import a Mermaid ESM entry. `fetchText` is injected so the
 * plugin can use Obsidian's CORS-free `requestUrl` and tests can stay offline.
 */
export async function importMermaidModule(
  moduleUrl: string,
  fetchText: (url: string) => Promise<string>,
  // eslint-disable-next-line no-unsanitized/method -- the caller's URL is the configured, validated mermaid entry and this module's own plugin URL
  importModule: ModuleImporter = (url) => import(/* @vite-ignore */ url),
): Promise<CustomMermaid> {
  if (!REMOTE.test(moduleUrl)) throw new Error(`Not an http(s) URL: ${moduleUrl}`);
  const source = rewriteMermaidModuleSource(await fetchText(moduleUrl), moduleUrl);
  const blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    const module = await importModule(blobUrl);
    const engine = (module.default ?? module) as Partial<CustomMermaid>;
    if (typeof engine.render !== "function" || typeof engine.initialize !== "function") {
      throw new Error("The module does not expose a Mermaid engine (render/initialize)");
    }
    await registerGridLayouts(engine as CustomMermaid, moduleUrl, importModule);
    return engine as CustomMermaid;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
