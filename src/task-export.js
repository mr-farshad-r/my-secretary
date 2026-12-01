const { BrowserWindow, dialog } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function taskPdf(content) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'secretary-export-'));
  const window = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    const base = pathToFileURL(path.join(__dirname, 'renderer/')).href;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' file:; font-src file:; img-src data: file: https: http:"><base href="${base}"><link rel="stylesheet" href="styles.css"><style>
      html, body { height: auto; overflow: visible; background: #fff; color: #243247; }
      body { font-family: "Vazirmatn", -apple-system, sans-serif; }
      .md-preview { border: 0; padding: 0; background: #fff; color: #243247; font-size: 11px; line-height: 1.75; }
      .pdf-task-header { border-top: 5px solid #3268a2; padding: 20px 0 22px; margin-bottom: 4px; }
      .pdf-brand { color: #53708b; font-size: 9px; font-weight: 600; letter-spacing: 1.8px; margin-bottom: 14px; }
      .md-preview .pdf-task-header h1 { font-size: 29px; line-height: 1.25; letter-spacing: -.5px; margin: 0; color: #172b43; }
      .pdf-properties { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; border: 1px solid #dfe6ee; border-radius: 6px; overflow: hidden; background: #dfe6ee; margin: 0 0 26px; }
      .pdf-properties > div { background: #f5f8fb; padding: 9px 12px; break-inside: avoid; }
      .pdf-properties dt { color: #69798a; font-size: 8px; margin-bottom: 3px; }
      .pdf-properties dd { color: #243247; font-size: 10px; font-weight: 600; margin: 0; overflow-wrap: anywhere; }
      .md-preview .pdf-section-title { color: #3268a2; font-size: 11px; font-weight: 700; border-bottom: 1px solid #dfe6ee; padding-bottom: 7px; margin: 24px 0 14px; }
      .md-preview h1 { font-size: 22px; color: #172b43; }
      .md-preview h2 { font-size: 17px; color: #172b43; }
      .md-preview h3 { font-size: 13px; color: #324c68; }
      .md-preview table { display: table; width: 100%; table-layout: fixed; font-size: 9px; border-collapse: collapse; margin: 14px 0; }
      .md-preview th, .md-preview td { min-width: 0; padding: 7px 9px; border: 1px solid #dfe6ee; }
      .md-preview th { background: #edf2f7; color: #243d57; text-align: start; }
      .md-preview tr:nth-child(even) { background: #f8fafc; }
      .md-preview thead { display: table-header-group; }
      .md-preview tr { break-inside: avoid; }
      .md-preview blockquote { border-left: 3px solid #3268a2; padding: 10px 14px; background: #f5f8fb; color: #52657a; }
      .md-preview pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #f5f8fb; border-color: #dfe6ee; font-size: 10px; }
      .md-preview code { font-size: 10px; }
      .md-preview a { color: #3268a2; }
      .md-preview h1, .md-preview h2, .md-preview h3 { break-after: avoid; }
      .md-preview img, .markdown-diagram svg { max-width: 100%; }
      .md-preview pre, .markdown-diagram { break-inside: avoid; }
      .markdown-diagram { border: 1px solid #dfe6ee; padding: 18px; border-radius: 6px; }
      .md-preview hr { border: 0; border-top: 1px solid #dfe6ee; margin: 20px 0; }
    </style></head><body>${content}</body></html>`;
    const filename = path.join(directory, 'task.html');
    await fs.writeFile(filename, html);
    await window.loadFile(filename);
    return await window.webContents.printToPDF({ printBackground: true, pageSize: 'A4', displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-family:Arial,sans-serif;font-size:8px;color:#778698;width:100%;margin:0 40px;display:flex;justify-content:space-between"><span>MY SECRETARY · TASK EXPORT</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>', margins: { top: .5, bottom: .5, left: .5, right: .5 } });
  } finally { window.destroy(); await fs.rm(directory, { recursive: true, force: true }); }
}

async function exportTask(parent, payload) {
  if (!payload || !['json', 'md', 'pdf'].includes(payload.format) || typeof payload.content !== 'string' || typeof payload.title !== 'string') throw new Error('Invalid task export');
  const title = payload.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 100).trim() || 'Task';
  const result = await dialog.showSaveDialog(parent, { title: 'Export task', defaultPath: `${title}.${payload.format}`, filters: [{ name: { json: 'JSON', md: 'Markdown', pdf: 'PDF' }[payload.format], extensions: [payload.format] }] });
  if (result.canceled || !result.filePath) return { canceled: true };
  const output = payload.format === 'pdf' ? await taskPdf(payload.content) : payload.content;
  await fs.writeFile(result.filePath, output);
  return { canceled: false };
}
module.exports = { exportTask, taskPdf };
