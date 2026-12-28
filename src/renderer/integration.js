const integrationUI = (() => {
  const el = id => document.getElementById(id);
  function errorMessage(error) {
    return error.message.replace(/^Error invoking remote method '(?:jira|gitlab|figma):\w+': Error: /, '');
  }

  function add(parent, tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    node.dir = 'auto';
    parent.append(node);
    return node;
  }

  const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  function action(parent, label, handler) {
    const button = add(parent, 'button', label);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }

  function properties(parent, values) {
    const fields = add(parent, 'dl', '');
    for (const [label, value] of Object.entries(values)) {
      if (value == null || value === '') continue;
      const row = add(fields, 'div', '');
      add(row, 'dt', label);
      add(row, 'dd', value);
    }
  }

  return { el, add, action, errorMessage, timestamp, properties };
})();

function createTaskIntegration({ id, name, placeholder, linkLabel, load, reference, show, label = value => value }) {
  const { el, errorMessage } = integrationUI;
  const control = suffix => el(id + suffix);
  const panel = el('task' + id[0].toUpperCase() + id.slice(1));
  const input = control('Input');
  const feedback = control('Feedback');
  const result = control('Result');
  const link = control('Link');
  const unlink = control('Unlink');
  const choices = document.createElement('div');
  choices.className = 'linked-items';
  panel.querySelector('summary').after(choices);
  let keys = [];
  const titles = new Map();
  let key = null;
  let revision = 0;

  async function settings(action = 'settings') {
    const form = control('Connection');
    const status = control('Status');
    const token = control('Token');
    if (form.ariaBusy === 'true') return;
    form.ariaBusy = 'true';
    for (const field of form.elements) field.disabled = true;
    status.textContent = action === 'connect' ? 'Checking token…' : '';
    try {
      const state = action === 'connect'
        ? await window.api[id].connect({ site: control('Api')?.value.trim(), token: token.value })
        : await window.api[id][action]();
      if (control('Api')) control('Api').value = state.site || '';
      control('Disconnect').classList.toggle('hidden', !state.connected);
      token.placeholder = state.connected ? 'Enter a replacement token' : 'Paste your ' + name + ' token';
      status.textContent = state.connected ? 'Token saved on this device.' : 'No token saved.';
    } catch (error) {
      status.textContent = errorMessage(error);
    } finally {
      token.value = '';
      for (const field of form.elements) field.disabled = false;
      form.ariaBusy = 'false';
    }
  }

  control('Connection').addEventListener('submit', event => {
    event.preventDefault();
    settings('connect');
  });
  control('Disconnect').addEventListener('click', () => settings('disconnect'));

  const display = value => titles.get(value) || label(value);

  function updateControls() {
    control('Badge').textContent = keys.length ? display(keys[0]) + (keys.length > 1 ? ' +' + (keys.length - 1) : '') : placeholder;
    choices.replaceChildren();
    if (keys.length) {
      for (const value of keys) {
        const button = integrationUI.action(choices, display(value), () => select(value));
        button.title = value;
        button.setAttribute('aria-pressed', String(value === key));
      }
      integrationUI.action(choices, '+ Add', () => select(null));
    }
    el('linkedAiNotice').classList.toggle('hidden', !document.querySelector('.linked-items [aria-pressed]'));
    unlink.classList.toggle('hidden', !key || input.value.trim() !== key);
    link.textContent = key && input.value.trim() === key ? 'Refresh' : linkLabel;
  }

  function reset(values = []) {
    titles.clear();
    keys = [...new Set(values.filter(Boolean))];
    panel.open = false;
    select(keys[0]);
  }

  function select(value) {
    revision++;
    key = value || null;
    input.value = key || '';
    link.disabled = false;
    feedback.textContent = '';
    result.replaceChildren();
    updateControls();
    if (panel.open) {
      if (key) changeLink();
      else input.focus();
    }
  }

  async function linksChanged() {
    updateControls();
    invalidateLinkedSummary();
    if (editingTaskId) await saveLiveTask();
  }

  async function changeLink(remove = false) {
    const request = ++revision;
    link.disabled = true;
    feedback.textContent = remove ? '' : 'Loading ' + name + '…';
    result.replaceChildren();
    try {
      if (remove) {
        keys = keys.filter(value => value !== key);
        key = null;
        input.value = '';
        await linksChanged();
        if (request === revision) select(keys[0]);
        return;
      }
      const item = await load(input.value);
      if (request !== revision) return;
      key = reference(item);
      if (item.file) titles.set(key, [item.file, item.frame].filter(Boolean).join(' / '));
      input.value = key;
      if (!keys.includes(key)) {
        keys.push(key);
        await linksChanged();
        if (request !== revision) return;
      }
      feedback.textContent = '';
      show(item, result);
    } catch (error) {
      if (request === revision) feedback.textContent = errorMessage(error);
    } finally {
      if (request === revision) {
        link.disabled = false;
        updateControls();
      }
    }
  }

  panel.addEventListener('toggle', () => {
    if (panel.open && !link.disabled && key && input.value === key && !result.hasChildNodes()) changeLink();
  });
  input.addEventListener('input', () => {
    revision++;
    link.disabled = false;
    feedback.textContent = '';
    updateControls();
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (!link.disabled) changeLink();
    }
  });
  link.addEventListener('click', () => changeLink());
  unlink.addEventListener('click', () => changeLink(true));
  return { get key() { return keys[0] || null; }, get keys() { return [...keys]; }, reset, settings };
}
