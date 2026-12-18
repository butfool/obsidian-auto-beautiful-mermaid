/**
 * Loading a Mermaid.js build from a CDN at runtime.
 *
 * Mermaid's ESM entry resolves its own chunk URLs against `import.meta.url`
 * (Mermaid 12+ derives a CDN base with `new URL("./", import.meta.url)`), and a
 * `blob:` URL cannot serve as a base for relative resolution. So the source is
 * rewritten before it is imported: every relative specifier becomes absolute
 * against the configured module URL, and `import.meta.url` is replaced by that
 * URL. Importing the rewritten source from a `blob:` then keeps the execution
 * inside the plugin's existing script policy instead of adding a new origin.
 */

const VERSION_ONLY = /^(?:latest|v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;
const REMOTE = /^https?:\/\//i;
const JSDELIVR = "https://cdn.jsdelivr.net/npm";

/** Mermaid version used when the setting is empty or invalid. */
export const DEFAULT_MERMAID_VERSION = "latest";

/** jsDelivr URL of a Mermaid version's ESM entry, matching its published dist. */
export function mermaidCdnUrl(version: string): string {
  const normalized = version.trim().replace(/^v/, "");
  return `${JSDELIVR}/mermaid@${normalized}/dist/mermaid.esm.min.mjs`;
}

/**
 * Resolve the settings value into a module URL.
 *
 * A bare version (`13.0.0`, `v13.0.0`) or `latest` expands to jsDelivr; any
 * other non-empty value is used verbatim after trimming. Empty input defaults
 * to the latest release.
 */
export function resolveMermaidModuleUrl(value: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return mermaidCdnUrl(DEFAULT_MERMAID_VERSION);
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
    return "Use latest, a version such as 13.0.0, or an http(s) URL of mermaid.esm.min.mjs.";
  }
  try {
    new URL(trimmed);
  } catch {
    return "That is not a valid URL.";
  }
}

/** Normalize a stored or submitted version/URL, falling back to the default. */
export function normalizeMermaidVersion(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_MERMAID_VERSION;
  const trimmed = value.trim();
  if (trimmed === "" || validateMermaidModuleInput(trimmed)) return DEFAULT_MERMAID_VERSION;
  return trimmed;
}

/**
 * Rewrite a Mermaid ESM entry so it can run from a `blob:` URL:
 *
 * - `from "./x"` / `export … from "./x"` / `import("./x")` become absolute URLs
 *   against `moduleUrl`, so sibling chunks load from the configured location.
 * - `import.meta.url` becomes the module URL literal, which is what Mermaid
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

/** Version segment of a jsDelivr Mermaid URL, or null for self-hosted builds. */
function moduleVersion(moduleUrl: string): string | null {
  return /mermaid@([^/]+)\//.exec(moduleUrl)?.[1] ?? null;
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
  const version = moduleVersion(moduleUrl);
  if (!version) return null;
  if (version !== "latest") {
    const major = Number.parseInt(version, 10);
    if (!Number.isFinite(major) || major < 13) return null;
  }
  return `${JSDELIVR}/@mermaid-js/layout-grid@${version}/+esm`;
}

/**
 * jsDelivr URL of the ELK layout plugin matching the Mermaid major version.
 * Mermaid 11 uses layout-elk 0.2, Mermaid 12 uses 1.x, and Mermaid 13 uses
 * 13.x. Self-hosted builds get no plugin URL.
 */
export function elkPluginUrl(moduleUrl: string): string | null {
  const version = moduleVersion(moduleUrl);
  if (!version) return null;
  if (version === "latest") return `${JSDELIVR}/@mermaid-js/layout-elk@latest/+esm`;
  const major = Number.parseInt(version, 10);
  if (!Number.isFinite(major)) return null;
  if (major >= 13) return `${JSDELIVR}/@mermaid-js/layout-elk@${version}/+esm`;
  if (major === 12) return `${JSDELIVR}/@mermaid-js/layout-elk@1/+esm`;
  return `${JSDELIVR}/@mermaid-js/layout-elk@0.2/+esm`;
}

/** Short renderer label: the pinned version when known, else the source host. */
export function describeMermaidModule(moduleUrl: string): string {
  if (moduleUrl === "") return "";
  const version = moduleVersion(moduleUrl);
  if (version) return version;
  try {
    return new URL(moduleUrl).host;
  } catch {
    return "custom";
  }
}

/** The subset of a Mermaid module this plugin drives. */
export interface RemoteMermaid {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<string | { svg?: string }>;
  /** Mermaid 11/12 layout loader registry. */
  registerLayoutLoaders?(loaders: unknown[]): unknown;
  /** Mermaid 13+ plugin registry. */
  registerPlugins?(plugins: unknown[]): unknown;
}

/** A loaded Mermaid engine and whether ELK layouts were registered on it. */
export interface LoadedMermaid {
  engine: RemoteMermaid;
  elk: boolean;
}

/** Import one remote ESM module; injectable so tests stay offline. */
export type ModuleImporter = (url: string) => Promise<{ default?: unknown }>;

/**
 * Import an optional layout package. Missing packages, blocked network, and
 * plugins built against another Mermaid are dropped: the diagram then renders
 * with Mermaid's built-in layout instead of failing.
 */
async function importPluginList(
  pluginUrl: string | null,
  importModule: ModuleImporter,
): Promise<unknown[] | null> {
  if (!pluginUrl) return null;
  try {
    const plugin = (await importModule(pluginUrl)).default;
    return Array.isArray(plugin) && plugin.length > 0 ? plugin : null;
  } catch {
    return null;
  }
}

/**
 * Import the ELK layout package the user explicitly enabled. Unlike the
 * optional grid layout, failures must reach the render error box rather than
 * silently rendering with a different layout.
 */
async function loadElkLayouts(
  moduleUrl: string,
  importModule: ModuleImporter,
): Promise<unknown[]> {
  const pluginUrl = elkPluginUrl(moduleUrl);
  if (!pluginUrl) {
    throw new Error("ELK layout is unavailable for self-hosted Mermaid.js builds");
  }
  let plugin: unknown;
  try {
    plugin = (await importModule(pluginUrl)).default;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to load ELK layout from ${pluginUrl}: ${message}`);
  }
  if (!Array.isArray(plugin) || plugin.length === 0) {
    throw new Error(`ELK layout package at ${pluginUrl} exported no layouts`);
  }
  return plugin as unknown[];
}

/**
 * Register the grid layout (Mermaid 13+) and, when requested, ELK layouts.
 * Grid stays optional; ELK errors propagate because the user turned it on.
 */
async function registerLayoutPlugins(
  engine: RemoteMermaid,
  moduleUrl: string,
  importModule: ModuleImporter,
  wantElk: boolean,
): Promise<boolean> {
  if (typeof engine.registerPlugins === "function") {
    const grid = await importPluginList(gridPluginUrl(moduleUrl), importModule);
    if (grid) {
      try {
        await engine.registerPlugins(grid);
      } catch {
        // Optional layout: rendering still works without it.
      }
    }
    if (!wantElk) return false;
    await engine.registerPlugins(await loadElkLayouts(moduleUrl, importModule));
    return true;
  }
  if (!wantElk) return false;
  if (typeof engine.registerLayoutLoaders !== "function") {
    throw new Error("This Mermaid.js build cannot register the ELK layout");
  }
  await engine.registerLayoutLoaders(await loadElkLayouts(moduleUrl, importModule));
  return true;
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
  options: { elk?: boolean } = {},
): Promise<LoadedMermaid> {
  if (!REMOTE.test(moduleUrl)) throw new Error(`Not an http(s) URL: ${moduleUrl}`);
  const source = rewriteMermaidModuleSource(await fetchText(moduleUrl), moduleUrl);
  const blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    const module = await importModule(blobUrl);
    const engine = (module.default ?? module) as Partial<RemoteMermaid>;
    if (typeof engine.render !== "function" || typeof engine.initialize !== "function") {
      throw new Error("The module does not expose a Mermaid engine (render/initialize)");
    }
    const elk = await registerLayoutPlugins(
      engine as RemoteMermaid,
      moduleUrl,
      importModule,
      options.elk === true,
    );
    return { engine: engine as RemoteMermaid, elk };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

