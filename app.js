(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Markdown: GFM + two custom extensions
  // ---------------------------------------------------------------------------

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Render a password with one <span> per character, coloured by class
   * (letters / numbers / everything else), the way Bitwarden does.
   */
  function renderPassword(pw) {
    var out = '';
    Array.from(pw).forEach(function (ch) {
      if (ch === ' ') {
        out += '<span class="pw-special pw-space" title="space">␣</span>';
        return;
      }
      var cls = /\p{L}/u.test(ch) ? 'pw-letter'
        : /\p{Nd}/u.test(ch) ? 'pw-number'
        : 'pw-special';
      out += '<span class="' + cls + '">' + escapeHtml(ch) + '</span>';
    });
    return '<span class="pw">' + out + '</span>';
  }

  // `pw:secret`  — a code span whose content starts with "pw:".
  // Uses CommonMark code-span rules so any character can appear in a password:
  //   ``pw:has`backtick``          (longer fence)
  //   `` pw:`starts-with-tick ``   (one padding space each side is stripped)
  var passwordExtension = {
    name: 'password',
    level: 'inline',
    start: function (src) {
      var m = src.match(/`+ ?pw:/);
      return m ? m.index : undefined;
    },
    tokenizer: function (src) {
      var m = /^(`+)( ?)pw:([^\n]*?)\2\1(?!`)/.exec(src);
      if (!m) return undefined;
      return { type: 'password', raw: m[0], password: m[3] };
    },
    renderer: function (token) {
      return renderPassword(token.password);
    }
  };

  // `\newpage` or `\pagebreak` on its own line.
  var pageBreakExtension = {
    name: 'pagebreak',
    level: 'block',
    start: function (src) {
      var m = src.match(/^\\(?:newpage|pagebreak)[ \t]*$/m);
      return m ? m.index : undefined;
    },
    tokenizer: function (src) {
      var m = /^\\(?:newpage|pagebreak)[ \t]*(?:\n+|$)/.exec(src);
      if (!m) return undefined;
      return { type: 'pagebreak', raw: m[0] };
    },
    renderer: function () {
      return '<div class="page-break"></div>\n';
    }
  };

  // `\newline` on its own line: an empty line of vertical space.
  // (Extra blank lines in Markdown collapse, so this is the way to add space.)
  var newLineExtension = {
    name: 'newline',
    level: 'block',
    start: function (src) {
      var m = src.match(/^\\newline[ \t]*$/m);
      return m ? m.index : undefined;
    },
    tokenizer: function (src) {
      var m = /^\\newline[ \t]*(?:\n+|$)/.exec(src);
      if (!m) return undefined;
      return { type: 'newline', raw: m[0] };
    },
    renderer: function () {
      return '<div class="blank-line"></div>\n';
    }
  };

  var md = new window.marked.Marked({ gfm: true, breaks: true });
  md.use({ extensions: [passwordExtension, pageBreakExtension, newLineExtension] });

  // Key to the colours, shown in the page footer when the document has any passwords.
  // It sits at the very start of the body and is pulled into every page's footer by
  // `position: running(pwlegend)` in preview.css.
  var PW_LEGEND =
    '<div class="pw-legend">Password key: ' +
    '<span class="pw-legend-item"><span class="pw-legend-sample"><span class="pw-letter">Aa</span></span> letters</span>' +
    '<span class="pw-legend-item"><span class="pw-legend-sample"><span class="pw-number">123</span></span> numbers</span>' +
    '<span class="pw-legend-item"><span class="pw-legend-sample"><span class="pw-special">!@#</span></span> symbols</span>' +
    '<span class="pw-legend-item"><span class="pw-legend-sample"><span class="pw-space">␣</span></span> space</span>' +
    '</div>';

  function markdownToHtml(src) {
    var html = window.DOMPurify.sanitize(md.parse(src));
    return /class="pw"/.test(html) ? PW_LEGEND + html : html;
  }

  // ---------------------------------------------------------------------------
  // Sample document
  // ---------------------------------------------------------------------------

  var SAMPLE = [
    '# Account Information — Example Co.',
    '',
    'Prepared for **Jane Doe** · December 2026',
    '',
    '## Microsoft 365',
    '',
    '| Field | Value |',
    '|---|---|',
    '| Sign-in | jane.doe@example.com |',
    '| Password | `pw:Tr0ub4dor&3!xQ` |',
    '| Recovery PIN | `pw:482915` |',
    '',
    '## Wi-Fi',
    '',
    '**Network:** ExampleCo-Office',
    '**Password:** `pw:c0rrect-h0rse_B@ttery|staple`',
    '',
    '## Laptop',
    '',
    '- **Username:** jdoe',
    '- **Password:** ``pw:ab`cd{9}~"Lm 7``',
    '',
    '> Keep this sheet somewhere safe. Change each password the first time you sign in.',
    '',
    '\\newpage',
    '',
    '## Notes',
    '',
    'Letters print in black, numbers in blue, and symbols in red so that look-alike characters (`O`/`0`, `l`/`1`/`I`) are easy to tell apart.',
    ''
  ].join('\n');

  // ---------------------------------------------------------------------------
  // Preview: render into a hidden iframe with Paged.js, then swap it in
  // ---------------------------------------------------------------------------

  var PAGE_WIDTH_PX = { letter: 816, A4: 793.7 }; // 8.5in / 210mm at 96dpi

  // ---------------------------------------------------------------------------
  // Fonts. System fonts must be installed on the computer that prints; `family`
  // is the font we check for, `stack` is what's used (with fallbacks), `where`
  // and `url` tell people how to get it. `webfont` fonts are bundled in fonts/.
  // ---------------------------------------------------------------------------

  var WIN_MAC = 'It comes with Windows and macOS. On Linux, install the Microsoft core fonts package (ttf-mscorefonts-installer).';
  var OFFICE = 'It comes with Windows and Microsoft Office. On a Mac, installing Microsoft Office adds it.';

  var TEXT_FONTS = [
    { id: 'system', label: 'System default', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
    { id: 'segoe', label: 'Segoe UI', family: 'Segoe UI', stack: '"Segoe UI", system-ui, sans-serif',
      where: 'It comes with Windows and isn’t available to install on other systems.' },
    { id: 'arial', label: 'Arial', family: 'Arial', stack: 'Arial, Helvetica, sans-serif', where: WIN_MAC },
    { id: 'helvetica', label: 'Helvetica Neue', family: 'Helvetica Neue', stack: '"Helvetica Neue", Helvetica, Arial, sans-serif',
      where: 'It comes with macOS and iOS; on other systems it’s a paid font.' },
    { id: 'calibri', label: 'Calibri', family: 'Calibri', stack: 'Calibri, Carlito, sans-serif', where: OFFICE },
    { id: 'aptos', label: 'Aptos', family: 'Aptos', stack: 'Aptos, Calibri, sans-serif',
      where: 'It’s Microsoft 365’s default font. Office downloads it automatically the first time you pick it in Word, after which it’s available here too.',
      url: 'https://learn.microsoft.com/en-us/typography/font-list/aptos' },
    { id: 'verdana', label: 'Verdana', family: 'Verdana', stack: 'Verdana, Geneva, sans-serif', where: WIN_MAC },
    { id: 'tahoma', label: 'Tahoma', family: 'Tahoma', stack: 'Tahoma, Verdana, sans-serif', where: WIN_MAC },
    { id: 'georgia', label: 'Georgia', family: 'Georgia', stack: 'Georgia, serif', where: WIN_MAC },
    { id: 'cambria', label: 'Cambria', family: 'Cambria', stack: 'Cambria, Caladea, Georgia, serif', where: OFFICE },
    { id: 'times', label: 'Times New Roman', family: 'Times New Roman', stack: '"Times New Roman", Times, serif', where: WIN_MAC }
  ];

  // Free fonts are bundled (group "Built in") so they look the same everywhere.
  // Consolas, Courier New, Lucida Console and Menlo belong to Microsoft/Apple and
  // can't be redistributed, so they still have to be installed.
  var BUILT_IN = 'Built in';
  var INSTALLED = 'Installed on this computer';

  var MONO_FONTS = [
    { id: 'auto', label: 'Auto', stack: '"Cascadia Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace' },
    { id: 'atkinson', group: BUILT_IN, label: 'Atkinson Hyperlegible Mono', webfont: 'Atkinson Hyperlegible Mono',
      stack: '"Atkinson Hyperlegible Mono", monospace' },
    { id: 'cascadia', group: BUILT_IN, label: 'Cascadia Mono', webfont: 'Bundled Cascadia Mono',
      stack: '"Bundled Cascadia Mono", monospace' },
    { id: 'dejavu', group: BUILT_IN, label: 'DejaVu Sans Mono', webfont: 'Bundled DejaVu Sans Mono',
      stack: '"Bundled DejaVu Sans Mono", monospace' },
    { id: 'jetbrains', group: BUILT_IN, label: 'JetBrains Mono', webfont: 'Bundled JetBrains Mono',
      stack: '"Bundled JetBrains Mono", monospace' },
    { id: 'consolas', group: INSTALLED, label: 'Consolas', family: 'Consolas', stack: 'Consolas, monospace', where: OFFICE },
    { id: 'courier', group: INSTALLED, label: 'Courier New', family: 'Courier New', stack: '"Courier New", Courier, monospace', where: WIN_MAC },
    { id: 'lucida', group: INSTALLED, label: 'Lucida Console', family: 'Lucida Console', stack: '"Lucida Console", Monaco, monospace',
      where: 'It comes with Windows and isn’t available to install on other systems.' },
    { id: 'menlo', group: INSTALLED, label: 'Menlo', family: 'Menlo', stack: 'Menlo, Monaco, monospace',
      where: 'It comes with macOS and isn’t available to install on other systems.' }
  ];

  // Detect an installed font by comparing text widths against generic fallbacks.
  var measureCtx = document.createElement('canvas').getContext('2d');
  function isFontInstalled(family) {
    if (!family || !measureCtx) return true;
    var sample = 'mmmmmmmmmmlli10OWw@#';
    return ['monospace', 'serif', 'sans-serif'].some(function (generic) {
      measureCtx.font = '72px ' + generic;
      var base = measureCtx.measureText(sample).width;
      measureCtx.font = '72px "' + family + '", ' + generic;
      return measureCtx.measureText(sample).width !== base;
    });
  }

  function findFont(fonts, id) {
    for (var i = 0; i < fonts.length; i++) if (fonts[i].id === id) return fonts[i];
    return fonts[0];
  }

  function fontStack(fonts, id) {
    return findFont(fonts, id).stack;
  }

  function refreshFontLabels(select, fonts) {
    Array.prototype.forEach.call(select.options, function (opt) {
      var f = findFont(fonts, opt.value);
      opt.textContent = f.label + (isFontInstalled(f.family) ? '' : ' (not installed)');
    });
  }

  // "Font not installed" prompt
  var fontDialog = document.getElementById('font-dialog');
  var fontDialogTitle = document.getElementById('font-dialog-title');
  var fontDialogWhere = document.getElementById('font-dialog-where');
  var fontDialogLink = document.getElementById('font-dialog-link');
  var fontDialogAlt = document.getElementById('font-dialog-alt');
  var onFontDialogAlt = null;

  function promptMissingFont(font, alt, useAlt) {
    fontDialogTitle.textContent = font.label + ' isn’t installed on this computer';
    fontDialogWhere.textContent = font.where || '';
    if (font.url) {
      fontDialogLink.href = font.url;
      fontDialogLink.hidden = false;
    } else {
      fontDialogLink.removeAttribute('href');
      fontDialogLink.hidden = true;
    }
    fontDialogAlt.textContent = 'Use ' + alt.label + ' instead';
    onFontDialogAlt = useAlt;
    fontDialog.returnValue = '';
    fontDialog.showModal();
  }

  fontDialog.addEventListener('close', function () {
    var cb = onFontDialogAlt;
    onFontDialogAlt = null;
    if (fontDialog.returnValue === 'alt' && cb) cb();
  });

  function fillFontSelect(select, fonts, storageKey, altId) {
    var stored = null;
    try { stored = window.localStorage.getItem(storageKey); } catch (e) { /* ignore */ }
    var groups = {};
    fonts.forEach(function (f) {
      var opt = document.createElement('option');
      opt.value = f.id;
      opt.style.fontFamily = f.stack;
      var parent = select;
      if (f.group) {
        if (!groups[f.group]) {
          groups[f.group] = document.createElement('optgroup');
          groups[f.group].label = f.group;
          select.appendChild(groups[f.group]);
        }
        parent = groups[f.group];
      }
      parent.appendChild(opt);
    });
    refreshFontLabels(select, fonts);
    if (stored && fonts.some(function (f) { return f.id === stored; })) select.value = stored;

    function choose(id) {
      select.value = id;
      try { window.localStorage.setItem(storageKey, id); } catch (e) { /* ignore */ }
      render();
    }

    select.addEventListener('change', function () {
      choose(select.value);
      var font = findFont(fonts, select.value);
      if (font.family && !isFontInstalled(font.family)) {
        promptMissingFont(font, findFont(fonts, altId), function () { choose(altId); });
      }
    });

    // Pick up fonts installed while the page was open.
    window.addEventListener('focus', function () { refreshFontLabels(select, fonts); });
  }

  var editor = document.getElementById('editor');
  var pageSizeSel = document.getElementById('page-size');
  var fontTextSel = document.getElementById('font-text');
  var fontMonoSel = document.getElementById('font-mono');
  var pageCountEl = document.getElementById('page-count');
  var stack = document.getElementById('preview-stack');
  var frames = Array.prototype.slice.call(stack.querySelectorAll('iframe'));
  var front = frames[0];
  var back = frames[1];

  var baseHref = new URL('.', document.baseURI).href;
  var renderSeq = 0;      // id of the latest render requested
  var frontSeq = 0;       // id of the render currently shown
  var debounceTimer = null;
  var printWhenReady = false;
  var savedText = '';     // text as of last open/save/sample, for the unsaved-changes prompt

  function docTitle(src) {
    var m = /^#[ \t]+(.+?)[ \t#]*$/m.exec(src);
    return m ? m[1].replace(/[`*_]/g, '').trim() : 'Account Printout';
  }

  function buildDocument(id, bodyHtml, pageSize, title, fonts) {
    return '<!doctype html><html lang="en" data-render-id="' + id + '"' +
      (fonts.webfont ? ' data-webfont="' + escapeHtml(fonts.webfont) + '"' : '') + '><head>' +
      '<meta charset="utf-8">' +
      '<base href="' + escapeHtml(baseHref) + '">' +
      '<title>' + escapeHtml(title) + '</title>' +
      '<link rel="stylesheet" href="preview.css">' +
      '<style>@page { size: ' + pageSize + '; }\n' +
      ':root { --font-text: ' + fonts.text + '; --font-mono: ' + fonts.mono + '; }</style>' +
      '<script src="preview-boot.js"></script>' +
      '<script src="vendor/paged.polyfill.min.js"></script>' +
      '</head><body>' + bodyHtml + '</body></html>';
  }

  function fitZoom(frame) {
    var doc = frame.contentDocument;
    if (!doc || !doc.documentElement) return;
    var pageW = PAGE_WIDTH_PX[pageSizeSel.value] || PAGE_WIDTH_PX.A4;
    var zoom = Math.min(1, (frame.clientWidth - 32) / pageW);
    doc.documentElement.style.setProperty('--preview-zoom', String(Math.max(0.2, zoom)));
  }

  function render() {
    clearTimeout(debounceTimer);
    debounceTimer = null;
    var src = editor.value;
    var id = ++renderSeq;
    back.srcdoc = buildDocument(id, markdownToHtml(src), pageSizeSel.value, docTitle(src), {
      text: fontStack(TEXT_FONTS, fontTextSel.value),
      mono: fontStack(MONO_FONTS, fontMonoSel.value),
      webfont: findFont(MONO_FONTS, fontMonoSel.value).webfont
    });
  }

  function scheduleRender() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(render, 300);
  }

  // Called from preview-boot.js inside the iframe once Paged.js has finished.
  window.__printoutRendered = function (id) {
    if (id !== renderSeq) return; // a newer render is on its way
    var scrollY = 0;
    try { scrollY = front.contentWindow.scrollY || 0; } catch (e) { /* ignore */ }

    fitZoom(back);
    try { back.contentWindow.scrollTo(0, scrollY); } catch (e) { /* ignore */ }

    back.classList.add('is-front');
    back.removeAttribute('aria-hidden');
    back.removeAttribute('tabindex');
    back.title = 'Print preview';
    front.classList.remove('is-front');
    front.setAttribute('aria-hidden', 'true');
    front.setAttribute('tabindex', '-1');
    front.title = 'Print preview (rendering)';
    var t = front; front = back; back = t;
    frontSeq = id;

    var pages = front.contentDocument.querySelectorAll('.pagedjs_page').length;
    pageCountEl.textContent = pages ? '— ' + pages + (pages === 1 ? ' page' : ' pages') : '';

    if (printWhenReady) {
      printWhenReady = false;
      doPrint();
    }
  };

  function doPrint() {
    var title = docTitle(editor.value);
    var oldTitle = document.title;
    document.title = title; // used as the default PDF file name in most browsers
    try {
      front.contentWindow.focus();
      front.contentWindow.print();
    } finally {
      setTimeout(function () { document.title = oldTitle; }, 1000);
    }
  }

  function requestPrint() {
    if (debounceTimer !== null || frontSeq !== renderSeq) {
      printWhenReady = true;
      if (debounceTimer !== null) render();
      return;
    }
    doPrint();
  }

  // ---------------------------------------------------------------------------
  // Toolbar
  // ---------------------------------------------------------------------------

  function slugify(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'account-printout';
  }

  function saveMarkdown() {
    var blob = new Blob([editor.value], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = slugify(docTitle(editor.value)) + '.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    savedText = editor.value;
  }

  function setText(text) {
    editor.value = text;
    savedText = text;
    render();
  }

  // Replace the editor's selection, keeping the browser's undo history where possible.
  function replaceSelection(text, selStart, selEnd) {
    editor.focus();
    var start = editor.selectionStart;
    var ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { /* unsupported */ }
    if (!ok) {
      editor.setRangeText(text, start, editor.selectionEnd, 'end');
      editor.dispatchEvent(new Event('input'));
    }
    editor.setSelectionRange(start + selStart, start + selEnd);
  }

  // Wrap the selection as `pw:...` (or unwrap it if it already is one).
  // With nothing selected, insert `pw:` and put the cursor where the password goes.
  function insertPassword() {
    var value = editor.value;
    var start = editor.selectionStart;
    var end = editor.selectionEnd;
    // Double-click selects a trailing space on some systems; leave surrounding whitespace alone.
    while (end > start && /\s/.test(value[end - 1])) end--;
    while (start < end && /\s/.test(value[start])) start++;
    editor.setSelectionRange(start, end);
    var sel = value.slice(start, end);

    var existing = /^(`+)( ?)pw:([^\n]*?)\2\1$/.exec(sel);
    if (existing) {
      var plain = existing[3];
      replaceSelection(plain, 0, plain.length);
      return;
    }

    if (/\n/.test(sel)) {
      window.alert('Select a single password (one line) to mark it.');
      return;
    }

    // Inside a GFM table row, a literal | has to be written as \|.
    var lineStart = value.lastIndexOf('\n', start - 1) + 1;
    if (/^\s*\|/.test(value.slice(lineStart, start + 1))) sel = escapeTablePipes(sel);

    var span = passwordMarkdown(sel);
    // Select the password afterwards (or place the cursor after "pw:" when it's empty).
    replaceSelection(span.text, span.open.length, span.open.length + sel.length);
  }

  function escapeTablePipes(s) {
    return s.replace(/\\?\|/g, function (m) { return m === '|' ? '\\|' : m; });
  }

  // `pw:...` markup for a password; the fence is longer than any run of backticks inside it.
  function passwordMarkdown(pw) {
    var longest = (pw.match(/`+/g) || []).reduce(function (n, run) { return Math.max(n, run.length); }, 0);
    var fence = new Array(longest + 2).join('`');
    var pad = /^`|`$/.test(pw) ? ' ' : '';
    var open = fence + pad + 'pw:';
    return { open: open, text: open + pw + pad + fence };
  }

  // ---------------------------------------------------------------------------
  // Convert Bullets to Table
  //
  // Understands, per bullet (-, * or +):
  //   - Field            followed by value line(s)
  //   - Field: value
  //   - **Field:** value
  // Values are copied as-is; marking passwords is left to the user.
  // ---------------------------------------------------------------------------

  var BULLET_RE = /^\s*[-*+]\s+(.*)$/;

  function parseBulletPairs(lines) {
    var items = [];
    var before = [];
    var current = null;
    lines.forEach(function (line) {
      var m = BULLET_RE.exec(line);
      if (m) {
        var head = m[1].trim();
        var key = head;
        var val = [];
        var bold = /^\*\*(.+?)\*\*\s*:?\s*(.*)$/.exec(head) || /^__(.+?)__\s*:?\s*(.*)$/.exec(head);
        var colon = /^([^:]+?):\s+(.*)$/.exec(head) || /^([^:]+?):$/.exec(head);
        if (bold) {
          key = bold[1];
          if (bold[2]) val.push(bold[2]);
        } else if (colon) {
          key = colon[1];
          if (colon[2]) val.push(colon[2]);
        }
        current = { key: key.replace(/\s*:\s*$/, '').trim(), values: val };
        items.push(current);
      } else if (line.trim() === '') {
        // blank lines between items are fine
      } else if (current) {
        current.values.push(line.trim());
      } else {
        before.push(line);
      }
    });
    return { before: before, items: items };
  }

  function tableCell(text) {
    return escapeTablePipes(text);
  }

  function valueCell(values) {
    return values.map(tableCell).join('<br>');
  }

  function convertBulletsToTable() {
    var value = editor.value;
    var start = editor.selectionStart;
    var end = editor.selectionEnd;

    if (start === end) {
      // No selection: use the block of non-blank lines around the cursor.
      var blockStart = value.lastIndexOf('\n\n', start - 1);
      start = blockStart < 0 ? 0 : blockStart + 2;
      var blockEnd = value.indexOf('\n\n', end);
      end = blockEnd < 0 ? value.length : blockEnd;
    } else {
      // Expand to whole lines.
      start = value.lastIndexOf('\n', start - 1) + 1;
      if (end > start && value[end - 1] === '\n') end--;
      var nl = value.indexOf('\n', end);
      end = nl < 0 ? value.length : nl;
    }

    var parsed = parseBulletPairs(value.slice(start, end).split('\n'));
    if (!parsed.items.length) {
      window.alert('Select the bullet points to convert, e.g.\n\n- Hostname\nDESKTOP1\n- Model\nDell OptiPlex');
      return;
    }

    // Markdown tables need a header row; leave it blank (the printout hides blank header rows).
    var rows = ['|   |   |', '|---|---|'];
    parsed.items.forEach(function (item) {
      rows.push('| ' + tableCell(item.key) + ' | ' + valueCell(item.values) + ' |');
    });

    var out = '';
    if (parsed.before.length) out += parsed.before.join('\n').replace(/\s+$/, '') + '\n\n';
    // A table needs a blank line between it and surrounding text.
    var prefix = start > 0 && value[start - 1] === '\n' && start > 1 && value[start - 2] !== '\n' ? '\n' : '';
    var suffix = end < value.length && value.slice(end, end + 2) !== '\n\n' ? '\n' : '';
    var table = rows.join('\n');
    out = prefix + out + table + suffix;

    editor.setSelectionRange(start, end);
    var tableStart = out.length - suffix.length - table.length;
    replaceSelection(out, tableStart, tableStart + table.length);
  }

  document.getElementById('btn-table').addEventListener('click', convertBulletsToTable);

  // Make every heading one level smaller (delta 1: # -> ##) or larger (delta -1: ## -> #),
  // in the lines the selection touches, or in the whole document if nothing is selected.
  // Headings inside fenced code blocks are left alone. If any heading would go past
  // H1 or H6, nothing changes, so the headings keep their levels relative to each other.
  var HEADING_RE = /^( {0,3})(#{1,6})(?=[ \t]|$)/;
  var FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;

  function shiftHeadings(delta) {
    var value = editor.value;
    var selStart = editor.selectionStart;
    var selEnd = editor.selectionEnd;
    var whole = selStart === selEnd;
    var from = 0;
    var to = value.length;
    if (!whole) {
      // A selection ending at the very start of a line doesn't include that line.
      if (selEnd > selStart && value[selEnd - 1] === '\n') selEnd--;
      from = value.lastIndexOf('\n', selStart - 1) + 1;
      var nl = value.indexOf('\n', selEnd);
      to = nl < 0 ? value.length : nl;
    }

    var lines = value.split('\n');
    var pos = 0;
    var fence = null;
    var headings = [];
    lines.forEach(function (line, i) {
      var lineStart = pos;
      pos += line.length + 1;
      var f = FENCE_RE.exec(line);
      if (fence) {
        if (f && f[1][0] === fence[0] && f[1].length >= fence.length &&
            line.trim() === f[1]) fence = null;
        return;
      }
      if (f) { fence = f[1]; return; }
      if (lineStart < from || lineStart > to) return;
      var h = HEADING_RE.exec(line);
      if (h) headings.push({ line: i, start: lineStart, level: h[2].length, hashEnd: lineStart + h[0].length });
    });

    var where = whole ? 'in the document' : 'in the selected lines';
    if (!headings.length) {
      window.alert('There are no # headings ' + where + '.');
      return;
    }
    var limit = delta > 0 ? 6 : 1;
    if (headings.some(function (h) { return h.level === limit; })) {
      window.alert(delta > 0
        ? 'A heading ' + where + ' is already the smallest level (######), so headings can\'t go down another level.'
        : 'A heading ' + where + ' is already the top level (#), so headings can\'t go up another level.');
      return;
    }

    var cursor = selStart;
    headings.forEach(function (h) {
      var line = lines[h.line];
      var indent = HEADING_RE.exec(line)[1].length;
      lines[h.line] = delta > 0
        ? line.slice(0, indent) + '#' + line.slice(indent)
        : line.slice(0, indent) + line.slice(indent + 1);
      if (whole && h.hashEnd <= selStart) cursor += delta;
    });

    var out = lines.join('\n');
    var newText = out.slice(from, out.length - (value.length - to));
    editor.setSelectionRange(from, to);
    if (whole) replaceSelection(newText, cursor, cursor);
    else replaceSelection(newText, 0, newText.length);
  }

  document.getElementById('btn-heading-up').addEventListener('click', function () { shiftHeadings(1); });
  document.getElementById('btn-heading-down').addEventListener('click', function () { shiftHeadings(-1); });

  // Insert a block command (`\newpage`, `\newline`) on its own line, with a blank
  // line either side. If the cursor is part-way through a line, it goes after that line.
  function insertBlockCommand(command) {
    var value = editor.value;
    var pos = editor.selectionEnd;
    var lineStart = value.lastIndexOf('\n', pos - 1) + 1;
    if (pos > lineStart) {
      var nl = value.indexOf('\n', pos);
      pos = nl < 0 ? value.length : nl;
    }
    var before = value.slice(0, pos);
    var after = value.slice(pos);
    var lead = before === '' || /\n\n$/.test(before) ? '' : /\n$/.test(before) ? '\n' : '\n\n';
    var trail = after === '' ? '\n' : /^\n\n/.test(after) ? '' : /^\n/.test(after) ? '\n' : '\n\n';
    var text = lead + command + trail;
    editor.setSelectionRange(pos, pos);
    replaceSelection(text, text.length, text.length);
  }

  document.getElementById('btn-newline').addEventListener('click', function () {
    insertBlockCommand('\\newline');
  });
  document.getElementById('btn-pagebreak').addEventListener('click', function () {
    insertBlockCommand('\\newpage');
  });

  document.getElementById('btn-pw').addEventListener('click', insertPassword);
  editor.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      insertPassword();
    }
  });

  var fileInput = document.getElementById('file-input');
  document.getElementById('btn-open').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    file.text().then(setText);
    fileInput.value = '';
  });

  document.getElementById('btn-save').addEventListener('click', saveMarkdown);
  document.getElementById('btn-print').addEventListener('click', requestPrint);

  var helpDialog = document.getElementById('help-dialog');
  document.getElementById('btn-help').addEventListener('click', function () { helpDialog.showModal(); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    if (editor.value.trim() && editor.value !== savedText &&
        !window.confirm('Replace the current text with the sample?')) return;
    setText(SAMPLE);
    helpDialog.close();
  });

  try {
    var storedSize = window.localStorage.getItem('printout.pageSize');
    if (storedSize && PAGE_WIDTH_PX[storedSize]) pageSizeSel.value = storedSize;
  } catch (e) { /* storage unavailable */ }

  pageSizeSel.addEventListener('change', function () {
    try { window.localStorage.setItem('printout.pageSize', pageSizeSel.value); } catch (e) { /* ignore */ }
    render();
  });

  fillFontSelect(fontTextSel, TEXT_FONTS, 'printout.fontText', 'system');
  fillFontSelect(fontMonoSel, MONO_FONTS, 'printout.fontMono', 'atkinson');

  editor.addEventListener('input', scheduleRender);

  // Ctrl/Cmd+P prints the preview rather than the editor page.
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      requestPrint();
    }
  });

  window.addEventListener('beforeunload', function (e) {
    if (editor.value !== savedText && editor.value.trim()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(function () { fitZoom(front); }).observe(stack);
  }

  setText(SAMPLE);
})();
