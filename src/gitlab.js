const { createConnection } = require('./integration');

function gitlabSite(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid GitLab site or API URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Use an HTTPS GitLab URL without credentials, query parameters or fragments.');
  }
  const path = url.pathname.replace(/\/+$/, '').replace(/\/api\/v4$/, '');
  if (/\/api\//.test(path)) throw new Error('Enter the GitLab site URL or its API v4 endpoint.');
  return url.origin + path;
}

function mergeRequestRef(input, site) {
  let value = String(input ?? '').trim();
  if (site && value.startsWith(site + '/')) {
    value = value.slice(site.length + 1).split(/[?#]/)[0]
      .replace(/\/-\/merge_requests\/(\d+)(?:\/(?:diffs|commits|pipelines|changes)?)?$/, '!$1');
  }
  if (!/^(?:[\w.-]+\/)+[\w.-]+![1-9]\d{0,14}$/.test(value) ||
      value.split('!')[0].split('/').some(part => part === '.' || part === '..')) {
    throw new Error('Paste a merge request URL from your GitLab site or enter group/project!123.');
  }
  return value;
}

function person(user) {
  return user?.name || user?.username;
}

function createGitlabService(options) {
  const { settingsApi, request, requireConnection } = createConnection(options, {
    name: 'GitLab', normalizeSite: gitlabSite, identity: '/api/v4/user',
    headers: token => ({ 'PRIVATE-TOKEN': token }),
    isUser: user => user?.id && user?.username,
  });

  async function resolve(input) {
    const current = await requireConnection();
    const ref = mergeRequestRef(input, current.site);
    const [project, iid] = ref.split('!');
    const route = '/api/v4/projects/' + encodeURIComponent(project) + '/merge_requests/' + iid;
    return { current, ref, project, iid, route };
  }

  return {
    ...settingsApi,
    async mergeRequest(input) {
      const { current, ref, project, iid, route } = await resolve(input);
      const mr = await request(current, route);
      if (String(mr?.iid) !== iid || typeof mr.title !== 'string') throw new Error('Unexpected GitLab merge request response.');
      return {
        ref, url: current.site + '/' + project + '/-/merge_requests/' + iid,
        title: mr.title, state: mr.state, draft: mr.draft ?? mr.work_in_progress,
        description: mr.description || '', labels: mr.labels || [],
        author: person(mr.author), assignees: (mr.assignees || [mr.assignee]).map(person).filter(Boolean),
        reviewers: (mr.reviewers || []).map(person).filter(Boolean),
        source: mr.source_branch, target: mr.target_branch, milestone: mr.milestone?.title,
        files: String(mr.changes_count ?? '') || 'Pending', comments: mr.user_notes_count,
        pipeline: mr.head_pipeline?.status || mr.pipeline?.status,
        mergeStatus: mr.detailed_merge_status || mr.merge_status, conflicts: mr.has_conflicts,
        created: mr.created_at, updated: mr.updated_at, merged: mr.merged_at, mergedBy: person(mr.merge_user),
      };
    },
    async notes(input, page) {
      if (!Number.isSafeInteger(page) || page < 1) throw new Error('Invalid comments page.');
      const { current, route } = await resolve(input);
      const notes = await request(current, route + '/notes?sort=desc&order_by=created_at&per_page=20&page=' + page);
      if (!Array.isArray(notes)) throw new Error('Unexpected GitLab comments response.');
      return {
        more: notes.length === 20,
        comments: notes.filter(note => !note.system).map(note => ({
          author: person(note.author), created: note.created_at, body: note.body,
        })),
      };
    },
  };
}

module.exports = { createGitlabService, mergeRequestRef };
