import { describe, expect, it } from "vitest";

import {
  describeMermaidModule,
  gridPluginUrl,
  importMermaidModule,
  isRemoteMermaidUrl,
  mermaidCdnUrl,
  resolveMermaidModuleUrl,
  rewriteMermaidModuleSource,
  validateMermaidModuleInput,
  type CustomMermaid,
  type ModuleImporter,
} from "./mermaid-custom";

const ENTRY = "https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs";

describe("resolveMermaidModuleUrl", () => {
  it("expands a bare version to the jsDelivr ESM entry", () => {
    expect(resolveMermaidModuleUrl("13.0.0")).toBe(ENTRY);
    expect(resolveMermaidModuleUrl(" v13.0.0 ")).toBe(ENTRY);
  });

  it("keeps an explicit URL and maps empty input to an empty string", () => {
    expect(resolveMermaidModuleUrl("  ")).toBe("");
    const mirror = "https://fastly.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs";
    expect(resolveMermaidModuleUrl(mirror)).toBe(mirror);
  });
});

describe("validateMermaidModuleInput", () => {
  it("accepts versions, URLs, and an empty field", () => {
    for (const value of ["", "13.0.0", "v13.0.0", ENTRY]) {
      expect(validateMermaidModuleInput(value)).toBeUndefined();
    }
  });

  it("rejects local paths, which cannot resolve sibling chunks", () => {
    expect(validateMermaidModuleInput("./mermaid.esm.min.mjs")).toMatch(/http\(s\) URL/);
    expect(validateMermaidModuleInput("/Users/me/mermaid/dist/mermaid.esm.min.mjs")).toMatch(/http/);
  });

  it("treats only http(s) as importable", () => {
    expect(isRemoteMermaidUrl(ENTRY)).toBe(true);
    expect(isRemoteMermaidUrl("file:///tmp/mermaid.esm.min.mjs")).toBe(false);
  });
});

describe("rewriteMermaidModuleSource", () => {
  it("makes relative specifiers absolute against the module URL", () => {
    const source =
      'import{a}from"./chunks/chunk-GP5AQV77.mjs";' +
      "export{b}from'./chunks/chunk-VTEGC7ES.mjs';" +
      'const d=import("./chunks/diagram-flowchart.mjs");';

    const rewritten = rewriteMermaidModuleSource(source, ENTRY);

    expect(rewritten).toContain(
      'from"https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/chunks/chunk-GP5AQV77.mjs"',
    );
    expect(rewritten).toContain(
      "from'https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/chunks/chunk-VTEGC7ES.mjs'",
    );
    expect(rewritten).toContain(
      'import("https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/chunks/diagram-flowchart.mjs")',
    );
  });

  it("replaces import.meta.url so Mermaid 13 derives a real CDN base", () => {
    const source = "function C0(e){Gr=new URL('./',e)};const m=import.meta.url;";
    expect(rewriteMermaidModuleSource(source, ENTRY)).toContain(
      `const m=${JSON.stringify(ENTRY)};`,
    );
  });

  it("leaves computed and already-absolute specifiers untouched", () => {
    const source =
      'import(u("chunks/mermaid-base-lazy.mjs"));' +
      'import{a}from"https://example.com/x.mjs";';
    expect(rewriteMermaidModuleSource(source, ENTRY)).toBe(source);
  });
});

describe("describeMermaidModule", () => {
  it("names the pinned version, else the source host", () => {
    expect(describeMermaidModule("")).toBe("");
    expect(describeMermaidModule(ENTRY)).toBe("13.0.0");
    expect(describeMermaidModule("https://mirror.internal/mermaid/dist/mermaid.esm.min.mjs")).toBe(
      "mirror.internal",
    );
  });

  it("builds the jsDelivr URL without the v prefix", () => {
    expect(mermaidCdnUrl("v12.4.1")).toBe(
      "https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.esm.min.mjs",
    );
  });
});

describe("gridPluginUrl", () => {
  it("points at the jsDelivr package built for the same Mermaid version", () => {
    expect(gridPluginUrl(ENTRY)).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-grid@13.0.0/+esm",
    );
  });

  it("skips versions that bundle grid and self-hosted builds", () => {
    expect(gridPluginUrl(mermaidCdnUrl("12.4.1"))).toBeNull();
    expect(gridPluginUrl("https://mirror.internal/mermaid/dist/mermaid.esm.min.mjs")).toBeNull();
  });
});

describe("importMermaidModule", () => {
  const entry = "export default {}";

  function engine(extra: Partial<CustomMermaid> = {}): CustomMermaid {
    return {
      initialize: () => undefined,
      render: async () => "<svg/>",
      ...extra,
    };
  }

  it("registers the grid layout after loading a Mermaid 13 engine", async () => {
    const registered: unknown[][] = [];
    const logged: string[] = [];
    const plugins = [{ name: "grid" }];
    const importModule: ModuleImporter = async (url) => {
      logged.push(url);
      return url.startsWith("blob:")
        ? {
            default: engine({
              registerPlugins: (list: unknown[]) => {
                registered.push(list);
              },
            }),
          }
        : { default: plugins };
    };

    await importMermaidModule(ENTRY, async () => entry, importModule);

    expect(logged[1]).toBe("https://cdn.jsdelivr.net/npm/@mermaid-js/layout-grid@13.0.0/+esm");
    expect(registered).toEqual([plugins]);
  });

  it("keeps rendering when the grid package cannot be loaded", async () => {
    const importModule: ModuleImporter = async (url) => {
      if (url.startsWith("blob:")) {
        return { default: engine({ registerPlugins: () => undefined }) };
      }
      throw new TypeError("Failed to fetch");
    };

    const module = await importMermaidModule(ENTRY, async () => entry, importModule);

    expect(typeof module.render).toBe("function");
  });

  it("asks for no plugin when the engine predates registerPlugins", async () => {
    const logged: string[] = [];
    const importModule: ModuleImporter = async (url) => {
      logged.push(url);
      return { default: engine() };
    };

    await importMermaidModule(ENTRY, async () => entry, importModule);

    expect(logged).toHaveLength(1);
  });
});
