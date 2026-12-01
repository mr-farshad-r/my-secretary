const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'secretary-archive-'));
app.setPath('userData', directory);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  let failed = false;
  try {
    const db = require('../src/database');
    db.initDb();
    const category = db.createCategory('Engineering');
    const first = db.createTask({ title: 'Older task', column_status: 'archived', custom_fields: { Owner: 'Sara' }, category_id: category.id });
    const second = db.createTask({ title: 'Recent comment', column_status: 'archived', description: 'بررسی جستجو' });
    const third = db.createTask({ title: 'Recent draft', column_status: 'archived' });
    const done = db.createTask({ title: 'Done task', column_status: 'done' });
    const comment = db.addComment(second.id, 'Review');
    db.saveDraft(third.id, { description: 'Edited draft' });
    const backup = db.exportAllData();
    backup.tasks.forEach(task => { task.created_at = '2020-01-01 00:00:00'; task.updated_at = '2020-01-02 00:00:00'; });
    backup.comments[0].created_at = '2021-01-01 00:00:00';
    backup.drafts[0].updated_at = '2022-01-01 00:00:00';
    db.importAllData(backup);
    const tasks = db.getAllTasks();
    assert(tasks.find(task => task.id === second.id).last_activity_at.startsWith('2021'));
    assert(tasks.find(task => task.id === third.id).last_activity_at.startsWith('2022'));
    assert.equal(db.archiveAllDone(), 1);
    assert(db.getAllTasks().find(task => task.id === done.id).last_activity_at > '2022');
    db.deleteComment(second.id, comment.id);
    assert(db.getAllTasks().find(task => task.id === second.id).last_activity_at > '2022');
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    await win.webContents.executeJavaScript(`(() => {
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      tasks = ${JSON.stringify(tasks)};
      categories = ${JSON.stringify([category])};
      setupEventListeners();
      renderArchive();
      let titles = [...document.querySelectorAll('#archiveList .task-card-title')].map(item => item.textContent);
      assert(titles.join(',') === 'Recent draft,Recent comment,Older task', 'Newest activity first independent of board order');
      const search = document.getElementById('archiveSearch');
      for (const [query, expected] of [['SARA', 'Older task'], ['engineering', 'Older task'], ['جستجو', 'Recent comment']]) {
        search.value = query; search.dispatchEvent(new Event('input'));
        assert(document.querySelector('#archiveList .task-card-title')?.textContent === expected, 'Search: ' + query);
        assert(document.getElementById('archiveCount').textContent === '3', 'Archive badge stays total count');
      }
      search.value = '<no match>'; search.dispatchEvent(new Event('input'));
      assert(document.getElementById('archiveList').textContent.includes('No matching tasks'), 'No results message');
      search.value = ''; search.dispatchEvent(new Event('input'));
      assert(document.querySelectorAll('#archiveList .task-card').length === 3, 'Clear restores all results');
    })()`);
    console.log('Archive checks passed: archive timestamps, comments, drafts, newest-first order, English/Persian search, no-results state');
  } catch (error) { failed = true; console.error(error); }
  finally { win.destroy(); app.exit(failed ? 1 : 0); }
});
