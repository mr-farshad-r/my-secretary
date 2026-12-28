const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createFigmaService, figmaRef } = require('../src/figma');

(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'secretary-figma-'));
  const file = path.join(directory, 'figma-token.bin');
  const link = 'https://www.figma.com/design/abc';
  const frame = link + '?node-id=1-2';
  assert.equal(figmaRef('https://figma.com/file/abc/title?node-id=1%3A2&t=tracking'), frame);
  assert.throws(() => figmaRef('https://figma.com.example.org/design/abc'));
  assert.throws(() => figmaRef(link + '?node-id=bad'));
  let denied = false;
  let renders = 0;
  const service = createFigmaService({
    file, safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: value => Buffer.from(value).reverse(),
      decryptString: value => value.reverse().toString(),
    },
    async fetch(input, options) {
      assert.equal(options.headers['X-Figma-Token'], 'secret-token');
      assert.equal(options.redirect, 'error');
      assert(input.startsWith('https://api.figma.com/v1/'));
      if (input.endsWith('/me')) return Response.json({ id: '42' });
      if (input.includes('/images/abc')) {
        renders++;
        return Response.json({ images: { '1:2': 'https://example.org/preview' } });
      }
      if (input.endsWith('/comments')) return denied ? { status: 403 } : Response.json({ comments: [
        { id: '1', message: 'Please update', client_meta: { node_id: '1:3' }, created_at: '2026-01-01' },
        { id: '2', message: 'Done', parent_id: '1', created_at: '2026-01-02' },
        { id: '3', message: 'Another frame', client_meta: { node_id: '5:1' }, created_at: '2026-01-03' },
      ] });
      if (input.includes('/nodes?ids=1:2')) return Response.json({ nodes: { '1:2': { document: {
        id: '1:2', name: 'Checkout', children: [{ id: '1:3', characters: 'Buy now' }, { id: '1:4', visible: false, characters: 'Hidden' }],
      } } } });
      if (input.endsWith('/files/abc?depth=1')) return Response.json({ document: { id: '0:0' }, thumbnailUrl: 'https://example.org/thumbnail' });
      throw new Error('Unexpected request');
    },
  });
  try {
    await service.connect({ site: 'https://unrelated.example', token: 'secret-token' });
    assert(!(await fs.readFile(file)).includes('secret-token'));
    const result = await service.design(frame);
    assert.deepEqual(result.text, ['Buy now']);
    assert.equal(result.preview, 'https://example.org/preview');
    assert.deepEqual(result.comments.map(c => c.body), ['Done', 'Please update']);
    assert.equal((await service.design(link)).comments.length, 3);
    denied = true;
    const partial = await service.design(frame, false);
    assert(partial.commentsUnavailable && !partial.preview);
    assert.equal(renders, 1);
    await service.disconnect();
    await assert.rejects(service.design(frame), /Connect/);
    console.log('Figma authentication, file and frame previews, scoped comments, replies and partial access passed');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
