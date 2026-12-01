// Documentation screenshots use fictional data in an isolated profile. No API calls.
// Run: node_modules/.bin/electron scripts/capture-screenshots.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { taskPdf } = require('../src/task-export');
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'secretary-screenshots-'));
app.setPath('userData', profile);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1440, height: 1000 });
  const directory = path.join(__dirname, '../docs/screenshots');
  const run = script => win.webContents.executeJavaScript(`(async () => { ${script} })()`);
  const capture = async (name, script = '') => {
    if (script) await run(script);
    await new Promise(resolve => setTimeout(resolve, 350));
    const picture = await win.webContents.capturePage();
    await fs.writeFile(path.join(directory, `${name}.png`), picture.resize({ width: 1440 }).toPNG());
    console.log(`Captured ${name}`);
  };
  try {
    await fs.mkdir(directory, { recursive: true });
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    await run(String.raw`
      document.body.classList.add('reduce-motion');
      document.documentElement.dataset.theme = 'light';
      const description = '# Launch the customer help center\n\nGive merchants a clear place to find answers and track support requests.\n\n## Acceptance criteria\n\n- [x] Agree on the information architecture\n- [ ] Add searchable articles and category filters\n- [ ] Verify keyboard navigation and Persian layouts\n\n## Delivery plan\n\n| Milestone | Owner | Status |\n| --- | --- | --- |\n| Content review | Sara | Complete |\n| Search integration | Amir | In progress |\n| Accessibility QA | Team | Next |\n\n### Request flow\n\n\x60\x60\x60mermaid\nflowchart LR\nA[Merchant] --> B[Search articles]\nB --> C{Answer found?}\nC -->|Yes| D[Resolved]\nC -->|No| E[Create support request]\n\x60\x60\x60\n';
      const names = ['Launch the customer help center', 'Review settlement status filters', 'Write onboarding checklist', 'Verify Persian layouts', 'Ship search improvements', 'Review support analytics', 'Publish release notes', 'Update the support playbook', 'Archive pilot feedback'];
      const cols = ['wip', 'todo', 'todo', 'wip', 'wip', 'todo', 'done', 'done', 'archived'];
      const statuses = ['wip', 'pending', 'wip', 'code_review', 'wip', 'pending', 'done', 'done', 'done'];
      const demoTasks = names.map((title, i) => {
        const date = new Date(); date.setDate(date.getDate() + i - 1);
        const miladi = [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
        return { id: 'demo-' + i, title, description: i === 0 ? description : '## Goal\n\nKeep the team aligned and make the next step clear.', status: statuses[i], column_status: cols[i], priority: i < 2 ? 'high' : i > 5 ? 'low' : 'medium', category_id: i % 2 ? 'engineering' : 'product', custom_fields: i === 0 ? { Owner: 'Sara', Sprint: 'Winter launch', Reference: 'https://example.com/help-center' } : {}, miladi_date: miladi, shamsi_date: miladiToShamsi(miladi), deadline_time: i % 2 ? '14:30' : '10:00', created_at: '2026-11-28 09:00:00', updated_at: '2026-12-01 10:15:00', sort_order: i };
      });
      window.demoTasks = demoTasks;
      const comments = [
        { id: 'c1', kind: 'comment', body: 'Search integration is ready for review. Please check the **Persian keyboard flow** before we start QA. ✅', shamsi_created_at: '1405/09/10 · 13:15', created_at: '2026-12-01 09:45:00' },
        { id: 'c2', kind: 'event', body: 'Changed status from Pending to WIP', shamsi_created_at: '1405/09/09 · 10:30', created_at: '2026-11-30 07:00:00' },
        { id: 'c3', kind: 'comment', body: 'ساختار محتوای مرکز پشتیبانی تأیید شد. مرحله بعد، بررسی جست‌وجو است.', shamsi_created_at: '1405/09/09 · 09:45', created_at: '2026-11-30 06:15:00' }
      ];
      let config = { secureStorage: true, providers: [{ id: 'demo-provider', name: 'Team AI', type: 'openai', baseUrl: 'https://api.openai.com/v1', hasKey: false, models: [{ id: 'demo-chat', name: 'Demo text model' }, { id: 'demo-review', name: 'Demo review model' }] }], defaultModel: { providerId: 'demo-provider', modelId: 'demo-chat' }, summaryLanguage: 'fa' };
      window.api = {
        app: { checkForUpdate: async () => ({ currentVersion: '2.5.0', latestVersion: '2.5.0' }) },
        tasks: { getAll: async () => demoTasks, getDraft: async () => null, update: async (id, fields) => ({ ...demoTasks.find(task=>task.id===id), ...fields }), saveDraft: async () => {} },
        categories: { getAll: async () => [{ id: 'product', name: 'Product' }, { id: 'engineering', name: 'Engineering' }] },
        comments: { getAll: async () => comments, getCounts: async () => [{task_id:'demo-0',count:3},{task_id:'demo-3',count:2},{task_id:'demo-4',count:1}] },
        calendar: { getContributions: async () => [] },
        settings: { get: async () => ({ openAtLogin: true }) },
        ai: {
          getSettings: async () => structuredClone(config), cancel: async () => {},
          ask: async input => ({ text: input.mode === 'summary' ? '# خلاصهٔ مرکز پشتیبانی\n\nهدف این کار ایجاد فضایی روشن برای یافتن پاسخ‌ها و پیگیری درخواست‌های پشتیبانی است.\n\n## وضعیت فعلی\n- ساختار محتوا و بازبینی اولیه تکمیل شده است.\n- اتصال جست‌وجو آمادهٔ بررسی است.\n\n## گام‌های بعدی\n1. بررسی فیلتر دسته‌بندی مقاله‌ها\n2. آزمایش دسترسی با صفحه‌کلید و چیدمان فارسی\n3. شروع ارزیابی نهایی پیش از انتشار\n\n**نکته:** تأیید کیفیت جست‌وجو پیش‌نیاز انتشار است.' : '## Start with the search review\n\nThe latest comment says search integration is ready for review. Before QA:\n\n1. Verify the **Persian keyboard flow**.\n2. Check article search and category filters.\n3. Confirm accessibility with the team.\n\nContent review is complete. The task does not yet include a final QA sign-off.', provider: 'Team AI · demo', model: 'demo-chat', summaryLanguage: config.summaryLanguage }),
        }
      };
      await Promise.all([loadTasks(), loadCategories()]);
      renderCategoryOptions(); renderBoard(); showToday(); goToCurrentMonth(); setupEventListeners(); setupDragAndDrop();
      icsEvents = [{ id: 'demo-event', title: 'Launch review', date: todayMiladi(), time: '15:00', location: 'Team room', description: 'Review the help center checklist.' }];
    `);
    await capture('board');
    await capture('board-dark', `document.documentElement.dataset.theme='dark';`);
    await capture('calendar', `document.documentElement.dataset.theme='light'; setView('calendar'); renderCalendar();`);
    await capture('archive', `setView('archive');`);
    await capture('task-editor', `setView('board'); await openModal(window.demoTasks[0]);`);
    await capture('task-fullscreen', `setTaskPreviewFullscreen(true);`);
    await capture('task-export', `setTaskPreviewFullscreen(false); document.getElementById('taskExportMenu').showPopover();`);
    await capture('comments-emoji', `document.getElementById('taskExportMenu').hidePopover(); document.getElementById('commentBody').scrollIntoView({block:'center'}); const picker=document.getElementById('commentBodyEmojiPicker'); const ready=new Promise(resolve=>picker.addEventListener('toggle',resolve,{once:true})); picker.showPopover(); await ready;`);
    await capture('ai-summary', `document.getElementById('commentBodyEmojiPicker').hidePopover(); await generateTaskSummary(); document.getElementById('descriptionSummary').scrollIntoView({block:'center'});`);
    await capture('task-chat', `await openTaskChat(); document.getElementById('taskChatInput').value='What should we do next before QA?'; await sendTaskChat({preventDefault(){}});`);
    await capture('ai-settings', `document.getElementById('taskChatDialog').close(); document.getElementById('modalOverlay').classList.add('hidden'); await openSettings(); await loadAiSettings(); document.getElementById('aiProvider').value='demo-provider'; fillAiProvider(); const box=document.querySelector('#settingsOverlay .modal'); box.scrollTop+=document.querySelector('.ai-settings').getBoundingClientRect().top-box.getBoundingClientRect().top-document.querySelector('#settingsOverlay .modal-header').getBoundingClientRect().height-12;`);
    await capture('note', String.raw`closeSettings(); setView('note'); const editor=document.getElementById('noteEditor'); editor.value='# Weekly product notes\n\n## Focus this week\n\nLaunch a help center that is easy to navigate in **English and Persian**.\n\n### Team checklist\n- [x] Review the information architecture\n- [x] Confirm article ownership\n- [ ] Complete search integration\n- [ ] Run keyboard accessibility checks\n\n### Delivery overview\n\n| Area | Owner | Next step |\n| --- | --- | --- |\n| Content | Sara | Final review |\n| Search | Amir | Integration test |\n| QA | Team | Persian layouts |\n\n> Keep decisions here and actionable work on the board.\n\n### Implementation note\n\n\x60\x60\x60javascript\nconst ready = tasks.every(task => task.reviewed);\nif (ready) publishHelpCenter();\n\x60\x60\x60\n'; editor.dispatchEvent(new Event('input',{bubbles:true}));`);
    const pdfHtml = await run(`return taskExportHtml(taskExportMarkdown({...window.demoTasks[0], category:'Product'}));`);
    await fs.writeFile('/tmp/secretary-docs-task.pdf', await taskPdf(pdfHtml));
    console.log('Screenshots saved to docs/screenshots; sample PDF at /tmp/secretary-docs-task.pdf');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { win.destroy(); await fs.rm(profile, { recursive: true, force: true }); app.exit(process.exitCode || 0); }
});
