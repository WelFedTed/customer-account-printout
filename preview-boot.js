// Loaded inside the preview iframe, before Paged.js. Tells the parent page when pagination is done.

// On-screen chrome for the preview. Added after Paged.js has run because Paged.js
// strips @media screen rules from the stylesheets it processes. Never printed.
var SCREEN_CSS = [
  'html { background: #d9dce1; }',
  '@media (prefers-color-scheme: dark) { html { background: #2a2f36; } }',
  '.pagedjs_pages { zoom: var(--preview-zoom, 1); padding: 24px 0 8px; }',
  '.pagedjs_page { background: #fff; margin: 0 auto 24px;',
  '  box-shadow: 0 1px 3px rgb(0 0 0 / 0.18), 0 6px 20px rgb(0 0 0 / 0.08); }'
].join('\n');

window.PagedConfig = {
  auto: true,
  // Paged.js doesn't wait for web fonts, so load a bundled font first;
  // otherwise pages would be measured with the fallback font.
  before: function () {
    var family = document.documentElement.getAttribute('data-webfont');
    if (!family || !document.fonts) return undefined;
    return Promise.all([
      document.fonts.load('400 16px "' + family + '"'),
      document.fonts.load('700 16px "' + family + '"')
    ]).catch(function () { /* fall back silently */ });
  },
  after: function () {
    var style = document.createElement('style');
    style.media = 'screen';
    style.textContent = SCREEN_CSS;
    document.head.appendChild(style);

    var id = Number(document.documentElement.getAttribute('data-render-id'));
    var parentWin = window.parent;
    if (parentWin && parentWin !== window && typeof parentWin.__printoutRendered === 'function') {
      parentWin.__printoutRendered(id);
    }
  }
};
