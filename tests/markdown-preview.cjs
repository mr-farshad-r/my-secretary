const { app, BrowserWindow } = require('electron');
const path = require('node:path');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  try {
    await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
    await win.webContents.executeJavaScript(`(async () => {
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      const preview = document.getElementById('mdPreview');
      const textarea = document.getElementById('commentBody');
      textarea.value = 'Hello world';
      textarea.setSelectionRange(6, 11);
      textarea.dispatchEvent(new Event('select'));
      const picker = document.getElementById('commentBodyEmojiPicker');
      picker.showPopover();
      await new Promise(resolve => setTimeout(resolve, 50));
      const search = picker.querySelector('input');
      search.value = 'grinning face';
      search.dispatchEvent(new Event('input'));
      picker.querySelector('.emoji-grid button').click();
      assert(textarea.value.startsWith('Hello ') && !textarea.value.includes('world'), 'Emoji replaces selected text');
      assert(EMOJI_CATALOG.length > 3000, 'Full emoji catalog bundled');
      search.value = 'iran';
      search.dispatchEvent(new Event('input'));
      assert(picker.querySelector('.emoji-grid button')?.textContent === '🇮🇷', 'Iran flag searchable');
      picker.showPopover();
      await new Promise(resolve => setTimeout(resolve, 50));
      picker.querySelectorAll('.emoji-categories button')[1].click();
      assert(picker.querySelector('.emoji-categories button[aria-pressed="true"]').title === 'Smileys & Emotion', 'Category selected');
      assert(picker.querySelector('.emoji-grid button') && picker.querySelector('p').textContent === 'Smileys & Emotion', 'Category rendered');
      picker.hidePopover();
      document.getElementById('taskDescription').value = '# Sprint\\n\\n| Key | Summary |\\n|---|---|\\n| MP-1 | Example |\\n\\n- [x] Done\\n\\n<script>alert(1)</script>';
      setTaskPreviewFullscreen(true);
      assert(preview.querySelector('table') && preview.querySelector('input:disabled'), 'Rich Markdown');
      assert(!preview.querySelector('script'), 'Unsafe HTML removed');
      assert(document.querySelector('#modalOverlay .modal.task-fullscreen'), 'Fullscreen entered');
      setTaskPreviewFullscreen(false);
      assert(!document.querySelector('#modalOverlay .modal.task-fullscreen'), 'Fullscreen exited');
      preview.innerHTML = renderNoteMarkdown('\`\`\`mermaid\\ngraph TD\\nA-->B\\n\`\`\`');
      for (let i = 0; i < 100 && !preview.querySelector('svg'); i++) await new Promise(resolve => setTimeout(resolve, 50));
      assert(preview.querySelector('.markdown-diagram svg'), 'Mermaid rendered');

      document.getElementById('modalOverlay').classList.remove('hidden');
      const description = document.getElementById('taskDescription');
      description.value = 'Short description';
      setPreviewMode(true);
      assert(preview.offsetHeight < 300, 'Short descriptions stay compact');
      description.value = 'Long description\\n\\n'.repeat(60);
      setPreviewMode(true);
      preview.scrollTop = 100;
      assert(preview.offsetHeight === 300 && preview.scrollTop === 100, 'Original preview scrolls within 300px');
      setPreviewMode(false);
      description.style.height = '500px';
      description.scrollTop = 100;
      assert(description.offsetHeight === 300 && description.scrollTop === 100, 'Original editor scrolls within 300px');
      setTaskPreviewFullscreen(true);
      assert(preview.offsetHeight > 300, 'Fullscreen preview remains unrestricted');
    })()`);
    console.log('Markdown preview checks passed');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { win.destroy(); app.quit(); }
});
