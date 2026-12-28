let aiSettings = { providers: [], defaultModel: null };
const taskAiSessions = new Map();
let activeTaskAiKey = null;
let summaryTabActive = false;
const aiElement = id => document.getElementById(id);
const modelValue = selection => selection ? JSON.stringify(selection) : '';
const readModel = value => value ? JSON.parse(value) : null;

function aiStatus(id, text, error = false) {
  const element = aiElement(id);
  element.textContent = text;
  element.classList.toggle('ai-error', error);
}
function populateAiModels(select, defaultLabel) {
  const previous = select.value;
  select.replaceChildren(new Option(defaultLabel, ''));
  for (const provider of aiSettings.providers) {
    const group = document.createElement('optgroup');
    group.label = provider.name;
    for (const model of provider.models) group.append(new Option(model.name, modelValue({ providerId: provider.id, modelId: model.id })));
    select.append(group);
  }
  select.value = [...select.options].some(option => option.value === previous) ? previous : '';
}
function aiModelLabel(selection) {
  if (!selection) return 'No default model selected';
  const provider = aiSettings.providers.find(item => item.id === selection.providerId);
  return `${provider?.name || 'Provider'} · ${selection.modelId}`;
}
function renderAiSettings(selectedId = aiElement('aiProvider').value) {
  const select = aiElement('aiProvider');
  select.replaceChildren(new Option('New connection', ''));
  aiSettings.providers.forEach(provider => select.append(new Option(provider.name, provider.id)));
  select.value = aiSettings.providers.some(provider => provider.id === selectedId) ? selectedId : '';
  fillAiProvider();
  populateAiModels(aiElement('aiDefaultModel'), 'Choose a default model');
  aiElement('aiDefaultModel').value = modelValue(aiSettings.defaultModel);
  aiElement('aiSummaryLanguage').value = aiSettings.summaryLanguage || 'en';
}
function fillAiProvider() {
  const provider = aiSettings.providers.find(item => item.id === aiElement('aiProvider').value);
  aiElement('aiProviderName').value = provider?.name || '';
  aiElement('aiProviderType').value = provider?.type || 'openai';
  aiElement('aiBaseUrl').value = provider?.baseUrl || 'https://api.openai.com/v1';
  aiElement('aiApiKey').value = '';
  aiElement('aiApiKey').placeholder = provider?.hasKey ? 'Saved securely · leave blank to keep' : 'Enter API key';
  aiElement('aiFetchModels').disabled = !provider;
  aiElement('aiDeleteProvider').disabled = !provider;
}
async function loadAiSettings() {
  aiStatus('aiSettingsStatus', 'Loading AI connections…');
  try {
    aiSettings = await window.api.ai.getSettings();
    renderAiSettings();
    aiStatus('aiSettingsStatus', aiSettings.secureStorage ? '' : 'Secure key storage is unavailable. Unlock your system keychain to save a connection.', !aiSettings.secureStorage);
  } catch (error) { aiStatus('aiSettingsStatus', error.message, true); }
}
async function aiSettingsAction(work) {
  const controls = [...aiElement('aiSettingsTitle').closest('section').querySelectorAll('button, input, select')];
  controls.forEach(control => control.disabled = true);
  aiStatus('aiSettingsStatus', 'Saving…');
  try { await work(); }
  catch (error) { aiStatus('aiSettingsStatus', error.message, true); }
  finally {
    controls.forEach(control => control.disabled = false);
    aiElement('aiFetchModels').disabled = !aiElement('aiProvider').value;
    aiElement('aiDeleteProvider').disabled = !aiElement('aiProvider').value;
  }
}
function currentTaskAiSession() {
  if (!activeTaskAiKey) resetTaskAi();
  return taskAiSessions.get(activeTaskAiKey);
}
function cancelAiSummary(session) {
  if (session?.summaryRequest) {
    window.api.ai.cancel(session.summaryRequest).catch(() => {});
    session.summaryRequest = null;
  }
}
function stopTaskChat() {
  const session = currentTaskAiSession();
  if (!session.pending) return;
  const { requestId, question } = session.pending;
  session.pending = null;
  window.api.ai.cancel(requestId).catch(() => {});
  aiElement('taskChatInput').value = question;
  renderTaskChat();
  aiStatus('taskChatStatus', 'Request stopped. Your question is ready to retry.');
}
function closeTaskAi() {
  const session = taskAiSessions.get(activeTaskAiKey);
  cancelAiSummary(session);
  if (session?.pending) stopTaskChat();
  if (aiElement('taskChatDialog').open) aiElement('taskChatDialog').close();
}
function resetTaskAi() {
  closeTaskAi();
  activeTaskAiKey = editingTaskId || `new-${crypto.randomUUID()}`;
  if (!taskAiSessions.has(activeTaskAiKey)) taskAiSessions.set(activeTaskAiKey, { messages: [], summary: null, selection: null, answerLength: 'medium', draft: '' });
  selectDescriptionTab(false);
  aiElement('aiSummaryContent').replaceChildren();
  aiElement('aiSummaryModel').textContent = '';
  aiElement('regenerateSummary').disabled = false;
  aiStatus('aiSummaryStatus', '');
}
function selectDescriptionTab(summary) {
  summaryTabActive = summary;
  for (const [id, active] of [['descriptionOriginalTab', !summary], ['descriptionSummaryTab', summary]]) {
    aiElement(id).setAttribute('aria-selected', String(active));
    aiElement(id).tabIndex = active ? 0 : -1;
  }
  aiElement('descriptionOriginal').classList.toggle('hidden', summary);
  aiElement('descriptionSummary').classList.toggle('hidden', !summary);
}

function invalidateLinkedSummary() {
  const session = taskAiSessions.get(activeTaskAiKey);
  if (!session) return;
  cancelAiSummary(session);
  session.summary = null;
  aiElement('aiSummaryContent').replaceChildren();
  aiElement('aiSummaryModel').textContent = '';
  aiElement('regenerateSummary').disabled = false;
  aiStatus('aiSummaryStatus', 'Links changed. Regenerate to compare the current sources.');
}

async function linkedSource(service, ref) {
  const api = window.api[service];
  const source = { service, ref };
  try {
    if (service === 'figma') {
      const { file, frame, text, truncated, scope, size, updated, comments, commentsUnavailable } = await api.design(ref, false);
      Object.assign(source, { file, frame, text, truncated, scope, size, updated, comments, commentsUnavailable });
    } else {
      const jira = service === 'jira';
      const { rendered, url, comments, ...fields } = jira ? await api.issue(ref) : await api.mergeRequest(ref);
      Object.assign(source, fields);
      try {
        const page = await (jira ? api.comments(ref, 0) : api.notes(ref, 1));
        source.comments = page.comments.map(({ author, body, created }) => ({ author, body, created }));
        source.moreComments = Boolean(page.more || page.total > source.comments.length);
      } catch {
        source.commentsUnavailable = true;
      }
    }
    if (source.comments?.length > 10) {
      source.comments = source.comments.slice(0, 10);
      source.moreComments = true;
    }
  } catch {
    source.unavailable = true;
  }
  return source;
}

async function linkedContext(links, active) {
  const refs = Object.entries(links).flatMap(([service, values]) => values.map(ref => [service, ref]));
  const sources = [];
  if (!refs.length) return sources;
  const limit = Math.min(14000, Math.floor(100000 / refs.length));
  // Limit parallel API requests and reserve space for each linked source.
  for (let i = 0; i < refs.length && active(); i += 3) {
    const batch = await Promise.all(refs.slice(i, i + 3).map(([service, ref]) => linkedSource(service, ref)));
    for (const source of batch) {
      if (JSON.stringify(source).length > limit) {
        const { service, ref, conflicts, mergeStatus, commentsUnavailable, comments, ...details } = source;
        const commentBudget = comments?.length ? Math.floor(limit / 4) : 0;
        sources.push({
          service, ref, conflicts, mergeStatus, commentsUnavailable, truncated: true,
          excerpt: JSON.stringify(details).slice(0, limit - commentBudget),
          recentDiscussion: commentBudget ? JSON.stringify(comments).slice(0, commentBudget) : undefined,
        });
      } else sources.push(source);
    }
  }
  return sources;
}

function sourceWarnings(task) {
  return (task.sources || []).flatMap(source => {
    const warnings = [];
    if (source.truncated) warnings.push('Shortened context for ' + source.ref);
    if (source.unavailable) warnings.push('Could not check ' + source.ref);
    if (source.commentsUnavailable) warnings.push('Comments unavailable for ' + source.ref);
    if (source.conflicts || source.mergeStatus === 'conflict') warnings.push('GitLab reports merge conflicts in ' + source.ref);
    return warnings;
  }).join(' · ');
}

async function taskAiContext(active = () => true) {
  const taskId = editingTaskId;
  const task = { ...editingBaseTask, ...collectFormData() };
  const links = taskLinks(task);
  delete task.extra_links;
  delete task.jira_key;
  delete task.gitlab_mr;
  task.category = categories.find(item => item.id === task.category_id)?.name || 'No category';
  task.activity = taskId ? await window.api.comments.getAll(taskId) : [];
  const sources = await linkedContext(links, active);
  if (sources.length) task.sources = sources;
  return task;
}
async function generateTaskSummary(force = false) {
  selectDescriptionTab(true);
  const session = currentTaskAiSession();
  const key = activeTaskAiKey;
  if (session.summaryRequest) return;
  const requestId = crypto.randomUUID();
  session.summaryRequest = requestId;
  aiElement('regenerateSummary').disabled = true;
  aiStatus('aiSummaryStatus', 'Preparing summary…');
  try {
    const task = await taskAiContext(() => session.summaryRequest === requestId);
    if (session.summaryRequest !== requestId || key !== activeTaskAiKey) return;
    const fingerprint = JSON.stringify(task);
    aiSettings = await window.api.ai.getSettings();
    if (session.summaryRequest !== requestId || key !== activeTaskAiKey) return;
    const cached = session.summary;
    if (!force && cached?.fingerprint === fingerprint && cached.selection === modelValue(aiSettings.defaultModel) && cached.language === (aiSettings.summaryLanguage || 'en')) {
      aiElement('aiSummaryContent').innerHTML = renderNoteMarkdown(cached.text);
      aiElement('aiSummaryContent').dir = cached.language === 'fa' ? 'rtl' : 'ltr';
      aiElement('aiSummaryContent').lang = cached.language;
      aiElement('aiSummaryModel').textContent = cached.label;
      aiStatus('aiSummaryStatus', sourceWarnings(task));
      return;
    }
    if (!aiSettings.defaultModel) throw new Error('Add an AI connection and choose a default model in Settings first.');
    aiStatus('aiSummaryStatus', 'Summarizing task…');
    const result = await window.api.ai.ask({ requestId, mode: 'summary', task });
    if (session.summaryRequest !== requestId || key !== activeTaskAiKey) return;
    session.summary = { text: result.text, label: `${result.provider} · ${result.model}`, fingerprint, selection: modelValue(aiSettings.defaultModel), language: result.summaryLanguage || aiSettings.summaryLanguage || 'en' };
    aiElement('aiSummaryContent').innerHTML = renderNoteMarkdown(result.text);
    aiElement('aiSummaryContent').dir = session.summary.language === 'fa' ? 'rtl' : 'ltr';
    aiElement('aiSummaryContent').lang = session.summary.language;
    aiElement('aiSummaryModel').textContent = session.summary.label;
    aiStatus('aiSummaryStatus', sourceWarnings(task));
  } catch (error) {
    if (session.summaryRequest === requestId && key === activeTaskAiKey) aiStatus('aiSummaryStatus', error.message, true);
  } finally {
    if (session.summaryRequest === requestId) {
      session.summaryRequest = null;
      if (key === activeTaskAiKey) aiElement('regenerateSummary').disabled = false;
    }
  }
}
function renderTaskChat() {
  const session = currentTaskAiSession();
  const list = aiElement('taskChatMessages');
  list.replaceChildren();
  const messages = [...session.messages, ...(session.pending ? [{ role: 'user', content: session.pending.question }] : [])];
  if (!messages.length) {
    const hint = document.createElement('p');
    hint.className = 'ai-hint';
    hint.textContent = 'Ask about requirements, blockers, decisions, or next steps. Answers use task activity, linked Jira and GitLab details, Figma text and recent comments. Chat history stays in this app session.';
    list.append(hint);
  }
  for (const message of messages) {
    const row = document.createElement('article');
    row.className = `task-chat-message ${message.role}`;
    const author = document.createElement('strong');
    author.textContent = message.role === 'user' ? 'You' : message.model || 'AI';
    const content = document.createElement('div');
    content.className = 'md-preview';
    content.dir = 'auto';
    content.innerHTML = renderNoteMarkdown(message.content);
    content.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, th, td').forEach(block => block.dir = 'auto');
    // A Persian list can start with an English term; keep its markers and items RTL.
    for (const list of content.querySelectorAll('ul, ol')) {
      list.dir = /[\u0620-\u064a\u066e-\u06d3\u06fa-\u06fc]/u.test(list.textContent) ? 'rtl' : 'ltr';
      for (const block of list.querySelectorAll('li, p')) {
        if (block.closest('ul, ol') === list) block.dir = list.dir;
      }
    }
    row.append(author);
    if (message.warning) {
      const notice = document.createElement('p');
      notice.className = 'ai-hint';
      notice.textContent = message.warning;
      row.append(notice);
    }
    row.append(content);
    if (message.role === 'assistant') {
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'btn btn-ghost btn-sm copy-chat-response';
      copy.textContent = 'Copy response';
      copy.setAttribute('aria-label', 'Copy AI response');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(message.content);
          copy.textContent = 'Copied';
          setTimeout(() => { copy.textContent = 'Copy response'; }, 2000);
        } catch { aiStatus('taskChatStatus', 'Could not copy the response. Select the text and copy it manually.', true); }
      });
      row.append(copy);
    }
    list.append(row);
  }
  if (session.pending) {
    const waiting = document.createElement('article');
    waiting.className = 'task-chat-message assistant chat-waiting';
    waiting.setAttribute('role', 'status');
    const author = document.createElement('strong');
    author.textContent = aiModelLabel(session.selection || aiSettings.defaultModel);
    const bubble = document.createElement('div');
    bubble.className = 'chat-waiting-bubble';
    const dots = document.createElement('span');
    dots.className = 'chat-typing-dots';
    dots.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < 3; index++) dots.append(document.createElement('span'));
    const label = document.createElement('span');
    label.textContent = 'Preparing your answer';
    bubble.append(dots, label);
    const hint = document.createElement('p');
    hint.className = 'ai-hint';
    hint.textContent = 'You can stop this response at any time.';
    waiting.append(author, bubble, hint);
    list.append(waiting);
  }
  aiElement('taskChatInput').disabled = Boolean(session.pending);
  aiElement('sendTaskChat').disabled = Boolean(session.pending);
  aiElement('sendTaskChat').classList.toggle('hidden', Boolean(session.pending));
  aiElement('clearTaskChat').disabled = Boolean(session.pending);
  aiElement('taskChatModel').disabled = Boolean(session.pending);
  aiElement('taskChatLength').disabled = Boolean(session.pending);
  aiElement('stopTaskChat').classList.toggle('hidden', !session.pending);
  list.scrollTop = list.scrollHeight;
}
async function openTaskChat() {
  const session = currentTaskAiSession();
  const key = activeTaskAiKey;
  aiElement('taskChatSubtitle').textContent = aiElement('taskTitle').value || 'Untitled task';
  aiElement('taskChatInput').value = session.draft || '';
  aiElement('taskChatLength').value = session.answerLength || 'medium';
  aiElement('taskChatDialog').showModal();
  renderTaskChat();
  aiStatus('taskChatStatus', 'Loading models…');
  try {
    aiSettings = await window.api.ai.getSettings();
    if (key !== activeTaskAiKey || !aiElement('taskChatDialog').open) return;
    populateAiModels(aiElement('taskChatModel'), `Default: ${aiModelLabel(aiSettings.defaultModel)}`);
    aiElement('taskChatModel').value = modelValue(session.selection);
    if (session.selection && !aiElement('taskChatModel').value) session.selection = null;
    aiStatus('taskChatStatus', aiSettings.defaultModel || session.selection ? '' : 'Add an AI connection and choose a model in Settings.');
    aiElement('taskChatInput').focus();
  } catch (error) { aiStatus('taskChatStatus', error.message, true); }
}
async function sendTaskChat(event) {
  event.preventDefault();
  const session = currentTaskAiSession();
  const question = aiElement('taskChatInput').value.trim();
  if (!question || session.pending) return;
  const key = activeTaskAiKey;
  const requestId = crypto.randomUUID();
  session.pending = { requestId, question };
  session.draft = '';
  aiElement('taskChatInput').value = '';
  renderTaskChat();
  aiStatus('taskChatStatus', '');
  try {
    const task = await taskAiContext(() => session.pending?.requestId === requestId);
    if (session.pending?.requestId !== requestId) return;
    const result = await window.api.ai.ask({ requestId, mode: 'chat', selection: session.selection, answerLength: session.answerLength || 'medium', task, messages: [...session.messages.map(({ role, content }) => ({ role, content })), { role: 'user', content: question }] });
    if (session.pending?.requestId !== requestId) return;
    session.messages.push({ role: 'user', content: question }, { role: 'assistant', content: result.text, warning: sourceWarnings(task), model: `${result.provider} · ${result.model}` });
    session.pending = null;
    if (key === activeTaskAiKey) { renderTaskChat(); aiStatus('taskChatStatus', ''); }
  } catch (error) {
    if (session.pending?.requestId !== requestId) return;
    session.pending = null;
    session.draft = question;
    if (key === activeTaskAiKey) {
      aiElement('taskChatInput').value = question;
      renderTaskChat();
      aiStatus('taskChatStatus', error.message, true);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  aiElement('aiProvider').addEventListener('change', fillAiProvider);
  aiElement('aiNewProvider').addEventListener('click', () => { aiElement('aiProvider').value = ''; fillAiProvider(); aiElement('aiProviderName').focus(); });
  aiElement('aiProviderType').addEventListener('change', () => {
    aiElement('aiBaseUrl').value = aiElement('aiProviderType').value === 'anthropic' ? 'https://api.anthropic.com/v1' : 'https://api.openai.com/v1';
  });
  aiElement('aiSaveProvider').addEventListener('click', () => aiSettingsAction(async () => {
    const result = await window.api.ai.saveProvider({ id: aiElement('aiProvider').value || undefined, name: aiElement('aiProviderName').value, type: aiElement('aiProviderType').value, baseUrl: aiElement('aiBaseUrl').value.trim(), apiKey: aiElement('aiApiKey').value });
    aiElement('aiApiKey').value = '';
    aiSettings = result;
    renderAiSettings(result.savedProviderId);
    aiStatus('aiSettingsStatus', 'Connection saved. Fetching available models…');
    aiSettings = await window.api.ai.discoverModels(result.savedProviderId);
    renderAiSettings(result.savedProviderId);
    const count = aiSettings.providers.find(item => item.id === result.savedProviderId).models.length;
    aiStatus('aiSettingsStatus', `${count} available models. Choose a default text chat model below.`);
  }));
  aiElement('aiFetchModels').addEventListener('click', () => aiSettingsAction(async () => {
    const id = aiElement('aiProvider').value;
    aiStatus('aiSettingsStatus', 'Fetching all available models…');
    aiSettings = await window.api.ai.discoverModels(id);
    renderAiSettings(id);
    aiStatus('aiSettingsStatus', `${aiSettings.providers.find(item => item.id === id).models.length} models available.`);
  }));
  aiElement('aiDeleteProvider').addEventListener('click', () => aiSettingsAction(async () => {
    aiSettings = await window.api.ai.removeProvider(aiElement('aiProvider').value);
    renderAiSettings('');
    aiStatus('aiSettingsStatus', 'Connection removed.');
  }));
  aiElement('aiDefaultModel').addEventListener('change', () => aiSettingsAction(async () => {
    try { aiSettings = await window.api.ai.setDefault(readModel(aiElement('aiDefaultModel').value)); }
    finally { aiElement('aiDefaultModel').value = modelValue(aiSettings.defaultModel); }
    aiStatus('aiSettingsStatus', aiSettings.defaultModel ? 'Default model saved.' : 'Default model cleared.');
  }));
  aiElement('aiSummaryLanguage').addEventListener('change', () => aiSettingsAction(async () => {
    try { aiSettings = await window.api.ai.setSummaryLanguage(aiElement('aiSummaryLanguage').value); }
    finally { aiElement('aiSummaryLanguage').value = aiSettings.summaryLanguage || 'en'; }
    aiStatus('aiSettingsStatus', 'Summary language saved. Chat language is unchanged.');
  }));
  aiElement('descriptionOriginalTab').addEventListener('click', () => selectDescriptionTab(false));
  aiElement('descriptionSummaryTab').addEventListener('click', () => generateTaskSummary());
  aiElement('regenerateSummary').addEventListener('click', () => generateTaskSummary(true));
  for (const id of ['descriptionOriginalTab', 'descriptionSummaryTab']) {
    aiElement(id).addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const summary = event.key === 'End' || (event.key !== 'Home' && !summaryTabActive);
      selectDescriptionTab(summary);
      aiElement(summary ? 'descriptionSummaryTab' : 'descriptionOriginalTab').focus();
      if (summary) generateTaskSummary();
    });
  }
  aiElement('taskChatButton').addEventListener('click', openTaskChat);
  aiElement('closeTaskChat').addEventListener('click', () => aiElement('taskChatDialog').close());
  aiElement('taskChatDialog').addEventListener('close', () => {
    const session = currentTaskAiSession();
    if (session.pending) stopTaskChat();
    session.draft = aiElement('taskChatInput').value;
  });
  aiElement('taskChatDialog').addEventListener('cancel', event => {
    event.preventDefault(); aiElement('taskChatDialog').close();
  });
  aiElement('taskChatDialog').addEventListener('click', event => {
    if (event.target !== aiElement('taskChatDialog')) return;
    const rect = event.target.getBoundingClientRect();
    if (event.clientY < rect.top || event.clientX < rect.left || event.clientX > rect.right) event.target.close();
  });
  aiElement('taskChatLength').addEventListener('change', () => { currentTaskAiSession().answerLength = aiElement('taskChatLength').value; });
  aiElement('taskChatModel').addEventListener('change', () => { currentTaskAiSession().selection = readModel(aiElement('taskChatModel').value); });
  aiElement('taskChatInput').addEventListener('input', () => { currentTaskAiSession().draft = aiElement('taskChatInput').value; });
  aiElement('taskChatInput').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      if (!currentTaskAiSession().pending) aiElement('taskChatForm').requestSubmit();
    }
  });
  aiElement('taskChatForm').addEventListener('submit', sendTaskChat);
  aiElement('stopTaskChat').addEventListener('click', stopTaskChat);
  aiElement('clearTaskChat').addEventListener('click', () => {
    const session = currentTaskAiSession();
    session.messages = []; session.draft = '';
    aiElement('taskChatInput').value = '';
    renderTaskChat(); aiStatus('taskChatStatus', '');
  });
});
