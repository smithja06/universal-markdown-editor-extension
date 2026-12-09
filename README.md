# Folio Universal Editor

Folio is a VS Code extension that adds a visual Markdown editor to desktop VS Code. You can write Markdown as rich text, as source, or both side by side, and every edit goes through VS Code's own document. Save, Undo/Redo, dirty state and hot exit work as usual. Folio also ships optional editors for plain text, Word documents and spreadsheets, and a read-only PDF viewer.

VS Code's built-in editors stay the default. You choose Folio for each file.

![Folio Markdown editor in Visual mode](docs/media/screenshots/markdown-visual.png)

**Status:** version 1.1.0 is released on the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=smithja06.folio-universal-editor) and on [GitHub Releases](https://github.com/smithja06/universal-markdown-editor-extension/releases). It supports desktop VS Code 1.100.0 and later on Windows 11 x64 and on macOS with Apple Silicon or Intel. CI runs the desktop test suites in real VS Code on all three. Linux, WSL and Remote windows have not been qualified yet. VS Code for the Web is not supported.

## Install

- In VS Code, search the Extensions view for **Folio Universal Editor**. You can also run:

  ~~~sh
  code --install-extension smithja06.folio-universal-editor
  ~~~

- Or download `folio-1.0.0.vsix` from the GitHub Release and run **Extensions: Install from VSIX…**.

Folio requires a trusted workspace.

## Open a Markdown file with Folio

- Right-click a `.md` or `.markdown` file in the Explorer or an editor tab and choose **Open with Folio**.
- Or run **Folio: Open with Folio** from the Command Palette.
- Or use **Reopen Editor With…** and pick **Folio Markdown Editor**.

To go back, use **Reopen Editor With…** and choose **Text Editor**.

## The Markdown editor

- **Three modes.** Choose **Visual** for rich editing, **Markdown** for source, or **Split** for both side by side. Split has independent cursors and undo histories, a resizable divider and optional synchronized scrolling. The shortcuts are Ctrl+Alt+Shift+V, M and S (Cmd+Option+Shift on macOS).
- **Safe round trips.** Unchanged Markdown is kept byte-for-byte, including whitespace, fence styles, BOM and line endings. When you edit a block, Folio rewrites only that block.
- **Rich content.** Visual mode supports headings, lists and checklists, tables with row and column commands and resizing, GitHub-style callouts, Mermaid diagrams, KaTeX math, footnotes, links, wiki links and a live table of contents.
- **Workspace aware.** Workspace raster images render in Visual and Split. Ctrl+click (Cmd+click on macOS) follows a relative Markdown link.
- **Spell check.** Misspelled words are underlined in Visual mode, DOCX and plain text, with suggestions, a shared user dictionary and a keyboard-accessible menu (Shift+F10, F7 for the next issue). Code, links and identifiers are skipped.
- **Editing aids.** Type `/` on an empty line for insert commands, and drag blocks by their handles to move them. The properties sidebar has a heading outline, a YAML front matter form and document statistics.
- **Export.** **Export → Export PDF…** shows what will change in the PDF and a preview, then saves a new PDF file. Exported PDFs are not tagged and do not meet PDF/UA.
- **Recovery.** If an edit is interrupted or conflicts, **View pending Markdown** and **Copy pending draft** let you inspect and recover it.

![Folio Markdown editor in Split mode](docs/media/screenshots/markdown-split.png)

### Markdown conventions

Folio reads CommonMark and GitHub Flavored Markdown, plus these conventions:

| Feature | Source convention |
| --- | --- |
| Callouts | A blockquote whose first line is `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]` or `[!INFO]` |
| Mermaid | Fenced code with the `mermaid` language |
| Math | Inline `$…$`, or a block between lines of `$$` |
| Wiki links | `[[Target]]` or `[[Target\|Label]]` |
| Table of contents | `[[TOC]]` on its own line |
| Rich inline styles | `<u>`, `<sup>`, `<sub>` and `<span style="…">` for underline, superscript, subscript, color, highlight and font |
| Block boundaries | Folio can add `<!--folio:boundary-->` when Markdown would otherwise merge two blocks, such as adjacent lists |

The visual editor marks unsupported HTML, generic directives and reference definitions as source fragments. You can still edit them in Markdown mode.

## Other editors in the extension

| Format | Editor | Summary |
| --- | --- | --- |
| Plain text (`.txt`) | Folio Plain Text Editor | Literal UTF-8 editing with find and replace, Save, Undo and Revert |
| Word (`.docx`) | Folio DOCX Editor | Visual editing of a documented subset of Word |
| Excel (`.xlsx`) and CSV | Folio XLSX and CSV Editors | A spreadsheet grid with formulas from the IronCalc engine. CSV values stay literal. |
| PDF (`.pdf`) | Folio PDF Viewer | Read-only viewing, search and copy |

Folio does not fully replace Word, Excel or Acrobat. Saving DOCX and XLSX files in place works only on Windows local fixed NTFS drives. Elsewhere, Folio keeps a recoverable draft and you export a copy. The [extension README](extension/README.md) is also the Marketplace page. It covers every editor, the save rules and the known limitations.

## Privacy

Folio has no telemetry and makes no network requests for your documents. Network images are blocked in the editor. Recovery drafts and save journals are stored locally in VS Code's storage.

## Development

You need Node.js 22.13 or newer in the 22.x line, or Node.js 24 or newer, and npm.

~~~sh
npm ci
npm run build:extension      # builds the extension and the webview into extension/dist
npm run package:extension    # builds extension/dist/folio.vsix
~~~

To try a local build, run `code --extensionDevelopmentPath="$(pwd)/extension"`, or install the packaged VSIX.

~~~sh
npm run lint
npm test                     # unit tests (Vitest)
npx playwright install chromium
npm run test:e2e             # webview tests in Chromium
npm run test:extension       # integration tests in a real VS Code with a separate profile
~~~

`npm run dev` starts the editor UI in a browser with Vite. Use it for quick UI work. The browser build is a development harness, not a shipped product.

### Repository layout

| Path | Contents |
| --- | --- |
| `extension/` | The VS Code extension: manifest, custom editor providers, native save and recovery, packaging files |
| `src/editor/` | The ProseMirror/Tiptap visual editor, the CodeMirror source editor, and Split synchronization |
| `src/document/` | The Markdown parser and serializer, the other format codecs, and HTML and PDF export |
| `src/host/vscode/` | The webview side of the extension protocol |
| `tests/` | Playwright tests for the webview, with VS Code integration tests in `tests/vscode/` |
| `docs/` | Architecture notes, qualification records, release materials and the roadmap |

### Releasing

Pushing a `v*` tag runs `.github/workflows/release.yml`. The workflow tests and builds the extension, verifies the release files, creates the GitHub Release and publishes to the Marketplace through Trusted Publishing.

## Roadmap

Spell check and macOS support shipped in 1.1.0. The remaining roadmap (in-place Save on macOS, Linux, more dictionaries) is in [docs/next-steps-spell-check-and-macos.md](docs/next-steps-spell-check-and-macos.md).

## License

MIT. Bundled third-party components keep their own licenses. See [extension/THIRD_PARTY_NOTICES.md](extension/THIRD_PARTY_NOTICES.md).
