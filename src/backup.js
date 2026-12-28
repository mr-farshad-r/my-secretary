const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const Database = require('better-sqlite3');

async function optionalStat(file) {
  try { return await fs.lstat(file); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// Include same-version rebuilds and source updates, without hashing the Electron runtime.
async function buildId(version) {
  const hash = createHash('sha256').update(version);
  for (const dir of [__dirname, path.join(__dirname, 'renderer')]) {
    const files = await fs.readdir(dir);
    for (const name of files.sort()) {
      if (/\.(js|html|css)$/.test(name)) hash.update(name).update(await fs.readFile(path.join(dir, name)));
    }
  }
  return hash.digest('hex');
}

function taskBackup(data, appVersion) {
  return { format: 'my-secretary-backup', version: 1, appVersion, exportedAt: new Date().toISOString(), data };
}

async function snapshotDatabase(source, folder, version) {
  const target = path.join(folder, 'secretary.db');
  const db = new Database(source, { readonly: true, fileMustExist: true });
  try { await db.backup(target); }
  finally { db.close(); }

  const snapshot = new Database(target, { fileMustExist: true });
  try {
    // Keep the copied database self-contained without WAL sidecar files.
    snapshot.pragma('journal_mode = DELETE');
    if (snapshot.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Database backup failed its integrity check.');
    // Pre-migration databases may not yet have all four tables. Keep the exact SQLite copy.
    const tables = snapshot.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all();
    if (!['tasks', 'categories', 'task_comments', 'task_drafts'].every(name => tables.includes(name))) return;
    const data = {
      tasks: snapshot.prepare('SELECT * FROM tasks').all(),
      categories: snapshot.prepare('SELECT * FROM categories').all(),
      comments: snapshot.prepare('SELECT * FROM task_comments ORDER BY rowid').all(),
      drafts: snapshot.prepare('SELECT * FROM task_drafts').all(),
    };
    for (const task of data.tasks) {
      task.custom_fields = JSON.parse(task.custom_fields || '{}');
      if ('extra_links' in task) task.extra_links = JSON.parse(task.extra_links || '{}');
    }
    for (const draft of data.drafts) draft.data = JSON.parse(draft.data || '{}');
    await fs.writeFile(path.join(folder, 'tasks.json'), JSON.stringify(taskBackup(data, version)), { mode: 0o600 });
  } finally { snapshot.close(); }
}

// Chromium can compact LevelDB while the app is running. Reject a mixed snapshot.
async function storageFiles(source) {
  const files = [];
  for (const entry of await fs.readdir(source, { withFileTypes: true, recursive: true })) {
    if (entry.isDirectory() || ['LOCK', 'LOG', 'LOG.old'].includes(entry.name)) continue;
    if (!entry.isFile()) throw new Error('Unexpected file in Local Storage.');
    const file = path.join(entry.parentPath, entry.name);
    const stat = await fs.stat(file);
    files.push({ name: path.relative(source, file), size: stat.size, modified: stat.mtimeMs });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function copyLocalStorage(source, target) {
  const files = await storageFiles(source);
  for (const { name } of files) {
    const to = path.join(target, name);
    await fs.mkdir(path.dirname(to), { recursive: true, mode: 0o700 });
    await fs.copyFile(path.join(source, name), to);
  }
  if (JSON.stringify(files) !== JSON.stringify(await storageFiles(source))) {
    throw new Error('Local notes or settings changed while backing up. Please try again.');
  }
}

function createBackups(profile, version) {
  const root = path.join(profile, 'Backups');
  const marker = path.join(profile, 'last-successful-build.json');
  const database = path.join(profile, 'secretary.db');
  const storage = path.join(profile, 'Local Storage');

  async function snapshot(reason, sourceVersion = version) {
    const db = await optionalStat(database);
    const local = await optionalStat(storage);
    if (!db && !local) return null;
    if ((db && !db.isFile()) || (local && !local.isDirectory())) throw new Error('Unexpected application data path.');
    await fs.mkdir(root, { recursive: true, mode: 0o700 });
    const staging = await fs.mkdtemp(path.join(root, '.incomplete-'));
    const name = new Date().toISOString().replace(/:/g, '-') + '-' + reason + '-' + staging.slice(-6);
    const destination = path.join(root, name);
    try {
      if (db) await snapshotDatabase(database, staging, sourceVersion);
      if (local) await copyLocalStorage(storage, path.join(staging, 'Local Storage'));
      await fs.rename(staging, destination);
      return destination;
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true });
      throw error;
    }
  }

  async function initialize(initDb) {
    const build = await buildId(version);
    let previous;
    try { previous = JSON.parse(await fs.readFile(marker, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
    const changed = previous?.build !== build;
    if (changed) await snapshot('before-startup', previous?.version || 'unknown');
    initDb();
    if (changed) {
      await fs.writeFile(marker + '.tmp', JSON.stringify({ version, build }), { mode: 0o600 });
      await fs.rename(marker + '.tmp', marker);
    }
  }

  return { root, snapshot, initialize };
}

module.exports = { createBackups, taskBackup };
