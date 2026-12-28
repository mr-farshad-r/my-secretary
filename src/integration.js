const fs = require('node:fs/promises');
const { secureStorageAvailable } = require('./ai');

// Bind each credential to the verified site. Only public settings cross the IPC bridge.
function createConnection({ file, safeStorage, fetch }, { name, normalizeSite, headers, identity, isUser, onChange }) {
  async function connection() {
    let encrypted;
    try { encrypted = await fs.readFile(file); }
    catch (error) {
      if (error.code === 'ENOENT') return null;
      throw new Error('Cannot read ' + name + ' settings.');
    }
    if (!secureStorageAvailable(safeStorage)) throw new Error('Unlock your keychain to use ' + name + '.');
    try {
      const { site, token } = JSON.parse(safeStorage.decryptString(encrypted));
      if (token && site === normalizeSite(site)) return { site, token };
    } catch { /* Never reuse a token without its original site. */ }
    throw new Error('Enter your ' + name + ' URL and token again in Settings → ' + name + '.');
  }

  async function requireConnection() {
    const current = await connection();
    if (!current) throw new Error('Connect your account in Settings → ' + name + '.');
    return current;
  }

  async function request({ site, token }, route) {
    let response;
    try {
      response = await fetch(site + route, {
        headers: { ...headers(token), Accept: 'application/json' },
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new Error('Cannot reach ' + name + '. Check the URL, network or VPN and try again.');
    }
    if (response.status === 401) throw new Error(name + ' rejected the token. Check it in Settings → ' + name + '.');
    if (response.status === 403 || response.status === 404) throw new Error(name + ' could not find this resource or you lack access.');
    if (!response.ok) throw new Error(name + ' request failed (' + response.status + '). Try again.');
    try { return await response.json(); }
    catch { throw new Error('Expected JSON from ' + name + '. Check API access and your VPN.'); }
  }

  const settingsApi = {
    async settings() {
      const current = await connection();
      return { connected: Boolean(current), site: current?.site || '' };
    },
    async connect(input) {
      if (!secureStorageAvailable(safeStorage)) throw new Error('Secure storage unavailable. Unlock your system keychain.');
      const current = { site: normalizeSite(input.site), token: input.token.trim() };
      if (!current.token || /\s/.test(current.token)) throw new Error('Enter a personal access token without the Bearer prefix.');
      const user = await request(current, identity);
      if (!isUser(user)) throw new Error(name + ' did not return an authenticated user.');
      await fs.writeFile(file + '.tmp', safeStorage.encryptString(JSON.stringify(current)), { mode: 0o600 });
      await fs.rename(file + '.tmp', file);
      onChange?.();
      return { connected: true, site: current.site };
    },
    async disconnect() {
      await fs.rm(file, { force: true });
      onChange?.();
      return { connected: false };
    },
  };
  return { settingsApi, request, requireConnection };
}

module.exports = { createConnection };
