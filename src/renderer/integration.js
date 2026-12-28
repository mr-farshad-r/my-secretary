const integrationUI = (() => {
  const el = id => document.getElementById(id);
  function errorMessage(error) {
    return error.message.replace(/^Error invoking remote method '(?:jira|gitlab):\w+': Error: /, '');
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

function createTaskIntegration({ id, name, placeholder, linkLabel, load, reference, show }) {
  const { el, errorMessage } = integrationUI;
  const control = suffix => el(id + suffix);
  const panel = el('task' + id[0].toUpperCase() + id.slice(1));
  const input = control('Input');
  const feedback = control('Feedback');
  const result = control('Result');
  const link = control('Link');
  const unlink = control('Unlink');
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
        ? await window.api[id].connect({ site: control('Api').value.trim(), token: token.value })
        : await window.api[id][action]();
      control('Api').value = state.site || '';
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

  function updateControls() {
    control('Badge').textContent = key || placeholder;
    unlink.classList.toggle('hidden', !key);
    link.textContent = key && input.value.trim() === key ? 'Refresh' : linkLabel;
  }

  function reset(value = null) {
    revision++;
    key = value || null;
    panel.open = false;
    input.value = key || '';
    link.disabled = false;
    feedback.textContent = '';
    result.replaceChildren();
    updateControls();
  }

  async function changeLink(remove = false) {
    const request = ++revision;
    link.disabled = true;
    feedback.textContent = remove ? '' : 'Loading ' + name + '…';
    result.replaceChildren();
    try {
      const item = remove ? null : await load(input.value);
      if (request !== revision) return;
      const next = item ? reference(item) : null;
      input.value = next || '';
      if (next !== key) {
        key = next;
        updateControls();
        if (editingTaskId) await saveLiveTask();
        if (request !== revision) return;
      }
      feedback.textContent = '';
      if (item) show(item, result);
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
    if (panel.open && key && input.value === key && !result.hasChildNodes()) changeLink();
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
  return { get key() { return key; }, reset, settings };
}
