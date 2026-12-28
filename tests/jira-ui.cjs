const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'secretary-jira-ui-'));
app.setPath('userData', directory);

app.whenReady().then(async () => {
  try {
    const Database = require('better-sqlite3');
    const legacy = new Database(path.join(directory, 'secretary.db'));
    legacy.exec("CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT, status TEXT, miladi_date TEXT, updated_at TEXT, created_at TEXT, shamsi_date TEXT, description TEXT, custom_fields TEXT, sort_order INTEGER)");
    legacy.close();
    const db = require('../src/database');
    db.initDb();
    const task = db.createTask({ title: 'Review checkout', jira_key: 'pay-5', gitlab_mr: 'team/app!271', custom_fields: { Project: 'Checkout' } });
    const data = db.exportAllData();
    db.importAllData(data);
    assert.equal(db.getTask(task.id).jira_key, 'PAY-5');
    assert.equal(db.getTask(task.id).gitlab_mr, 'team/app!271');
    delete data.tasks[0].gitlab_mr;
    delete data.tasks[0].jira_key;
    db.importAllData(data);
    assert.equal(db.getTask(task.id).jira_key, null);
    assert.equal(db.getTask(task.id).gitlab_mr, null);
    let openedBackups = false;
    let openedUpdate = false;
    let gitlabConnected = false;
    let mrLoads = 0;
    let connected = false;
    const branch = 'https://git.example.org/team/app/-/tree/feat/update-react';
    const botComment = '[Sara|[https://git.example.org/sara](https://git.example.org/sara)] mentioned this issue in ' +
      '[a merge request|[https://git.example.org/team/app/-/merge_requests/271](https://git.example.org/team/app/-/merge_requests/271)] of ' +
      '[Team / App|[https://git.example.org/team/app](https://git.example.org/team/app)] on branch ' +
      '[feat/update-react|[' + branch + '\\]:{quote}feat(platform)](' + branch + ']\\:{quote}feat\\(platform\\)): upgrade React and Node and migrate to Vite{quote}';
    const handlers = {
      'tasks:getAll': db.getAllTasks, 'tasks:update': db.updateTask, 'tasks:getDraft': db.getDraft,
      'comments:getAll': db.getComments, 'comments:getCounts': db.getCommentCounts,
      'categories:getAll': db.getAllCategories, 'calendar:getContributions': db.getCommentContributions,
      'app:checkForUpdate': () => ({ currentVersion: '1', latestVersion: '2', releaseUrl: 'https://github.com/mr-farshad-r/my-secretary/releases/latest' }),
      'app:openRelease': url => { openedUpdate = url.endsWith('/releases/latest'); },
      'settings:openBackups': () => { openedBackups = true; },
      'settings:get': () => ({}), 'ai:getSettings': () => ({ providers: [], secureStorage: true }),
      'figma:settings': () => ({ connected: false }),
      'figma:connect': ({ token }) => ({ connected: token === 'demo-design' }),
      'figma:design': url => ({
        file: 'Checkout', frame: 'Payment form', url, text: ['Confirm order'],
        preview: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
        comments: [{ id: '1', author: 'Sara', body: 'Make the button green' }],
      }),
      'gitlab:settings': () => ({ connected: gitlabConnected }),
      'gitlab:connect': ({ site, token }) => ({ site, connected: gitlabConnected = site === 'https://git.example.org' && token === 'demo-key' }),
      'gitlab:disconnect': () => ({ connected: gitlabConnected = false }),
      'gitlab:mergeRequest': input => {
        if (!/27[12]/.test(input)) throw new Error('Merge request unavailable');
        mrLoads++;
        return {
          ref: input.includes('272') ? 'team/app!272' : 'team/app!271', url: 'https://git.example.org/team/app/-/merge_requests/271',
          title: 'Add a payment review step', source: 'feat/payment-review', target: 'main', state: 'opened',
          labels: ['Frontend', 'Checkout', 'Ready for review'], files: '12', comments: 1,
          description: '**Review the order** before confirming payment.\n\n- Show the final price and card.\n- Keep the selected card when navigating back.\n![Payment review preview](https://example.org/preview)',
          pipeline: 'success', author: 'Nina', assignees: ['Nina'], reviewers: ['Sara', 'Ali'], conflicts: input.includes('272'),
          mergeStatus: 'mergeable', updated: '2026-12-27T09:00:00Z', created: '2026-12-26T14:00:00Z',
        };
      },
      'gitlab:notes': () => ({ more: false, comments: [
        { author: 'Ali', created: '2026-12-27T08:30:00Z', body: 'Checked the **checkout** flow.' },
      ] }),
      'jira:settings': () => ({ connected }),
      'jira:connect': ({ site, token }) => ({ site, connected: connected = token === 'demo' && site === 'https://team.example.org' }),
      'jira:disconnect': () => ({ connected: connected = false }),
      'jira:columns': () => ({ matches: [{ board: 'Payments', column: 'In review' }], next: null }),
      'jira:issue': key => ({
        key, summary: key === 'PAY-12' ? 'Review checkout flow' : 'Review payment method', type: key === 'PAY-12' ? 'Task' : 'Subtask', status: 'In progress',
        created: '2026-10-12T10:00:00Z', updated: '2026-11-12T11:00:00Z',
        components: 'Checkout, Wallet', function: 'Engineering', sprint: 'Sprint 8, Sprint 9', activeSprint: 'Sprint 9',
        url: 'https://team.example.org/browse/' + key,
        rendered: key === 'PAY-12' ? {
          description: '<p>Check the <strong>review screen</strong> before release. See <a href="/browse/PAY-10">checkout story</a>.</p>',
          storyDescription: '<p>Customers can review their <em>payment method</em> before confirming.</p>',
          acceptanceCriteria: '<ol><li>Show the selected card and total.</li><li>Allow customers to change cards.</li></ol>',
        } : null,
        storyDescription: 'Customers can review their payment method before confirming.',
        acceptanceCriteria: 'Show the selected card and total.\nAllow customers to change cards.',
        tracking: { original: '1d', spent: 5400, remaining: '6h 30m' },
        assignee: 'Sara', reporter: 'Ali', priority: 'High', description: 'Check the review screen before release.',
        related: key === 'PAY-12' ? [{ relation: 'Parent', key: 'PAY-10', summary: 'Checkout story' },
          { relation: 'Subtask', key: 'PAY-13', summary: 'Review payment method', status: 'In progress', statusCategory: 'indeterminate', assignee: 'Nina' },
          { relation: 'Subtask', key: 'PAY-14', summary: 'Verify checkout totals', status: 'Done', statusCategory: 'done', assignee: 'Sara' },
          { relation: 'Subtask', key: 'PAY-15', summary: 'Check receipt layout', status: 'To do', assignee: 'Unassigned' }] : [],
      }),
      'jira:comments': (_, offset) => ({ total: 3, comments: offset ? [
        { author: 'Sara', created: '2026-12-01T10:00:00Z', body: '<img src=x>' },
      ] : [
        { author: 'GitLab Bot', created: '2026-12-27T06:06:29Z', body: botComment },
        { author: 'Sara', created: '2026-12-01T10:00:00Z', body: 'تغییرات بررسی شد', renderedBody: '<p><strong>تغییرات</strong> بررسی شد</p>' },
      ] }),
    };
    for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, (_, ...args) => handler(...args));
    const win = new BrowserWindow({ show: false, width: 900, height: 650, webPreferences: {
      preload: path.join(__dirname, '../src/preload.js'), backgroundThrottling: false,
    } });
    const run = script => win.webContents.executeJavaScript(script);
    async function waitFor(condition) {
      for (let i = 0; i < 80; i++) {
        if (await run(condition)) return;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      throw new Error('Timed out waiting for ' + condition);
    }
    const capture = async name => {
      if (!process.argv[2]) return;
      await new Promise(resolve => setTimeout(resolve, 220));
      fs.writeFileSync(path.join(process.argv[2], name + '.png'), (await win.webContents.capturePage()).resize({ width: 900 }).toPNG());
    };
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    await waitFor('document.querySelectorAll(".task-card").length > 0');
    await waitFor('!updateBanner.classList.contains("hidden")');
    await run('updateNowBtn.click()');
    await waitFor('updateMessage.textContent.includes("Backup saved") && !updateNowBtn.disabled');
    assert(openedUpdate);
    await run('dismissUpdateBtn.click(); applyMotionSetting(false); openSettings()');
    await run("selectSettings('settingsBackups'); openBackupsBtn.click()");
    await waitFor('openBackupsBtn.offsetWidth > 0');
    assert(openedBackups);
    for (const id of ['General', 'Calendar', 'AI', 'Backups', 'Shortcuts', 'Jira']) {
      await run(`document.querySelector('[aria-controls="settings${id}"]').click()`);
      assert(await run(`document.getElementById('settings${id}').offsetWidth > 0 && document.querySelectorAll('.settings-panel:not(.hidden)').length === 1`));
    }
    await waitFor('jiraStatus.textContent.includes("No token")');
    await capture('jira-settings');
    await run('jiraApi.value="https://team.example.org"; jiraToken.value="demo"; jiraConnect.click()');
    await waitFor('jiraStatus.textContent.includes("Token saved") && !jiraToken.value');
    assert(connected);
    await run("selectSettings('settingsGitlab')");
    await waitFor('gitlabStatus.textContent.includes("No token")');
    await capture('gitlab-settings');
    await run('gitlabApi.value="https://git.example.org"; gitlabToken.value="demo-key"; gitlabConnect.click()');
    await waitFor('gitlabStatus.textContent.includes("Token saved") && !gitlabToken.value');
    assert(gitlabConnected && connected);
    await run("selectSettings('settingsFigma')");
    await waitFor('figmaStatus.textContent.includes("No token")');
    await run('figmaToken.value="demo-design"; figmaConnect.click()');
    await waitFor('figmaStatus.textContent.includes("Token saved") && !figmaToken.value');
    await run('closeSettings(); openModal(tasks[0])');
    await run('taskJira.open=true; jiraInput.value="PAY-12"; jiraLink.click()');
    await waitFor('jiraResult.textContent.includes("بررسی")');
    assert.equal(db.getTask(task.id).jira_key, 'PAY-12');
    assert(await run('jiraResult.textContent.includes("Checkout story")'));
    await waitFor('document.activeElement === taskTitle');
    if (process.argv[2]) await new Promise(resolve => setTimeout(resolve, 300));
    await run('document.querySelector("#modalOverlay .modal").scrollTop += taskJira.getBoundingClientRect().top - 115');
    assert(await run(`jiraResult.querySelectorAll('.jira-subtasks tbody tr').length === 3 &&
      jiraResult.querySelector('.jira-subtasks tbody td:last-child').textContent === 'Nina' &&
      jiraResult.querySelectorAll('.jira-related').length === 1`));
    assert.deepEqual(await run(`Array.from(jiraResult.querySelectorAll('article a'), a => a.textContent)`),
      ['Sara', 'a merge request', 'Team / App', 'feat/update-react']);
    assert.equal(await run('jiraResult.querySelector("article a:last-of-type").href'), branch);
    assert.equal(await run('jiraResult.querySelector("blockquote").textContent'), 'feat(platform): upgrade React and Node and migrate to Vite');
    assert(await run('jiraResult.querySelector("article .jira-rich strong").textContent === "تغییرات"'));
    assert(await run(`renderJiraField('[Branch|https://example.org/branch]:{quote}title{quote}', '<p>[Branch|https://example.org/branch]:{quote}title{quote}</p>').querySelector('blockquote').textContent === 'title'`));
    await run('jiraResult.scrollTop = jiraResult.querySelector(".jira-subtasks").getBoundingClientRect().top - jiraResult.getBoundingClientRect().top - 35');
    await capture('jira-task');
    assert(await run(`['fontSize', 'padding', 'borderRadius', 'backgroundColor', 'lineHeight'].every(prop =>
      getComputedStyle(document.querySelector('.jira-card-badge'))[prop] === getComputedStyle(document.querySelector('.field-count-badge'))[prop])`));
    await run('jiraResult.querySelector("h4 button").click()');
    await waitFor('jiraDialog.open && jiraDetails.textContent.includes("In review")');
    assert(await run(`['Created','Updated','1h 30m','6h 30m','Check the review screen','Checkout story'].every(text => jiraDetails.textContent.includes(text))`));
    assert(await run(`['Component/s', 'Checkout, Wallet', 'Function', 'Engineering', 'Sprint 8, Sprint 9',
      'Active Sprint', 'Story Description', 'Customers can review', 'Acceptance-Criteria', 'change cards.', 'Nina']
      .every(text => jiraDetails.textContent.includes(text))`));
    assert(await run(`jiraDetails.querySelector('.jira-rich strong').textContent === 'review screen' &&
      jiraDetails.querySelector('.jira-rich a').href === 'https://team.example.org/browse/PAY-10' &&
      jiraDetails.querySelector('.jira-rich em').textContent === 'payment method' &&
      jiraDetails.querySelectorAll('.jira-rich ol li').length === 2`));
    assert(await run(`(() => {
      const field = renderJiraField('', '<script>bad()</script><p style="color:red" onclick="bad()">سلام</p><img src="x"><a href="javascript:bad()">label</a><table><tr><td>Cell</td></tr></table>');
      return !field.querySelector('script,img,[style],[onclick],[href]') && field.querySelector('td').textContent === 'Cell' && field.querySelector('p').dir === 'auto';
    })()`));
    assert(await run(`(() => {
      const field = renderJiraField(['h3. Scope', '* *Bold*', '* [Docs|https://example.org]', '||Key||Value||', '|A|B|', '{code:js}', '<tag>', '{code}'].join(String.fromCharCode(10)));
      return field.querySelector('h3').textContent === 'Scope' && field.querySelector('li strong').textContent === 'Bold' &&
        field.querySelector('li a').textContent === 'Docs' && field.querySelectorAll('th').length === 2 && field.querySelector('pre').textContent === '<tag>';
    })()`));
    assert(await run(`renderJiraField('*Ready*', '<p>*Ready*</p>').querySelector('strong').textContent === 'Ready'`));
    await capture('jira-details');
    assert(await run('jiraDetails.querySelectorAll(".jira-subtasks th").length === 4 && jiraDetails.querySelectorAll("article a").length === 4'));
    await run('jiraDetails.querySelector(".jira-subtasks tbody tr td:nth-child(2)").click()');
    await waitFor('jiraDialogTitle.textContent === "PAY-13" && jiraDetails.textContent.includes("Subtask")');
    await run('jiraBack.click()');
    await waitFor('jiraDialogTitle.textContent === "PAY-12" && jiraDetails.textContent.includes("Checkout story")');
    await run('jiraClose.click()');
    assert(await run('!jiraDialog.open && !modalOverlay.classList.contains("hidden") && taskJiraPanel.key === "PAY-12"'));
    await run('jiraResult.lastElementChild.click()');
    await waitFor('jiraResult.textContent.includes("<img src=x>") && !jiraResult.querySelector("img")');
    assert.equal(await run('taskAiContext().then(task => "jira_key" in task)'), false);
    await run('taskJira.open=false; taskGitlab.open=true; gitlabInput.value="https://git.example.org/team/app/-/merge_requests/271"; gitlabLink.click()');
    await waitFor('gitlabResult.textContent.includes("Ready for review")');
    assert.equal(db.getTask(task.id).gitlab_mr, 'team/app!271');
    assert.equal(db.getTask(task.id).jira_key, 'PAY-12');
    assert(await run(`['Files changed', '12', 'Sara, Ali', 'Review the order'].every(text => gitlabResult.textContent.includes(text)) &&
      !gitlabResult.querySelector('img') && document.querySelector('.gitlab-card-badge').textContent.includes('app!271')`));
    assert.equal(await run('taskAiContext().then(task => "gitlab_mr" in task)'), false);
    await run('gitlabLink.click()');
    await waitFor('gitlabResult.textContent.includes("Ready for review")');
    assert.equal(mrLoads, 3);
    await run('gitlabResult.querySelector("button").click()');
    await waitFor('gitlabDialog.open && gitlabDetails.querySelector("article strong") && gitlabDetails.textContent.includes("Checked the checkout")');
    if (process.argv[2]) win.setSize(900, 830);
    await capture('gitlab-details');
    await run('gitlabClose.click(); gitlabInput.value="bad"; gitlabLink.click()');
    await waitFor('gitlabFeedback.textContent.includes("unavailable")');
    assert.equal(db.getTask(task.id).gitlab_mr, 'team/app!271');
    await run('gitlabInput.value="team/app!272"; gitlabLink.click()');
    await waitFor('gitlabResult.textContent.includes("Ready for review")');
    await run('taskJira.open=true; jiraInput.value="PAY-13"; jiraLink.click()');
    await waitFor('jiraResult.textContent.includes("Review payment method")');
    const designs = ['https://www.figma.com/design/abc?node-id=1-2', 'https://www.figma.com/design/abc?node-id=3-4'];
    for (const url of designs) {
      await run(`taskFigma.open=true; figmaInput.value="${url}"; figmaLink.click()`);
      await waitFor('figmaResult.querySelector("img")?.naturalWidth === 1');
    }
    await run('figmaResult.querySelector("button").click()');
    assert(await run('figmaDialog.open && figmaDetails.textContent.includes("Make the button green")'));
    await run('figmaClose.click()');
    const context = await run('taskAiContext()');
    assert.equal(context.sources.length, 6);
    assert.deepEqual(context.sources.filter(s => s.service === 'figma').map(s => s.ref), designs);
    for (const value of ['Confirm order', 'Make the button green', 'Checked the **checkout**', 'Show the selected card']) {
      assert(JSON.stringify(context).includes(value));
    }
    assert(!JSON.stringify(context).includes('data:image'));
    assert((await run('taskAiContext().then(sourceWarnings)')).includes('team/app!272'));
    db.importAllData(db.exportAllData());
    assert.deepEqual(db.getTask(task.id).extra_links, { figma: designs, jira: ['PAY-13'], gitlab: ['team/app!272'] });
    for (const id of ['jira', 'gitlab', 'figma']) {
      await run(id + 'Unlink.click()');
      await waitFor(id + 'Result.childElementCount > 0');
    }
    assert.deepEqual(db.getTask(task.id).extra_links.figma, [designs[0]]);
    await run('figmaUnlink.click()');
    await waitFor('tasks[0].extra_links.figma.length === 0');
    assert.deepEqual(db.getTask(task.id).extra_links, { figma: [], jira: [], gitlab: [] });
    await run('closeModal()');
    await run('openModal(tasks[0])');
    await run('taskGitlab.open=true');
    await waitFor('gitlabResult.textContent.includes("Ready for review")');
    await run('gitlabUnlink.click()');
    await waitFor('tasks[0].gitlab_mr === null && !gitlabResult.textContent');
    assert.equal(db.getTask(task.id).gitlab_mr, null);
    await run('taskJira.open=true');
    await waitFor('jiraResult.textContent.includes("Checkout story")');
    await run('jiraUnlink.click()');
    await waitFor('tasks[0].jira_key === null && !jiraResult.textContent');
    assert.equal(db.getTask(task.id).jira_key, null);
    console.log('Legacy migration, Jira and GitLab backups, settings, linking, comments, multiple links, Figma previews, AI source comparison and unlinking passed');
    app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
