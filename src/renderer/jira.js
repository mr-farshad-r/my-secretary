const taskJiraPanel = (() => {
  const { el, add, action, errorMessage, timestamp, properties } = integrationUI;
  const dialog = el('jiraDialog');
  const details = el('jiraDetails');
  const history = [];
  let navigation = 0;

  async function openIssue(key, back = false) {
    const request = ++navigation;
    if (!back) history.push(key);
    el('jiraBack').classList.toggle('hidden', history.length < 2);
    el('jiraDialogTitle').textContent = key;
    details.textContent = 'Loading issue…';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    try {
      const issue = await window.api.jira.issue(key);
      if (request !== navigation || !dialog.open) return;
      showIssue(issue, details);
    } catch (error) {
      if (request !== navigation || !dialog.open) return;
      details.textContent = errorMessage(error) + ' ';
      action(details, 'Retry', () => openIssue(key, true));
    }
  }

  el('jiraBack').addEventListener('click', () => {
    history.pop();
    openIssue(history.at(-1), true);
  });
  el('jiraClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    navigation++;
    history.length = 0;
    details.replaceChildren();
  });

  function duration(value) {
    if (typeof value !== 'number') return value || '—';
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor(value % 3600 / 60);
    return [hours && hours + 'h', minutes && minutes + 'm', value % 60 && value % 60 + 's'].filter(Boolean).join(' ') || '0m';
  }

  function showColumns(parent, key) {
    add(parent, 'h4', 'Board columns');
    const list = add(parent, 'div', '');
    const status = add(parent, 'p', '');
    let offset = 0;
    let partial = false;
    const more = action(parent, 'Check more boards', load);
    async function load() {
      more.hidden = true;
      status.textContent = 'Checking project boards…';
      try {
        const page = await window.api.jira.columns(key, offset);
        for (const item of page.matches) {
          const row = add(list, 'div', item.board + ' · ');
          add(row, 'strong', item.column);
        }
        partial ||= page.partial;
        offset = page.next;
        status.textContent = partial ? 'Some boards could not be checked.' :
          !list.childElementCount && offset === null ? 'No matching visible board.' : '';
        more.hidden = offset === null;
        more.textContent = 'Check more boards';
      } catch {
        status.textContent = 'Board information unavailable. Check your Jira Software access.';
        more.hidden = false;
        more.textContent = 'Retry boards';
      }
    }
    load();
  }

  function showIssue(issue, container) {
    container.replaceChildren();
    const full = container === details;
    const heading = add(container, 'h4', '');
    heading.dir = 'ltr';
    if (full) {
      add(heading, 'span', issue.summary);
      action(heading, 'Open in Jira ↗', () => window.api.app.openExternal(issue.url));
    } else {
      action(heading, issue.key + ' · ' + issue.summary, () => openIssue(issue.key));
      action(heading, 'View details', () => openIssue(issue.key));
    }
    properties(container, {
      Type: issue.type, Status: issue.status, Priority: issue.priority,
      Assignee: issue.assignee || 'Unassigned', Reporter: issue.reporter, Due: issue.due, Labels: issue.labels,
      Created: issue.created && timestamp.format(new Date(issue.created)),
      Updated: issue.updated && timestamp.format(new Date(issue.updated)),
    });
    if (full) {
      properties(container, {
        'Component/s': issue.components || '—', Function: issue.function || '—',
        Sprint: issue.sprint || '—', 'Active Sprint': issue.activeSprint || '—',
      });
      for (const [label, field] of [
        ['Description', 'description'],
        ['Story Description', 'storyDescription'],
        ['Acceptance-Criteria', 'acceptanceCriteria'],
      ]) {
        add(container, 'h4', label);
        container.append(renderJiraField(issue[field], issue.rendered?.[field], issue.url));
      }
      showColumns(container, issue.key);
      add(container, 'h4', 'Time tracking');
      properties(container, {
        'Original estimate': duration(issue.tracking.original),
        'Time spent': duration(issue.tracking.spent),
        'Remaining': duration(issue.tracking.remaining),
      });
    }
    const related = issue.related.filter(item => item.relation !== 'Subtask');
    if (related.length) {
      add(container, 'h4', 'Related work');
      for (const item of related) {
        const row = add(container, 'div', '');
        row.className = 'jira-related';
        add(row, 'span', item.relation || 'Related');
        action(row, [item.key, item.summary, item.status].filter(Boolean).join(' · '), () => openIssue(item.key));
      }
    }
    showSubtasks(container, issue.related.filter(item => item.relation === 'Subtask'));
    showComments(container, issue);
  }

  function showSubtasks(container, subtasks) {
    if (!subtasks.length) return;
    const heading = add(container, 'h4', 'Subtasks');
    add(heading, 'span', String(subtasks.length)).className = 'jira-count';
    const table = add(container, 'table', '');
    table.className = 'jira-subtasks';
    table.setAttribute('aria-label', 'Jira subtasks');
    const header = table.createTHead().insertRow();
    for (const name of ['Key', 'Summary', 'Status', 'Assignee']) add(header, 'th', name).scope = 'col';
    const body = table.createTBody();
    for (const item of subtasks) {
      const row = body.insertRow();
      const button = action(row.insertCell(), item.key, () => openIssue(item.key));
      button.setAttribute('aria-label', 'Open ' + item.key + ' ' + (item.summary || ''));
      add(row.insertCell(), 'span', item.summary || '—');
      const status = add(row.insertCell(), 'span', item.status || '—');
      status.className = 'jira-status';
      status.dataset.category = item.statusCategory || 'new';
      add(row.insertCell(), 'span', item.assignee || 'Unavailable');
      row.addEventListener('click', event => {
        if (!event.target.closest('button') && !window.getSelection().toString()) button.click();
      });
    }
  }

  function showComments(container, issue) {
    const title = add(container, 'h4', 'Jira comments');
    const list = add(container, 'div', '');
    const message = add(container, 'p', '');
    const more = add(container, 'button', 'Load older comments');
    more.type = 'button';
    async function loadMore() {
      more.disabled = true;
      message.textContent = 'Loading comments…';
      try {
        const page = await window.api.jira.comments(issue.key, list.childElementCount);
        title.textContent = 'Jira comments (' + page.total + ')';
        for (const comment of page.comments) {
          const article = add(list, 'article', '');
          const meta = add(article, 'div', '');
          meta.className = 'integration-comment-meta';
          add(meta, 'strong', comment.author || 'Jira user');
          add(meta, 'time', new Date(comment.created).toLocaleString());
          article.append(renderJiraField(comment.body, comment.renderedBody, issue.url));
        }
        message.textContent = list.childElementCount ? '' : 'No comments yet.';
        more.hidden = !page.comments.length || list.childElementCount >= page.total;
        more.textContent = 'Load older comments';
      } catch (error) {
        message.textContent = errorMessage(error);
        more.textContent = 'Retry comments';
      } finally { more.disabled = false; }
    }
    more.addEventListener('click', loadMore);
    loadMore();
  }

  return createTaskIntegration({
    id: 'jira', name: 'Jira', placeholder: 'Link an issue or story', linkLabel: 'Link issue',
    load: input => window.api.jira.issue(input), reference: issue => issue.key, show: showIssue,
  });
})();
