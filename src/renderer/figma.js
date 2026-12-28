const taskFigmaPanel = (() => {
  const { el, add, action, timestamp, properties } = integrationUI;
  const dialog = el('figmaDialog');
  const details = el('figmaDetails');
  el('figmaClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => details.replaceChildren());

  function label(url) {
    const link = new URL(url);
    const file = link.pathname.split('/').pop();
    const node = link.searchParams.get('node-id');
    return file.slice(0, 10) + (node ? ' · ' + node : '');
  }

  function show(item, container) {
    const full = container === details;
    const heading = add(container, 'h4', '');
    add(heading, 'span', [item.file, item.frame].filter(Boolean).join(' / '));
    function open() {
      details.replaceChildren();
      show(item, details);
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    if (full) action(heading, 'Open in Figma ↗', () => window.api.app.openExternal(item.url));
    else action(heading, 'View details', open);
    const preview = add(container, 'div', 'Preview unavailable. Open the design in Figma.');
    if (item.preview) {
      const image = new Image();
      image.className = 'figma-preview';
      image.alt = item.frame || item.file;
      image.referrerPolicy = 'no-referrer';
      image.onerror = () => { preview.textContent = 'Preview unavailable. Try Refresh.'; };
      if (!full) image.onclick = open;
      preview.replaceChildren(image);
      image.src = item.preview;
    }
    properties(container, {
      Size: item.size, Updated: Date.parse(item.updated) ? timestamp.format(new Date(item.updated)) : '',
      Comments: item.comments?.length ?? 'Unavailable',
    });
    if (item.commentsUnavailable) add(container, 'p', 'Could not load comments. Check file_comments:read access or refresh later.');
    if (!full) return;
    add(container, 'h4', item.frame ? 'Frame comments' : 'File comments');
    if (!item.comments?.length && !item.commentsUnavailable) add(container, 'p', 'No comments yet.');
    function comment(note) {
      const article = add(container, 'article', '');
      article.dataset.reply = Boolean(note.parent);
      const meta = add(article, 'div', '');
      meta.className = 'integration-comment-meta';
      add(meta, 'strong', note.author || 'Figma user');
      if (Date.parse(note.created)) add(meta, 'time', timestamp.format(new Date(note.created)));
      if (note.resolved) add(meta, 'span', 'Resolved');
      add(article, 'p', note.body);
    }
    const replies = new Map();
    for (const note of item.comments || []) {
      if (!note.parent) continue;
      if (!replies.has(note.parent)) replies.set(note.parent, []);
      replies.get(note.parent).push(note);
    }
    for (const note of item.comments || []) {
      if (note.parent) continue;
      comment(note);
      replies.get(note.id)?.reverse().forEach(comment);
    }
  }

  return createTaskIntegration({
    id: 'figma', name: 'Figma', placeholder: 'Link a file or frame', linkLabel: 'Link design',
    load: input => window.api.figma.design(input), reference: item => item.url, show, label,
  });
})();
