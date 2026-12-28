const { createConnection } = require('./integration');

function parseLink(input) {
  let link;
  try { link = new URL(input); } catch { /* Invalid URL below */ }
  const path = link?.pathname.match(/^\/(design|file|proto|board|slides)\/([a-zA-Z0-9_-]+)(?:\/branch\/([a-zA-Z0-9_-]+))?(?:\/|$)/);
  if (!path || !['https://www.figma.com', 'https://figma.com'].includes(link.origin) || link.username || link.password) {
    throw new Error('Paste a Figma file or frame URL.');
  }
  const key = path[3] || path[2];
  const node = link.searchParams.get('node-id')?.replace(/-/g, ':');
  if (node && !/^\d+:\d+$/.test(node)) throw new Error('Use a Figma link to a file or frame.');
  const kind = ['file', 'proto'].includes(path[1]) ? 'design' : path[1];
  const url = 'https://www.figma.com/' + kind + '/' + key + (node ? '?node-id=' + node.replace(':', '-') : '');
  return { key, node, url };
}

function figmaRef(input) {
  return parseLink(input).url;
}

function createFigmaService(options) {
  const { settingsApi, request, requireConnection } = createConnection(options, {
    name: 'Figma', normalizeSite: () => 'https://api.figma.com', identity: '/v1/me',
    headers: token => ({ 'X-Figma-Token': token }), isUser: user => Boolean(user?.id),
  });

  async function design(input, preview = true) {
    const { key, node, url } = parseLink(input);
    const current = await requireConnection();
    const route = '/v1/files/' + key;
    const file = await request(current, route + (node ? '/nodes?ids=' + node : '?depth=1'));
    const root = node ? file.nodes?.[node]?.document : file.document;
    if (!root) throw new Error('Figma could not find this file or frame.');
    const ids = new Set();
    const text = [];
    let truncated = false;
    function visit(layer) {
      ids.add(layer.id);
      if (layer.visible === false) return;
      if (layer.characters || layer.type === 'CANVAS') {
        const value = layer.characters || layer.name || '';
        if (text.length >= 200 || value.length > 500) truncated = true;
        if (text.length < 200) text.push(value.slice(0, 500));
      }
      layer.children?.forEach(visit);
    }
    visit(root);
    const result = {
      url, file: file.name, frame: node ? root.name : null, updated: file.lastModified,
      size: root.absoluteBoundingBox && [root.absoluteBoundingBox.width, root.absoluteBoundingBox.height].map(Math.round).join(' × '),
      text, truncated, scope: node ? 'Selected frame and descendants' : 'File pages and file-wide comments',
    };
    async function comments() {
      try {
        const data = await request(current, route + '/comments');
        const roots = new Set(data.comments.filter(c => !c.parent_id && (!node || ids.has(c.client_meta?.node_id))).map(c => c.id));
        result.comments = data.comments.filter(c => roots.has(c.parent_id || c.id)).map(c => ({
          id: c.id, parent: c.parent_id, author: c.user?.handle, body: c.message,
          created: c.created_at, resolved: Boolean(c.resolved_at),
        })).sort((a, b) => b.created.localeCompare(a.created));
      } catch {
        result.commentsUnavailable = true;
      }
    }
    async function image() {
      try {
        const src = node ? (await request(current, '/v1/images/' + key + '?ids=' + node + '&format=png&scale=1')).images[node] : file.thumbnailUrl;
        if (src?.startsWith('https://')) result.preview = src;
      } catch { /* Show the design details even if image rendering fails. */ }
    }
    await Promise.all([comments(), preview && image()]);
    return result;
  }
  return { ...settingsApi, design };
}

module.exports = { createFigmaService, figmaRef };
