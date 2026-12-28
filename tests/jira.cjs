const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createJiraService, issueKey } = require('../src/jira');

(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'secretary-jira-'));
  const file = path.join(directory, 'token');
  const site = 'https://work.example.org/jira';
  const credentials = { site: site + '/rest/api/2/', token: 'test-token' };
  let unlocked = true;
  let metadataCalls = 0;
  let explicitSprint = null;
  let restricted = false;
  const safeStorage = {
    isEncryptionAvailable: () => unlocked,
    encryptString: value => Buffer.from(value).reverse(),
    decryptString: value => value.reverse().toString(),
  };
  const fetch = async (url, options) => {
    assert(url.startsWith(site + '/rest/'));
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    if (options.headers.Authorization !== 'Bearer test-token') return { status: 401 };
    if (url.includes('/board?projectKeyOrId=PAY')) return Response.json({
      values: [{ id: 1, name: 'Team' }, { id: 2, name: 'Other' }, { id: 3, name: 'Private' }], isLast: false,
    });
    if (url.includes('/board/3/')) return { status: 403 };
    if (url.includes('/board/2/issue?')) return Response.json({ issues: [] });
    if (url.includes('/board/1/issue?')) return Response.json({ issues: [{ key: 'PAY-1', fields: { status: { id: '42' } } }] });
    if (url.endsWith('/board/1/configuration')) return Response.json({
      columnConfig: { columns: [{ name: 'Review', statuses: [{ id: 42 }] }] },
    });
    if (url.endsWith('/field')) {
      metadataCalls++;
      return Response.json(['Story Description', 'Acceptance Criteria', 'Function', 'Sprint', 'Active Sprint', 'Other']
        .map((name, id) => ({ id: 'customfield_' + id, name })));
    }
    if (url.includes('/search?')) {
      const params = new URL(url).searchParams;
      assert.equal(params.get('jql'), 'key in (PAY-3,PAY-7)');
      assert.equal(params.get('fields'), 'assignee');
      if (restricted) return { status: 403 };
      return Response.json({ issues: [{ key: 'PAY-3', fields: { assignee: { displayName: 'Nina' } } }] });
    }
    if (url.endsWith('/myself')) return Response.json({ name: 'Test' });
    if (url.includes('/comment?')) {
      assert.equal(new URL(url).searchParams.get('expand'), 'renderedBody');
      assert(url.endsWith('startAt=10'));
      return Response.json({ total: 11, comments: [{ author: { displayName: 'Test' }, body: 'سلام', renderedBody: '<p>سلام</p>' }] });
    }
    assert(url.includes('/issue/PAY-1?fields='));
    assert.equal(new URL(url).searchParams.get('expand'), 'renderedFields');
    const requested = new URL(url).searchParams.get('fields').split(',');
    assert(requested.includes('components') && requested.includes('customfield_4') && !requested.includes('customfield_5'));
    return Response.json({ key: 'PAY-1', renderedFields: restricted ? null : {
      description: '<p>Issue <strong>description</strong></p>',
      customfield_0: '<p>Story <em>text</em></p>',
      customfield_1: '<ul><li>Confirm payment</li></ul>',
      customfield_5: 'Excluded',
    }, fields: {
      components: [{ name: 'Checkout' }, { name: 'Wallet' }],
      customfield_0: { type: 'doc', content: [{ type: 'paragraph', content: [{ text: 'Story text' }] }] },
      customfield_1: 'Confirm payment',
      customfield_2: [{ value: 'Design' }, { value: 'Engineering' }],
      customfield_3: [{ name: 'Sprint 1', state: 'closed' }, 'Sprint@abc[id=2,state=ACTIVE,name=Sprint 2,startDate=2026-03-01]'],
      customfield_4: explicitSprint,
      created: '2026-01-01', updated: '2026-03-01', timetracking: { originalEstimate: '1d', remainingEstimateSeconds: 1800 }, timespent: 0,
      summary: 'Task', parent: { key: 'PAY-2' }, subtasks: [
        { key: 'PAY-3' }, { key: 'PAY-5', fields: { assignee: null } },
        { key: 'PAY-6', fields: { assignee: { displayName: 'Ali' } } }, { key: 'PAY-7' },
      ],
      issuelinks: [{ type: { inward: 'blocked by' }, inwardIssue: { key: 'PAY-4' } }],
    } });
  };
  try {
    assert.equal(issueKey(site + '/browse/pay-1?focusedCommentId=1', site), 'PAY-1');
    assert.throws(() => issueKey('https://example.com/browse/PAY-1'));
    const jira = createJiraService({ file, safeStorage, fetch });
    await assert.rejects(jira.issue('PAY-1'), /Connect/);
    await jira.connect(credentials);
    assert(!(await fs.readFile(file, 'utf8')).includes('test-token'));
    await assert.rejects(jira.connect({ site, token: 'invalid' }), /rejected/);
    for (const bad of ['http://example.org', 'https://me:pass@example.org', site + '?token=123', site + '/rest/api/3']) {
      await assert.rejects(jira.connect({ ...credentials, site: bad }), /HTTPS|REST/);
    }
    await assert.rejects(jira.issue('https://other.example.org/browse/PAY-1'), /configured Jira/);
    const reopened = createJiraService({ file, safeStorage, fetch });
    assert.deepEqual(await reopened.settings(), { connected: true, site });
    const issue = await reopened.issue('pay-1');
    assert.equal(issue.url, site + '/browse/PAY-1');
    assert.equal(issue.created, '2026-01-01');
    assert.equal(issue.updated, '2026-03-01');
    assert.deepEqual(issue.tracking, { original: '1d', remaining: 1800, spent: 0 });
    assert.deepEqual(await jira.columns('PAY-1'), { matches: [{ board: 'Team', column: 'Review' }], partial: true, next: 3 });
    assert.equal(issue.components, 'Checkout, Wallet');
    assert.equal(issue.storyDescription, 'Story text');
    assert.deepEqual(issue.rendered, {
      description: '<p>Issue <strong>description</strong></p>',
      storyDescription: '<p>Story <em>text</em></p>',
      acceptanceCriteria: '<ul><li>Confirm payment</li></ul>',
    });
    assert.equal(issue.acceptanceCriteria, 'Confirm payment');
    assert.equal(issue.function, 'Design, Engineering');
    assert.equal(issue.sprint, 'Sprint 1, Sprint 2');
    assert.equal(issue.activeSprint, 'Sprint 2');
    assert.deepEqual(issue.related.filter(item => item.relation === 'Subtask').map(item => item.assignee),
      ['Nina', 'Unassigned', 'Ali', 'Unavailable']);
    assert.equal(issue.related.at(-1).relation, 'blocked by');
    explicitSprint = { name: 'Custom sprint' };
    restricted = true;
    const restrictedIssue = await reopened.issue('PAY-1');
    assert.equal(restrictedIssue.rendered.storyDescription, '');
    assert.equal(restrictedIssue.storyDescription, 'Story text');
    assert.equal(restrictedIssue.activeSprint, 'Custom sprint');
    assert.equal(restrictedIssue.related[1].assignee, 'Unavailable');
    assert.equal(metadataCalls, 1);
    const [comment] = (await reopened.comments('pay-1', 10)).comments;
    assert.equal(comment.body, 'سلام');
    assert.equal(comment.renderedBody, '<p>سلام</p>');
    unlocked = false;
    await assert.rejects(jira.issue('PAY-1'), /keychain/);
    await assert.rejects(jira.connect(credentials), /keychain/);
    await jira.disconnect();
    assert.deepEqual(await reopened.settings(), { connected: false, site: '' });
    console.log('Jira authentication, persistence, issue links and comments passed');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
