const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createGitlabService, mergeRequestRef } = require('../src/gitlab');

(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'secretary-gitlab-'));
  const file = path.join(directory, 'gitlab-token.bin');
  const site = 'https://code.example.org/gitlab';
  const ref = 'group/frontend/app!271';
  const url = site + '/group/frontend/app/-/merge_requests/271';
  let unlocked = true;
  let count = '1000+';
  let calls = 0;
  const options = {
    file,
    safeStorage: {
      isEncryptionAvailable: () => unlocked,
      encryptString: value => Buffer.from(value).reverse(),
      decryptString: value => value.reverse().toString(),
    },
    async fetch(input, options) {
      calls++;
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      assert(!input.includes('secret-token'));
      assert(input.startsWith(site + '/api/v4/'));
      if (options.headers['PRIVATE-TOKEN'] !== 'secret-token') return { status: 401 };
      if (input.endsWith('/user')) return Response.json({ id: 1, username: 'test' });
      assert(input.includes('/projects/group%2Ffrontend%2Fapp/merge_requests/271'));
      if (input.includes('/notes?')) {
        assert(input.endsWith('page=2'));
        return Response.json([{ system: true }, { author: { name: 'Ali' }, body: 'Ready to review' }]);
      }
      return Response.json({
        iid: 271, title: 'Update checkout', description: '**Summary**', changes_count: count,
        labels: ['UI', 'Payment'], head_pipeline: { status: 'success' }, user_notes_count: 0,
        author: { name: 'Ali' }, reviewers: [{ name: 'Sara' }], source_branch: 'checkout', target_branch: 'main',
      });
    },
  };
  try {
    const gitlab = createGitlabService(options);
    assert.deepEqual(await gitlab.settings(), { connected: false, site: '' });
    await assert.rejects(gitlab.mergeRequest(ref), /Connect/);
    for (const bad of ['http://code.example.org', site + '?token=123', 'https://name:pw@example.org', site + '/api/v3']) {
      await assert.rejects(gitlab.connect({ site: bad, token: 'secret-token' }), /HTTPS|API/);
    }
    assert.equal(calls, 0);
    await gitlab.connect({ site: site + '/api/v4/', token: 'secret-token' });
    assert(!(await fs.readFile(file, 'utf8')).includes('secret-token'));
    await assert.rejects(gitlab.connect({ site, token: 'invalid' }), /rejected/);
    const reopened = createGitlabService(options);
    assert.deepEqual(await reopened.settings(), { connected: true, site });
    for (const bad of ['https://other.example.org/team/app/-/merge_requests/1', '../app!1', 'team/app!0', 'team/app!1?token=123']) {
      assert.throws(() => mergeRequestRef(bad, site));
    }
    const mr = await reopened.mergeRequest(url + '/diffs?view=parallel#note_4');
    assert.equal(mr.ref, ref);
    assert.equal(mr.url, url);
    assert.equal(mr.files, '1000+');
    assert.equal(mr.comments, 0);
    assert.equal(mr.pipeline, 'success');
    assert.deepEqual(mr.reviewers, ['Sara']);
    assert.deepEqual(mr.labels, ['UI', 'Payment']);
    count = '';
    assert.equal((await reopened.mergeRequest(ref)).files, 'Pending');
    count = '0';
    assert.equal((await reopened.mergeRequest(ref)).files, '0');
    const notes = await reopened.notes(ref, 2);
    assert.equal(notes.comments.length, 1);
    assert.equal(notes.comments[0].body, 'Ready to review');
    unlocked = false;
    await assert.rejects(reopened.mergeRequest(ref), /keychain/);
    await reopened.disconnect();
    assert.equal((await gitlab.settings()).connected, false);
    console.log('GitLab settings, authentication, URL validation, nested projects, file counts and notes passed');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
