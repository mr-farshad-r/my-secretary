function taskExportSnapshot(includeComments, activity = []) {
  const task = { ...editingBaseTask, ...collectFormData() };
  task.category = categories.find(category => category.id === task.category_id)?.name || 'No category';
  if (includeComments) task.comments = activity;
  else delete task.comments;
  return task;
}

function taskExportMarkdown(task) {
  const text = value => String(value ?? '—').replace(/[\\`*_{}\[\]<>#|]/g, '\\$&').replace(/\r?\n/g, ' ');
  const labels = { wip: 'WIP', code_review: 'Code Review', pending: 'Pending', done: 'Done', canceled: 'Canceled' };
  const fields = [
    ['ID', task.id], ['Status', labels[task.status] || task.status], ['Status detail', task.status_detail],
    ['Priority', task.priority], ['Category', task.category], ['Board column', task.column_status],
    ['Deadline (Shamsi)', task.shamsi_date], ['Deadline (Gregorian)', task.miladi_date], ['Time', task.deadline_time],
    ['Created', task.created_at], ['Updated', task.updated_at],
  ];
  const links = taskLinks(task);
  for (const ref of links.gitlab) fields.push(['GitLab', ref]);
  for (const key of links.jira) fields.push(['Jira', key]);
  for (const url of links.figma) fields.push(['Figma', url]);
  let markdown = `# ${text(task.title || 'Untitled task')}\n\n`;
  markdown += fields.map(([label, value]) => `- **${label}:** ${text(value)}`).join('\n');
  markdown += `\n\n## Description\n\n${task.description || 'No description'}\n\n## Custom fields\n\n`;
  markdown += Object.entries(task.custom_fields || {}).map(([key, value]) => `- **${text(key)}:** ${text(value)}`).join('\n') || 'No custom fields';
  if (task.comments) {
    markdown += '\n\n## Activity and comments\n\n';
    markdown += task.comments.map(comment => `### ${comment.kind === 'event' ? 'Task updated' : 'Comment'} — ${text(comment.shamsi_created_at || comment.created_at)}\n\n${comment.kind === 'event' ? text(comment.body) : comment.body}`).join('\n\n---\n\n') || 'No activity';
  }
  return markdown + '\n';
}

async function taskExportHtml(markdown) {
  const content = document.createElement('article');
  content.className = 'md-preview';
  content.innerHTML = renderNoteMarkdown(markdown);
  const title = content.firstElementChild;
  if (title?.tagName === 'H1') {
    const header = document.createElement('header');
    header.className = 'pdf-task-header';
    const brand = document.createElement('div');
    brand.className = 'pdf-brand';
    brand.textContent = 'MY SECRETARY / TASK BRIEF';
    title.before(header);
    header.append(brand, title);
    const properties = header.nextElementSibling;
    if (properties?.tagName === 'UL') {
      const grid = document.createElement('dl');
      grid.className = 'pdf-properties';
      for (const item of properties.children) {
        const card = document.createElement('div');
        const label = document.createElement('dt');
        const value = document.createElement('dd');
        const strong = item.querySelector('strong');
        label.textContent = strong?.textContent.replace(/:$/, '') || '';
        strong?.remove();
        value.textContent = item.textContent.trim() || '—';
        card.append(label, value);
        grid.append(card);
      }
      properties.replaceWith(grid);
    }
  }
  // Mark only export sections, preserving the description's own headings.
  for (const heading of content.querySelectorAll(':scope > h2')) {
    if (['Description', 'Custom fields', 'Activity and comments'].includes(heading.textContent)) heading.classList.add('pdf-section-title');
  }
  content.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6').forEach(block => block.dir = 'auto');
  for (const code of content.querySelectorAll('pre > code.language-mermaid')) {
    try {
      const { svg } = await mermaid.render(`export-diagram-${++diagramSequence}`, code.textContent);
      const diagram = document.createElement('div');
      diagram.className = 'markdown-diagram';
      diagram.innerHTML = svg;
      code.parentElement.replaceWith(diagram);
    } catch { /* Invalid diagrams retain their source in the export. */ }
  }
  return content.outerHTML;
}

document.addEventListener('DOMContentLoaded', () => {
  const menu = document.getElementById('taskExportMenu');
  const trigger = document.getElementById('taskExportButton');
  const status = document.getElementById('taskExportStatus');
  menu.addEventListener('toggle', event => {
    trigger.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState !== 'open') return;
    const rect = trigger.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(rect.right - 224, innerWidth - 232))}px`;
    menu.style.top = `${Math.max(8, Math.min(rect.bottom + 6, innerHeight - 260))}px`;
    status.textContent = '';
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.stopPropagation(); menu.hidePopover(); trigger.focus(); }
  });
  for (const button of menu.querySelectorAll('[data-export-format]')) {
    button.addEventListener('click', async () => {
      const buttons = menu.querySelectorAll('[data-export-format]');
      buttons.forEach(item => item.disabled = true);
      status.textContent = 'Preparing export…';
      try {
        const includeComments = document.getElementById('exportIncludeComments').checked;
        const activity = includeComments && editingTaskId ? await window.api.comments.getAll(editingTaskId) : [];
        const task = taskExportSnapshot(includeComments, activity);
        const format = button.dataset.exportFormat;
        const markdown = taskExportMarkdown(task);
        const content = format === 'json' ? JSON.stringify(task, null, 2) : format === 'pdf' ? await taskExportHtml(markdown) : markdown;
        const result = await window.api.tasks.export({ format, title: task.title, content });
        status.textContent = result.canceled ? 'Export canceled' : 'Export saved';
        if (!result.canceled) menu.hidePopover();
      } catch (error) { status.textContent = `Export failed: ${error.message}`; }
      finally { buttons.forEach(item => item.disabled = false); }
    });
  }
});
