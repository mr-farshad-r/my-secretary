const { app, BrowserWindow, dialog } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { taskPdf, exportTask } = require('../src/task-export');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  try {
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    const html = await win.webContents.executeJavaScript(`(async () => {
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      editingBaseTask = { id: 'task-1', created_at: '2026-12-01', updated_at: '2026-12-02' };
      document.getElementById('taskTitle').value = 'Export <test>';
      document.getElementById('taskDescription').value = '# Sprint\\n\\n| Key | Summary |\\n|---|---|\\n| MP-1 | Example |\\n\\nسلام دنیا\\n\\n\`\`\`mermaid\\ngraph TD\\nA-->B\\n\`\`\`';
      taskJiraPanel.reset(['PAY-12', 'PAY-13']);
      taskGitlabPanel.reset(['team/app!271', 'team/app!272']);
      taskFigmaPanel.reset(['https://www.figma.com/design/abc?node-id=1-2']);
      addCustomField('Owner', 'Test owner');
      const activity = [{ kind: 'comment', body: 'Private comment', created_at: '2026-12-01' }];
      const without = taskExportSnapshot(false, activity);
      assert(!('comments' in without), 'Comments excluded');
      const withComments = taskExportSnapshot(true, activity);
      assert(withComments.comments.length === 1 && withComments.custom_fields.Owner === 'Test owner', 'Full snapshot');
      assert(JSON.parse(JSON.stringify(withComments)).created_at === '2026-12-01', 'JSON metadata');
      const markdown = taskExportMarkdown(withComments);
      assert(['team/app!272', 'PAY-13', 'figma.com/design/abc'].every(value => markdown.includes(value)), 'All linked references');
      assert(markdown.includes('team/app!271') && withComments.gitlab_mr === 'team/app!271', 'GitLab reference in task exports');
      assert(markdown.includes('PAY-12') && withComments.jira_key === 'PAY-12', 'Jira key in task exports');
      assert(markdown.includes('Private comment') && markdown.includes('Test owner'), 'Markdown includes fields and comments');
      assert(!taskExportMarkdown(without).includes('Private comment'), 'Markdown excludes comments');
      const html = await taskExportHtml(markdown);
      assert(html.includes('<svg') && html.includes('<table>') && !html.includes('<test>'), 'Rich sanitized PDF content');
      return html;
    })()`);
    const pdf = await taskPdf(html);
    assert(pdf.subarray(0, 5).toString() === '%PDF-');
    fs.writeFileSync('/tmp/secretary-task-export-test.pdf', pdf);
    const originalSave = dialog.showSaveDialog;
    try {
      dialog.showSaveDialog = async () => ({ canceled: true });
      assert.deepEqual(await exportTask(win, { format: 'json', title: 'Test', content: '{}' }), { canceled: true });
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: '/tmp/secretary-task-export-test.json' });
      await exportTask(win, { format: 'json', title: 'Test', content: '{"title":"Test"}' });
      assert.equal(JSON.parse(fs.readFileSync('/tmp/secretary-task-export-test.json')).title, 'Test');
      await assert.rejects(exportTask(win, { format: 'exe', title: 'Test', content: '' }), /Invalid/);
    } finally { dialog.showSaveDialog = originalSave; }
    await win.webContents.executeJavaScript(`document.getElementById('modalOverlay').classList.remove('hidden'); document.getElementById('taskExportMenu').showPopover();`);
    await new Promise(resolve => setTimeout(resolve, 150));
    fs.writeFileSync('/tmp/secretary-export-menu.png', (await win.webContents.capturePage()).toPNG());
    console.log('Task export checks passed: JSON, Markdown, comments, Mermaid, PDF');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { win.destroy(); app.quit(); }
});
