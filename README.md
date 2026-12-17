# Auto Beautiful Mermaid

English | [中文](README_CN.md)

See how the same Mermaid diagram looks in Beautiful, Pele, and Mermaid.js, right inside your Obsidian note. Use the dropdown on a diagram to switch renderers, or choose **All** to compare their layouts in a vertical stack. Your note keeps a single `mermaid` block.

| Obsidian version | Available renderers |
| --- | --- |
| 1.15 and later | Beautiful, **System (Pele)** from Obsidian, and the plugin’s offline **Mermaid.js** with an optional **ELK** layout |
| 1.4 to 1.14 | Beautiful, the plugin’s **Pele**, and **System** for Obsidian’s built-in Mermaid |

Reading View and Live Preview share the same toolbar. Open a diagram or a stacked comparison in a pop-out window to pan, zoom, or double-click to fit. On mobile, the viewer opens in a new tab.

## Toolbar modes

Move the pointer over a diagram (or tab into it) and its controls fade in as two blocks: the renderer picker and the zoom toggle share the top-right corner, while the copy buttons stack vertically in the bottom-right, with the pop-out button alone beneath them. The eye button above the picker collapses every other control, leaving only itself; click it again to bring them back, and the choice is remembered for that diagram until the note is reopened. Everything fades again 700 ms after the pointer stops moving, and stays up while a control has focus. In narrow panes both blocks join the flow above the diagram, the copies lying in a row.

| Option | Shows |
|--------|-------|
| **Beautiful** | beautiful-mermaid 1.1.3 with colors from your Obsidian theme |
| **System** | The current host renderer, labeled **System (Pele)** on Obsidian 1.15+ |
| **Mermaid.js** | Original Mermaid.js 11.17.2, bundled offline for Obsidian 1.15+, including hand-drawn flowcharts |
| **Mermaid.js (ELK)** | Repositions nodes and routes edges in flowcharts, class, state, ER, and requirement diagrams. Keeps the diagram’s colors and look. Choose **All** to compare the layouts. |
| **Mermaid.js 13.0.0** | Whatever build **Mermaid.js module** points at, in its own slot (see below). The label is the pinned version or the source host. |
| **Pele** | Bundled Pele 1.13.0 on older hosts, including Mermaid palette variables such as `pie1` for pie slices |
| **All** | Stacked output when at least two rendering options support this type |
| **Source** | The raw fence |

Your choice is remembered for the session, keyed by the fence source. **Source** is always available, so you can always get back to the text.

## Choosing a default renderer

**Settings → Community Plugins → Auto Beautiful Mermaid → Default renderer.** New blocks start in the chosen renderer; the toolbar still overrides it per block. Changing the setting clears per-block choices and re-renders open views immediately.

A short guide:

- **Beautiful** is the default for flowcharts, sequence, state, class, ER, and XY charts. Its labels and backgrounds follow your Obsidian theme.
- **System** follows Obsidian. On upgrade to 1.15, an existing Pele preference selects System (Pele) and `obsidian://` note links remain available.
- **Mermaid.js** uses the classic Mermaid 11 layout. To draw a flowchart by hand, set `look: handDrawn` under `config` in the diagram’s YAML frontmatter. Set `theme: base` and `themeVariables.primaryColor` there to choose a node color.
- **Pele** offers Gantt charts, mind maps, and other diagram types on older hosts.

When the preferred renderer does not support a type, the plugin chooses System if available, then another supported renderer.

## Sizing tall diagrams

**Settings → Max diagram height** caps how tall an inline diagram gets, in pixels; `0` keeps it unlimited. When the diagram exceeds the cap, dragging with the left button pans it (a grab cursor appears once it overflows); the wheel keeps scrolling the note — the diagram never swallows it. The open-in-new-window button still gives you the full pan/zoom viewer.

**Settings → Default zoom** picks how a diagram fills that space, and the toolbar button cycles the same two modes per block:

| Mode | Behaviour |
| --- | --- |
| **Fit width** | Fills the note width, height follows the aspect ratio (default) |
| **Contain** | Scaled down so the whole diagram fits inside the height cap; never enlarged |


**Contain** only differs from **Fit width** once **Max diagram height** is above 0: both never enlarge a diagram, and without a cap there is nothing to shrink into.

## Borders

**Settings → Border** frames every diagram with a border treatment; it applies to all blocks at once and repaints open views without re-rendering:

| Style | Look |
| --- | --- |
| **None** | No frame (default) |
| **Hairline** | 1px outline |
| **Dashed** | 1px dashed outline |
| **Double** | 3px double outline |
| **Accent bar** | 3px accent stripe on the left edge |
| **Glow** | Accent outline with a soft accent halo |

**Border colour** appears for every style except **None**. It starts at the style's own
theme colour — accent for **Accent bar** and **Glow**, the theme border colour otherwise —
and stores the exact value once you pick one.

A border only draws strokes, never a fill: the panel behind the diagram belongs to the
**Background** setting, so the two combine freely. Every style except **None** adds
padding around the diagram, so the hover toolbar never covers the chart.

## Backgrounds

**Settings → Background** paints a backdrop behind every diagram, combined freely with any border:

| Style | Look |
| --- | --- |
| **None** | Transparent, the note background shows through (default) |
| **Dots** | Dot pattern in the theme's border colour |
| **Grid** | 20px grid in the theme's border colour |
| **Solid colour** | Flat fill |

**Background colour** appears only for **Solid colour**. It opens at your theme's secondary background, so the picker starts from what the diagram already shows; once you pick a colour, that exact value is stored. Backdrops add the same padding as borders.

## Copying a diagram

The hover toolbar carries three copy buttons:

| Button | Puts on the clipboard |
| --- | --- |
| **Copy source** | The fence exactly as written |
| **Copy as SVG** | The rendered diagram as a vector image (`image/svg+xml`, plus the markup as text) |
| **Copy as PNG** | The rendered diagram rasterised at 2× the larger of its own size and its displayed size (`image/png`) |

The icon briefly turns into a tick when the copy lands, and into a warning when it fails —
for example **Copy as SVG/PNG** while the block shows the source view, since there is
nothing rendered to take a picture of. PNG keeps the diagram's transparent background, so
it sits on whatever you paste it into.

## Choosing a Mermaid.js build

**Settings → Community Plugins → Auto Beautiful Mermaid → Mermaid.js module** loads a
different Mermaid.js as an extra renderer slot, next to the bundled 11.17.2 build. It
accepts either a version (`13.0.0`, expanded to jsDelivr) or an `http(s)` URL to a
`mermaid.esm.min.mjs`, so a mirror or a self-hosted build works too. Leave it empty to
keep only the bundled engine.

The fetched entry is rewritten before it runs: relative chunk specifiers become absolute
against that URL, and `import.meta.url` is replaced by it. That is what lets Mermaid 13
derive its CDN base inside Obsidian, where the entry itself is imported from a `blob:`
URL. Local file paths are not supported — the sibling chunks must resolve through the same
absolute base — so serve a local build over HTTP if you need one.

## Supported diagram types

| Type | Keyword | Beautiful | Pele |
|------|---------|:---------:|:----:|
| Flowchart | `flowchart` / `graph` | ✅ | ✅ |
| Sequence | `sequenceDiagram` | ✅ | ✅ |
| State | `stateDiagram` / `stateDiagram-v2` | ✅ | ✅ |
| Class | `classDiagram` | ✅ | ✅ |
| ER | `erDiagram` | ✅ | ✅ |
| XY chart | `xychart` / `xychart-beta` | ✅ | ✅ |
| Gantt | `gantt` | — | ✅ |
| Pie | `pie` | — | ✅ |
| Mindmap | `mindmap` | — | ✅ |
| Timeline | `timeline` | — | ✅ |
| User journey | `journey` | — | ✅ |
| Git graph | `gitGraph` | — | ✅ |
| Quadrant | `quadrantChart` | — | ✅ |
| Sankey | `sankey-beta` | — | ✅ |
| Block | `block-beta` | — | ✅ |
| Architecture | `architecture-beta` | — | ✅ |
| Kanban | `kanban` | — | ✅ |
| Radar | `radar-beta` | — | ✅ |
| Treemap | `treemap-beta` | — | ✅ |
| C4 | `C4Context` / `C4Container` / … | — | ✅ |
| Packet | `packet-beta` | — | ✅ |
| Requirement | `requirementDiagram` | — | ✅ |

The table lists common Beautiful and Pele types. System (Pele) follows the installed host's capabilities. Mermaid.js supports the declarations shipped with its bundled version.

## Installation

### Community Plugin Store (recommended)

1. Open Obsidian Settings → Community Plugins → Browse
2. Search for **Auto Beautiful Mermaid**
3. Click Install, then Enable

### Manual

1. Download `main.js`, `manifest.json`, `styles.css` from the [latest release](https://github.com/rxdxxxx/obsidian-auto-beautiful-mermaid/releases/latest)
2. Copy them to `<vault>/.obsidian/plugins/auto-beautiful-mermaid/`
3. Reload Obsidian and enable the plugin in Settings → Community Plugins

## Compatibility

- Minimum Obsidian version: **1.4.0**
- Conflicts with `beautiful-mermaid-renderer` — disable that plugin if both are installed
- Pele links: `click A "obsidian://..."` is allowed, so node links can open vault notes. `javascript:` and other unsafe schemes are dropped by pele itself

## Development

```bash
npm install
npm run dev      # watch mode
npm run build    # production build
npm run test     # unit tests
npm run lint     # obsidianmd eslint rules
```

See [DEVELOPMENT.md](DEVELOPMENT.md) for architecture details and the double-render root cause analysis.

## License

[MIT](LICENSE)
