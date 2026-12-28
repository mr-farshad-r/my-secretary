const taskGitlabPanel = (() => {
  const { el, add, action, errorMessage, timestamp, properties } = integrationUI;
  const dialog = el('gitlabDialog');
  const details = el('gitlabDetails');
  el('gitlabClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => details.replaceChildren());

  function markdown(parent, text) {
    const body = add(parent, 'div', '');
    body.className = 'gitlab-markdown md-preview';
    const template = document.createElement('template');
    template.innerHTML = renderNoteMarkdown(text);
    // Keep remote media out of private merge request previews.
    for (const image of template.content.querySelectorAll('img')) image.replaceWith(image.alt ? '[Image · ' + image.alt + ']' : '[Image]');
    for (const block of template.content.querySelectorAll('p,li,blockquote,td,th')) block.dir = 'auto';
    body.append(template.content);
    body.addEventListener('click', event => {
      const anchor = event.target.closest('a');
      if (!anchor) return;
      event.preventDefault();
      if (/^https?:/i.test(anchor.getAttribute('href') || '')) window.api.app.openExternal(anchor.href);
    });
  }

  function showNotes(mr) {
    add(details, 'h4', 'Comments' + (mr.comments == null ? '' : ' (' + mr.comments + ')'));
    const list = add(details, 'div', '');
    const message = add(details, 'p', '');
    const more = action(details, 'Load older comments', load);
    let page = 1;
    async function load() {
      more.disabled = true;
      message.textContent = 'Loading comments…';
      try {
        const result = await window.api.gitlab.notes(mr.ref, page);
        if (!list.isConnected) return;
        for (const note of result.comments) {
          const article = add(list, 'article', '');
          const meta = add(article, 'div', '');
          meta.className = 'integration-comment-meta';
          add(meta, 'strong', note.author || 'GitLab user');
          add(meta, 'time', formatTime(note.created));
          markdown(article, note.body);
        }
        page++;
        more.hidden = !result.more;
        more.textContent = 'Load older comments';
        message.textContent = !list.childElementCount && !result.more ? 'No comments yet.' : '';
      } catch (error) {
        message.textContent = errorMessage(error);
        more.textContent = 'Retry comments';
      } finally { more.disabled = false; }
    }
    load();
  }

  function formatTime(value) {
    return value && Number.isFinite(Date.parse(value)) ? timestamp.format(new Date(value)) : '';
  }

  function openDetails(mr) {
    el('gitlabDialogTitle').textContent = mr.ref;
    showMergeRequest(mr, details);
    dialog.showModal();
    dialog.scrollTop = 0;
    showNotes(mr);
  }

  function showMergeRequest(mr, container) {
    const full = container === details;
    container.replaceChildren();
    const heading = add(container, 'h4', '');
    add(heading, 'span', mr.title);
    if (full) action(heading, 'Open in GitLab ↗', () => window.api.app.openExternal(mr.url));
    else action(heading, 'View details', () => openDetails(mr));

    const branches = add(container, 'div', '');
    branches.className = 'gitlab-branches';
    const state = add(branches, 'span', mr.draft ? 'Draft · ' + mr.state : mr.state);
    state.dataset.state = mr.state;
    add(branches, 'code', mr.source);
    add(branches, 'span', '→');
    add(branches, 'code', mr.target);
    const labels = add(container, 'div', '');
    labels.className = 'gitlab-labels';
    add(labels, 'span', 'Labels');
    if (!mr.labels.length) add(labels, 'span', 'None');
    for (const label of mr.labels) add(labels, 'span', label);

    properties(container, {
      'Files changed': mr.files, Pipeline: mr.pipeline || '—', Comments: mr.comments,
      Author: mr.author, Assignees: mr.assignees.join(', ') || 'Unassigned',
      Reviewers: mr.reviewers.join(', ') || 'None', Milestone: mr.milestone,
      'Merge status': mr.mergeStatus?.replaceAll('_', ' '),
      Conflicts: mr.conflicts == null ? '' : mr.conflicts ? 'Yes' : 'No',
      Updated: formatTime(mr.updated), Created: full ? formatTime(mr.created) : '',
      Merged: formatTime(mr.merged), 'Merged by': mr.mergedBy,
    });
    add(container, 'h4', 'Description');
    markdown(container, mr.description || 'No description.');
  }

  return createTaskIntegration({
    id: 'gitlab', name: 'GitLab', placeholder: 'Link a merge request', linkLabel: 'Link MR',
    load: input => window.api.gitlab.mergeRequest(input), reference: mr => mr.ref, show: showMergeRequest,
  });
})();
