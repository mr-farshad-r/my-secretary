const { createConnection } = require('./integration');

function jiraSite(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid Jira site or REST API URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Use an HTTPS Jira URL without credentials, query parameters or fragments.');
  }
  const path = url.pathname.replace(/\/+$/, '').replace(/\/rest\/api\/(2|latest)$/, '');
  if (/\/rest\//.test(path)) throw new Error('Enter the Jira site URL or its REST v2 endpoint.');
  return url.origin + path;
}

const keyPattern = /^[A-Z][A-Z0-9_]{0,49}-[1-9]\d{0,14}$/;

function issueKey(input, site) {
  let key = String(input ?? '').trim();
  const browse = site + '/browse/';
  if (site && key.startsWith(browse)) key = key.slice(browse.length).split(/[?#]/)[0].replace(/\/$/, '');
  key = key.toUpperCase();
  if (!keyPattern.test(key)) throw new Error('Enter an issue key like PAY-123 or a browse link from your configured Jira site.');
  return key;
}

const customNames = new Set(['storydescription', 'acceptancecriteria', 'function', 'sprint', 'activesprint']);

function fieldText(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(fieldText).filter(Boolean).join(', ');
  if (typeof value !== 'object') return String(value).trim();
  if (value.type === 'hardBreak') return '\n';
  if (Array.isArray(value.content)) {
    const separator = ['paragraph', 'heading'].includes(value.type) ? '' : '\n';
    return value.content.map(fieldText).join(separator);
  }
  return fieldText(value.text ?? value.value ?? value.displayName ?? value.name ?? value.label);
}

function sprintInfo(value) {
  // Older Jira Software versions serialize a sprint as Sprint@[...state=ACTIVE,name=...].
  if (typeof value === 'string' && value.includes('name=')) {
    return {
      name: value.match(/(?:^|[\[,])\s*name=(.*?)(?=,\s*\w+=|\]|$)/)?.[1]?.trim(),
      state: value.match(/(?:^|[\[,])\s*state=([^,\]]+)/)?.[1]?.trim(),
    };
  }
  return { name: fieldText(value), state: value?.state };
}

function customDetails(fields, definitions) {
  const values = name => definitions.filter(field => field.name === name)
    .flatMap(field => fields[field.id] ?? []);
  const text = name => values(name).map(fieldText).filter(Boolean).join(', ');
  const sprints = values('sprint').map(sprintInfo);
  const names = items => [...new Set(items.map(item => item.name).filter(Boolean))].join(', ');
  return {
    storyDescription: text('storydescription'),
    acceptanceCriteria: text('acceptancecriteria'),
    function: text('function'),
    sprint: names(sprints),
    activeSprint: names(values('activesprint').map(sprintInfo)) ||
      names(sprints.filter(item => String(item.state).toLowerCase() === 'active')),
  };
}

function assigneeName(fields) {
  if (!fields || !Object.hasOwn(fields, 'assignee')) return 'Unavailable';
  return fields.assignee === null ? 'Unassigned' : fieldText(fields.assignee) || 'Unavailable';
}

function renderedDescriptions(rendered, definitions) {
  const html = id => typeof rendered?.[id] === 'string' ? rendered[id].trim() : '';
  const custom = name => definitions.filter(field => field.name === name)
    .map(field => html(field.id)).filter(Boolean).join('<br>');
  return {
    description: html('description'),
    storyDescription: custom('storydescription'),
    acceptanceCriteria: custom('acceptancecriteria'),
  };
}

function issueDetails({ key, fields, renderedFields }, definitions) {
  if (!fields || !keyPattern.test(key)) throw new Error('Unexpected Jira issue response.');
  const related = [];
  function add(relation, item) {
    if (!item || !keyPattern.test(item.key)) return;
    const row = { relation, key: item.key, summary: item.fields?.summary, status: item.fields?.status?.name };
    if (relation === 'Subtask') {
      row.statusCategory = item.fields?.status?.statusCategory?.key;
      if (Object.hasOwn(item.fields || {}, 'assignee')) row.assignee = assigneeName(item.fields);
    }
    related.push(row);
  }
  add('Parent', fields.parent);
  for (const child of fields.subtasks || []) add('Subtask', child);
  for (const link of fields.issuelinks || []) {
    add(link.type?.inward, link.inwardIssue);
    add(link.type?.outward, link.outwardIssue);
  }
  const tracking = fields.timetracking || {};
  return {
    ...customDetails(fields, definitions),
    rendered: renderedDescriptions(renderedFields, definitions),
    components: fieldText(fields.components),
    created: fields.created, updated: fields.updated,
    tracking: {
      original: tracking.originalEstimate ?? tracking.originalEstimateSeconds ?? fields.timeoriginalestimate,
      remaining: tracking.remainingEstimate ?? tracking.remainingEstimateSeconds ?? fields.timeestimate,
      spent: tracking.timeSpent ?? tracking.timeSpentSeconds ?? fields.timespent,
    },
    key, related, summary: fields.summary, description: fieldText(fields.description),
    type: fields.issuetype?.name, status: fields.status?.name, priority: fields.priority?.name,
    assignee: fields.assignee?.displayName, reporter: fields.reporter?.displayName,
    due: fields.duedate, labels: fields.labels?.join(', '),
  };
}

function createJiraService(options) {
  let fieldCache;
  const { settingsApi, requireConnection, request } = createConnection(options, {
    name: 'Jira', normalizeSite: jiraSite, identity: '/rest/api/2/myself',
    headers: token => ({ Authorization: 'Bearer ' + token }),
    isUser: user => user?.name || user?.key || user?.accountId,
    onChange: () => { fieldCache = null; },
  });

  async function customFields(current) {
    if (fieldCache?.site === current.site && fieldCache.expires > Date.now()) return fieldCache.definitions;
    try {
      const fields = await request(current, '/rest/api/2/field');
      const definitions = fields.map(field => ({
        id: field.id,
        name: field.schema?.custom?.endsWith(':gh-sprint') ? 'sprint' : String(field.name).toLowerCase().replace(/[^a-z]/g, ''),
      })).filter(field => /^customfield_\d+$/.test(field.id) && customNames.has(field.name));
      fieldCache = { site: current.site, definitions, expires: Date.now() + 300000 };
      return definitions;
    } catch {
      return []; // Keep standard issue details available when field discovery is restricted.
    }
  }

  async function loadAssignees(current, related) {
    const missing = related.filter(item => item.relation === 'Subtask' && !item.assignee);
    for (let i = 0; i < missing.length; i += 40) {
      const batch = missing.slice(i, i + 40);
      const query = new URLSearchParams({
        jql: 'key in (' + batch.map(item => item.key).join(',') + ')',
        fields: 'assignee', maxResults: String(batch.length),
      });
      try {
        const page = await request(current, '/rest/api/2/search?' + query);
        const byKey = new Map(page.issues.map(issue => [issue.key, issue.fields]));
        for (const item of batch) item.assignee = assigneeName(byKey.get(item.key));
      } catch {
        for (const item of batch) item.assignee = 'Unavailable';
      }
    }
  }

  async function boardColumn(current, board, key) {
    if (!Number.isSafeInteger(board.id)) throw new Error('Invalid board ID.');
    const base = '/rest/agile/1.0/board/' + board.id;
    const page = await request(current, base + '/issue?fields=status&maxResults=1&jql=' + encodeURIComponent('key = ' + key));
    const issue = page.issues?.find(item => item.key === key);
    if (!issue) return null;
    const config = await request(current, base + '/configuration');
    const status = issue.fields?.status?.id;
    const column = config.columnConfig?.columns?.find(item =>
      item.statuses?.some(value => status != null && String(value.id) === String(status)));
    return { board: board.name, column: column?.name || 'Not mapped' };
  }

  return {
    ...settingsApi,
    async issue(input) {
      const current = await requireConnection();
      const key = issueKey(input, current.site);
      const definitions = await customFields(current);
      const standard = 'components,created,updated,timetracking,timeoriginalestimate,timeestimate,timespent,summary,description,issuetype,status,priority,assignee,reporter,duedate,labels,parent,subtasks,issuelinks';
      const fields = [standard, ...definitions.map(field => field.id)].join(',');
      const issue = issueDetails(await request(current, '/rest/api/2/issue/' + key + '?fields=' + fields + '&expand=renderedFields'), definitions);
      await loadAssignees(current, issue.related);
      return { ...issue, url: current.site + '/browse/' + issue.key };
    },
    async columns(input, offset = 0) {
      const current = await requireConnection();
      const key = issueKey(input);
      if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('Invalid board offset.');
      const page = await request(current, '/rest/agile/1.0/board?projectKeyOrId=' + key.split('-')[0] + '&maxResults=8&startAt=' + offset);
      if (!Array.isArray(page.values)) throw new Error('Unexpected Jira boards response.');
      const results = await Promise.allSettled(page.values.map(board => boardColumn(current, board, key)));
      const next = offset + page.values.length;
      return {
        matches: results.flatMap(result => result.value ? [result.value] : []),
        partial: results.some(result => result.status === 'rejected'),
        next: next > offset && (page.isLast === false || next < page.total) ? next : null,
      };
    },
    async comments(input, offset) {
      if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('Invalid comment offset.');
      const page = await request(await requireConnection(), '/rest/api/2/issue/' + issueKey(input) + '/comment?expand=renderedBody&orderBy=-created&maxResults=10&startAt=' + offset);
      if (!Array.isArray(page?.comments)) throw new Error('Unexpected Jira comments response.');
      return {
        total: page.total,
        comments: page.comments.map(({ author, created, body, renderedBody }) => ({
          author: author?.displayName, created, body: fieldText(body),
          renderedBody: typeof renderedBody === 'string' ? renderedBody : '',
        })),
      };
    },
  };
}

module.exports = { createJiraService, issueKey };
