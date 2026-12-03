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

  var md = new window.marked.Marked({ gfm: true, breaks: true });
  md.use({ extensions: [passwordExtension, pageBreakExtension] });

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

  var editor = document.getElementById('editor');
  var pageSizeSel = document.getElementById('page-size');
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

  function buildDocument(id, bodyHtml, pageSize, title) {
    return '<!doctype html><html lang="en" data-render-id="' + id + '"><head>' +
      '<meta charset="utf-8">' +
      '<base href="' + escapeHtml(baseHref) + '">' +
      '<title>' + escapeHtml(title) + '</title>' +
      '<link rel="stylesheet" href="preview.css">' +
      '<style>@page { size: ' + pageSize + '; }</style>' +
      '<script src="preview-boot.js"></script>' +
      '<script src="vendor/paged.polyfill.min.js"></script>' +
      '</head><body>' + bodyHtml + '</body></html>';
  }

  function fitZoom(frame) {
    var doc = frame.contentDocument;
    if (!doc || !doc.documentElement) return;
    var pageW = PAGE_WIDTH_PX[pageSizeSel.value] || PAGE_WIDTH_PX.letter;
    var zoom = Math.min(1, (frame.clientWidth - 32) / pageW);
    doc.documentElement.style.setProperty('--preview-zoom', String(Math.max(0.2, zoom)));
  }

  function render() {
    clearTimeout(debounceTimer);
    debounceTimer = null;
    var src = editor.value;
    var id = ++renderSeq;
    back.srcdoc = buildDocument(id, markdownToHtml(src), pageSizeSel.value, docTitle(src));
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
    if (/^\s*\|/.test(value.slice(lineStart, start + 1))) {
      sel = sel.replace(/(^|[^\\])\|/g, '$1\\|');
    }

    // Fence must be longer than any run of backticks in the password.
    var longest = (sel.match(/`+/g) || []).reduce(function (n, run) { return Math.max(n, run.length); }, 0);
    var fence = new Array(longest + 2).join('`');
    var pad = /^`|`$/.test(sel) ? ' ' : '';
    var open = fence + pad + 'pw:';
    var text = open + sel + pad + fence;
    // Select the password afterwards (or place the cursor after "pw:" when it's empty).
    replaceSelection(text, open.length, open.length + sel.length);
  }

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
