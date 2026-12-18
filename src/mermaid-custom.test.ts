import { describe, expect, it } from "vitest";

import {
  DEFAULT_MERMAID_VERSION,
  describeMermaidModule,
  elkPluginUrl,
  gridPluginUrl,
  importMermaidModule,
  isRemoteMermaidUrl,
  mermaidCdnUrl,
  normalizeMermaidVersion,
  resolveMermaidModuleUrl,
  rewriteMermaidModuleSource,
  validateMermaidModuleInput,
  type ModuleImporter,
  type RemoteMermaid,
} from "./mermaid-custom";

const ENTRY = "https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs";

describe("resolveMermaidModuleUrl", () => {
  it("expands a bare version or latest to the jsDelivr ESM entry", () => {
    expect(resolveMermaidModuleUrl("13.0.0")).toBe(ENTRY);
    expect(resolveMermaidModuleUrl(" v13.0.0 ")).toBe(ENTRY);
    expect(resolveMermaidModuleUrl("")).toBe(mermaidCdnUrl("latest"));
    expect(resolveMermaidModuleUrl("latest")).toBe(mermaidCdnUrl("latest"));
  });

  it("keeps an explicit URL", () => {
    const mirror = "https://fastly.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs";
    expect(resolveMermaidModuleUrl(mirror)).toBe(mirror);
  });
});

describe("validateMermaidModuleInput", () => {
  it("accepts versions, latest, URLs, and an empty field", () => {
    for (const value of ["", "latest", "13.0.0", "v13.0.0", ENTRY]) {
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

describe("normalizeMermaidVersion", () => {
  it("trims valid values and falls back to latest for empty or unusable input", () => {
    expect(normalizeMermaidVersion(" 13.0.0 ")).toBe("13.0.0");
    expect(normalizeMermaidVersion("latest")).toBe("latest");
    expect(normalizeMermaidVersion(ENTRY)).toBe(ENTRY);
    expect(normalizeMermaidVersion("")).toBe(DEFAULT_MERMAID_VERSION);
    expect(normalizeMermaidVersion("./local.mjs")).toBe(DEFAULT_MERMAID_VERSION);
    expect(normalizeMermaidVersion(42)).toBe(DEFAULT_MERMAID_VERSION);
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

  it("replaces import.meta.url so Mermaid derives a real CDN base", () => {
    const source = "function C0(e){Gr=new URL('./',e)};const m=import.meta.url;";
    expect(rewriteMermaidModuleSource(source, ENTRY)).toContain(
      `const m=${JSON.stringify(ENTRY)};`,
    );
  });

  it("leaves computed and already-absolute specifiers untouched", () => {
    const source =
      'import(u("chunks/mermaid-base-lazy.mjs"));import{a}from"https://example.com/x.mjs";';
    expect(rewriteMermaidModuleSource(source, ENTRY)).toBe(source);
  });
});

describe("describeMermaidModule", () => {
  it("names the pinned version, else the source host", () => {
    expect(describeMermaidModule("")).toBe("");
    expect(describeMermaidModule(ENTRY)).toBe("13.0.0");
    expect(describeMermaidModule(mermaidCdnUrl("latest"))).toBe("latest");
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
    expect(gridPluginUrl(mermaidCdnUrl("latest"))).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-grid@latest/+esm",
    );
  });

  it("skips versions that bundle grid and self-hosted builds", () => {
    expect(gridPluginUrl(mermaidCdnUrl("12.4.1"))).toBeNull();
    expect(gridPluginUrl("https://mirror.internal/mermaid/dist/mermaid.esm.min.mjs")).toBeNull();
  });
});

describe("elkPluginUrl", () => {
  it("maps the Mermaid major version to its ELK package line", () => {
    expect(elkPluginUrl(mermaidCdnUrl("latest"))).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@latest/+esm",
    );
    expect(elkPluginUrl(ENTRY)).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@13.0.0/+esm",
    );
    expect(elkPluginUrl(mermaidCdnUrl("12.4.1"))).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@1/+esm",
    );
    expect(elkPluginUrl(mermaidCdnUrl("11.17.2"))).toBe(
      "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@0.2/+esm",
    );
  });

  it("skips self-hosted builds", () => {
    expect(elkPluginUrl("https://mirror.internal/mermaid/dist/mermaid.esm.min.mjs")).toBeNull();
  });
});

describe("importMermaidModule", () => {
  const entry = "export default {}";

  function engine(extra: Partial<RemoteMermaid> = {}): RemoteMermaid {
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

    const loaded = await importMermaidModule(ENTRY, async () => entry, importModule);

    expect(logged[1]).toBe("https://cdn.jsdelivr.net/npm/@mermaid-js/layout-grid@13.0.0/+esm");
    expect(registered).toEqual([plugins]);
    expect(loaded.elk).toBe(false);
  });

  it("registers ELK on Mermaid 13 when enabled", async () => {
    const registered: unknown[][] = [];
    const logged: string[] = [];
    const grid = [{ name: "grid" }];
    const elk = [{ name: "elk" }];
    const importModule: ModuleImporter = async (url) => {
      logged.push(url);
      if (url.startsWith("blob:")) {
        return {
          default: engine({
            registerPlugins: (list: unknown[]) => {
              registered.push(list);
            },
          }),
        };
      }
      return { default: url.includes("layout-grid") ? grid : elk };
    };

    const loaded = await importMermaidModule(ENTRY, async () => entry, importModule, { elk: true });

    expect(logged[1]).toContain("layout-grid");
    expect(logged[2]).toBe("https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@13.0.0/+esm");
    expect(registered).toEqual([grid, elk]);
    expect(loaded.elk).toBe(true);
    expect(typeof loaded.engine.render).toBe("function");
  });

  it("registers ELK layout loaders on Mermaid 12 when enabled", async () => {
    const loaders: unknown[][] = [];
    const logged: string[] = [];
    const layouts = [{ name: "elk" }];
    const importModule: ModuleImporter = async (url) => {
      logged.push(url);
      return url.startsWith("blob:")
        ? {
            default: engine({
              registerLayoutLoaders: (list: unknown[]) => {
                loaders.push(list);
              },
            }),
          }
        : { default: layouts };
    };

    const loaded = await importMermaidModule(
      mermaidCdnUrl("12.4.1"),
      async () => entry,
      importModule,
      { elk: true },
    );

    expect(logged[1]).toBe("https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@1/+esm");
    expect(loaders).toEqual([layouts]);
    expect(loaded.elk).toBe(true);
  });

  it("keeps rendering when the optional grid layout cannot be loaded", async () => {
    const importModule: ModuleImporter = async (url) => {
      if (url.startsWith("blob:")) {
        return { default: engine({ registerPlugins: () => undefined }) };
      }
      throw new TypeError("Failed to fetch");
    };

    const loaded = await importMermaidModule(ENTRY, async () => entry, importModule);

    expect(typeof loaded.engine.render).toBe("function");
    expect(loaded.elk).toBe(false);
  });

  it("reports ELK package failures instead of silently falling back", async () => {
    const importModule: ModuleImporter = async (url) => {
      if (url.startsWith("blob:")) {
        return { default: engine({ registerPlugins: () => undefined }) };
      }
      throw new TypeError("Failed to fetch");
    };

    await expect(
      importMermaidModule(ENTRY, async () => entry, importModule, { elk: true }),
    ).rejects.toThrow(/Failed to load ELK layout/);
  });

  it("rejects ELK when the engine has no plugin registry", async () => {
    const logged: string[] = [];
    const importModule: ModuleImporter = async (url) => {
      logged.push(url);
      return { default: engine() };
    };

    await expect(
      importMermaidModule(ENTRY, async () => entry, importModule, { elk: true }),
    ).rejects.toThrow(/cannot register the ELK layout/);
    expect(logged).toHaveLength(1);
  });

  it("rejects ELK for self-hosted builds with no matching package URL", async () => {
    await expect(
      importMermaidModule(
        "https://mirror.internal/mermaid/dist/mermaid.esm.min.mjs",
        async () => entry,
        async () => ({ default: engine({ registerPlugins: () => undefined }) }),
        { elk: true },
      ),
    ).rejects.toThrow(/self-hosted/);
  });
  it("rejects non-http URLs and modules without a Mermaid engine", async () => {
    await expect(
      importMermaidModule("file:///tmp/mermaid.mjs", async () => entry, async () => ({})),
    ).rejects.toThrow(/http\(s\) URL/);
    await expect(
      importMermaidModule(ENTRY, async () => entry, async () => ({ default: {} })),
    ).rejects.toThrow(/render\/initialize/);
  });
});
