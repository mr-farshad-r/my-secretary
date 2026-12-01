const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1100, height: 900 });
  try {
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    await win.webContents.executeJavaScript(`(async () => {
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      const wait = () => new Promise(resolve => setTimeout(resolve, 30));
      const originalApi = window.api;
      const calls = [], canceled = [];
      let config = { secureStorage: true, providers: [{ id: 'one', name: 'My provider', type: 'openai', baseUrl: 'https://example.test/v1', hasKey: true, models: [{ id: 'model-a', name: 'Model A' }, { id: 'model-b', name: 'Model B' }] }], defaultModel: { providerId: 'one', modelId: 'model-a' } };
      let deferred = null;
      window.api = { comments: { getAll: async () => [{ kind: 'comment', body: 'Important context' }] }, ai: {
        getSettings: async () => structuredClone(config),
        saveProvider: async input => { calls.push(input); return { ...structuredClone(config), savedProviderId: 'one' }; },
        discoverModels: async () => structuredClone(config),
        setSummaryLanguage: async language => { config.summaryLanguage = language; return structuredClone(config); },
        setDefault: async selection => { config.defaultModel = selection; return structuredClone(config); },
        cancel: async id => { canceled.push(id); },
        ask: async input => { calls.push(input); if (deferred) return new Promise(resolve => deferred.resolve = resolve); return { text: '**AI answer** <script>alert(1)</script>', provider: 'My provider', model: input.selection?.modelId || config.defaultModel.modelId }; },
      } };
      editingTaskId = 'task-a'; editingBaseTask = { id: 'task-a', title: 'Task A' };
      aiElement('taskId').value = 'task-a';
      aiElement('taskTitle').value = 'Task A';
      aiElement('taskDescription').value = 'Original requirements';
      resetTaskAi();
      await loadAiSettings();
      aiElement('aiProvider').value = 'one'; fillAiProvider();
      assert(aiElement('aiApiKey').value === '' && aiElement('aiApiKey').placeholder.includes('Saved'), 'Saved key never exposed');
      aiElement('aiDefaultModel').value = modelValue({ providerId: 'one', modelId: 'model-b' });
      aiElement('aiDefaultModel').dispatchEvent(new Event('change'));
      await wait();
      assert(config.defaultModel.modelId === 'model-b', 'Default saved');
      await generateTaskSummary();
      assert(!aiElement('descriptionSummary').classList.contains('hidden'), 'Summary tab visible');
      assert(aiElement('taskDescription').value === 'Original requirements', 'Original preserved');
      assert(!aiElement('aiSummaryContent').querySelector('script'), 'Summary sanitized');
      const count = calls.length;
      await generateTaskSummary();
      assert(calls.length === count, 'Unchanged summary reused');
      aiElement('taskDescription').value = 'Changed requirements';
      await generateTaskSummary();
      assert(calls.length === count + 1, 'Summary refreshed after edit');
      aiElement('aiSummaryLanguage').value = 'fa';
      aiElement('aiSummaryLanguage').dispatchEvent(new Event('change'));
      await wait();
      assert(config.summaryLanguage === 'fa', 'Summary language preference saved');
      await generateTaskSummary();
      assert(aiElement('aiSummaryContent').dir === 'rtl' && aiElement('aiSummaryContent').lang === 'fa', 'Persian summary RTL');
      aiElement('aiSummaryLanguage').value = 'en';
      aiElement('aiSummaryLanguage').dispatchEvent(new Event('change'));
      await wait();
      await generateTaskSummary();
      assert(aiElement('aiSummaryContent').dir === 'ltr', 'English summary LTR');
      await openTaskChat();
      assert(aiElement('taskChatDialog').open, 'Chat sheet opened');
      aiElement('taskChatModel').value = modelValue({ providerId: 'one', modelId: 'model-a' });
      aiElement('taskChatModel').dispatchEvent(new Event('change'));
      aiElement('taskChatInput').value = 'What next?';
      await sendTaskChat({ preventDefault() {} });
      assert(calls.at(-1).selection.modelId === 'model-a' && config.defaultModel.modelId === 'model-b', 'Temporary override preserves default');
      assert(calls.at(-1).task.activity[0].body === 'Important context', 'Task activity included');
      assert(currentTaskAiSession().messages.length === 2, 'Conversation keeps turn history');
      assert(!aiElement('taskChatMessages').querySelector('script'), 'Chat sanitized');
      let copied = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copied = text; } } });
      aiElement('taskChatMessages').querySelector('.copy-chat-response').click();
      await wait();
      assert(copied === currentTaskAiSession().messages[1].content, 'Copy response copies original text');
      currentTaskAiSession().messages[1].content = 'پاسخ فارسی';
      renderTaskChat();
      assert(getComputedStyle(aiElement('taskChatMessages').querySelector('.assistant .md-preview p')).direction === 'rtl', 'Persian chat auto RTL');
      currentTaskAiSession().messages[1].content = 'English answer';
      renderTaskChat();
      assert(getComputedStyle(aiElement('taskChatMessages').querySelector('.assistant .md-preview p')).direction === 'ltr', 'English chat auto LTR');
      assert(aiElement('taskChatInput').dir === 'auto' && document.querySelector('.task-chat-notice').textContent.includes('not saved'), 'Temporary notice and automatic input direction');
      deferred = {};
      aiElement('taskChatInput').value = 'Pending question';
      const pending = sendTaskChat({ preventDefault() {} });
      await wait();
      stopTaskChat();
      assert(canceled.length && aiElement('taskChatInput').value === 'Pending question', 'Stop cancels and restores question');
      deferred.resolve({ text: 'Late answer', provider: 'My provider', model: 'model-a' });
      await pending;
      assert(currentTaskAiSession().messages.length === 2, 'Late canceled response ignored');
      deferred = null;
      editingTaskId = 'task-b'; editingBaseTask = { id: 'task-b' }; resetTaskAi();
      assert(!aiElement('taskChatDialog').open && currentTaskAiSession().messages.length === 0, 'Task switch isolates chat and closes sheet');
      assert(aiElement('descriptionSummary').classList.contains('hidden'), 'Task switch restores Original');
      editingTaskId = 'task-a'; resetTaskAi();
      assert(currentTaskAiSession().messages.length === 2, 'Task conversation restored within session');
      config.defaultModel = null;
      currentTaskAiSession().summary = null;
      await generateTaskSummary(true);
      assert(aiElement('aiSummaryStatus').textContent.includes('Settings'), 'Missing configuration actionable');
      config.defaultModel = { providerId: 'one', modelId: 'model-a' };
      await loadAiSettings();
      aiElement('aiProvider').value = 'one'; fillAiProvider();
      document.getElementById('settingsOverlay').classList.remove('hidden');
      document.getElementById('aiSettingsTitle').scrollIntoView({ block: 'start' });
    })().catch(error => { console.error(error.stack); throw error; })`);
    await new Promise(resolve => setTimeout(resolve, 250));
    fs.writeFileSync('/tmp/secretary-ai-settings.png', (await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`(async () => { document.getElementById('settingsOverlay').classList.add('hidden'); document.getElementById('modalOverlay').classList.remove('hidden'); await openTaskChat(); })()`);
    await new Promise(resolve => setTimeout(resolve, 150));
    fs.writeFileSync('/tmp/secretary-ai-chat.png', (await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`document.documentElement.dataset.theme = 'dark';`);
    await new Promise(resolve => setTimeout(resolve, 150));
    fs.writeFileSync('/tmp/secretary-ai-chat-dark.png', (await win.webContents.capturePage()).toPNG());
    console.log('AI UI checks passed: settings, summary caching, original preserved, task context, chat history, model override, cancellation, task isolation');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { win.destroy(); app.exit(process.exitCode || 0); }
});
