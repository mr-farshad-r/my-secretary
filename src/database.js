const { figmaRef } = require('./figma');
const { mergeRequestRef } = require('./gitlab');
const { issueKey } = require('./jira');
const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const jalaali = require('jalaali-js');

let db;

/** Derive ISO miladi date from a "YYYY/MM/DD" shamsi string, or null */
function shamsiToMiladi(shamsiStr) {
  if (!shamsiStr) return null;
  const m = String(shamsiStr).trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return null;
  const g = jalaali.toGregorian(+m[1], +m[2], +m[3]);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

function getDbPath() {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'secretary.db');
}

function initDb() {
  const dbPath = getDbPath();
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      jira_key TEXT,
      gitlab_mr TEXT,
      extra_links TEXT,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      column_status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      shamsi_date TEXT,
      miladi_date TEXT,
      deadline_time TEXT,
      category_id TEXT,
      custom_fields TEXT DEFAULT '{}',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS task_drafts (
      task_id TEXT PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS task_comments (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      body TEXT NOT NULL,
      shamsi_created_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS task_comments_task_id
    ON task_comments(task_id, created_at DESC);

    CREATE TRIGGER IF NOT EXISTS tasks_updated_at
    AFTER UPDATE ON tasks
    FOR EACH ROW
    BEGIN
      UPDATE tasks SET updated_at = datetime('now') WHERE id = OLD.id;
    END;
  `);

  const taskColumns = db.prepare('PRAGMA table_info(tasks)').all().map(column => column.name);
  if (!taskColumns.includes('column_status')) {
    db.exec("ALTER TABLE tasks ADD COLUMN column_status TEXT NOT NULL DEFAULT 'todo'");
    db.exec("UPDATE tasks SET column_status = CASE status WHEN 'wip' THEN 'wip' WHEN 'done' THEN 'done' WHEN 'archived' THEN 'archived' ELSE 'todo' END");
  }
  db.exec('CREATE INDEX IF NOT EXISTS tasks_deadline ON tasks(miladi_date, column_status)');
  if (!taskColumns.includes('extra_links')) db.exec('ALTER TABLE tasks ADD COLUMN extra_links TEXT');
  if (!taskColumns.includes('gitlab_mr')) db.exec('ALTER TABLE tasks ADD COLUMN gitlab_mr TEXT');
  if (!taskColumns.includes('jira_key')) db.exec('ALTER TABLE tasks ADD COLUMN jira_key TEXT');
  if (!taskColumns.includes('priority')) {
    db.exec("ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'medium'");
  }
  if (!taskColumns.includes('category_id')) {
    db.exec('ALTER TABLE tasks ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL');
  }
  if (!taskColumns.includes('deadline_time')) {
    db.exec('ALTER TABLE tasks ADD COLUMN deadline_time TEXT');
  }

  const commentColumns = db.prepare('PRAGMA table_info(task_comments)').all();
  if (!commentColumns.some(column => column.name === 'kind')) {
    db.exec("ALTER TABLE task_comments ADD COLUMN kind TEXT NOT NULL DEFAULT 'comment'");
  }

  // Keep the task badge independent from its Kanban column.
  db.prepare("UPDATE tasks SET status = 'pending' WHERE status = 'todo'").run();
  db.prepare("UPDATE tasks SET status = 'wip' WHERE status = 'inprogress'").run();
  db.prepare("UPDATE tasks SET status = 'pending' WHERE status NOT IN ('wip', 'pending', 'done', 'code_review', 'canceled')").run();

  return db;
}

function getDb() {
  if (!db) initDb();
  return db;
}

// ─── CRUD ────────────────────────────────────────────

// Keep the first Jira and GitLab references in their original columns for older backups.
function serializeExtraLinks(links) {
  const unique = (values, normalize) => [...new Set((values || []).map(value => normalize(value)))];
  return JSON.stringify({
    jira: unique(links?.jira, issueKey),
    gitlab: unique(links?.gitlab, mergeRequestRef),
    figma: unique(links?.figma, figmaRef),
  });
}

function decodeTask(row) {
  row.custom_fields = JSON.parse(row.custom_fields || '{}');
  row.extra_links = JSON.parse(row.extra_links || '{"jira":[],"gitlab":[],"figma":[]}');
}

function createTask(task) {
  const id = require('crypto').randomUUID();
  const shamsiDate = task.shamsi_date || null;
  const miladiDate = task.miladi_date || shamsiToMiladi(shamsiDate);
  const stmt = getDb().prepare(`
    INSERT INTO tasks (id, title, jira_key, gitlab_mr, extra_links, description, status, column_status, priority, shamsi_date, miladi_date, deadline_time, category_id, custom_fields, sort_order)
    VALUES (@id, @title, @jira_key, @gitlab_mr, @extra_links, @description, @status, @column_status, @priority, @shamsi_date, @miladi_date, @deadline_time, @category_id, @custom_fields, @sort_order)
  `);
  stmt.run({
    id,
    title: task.title,
    jira_key: task.jira_key ? issueKey(task.jira_key) : null,
    extra_links: serializeExtraLinks(task.extra_links),
    gitlab_mr: task.gitlab_mr ? mergeRequestRef(task.gitlab_mr) : null,
    description: task.description || '',
    status: task.status || 'pending',
    column_status: task.column_status || 'todo',
    priority: task.priority || 'medium',
    shamsi_date: shamsiDate,
    miladi_date: miladiDate,
    deadline_time: task.deadline_time || null,
    category_id: task.category_id || null,
    custom_fields: JSON.stringify(task.custom_fields || {}),
    sort_order: task.sort_order || Date.now(),
  });
  if (['pending', 'code_review', 'canceled'].includes(task.status || 'pending') && typeof task.status_detail === 'string' && task.status_detail.trim()) {
    addComment(id, `Created with status ${(task.status || 'pending').replace('code_review', 'Code Review')} — ${task.status === 'code_review' ? 'Reviewer' : 'Reason'}: ${task.status_detail.trim()}`, 'event');
  }
  return getTask(id);
}

function getTask(id) {
  const row = getDb().prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (row) decodeTask(row);
  return row;
}

function getAllTasks() {
  const rows = getDb().prepare(`
    SELECT tasks.*, MAX(
      COALESCE(datetime(tasks.updated_at), datetime(tasks.created_at), ''),
      COALESCE((SELECT MAX(datetime(created_at)) FROM task_comments WHERE task_id = tasks.id), ''),
      COALESCE((SELECT datetime(updated_at) FROM task_drafts WHERE task_id = tasks.id), '')
    ) AS last_activity_at
    FROM tasks ORDER BY sort_order ASC
  `).all();
  rows.forEach(decodeTask);
  return rows;
}

function updateTask(id, updates) {
  const fields = [];
  const values = { id };
  if (updates.extra_links !== undefined) {
    fields.push('extra_links = @extra_links');
    values.extra_links = serializeExtraLinks(updates.extra_links);
  }
  if (updates.gitlab_mr !== undefined) {
    fields.push('gitlab_mr = @gitlab_mr');
    values.gitlab_mr = updates.gitlab_mr ? mergeRequestRef(updates.gitlab_mr) : null;
  }
  if (updates.jira_key !== undefined) {
    fields.push('jira_key = @jira_key');
    values.jira_key = updates.jira_key ? issueKey(updates.jira_key) : null;
  }
  const allowed = ['title', 'description', 'status', 'column_status', 'priority', 'shamsi_date', 'miladi_date', 'deadline_time', 'category_id', 'custom_fields', 'sort_order'];

  // If shamsi_date is being updated, recompute miladi_date automatically
  if (updates.shamsi_date !== undefined && updates.miladi_date === undefined) {
    updates.miladi_date = shamsiToMiladi(updates.shamsi_date);
  }

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      fields.push(`${key} = @${key}`);
      values[key] = key === 'custom_fields'
        ? JSON.stringify(updates[key])
        : (['shamsi_date', 'miladi_date', 'deadline_time', 'category_id'].includes(key) && !updates[key] ? null : updates[key]);
    }
  }
  if (fields.length === 0) return getTask(id);
  const database = getDb();
  database.transaction(() => {
    const previous = getTask(id);
    database.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = @id`).run(values);
    if (!previous) return;
    if (updates.status === previous.status && ['pending', 'code_review', 'canceled'].includes(updates.status) && typeof updates.status_detail === 'string' && updates.status_detail.trim()) {
      addComment(id, `${updates.status === 'code_review' ? 'Reviewer' : 'Reason'}: ${updates.status_detail.trim()}`, 'event');
    }
    for (const key of ['status', 'column_status', 'description']) {
      if (updates[key] === undefined || updates[key] === previous[key]) continue;
      let body = key === 'description' ? 'Updated description' :
        `Changed ${key === 'status' ? 'status' : 'board column'} from ${previous[key]} to ${updates[key]}`;
      if (key === 'status') {
        body = body.replaceAll('code_review', 'Code Review');
        if (['pending', 'code_review', 'canceled'].includes(updates.status) && typeof updates.status_detail === 'string' && updates.status_detail.trim()) {
          body += ` — ${updates.status === 'code_review' ? 'Reviewer' : 'Reason'}: ${updates.status_detail.trim()}`;
        }
      }
      addComment(id, body, 'event');
    }
  })();
  return getTask(id);
}

function deleteTask(id) {
  const database = getDb();
  database.prepare('DELETE FROM task_drafts WHERE task_id = ?').run(id);
  database.prepare('DELETE FROM tasks WHERE id = ?').run(id);
}

function saveDraft(taskId, data) {
  getDb().prepare(`
    INSERT INTO task_drafts (task_id, data, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(task_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')
  `).run(taskId, JSON.stringify(data || {}));
  return getDraft(taskId);
}

function getDraft(taskId) {
  const row = getDb().prepare('SELECT * FROM task_drafts WHERE task_id = ?').get(taskId);
  if (!row) return null;
  return { ...row, data: JSON.parse(row.data || '{}') };
}

function deleteDraft(taskId) {
  getDb().prepare('DELETE FROM task_drafts WHERE task_id = ?').run(taskId);
}

function archiveAllDone() {
  const result = getDb().prepare("UPDATE tasks SET column_status = 'archived' WHERE column_status = 'done'").run();
  return result.changes;
}

function shamsiTimestamp(date = new Date()) {
  const j = jalaali.toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const datePart = `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
  const timePart = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${datePart} ${timePart}`;
}

function getComments(taskId) {
  return getDb().prepare(`
    SELECT * FROM task_comments WHERE task_id = ? ORDER BY created_at DESC, rowid DESC
  `).all(taskId);
}

function addComment(taskId, body, kind = 'comment') {
  const trimmedBody = String(body || '').trim();
  if (!trimmedBody) throw new Error('Comment cannot be empty');
  if (!getTask(taskId)) throw new Error('Task not found');
  const id = require('crypto').randomUUID();
  getDb().prepare(`
    INSERT INTO task_comments (id, task_id, body, shamsi_created_at, kind)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, taskId, trimmedBody, shamsiTimestamp(), kind);
  return getDb().prepare('SELECT * FROM task_comments WHERE id = ?').get(id);
}

function deleteComment(taskId, commentId) {
  const result = getDb().prepare(`
    DELETE FROM task_comments WHERE id = ? AND task_id = ? AND kind = 'comment'
  `).run(commentId, taskId);
  if (result.changes) getDb().prepare("UPDATE tasks SET updated_at = datetime('now') WHERE id = ?").run(taskId);
  return result.changes > 0;
}

function getCommentCounts() {
  return getDb().prepare(`
    SELECT task_id, COUNT(*) AS count
    FROM task_comments
    WHERE kind = 'comment'
    GROUP BY task_id
  `).all();
}

function getCommentContributions() {
  return getDb().prepare(`
    SELECT date(created_at, 'localtime') AS date, COUNT(*) AS count
    FROM task_comments
    GROUP BY date(created_at, 'localtime')
  `).all();
}

function getAllCategories() {
  return getDb().prepare('SELECT * FROM categories ORDER BY name COLLATE NOCASE ASC').all();
}

function createCategory(name) {
  const trimmedName = String(name || '').trim();
  if (!trimmedName) throw new Error('Category name cannot be empty');
  const id = require('crypto').randomUUID();
  getDb().prepare('INSERT INTO categories (id, name) VALUES (?, ?)').run(id, trimmedName);
  return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id);
}

function updateCategory(id, name) {
  const trimmedName = String(name || '').trim();
  if (!trimmedName) throw new Error('Category name cannot be empty');
  getDb().prepare('UPDATE categories SET name = ? WHERE id = ?').run(trimmedName, id);
  return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id);
}

function deleteCategory(id) {
  return getDb().prepare('DELETE FROM categories WHERE id = ?').run(id).changes > 0;
}

function getTasksDueOn(miladiDate) {
  return getDb().prepare(`
    SELECT tasks.*, categories.name AS category_name
    FROM tasks LEFT JOIN categories ON categories.id = tasks.category_id
    WHERE tasks.miladi_date = ?
      AND tasks.column_status NOT IN ('done', 'archived')
      AND tasks.status NOT IN ('done', 'canceled')
    ORDER BY tasks.title COLLATE NOCASE
  `).all(miladiDate);
}

function exportAllData() {
  const database = getDb();
  return database.transaction(() => ({
    tasks: getAllTasks(),
    categories: database.prepare('SELECT * FROM categories ORDER BY created_at ASC').all(),
    comments: database.prepare('SELECT * FROM task_comments ORDER BY created_at ASC, rowid ASC').all(),
    drafts: database.prepare('SELECT * FROM task_drafts ORDER BY updated_at ASC').all().map(draft => ({
      ...draft,
      data: JSON.parse(draft.data || '{}'),
    })),
  }))();
}

function importAllData(data) {
  const entities = ['tasks', 'categories', 'comments', 'drafts'];
  if (!data || entities.some(entity => !Array.isArray(data[entity]))) {
    throw new Error('Backup data is incomplete');
  }

  const database = getDb();
  return database.transaction(() => {
    database.prepare('DELETE FROM task_comments').run();
    database.prepare('DELETE FROM task_drafts').run();
    database.prepare('DELETE FROM tasks').run();
    database.prepare('DELETE FROM categories').run();

    const insertCategory = database.prepare(`
      INSERT INTO categories (id, name, created_at) VALUES (@id, @name, @created_at)
    `);
    const insertTask = database.prepare(`
      INSERT INTO tasks (id, title, jira_key, gitlab_mr, extra_links, description, status, column_status, priority, shamsi_date, miladi_date, deadline_time, category_id, custom_fields, sort_order, created_at, updated_at)
      VALUES (@id, @title, @jira_key, @gitlab_mr, @extra_links, @description, @status, @column_status, @priority, @shamsi_date, @miladi_date, @deadline_time, @category_id, @custom_fields, @sort_order, @created_at, @updated_at)
    `);
    const insertComment = database.prepare(`
      INSERT INTO task_comments (id, task_id, body, shamsi_created_at, created_at, kind)
      VALUES (@id, @task_id, @body, @shamsi_created_at, @created_at, @kind)
    `);
    const insertDraft = database.prepare(`
      INSERT INTO task_drafts (task_id, data, updated_at) VALUES (@task_id, @data, @updated_at)
    `);

    data.categories.forEach(category => insertCategory.run(category));
    data.tasks.forEach(task => insertTask.run({
      ...task,
      jira_key: task.jira_key ? issueKey(task.jira_key) : null,
      extra_links: serializeExtraLinks(task.extra_links),
      gitlab_mr: task.gitlab_mr ? mergeRequestRef(task.gitlab_mr) : null,
      deadline_time: task.deadline_time || null,
      custom_fields: JSON.stringify(task.custom_fields || {}),
    }));
    data.comments.forEach(comment => insertComment.run({ ...comment, kind: comment.kind === 'event' ? 'event' : 'comment' }));
    data.drafts.forEach(draft => insertDraft.run({
      ...draft,
      data: JSON.stringify(draft.data || {}),
    }));

    return Object.fromEntries(entities.map(entity => [entity, data[entity].length]));
  })();
}

module.exports = {
  initDb,
  createTask,
  getTask,
  getAllTasks,
  updateTask,
  deleteTask,
  saveDraft,
  getDraft,
  deleteDraft,
  archiveAllDone,
  getComments,
  addComment,
  deleteComment,
  getCommentContributions,
  getCommentCounts,
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getTasksDueOn,
  exportAllData,
  importAllData,
};
