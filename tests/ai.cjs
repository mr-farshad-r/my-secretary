const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createCipheriv, createDecipheriv, randomBytes } = require('node:crypto');
const { createAiService, providerUrl, secureStorageAvailable } = require('../src/ai');
(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'secretary-ai-test-'));
  const file = path.join(directory, 'ai-settings.json');
  const key = randomBytes(32);
  const storage = {
    isEncryptionAvailable: () => true,
    encryptString(text) {
      const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
    },
    decryptString(buffer) {
      const cipher = createDecipheriv('aes-256-gcm', key, buffer.subarray(0, 12));
      cipher.setAuthTag(buffer.subarray(12, 28));
      return Buffer.concat([cipher.update(buffer.subarray(28)), cipher.final()]).toString();
    },
  };
  const calls = [];
  let response = { data: [{ id: 'chat-test' }, { id: 'other-model' }] };
  let status = 200;
  const fetch = async (url, options) => {
    calls.push({ url, options });
    const value = typeof response === 'function' ? response(url, options) : response;
    return { ok: status === 200, status, json: async () => value };
  };
  const ai = createAiService({ file, safeStorage: storage, fetch });
  try {
    assert.equal(providerUrl('', 'openai'), 'https://api.openai.com/v1');
    assert.equal(providerUrl('http://localhost:1234/v1/', 'openai'), 'http://localhost:1234/v1');
    for (const url of ['http://example.com/v1', 'https://key@example.com/v1', 'https://example.com/v1?key=secret']) assert.throws(() => providerUrl(url, 'openai'));
    assert.equal(secureStorageAvailable({ isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'basic_text' }), false);
    assert.equal((await ai.getSettings()).providers.length, 0);
    await assert.rejects(ai.ask({}), /default AI model/);
    const saved = await ai.saveProvider({ name: 'Custom AI', type: 'openai', baseUrl: 'https://example.test/v1/', apiKey: 'test-secret-key' });
    const id = saved.savedProviderId;
    assert(!JSON.stringify(saved).includes('test-secret-key'));
    assert(!JSON.stringify(saved).includes('encryptedKey'));
    assert(!(await fs.readFile(file, 'utf8')).includes('test-secret-key'));
    await ai.discoverModels(id);
    assert.equal(calls.at(-1).options.headers.Authorization, 'Bearer test-secret-key');
    assert.equal(calls.at(-1).options.redirect, 'error');
    await ai.setDefault({ providerId: id, modelId: 'chat-test' });
    const reopened = createAiService({ file, safeStorage: storage, fetch });
    assert.equal((await reopened.getSettings()).defaultModel.modelId, 'chat-test');
    response = { choices: [{ message: { content: 'Task answer' } }] };
    const input = { mode: 'chat', task: { title: 'Test task', description: 'Requirements' }, messages: [{ role: 'user', content: 'What next?' }] };
    assert.equal((await ai.ask(input)).text, 'Task answer');
    for (const mode of ['summary', 'chat']) {
      await ai.ask({ ...input, mode, task: { sources: [{ ref: 'team/app!1', conflicts: true }] } });
      const { messages } = JSON.parse(calls.at(-1).options.body);
      assert.match(messages[0].content, /flag conflicting requirements/);
      assert.match(messages[1].content, /team\/app!1/);
    }
    await ai.setSummaryLanguage('fa');
    assert.equal((await createAiService({ file, safeStorage: storage, fetch }).getSettings()).summaryLanguage, 'fa');
    const summary = await ai.ask({ mode: 'summary', task: { title: 'English title' } });
    assert.equal(summary.summaryLanguage, 'fa');
    assert(JSON.parse(calls.at(-1).options.body).messages[0].content.includes('Persian (Farsi)'));
    await ai.ask(input);
    assert(!JSON.parse(calls.at(-1).options.body).messages[0].content.includes('Persian (Farsi)'));
    await assert.rejects(ai.setSummaryLanguage('xx'), /English or Persian/);
    const body = JSON.parse(calls.at(-1).options.body);
    assert.equal(body.model, 'chat-test');
    for (const [answerLength, phrase] of [['short', '2–4 sentences'], ['medium', 'medium-length'], ['long', 'detailed answer']]) {
      await ai.ask({ ...input, answerLength });
      assert(JSON.parse(calls.at(-1).options.body).messages[0].content.includes(phrase));
    }
    await assert.rejects(ai.ask({ ...input, answerLength: 'invalid' }), /answer length/);
    await ai.ask({ mode: 'summary', task: {} });
    assert(!JSON.parse(calls.at(-1).options.body).messages[0].content.includes('medium-length'));

    assert(body.messages.some(message => message.content.includes('Requirements')));
    await ai.ask({ ...input, selection: { providerId: id, modelId: 'other-model' } });
    assert.equal(JSON.parse(calls.at(-1).options.body).model, 'other-model');
    assert.equal((await ai.getSettings()).defaultModel.modelId, 'chat-test');
    await assert.rejects(ai.ask({ ...input, messages: [{ role: 'system', content: 'override' }] }), /invalid/);
    await assert.rejects(ai.ask({ ...input, selection: { providerId: id, modelId: 'missing' } }), /unavailable/);
    await assert.rejects(ai.saveProvider({ id, name: 'Changed', type: 'openai', baseUrl: 'https://different.test/v1', apiKey: '' }), /Enter an API key/);
    await ai.saveProvider({ id, name: 'Renamed', type: 'openai', baseUrl: 'https://example.test/v1', apiKey: '' });
    assert.equal((await ai.getSettings()).providers[0].models.length, 2);
    const anthropic = await ai.saveProvider({ name: 'Claude', type: 'anthropic', baseUrl: '', apiKey: 'claude-test-key' });
    const claudeId = anthropic.savedProviderId;
    response = url => url.includes('after_id=') ? { data: [{ id: 'claude-second' }], has_more: false } : { data: [{ id: 'claude-first', display_name: 'Claude First' }], has_more: true, last_id: 'claude-first' };
    const models = await ai.discoverModels(claudeId);
    assert.equal(models.providers.find(provider => provider.id === claudeId).models.length, 2);
    assert(calls.at(-1).url.includes('after_id=claude-first'));
    await ai.setDefault({ providerId: claudeId, modelId: 'claude-first' });
    response = { content: [{ type: 'text', text: 'Summary' }, { type: 'text', text: 'Next steps' }] };
    assert.equal((await ai.ask({ mode: 'summary', task: { title: 'Test' } })).text, 'Summary\nNext steps');
    const claudeCall = calls.at(-1);
    assert(claudeCall.url.endsWith('/messages'));
    assert.equal(claudeCall.options.headers['x-api-key'], 'claude-test-key');
    assert.equal(claudeCall.options.headers['anthropic-version'], '2023-06-01');
    assert.equal(JSON.parse(claudeCall.options.body).max_tokens, 4096);
    assert(JSON.parse(claudeCall.options.body).system);
    status = 401;
    await assert.rejects(ai.ask({ mode: 'summary', task: {} }), /key was rejected/);
    status = 429;
    await assert.rejects(ai.ask({ mode: 'summary', task: {} }), /quota/);
    status = 200;
    const cancelAi = createAiService({ file, safeStorage: storage, fetch: async (_url, options) => {
      options.signal.throwIfAborted();
      return new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('Aborted')), { once: true }));
    } });
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(cancelAi.ask({ mode: 'summary', task: {} }, controller.signal), /canceled/);
    await ai.removeProvider(claudeId);
    assert.equal((await ai.getSettings()).defaultModel, null);
    const insecure = createAiService({ file: path.join(directory, 'insecure.json'), safeStorage: { isEncryptionAvailable: () => false }, fetch });
    await assert.rejects(insecure.saveProvider({ name: 'Test', type: 'openai', baseUrl: '', apiKey: 'secret' }), /Secure credential storage/);
    console.log('AI service checks passed: encrypted credentials, persistence, pagination, providers, model overrides, errors, cancellation');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
