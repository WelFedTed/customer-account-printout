# Account Printout

Paste Markdown on the left, get a paginated, print-ready preview on the right, then print it or save it as a PDF.
Built for handing customers a sheet with their account details, so passwords get **Bitwarden-style colouring**:
letters in black, numbers in blue, symbols in red, in a monospace font where `O`/`0` and `l`/`1`/`I` look different.

**Live site:** https://welfedted.github.io/customer-account-printout/

## Password syntax

Wrap the password in backticks and start it with `pw:`

```markdown
**Password:** `pw:Tr0ub4dor&3!`
```

Everything after `pw:` is taken literally, so `*`, `_`, `[`, `\` and friends in a password are never treated as Markdown.

Edge cases:

```markdown
``pw:ab`cd``                  <- password contains a backtick: use a longer backtick fence
`` pw:`starts-with-tick ``    <- starts/ends with a backtick: one space inside each end is stripped
| Wi-Fi | `pw:abc\|123` |     <- a | inside a TABLE must be written \| (GitHub Markdown table rule)
```

Why this syntax: it is an ordinary Markdown code span, so the same file still reads well anywhere else
(GitHub, VS Code, Obsidian show it as monospace text), and the backtick rules let you write any password,
including ones with backticks or Markdown symbols.

## Other features

- GitHub-flavoured Markdown: headings, tables, lists, links, images, blockquotes. Single line breaks are kept.
- **Insert Password** (Ctrl+Shift+Y) marks the selected text as a password, or removes the marking.
- **Convert Bullets to Table** turns a selected bullet list into a two-column table. The heading row is left blank (Markdown tables need one), and blank heading rows aren't printed; type headings into it if you want them. Each bullet is a field name, with its value on the following line(s) or after a colon (`- Model: OptiPlex`, `- **Model:** OptiPlex`). Values are copied as they are; use **Insert Password** on any you want colour-coded. With nothing selected, it converts the paragraph block around the cursor.

  ```markdown
  - Hostname
  DESKTOP1
  - Password
  abc
  ```

  becomes

  ```markdown
  |   |   |
  |---|---|
  | Hostname | DESKTOP1 |
  | Password | abc |
  ```
- **Increment Headings** adds a `#` to each heading (`#` becomes `##`) and **Decrement Headings** removes one, in the selected lines or the whole document if nothing is selected. Headings inside code blocks are left alone, and nothing changes if a heading would go past `#` or `######`.
- `\newline` on its own line adds an empty line of space (extra blank lines are otherwise ignored). **Insert New Line** adds one after the line the cursor is on.
- `\newpage` on its own line starts a new page. **Insert Page Break** adds one after the line the cursor is on.
- A4 (default) or US Letter, with "Page X of Y" in the footer and the document title (first `#` heading) at the top of pages 2 onwards.
- **Text** and **Mono** font pickers for body text and for passwords/code, remembered in this browser.
  - **Built-in mono fonts** are bundled with the site, so they look the same on every computer: Atkinson Hyperlegible Mono (designed so look-alike characters are easy to tell apart, a good pick for passwords), Cascadia Mono, DejaVu Sans Mono and JetBrains Mono.
  - The other options are system fonts that can't be redistributed (Consolas, Courier New, Lucida Console, Menlo, and the Text fonts). Any that aren't installed are marked, and choosing one explains where to get it or offers to switch to a built-in alternative.
- When the document contains a password, every page footer carries a key to the colours: letters, numbers, symbols, and the grey `␣` that marks a space.
- **Print / Save PDF** (or Ctrl+P) prints just the preview. Choose "Save as PDF" as the printer to get a PDF.
  Turn on "Background graphics" in the print dialog if the password boxes come out without their shading.
- Open and save `.md` files.

## Privacy

Everything runs in your browser. Your text is never uploaded and never saved to browser storage; closing the tab discards it.
All libraries are vendored in this repo (no CDN), and a Content Security Policy blocks scripts from other sites and
network requests to other hosts.

## Running locally

It's a static site with no build step. Serve the folder with any static web server, for example:

```
python -m http.server 8000
```

then open http://localhost:8000. (Opening `index.html` straight from disk won't work because the preview loads scripts into an iframe.)

## Libraries

Vendored in [`vendor/`](vendor/):

- [marked](https://github.com/markedjs/marked) 18.4.0 (MIT): Markdown parser
- [DOMPurify](https://github.com/cure53/DOMPurify) 3.5.1 (Apache-2.0 / MPL-2.0): HTML sanitiser
- [Paged.js](https://pagedjs.org/) 0.4.3 (MIT): CSS paged-media polyfill for the page preview

Fonts in [`fonts/`](fonts/), Latin subset, regular and bold, via Fontsource 5.3.0:

- [Atkinson Hyperlegible Mono](https://github.com/googlefonts/atkinson-hyperlegible-next-mono) (SIL Open Font License 1.1)
- [Cascadia Mono](https://github.com/microsoft/cascadia-code) (SIL Open Font License 1.1)
- [DejaVu Sans Mono](https://dejavu-fonts.github.io/) (Bitstream Vera licence, free to redistribute)
- [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) (SIL Open Font License 1.1)

## License

[MIT](LICENSE)
