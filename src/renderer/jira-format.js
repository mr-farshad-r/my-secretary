// Parse server HTML in an inert template. Only passive formatting can enter the dialog.
const renderJiraField = (() => {
  const allowed = new Set(('DIV SPAN P BR HR H1 H2 H3 H4 H5 H6 B STRONG EM I U S DEL INS SUP SUB ' +
    'BLOCKQUOTE UL OL LI PRE CODE TT KBD A TABLE THEAD TBODY TFOOT TR TH TD CAPTION').split(' '));

  function setLink(anchor, href, base) {
    if (!href || href.startsWith('#')) return;
    try {
      const url = new URL(href, base);
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) {
        anchor.href = url.href;
        anchor.rel = 'noopener noreferrer';
        anchor.target = '_blank';
      }
    } catch { /* Keep the link label as text. */ }
  }

  function formatted(html, base) {
    const template = document.createElement('template');
    template.innerHTML = html;
    for (const node of [...template.content.querySelectorAll('*')].reverse()) {
      if (!(node instanceof HTMLElement) || node.matches('script,style,template,iframe,object')) {
        node.remove();
        continue;
      }
      if (!allowed.has(node.tagName)) {
        if (node.tagName === 'IMG') node.replaceWith(node.alt || node.title || '');
        else node.replaceWith(...node.childNodes);
        continue;
      }
      const href = node.getAttribute('href');
      const panel = node.classList.contains('panel');
      const { colSpan, rowSpan } = node;
      for (const attr of [...node.attributes]) node.removeAttributeNode(attr);
      if (panel) node.className = 'jira-panel';
      if (node.tagName === 'A') setLink(node, href, base);
      if (colSpan > 1 && colSpan <= 100) node.colSpan = colSpan;
      if (rowSpan > 1 && rowSpan <= 100) node.rowSpan = rowSpan;
    }
    return template.content;
  }

  function append(parent, tag, text = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }

  // Custom text fields may use wiki syntax without an enabled Jira HTML renderer.
  function inline(parent, text, base) {
    const tokens = /\{\{(.+?)\}\}|\[([^\[\]|]+)\|([^\[\]]+)\]|\[(https?:\/\/[^\]]+)\]|(?<![\p{L}\d])([*_+\-])(?=\S)(.+?)\5(?![\p{L}\d])/gu;
    const tags = { '*': 'strong', '_': 'em', '+': 'u', '-': 'del' };
    let cursor = 0;
    for (const match of text.matchAll(tokens)) {
      parent.append(text.slice(cursor, match.index));
      const [token, code, label, href, url, marker, content] = match;
      if (code) append(parent, 'code', code);
      else if (marker) append(parent, tags[marker], content);
      else setLink(append(parent, 'a', label || url), href || url, base);
      cursor = match.index + token.length;
    }
    parent.append(text.slice(cursor));
  }

  // Some clients auto-link the URL inside [label|URL], even swallowing ]:{quote}.
  function normalizeLinks(text) {
    return text
      .replace(/\[([^\[\]|\n]+)\|\[(https?:\/\/[^\s\]\\]+)\\?\]:\{quote\}([^\]\n]*)\]\(\2\]\\?:\{quote\}(?:\\.|[^)\\\n])*\)/gi,
        '[$1|$2]:{quote}$3')
      .replace(/\[([^\[\]|\n]+)\|\[(https?:\/\/[^\s\]]+)\]\(\2\)\]/gi, '[$1|$2]');
  }

  function wiki(parent, source, base) {
    const lines = source.replace(/\r\n?/g, '\n').split('\n');
    let quote;
    let group;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes('{quote}')) {
        group = null;
        const parts = line.split('{quote}');
        for (const [index, part] of parts.entries()) {
          if (index) quote = quote ? null : append(parent, 'blockquote');
          if (part.trim()) inline(append(quote || parent, 'p'), part, base);
        }
        continue;
      }
      const target = quote || parent;
      const list = line.match(/^\s*([*#])\s+(.+)/);
      if (list) {
        const tag = list[1] === '*' ? 'ul' : 'ol';
        if (group?.localName !== tag) group = append(target, tag);
        inline(append(group, 'li'), list[2], base);
        continue;
      }
      if (/^\|.*\|\s*$/.test(line)) {
        if (group?.localName !== 'table') group = append(target, 'table');
        const row = append(group, 'tr');
        const sep = line.startsWith('||') ? '||' : '|';
        for (const cell of line.trim().slice(sep.length, -sep.length).split(sep)) {
          inline(append(row, sep === '||' ? 'th' : 'td'), cell.trim(), base);
        }
        continue;
      }
      group = null;
      const block = line.match(/^\{(code|noformat)(?::[^}]*)?\}\s*$/);
      if (block) {
        const body = [];
        while (++i < lines.length && lines[i].trim() !== '{' + block[1] + '}') body.push(lines[i]);
        append(target, 'pre', body.join('\n'));
        continue;
      }
      const heading = line.match(/^(h[1-6]|bq)\.\s+(.+)/);
      if (heading) inline(append(target, heading[1] === 'bq' ? 'blockquote' : heading[1]), heading[2], base);
      else if (line.trim() === '----') append(target, 'hr');
      else if (line.trim()) inline(append(target, 'p'), line, base);
    }
  }

  return function renderJiraField(text, html, base) {
    const body = document.createElement('div');
    body.className = 'jira-rich md-preview';
    body.dir = 'auto';
    const source = normalizeLinks(text || '');
    if (html && source === text) {
      const content = formatted(html, base);
      // A plain-text Jira renderer sometimes only wraps the unchanged wiki source in paragraphs.
      const compact = value => value.replace(/\s+/g, '');
      const unchanged = text && compact(content.textContent) === compact(text);
      const styled = content.querySelector(':not(p,br,div,span), .jira-panel');
      const rawMarkup = text && /\{quote\}|\[[^\]\n]+\|https?:\/\//i.test(content.textContent);
      if (!rawMarkup && content.textContent.trim() && (styled || !unchanged)) body.append(content);
    }
    if (!body.hasChildNodes()) wiki(body, source || '—', base);
    for (const node of body.querySelectorAll('p,li,blockquote,td,th,h1,h2,h3,h4,h5,h6')) node.dir = 'auto';
    body.addEventListener('click', event => {
      const anchor = event.target.closest('a[href]');
      if (!anchor) return;
      event.preventDefault();
      window.api.app.openExternal(anchor.href);
    });
    return body;
  };
})();
