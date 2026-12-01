// System color emoji keep their pixels when text fill changes; missing-glyph
// squares (including those inside partially supported sequences) use the fill.
const systemEmojiSupport = new Map();
const emojiProbe = document.createElement('canvas');
emojiProbe.width = 96;
emojiProbe.height = 48;
const emojiProbeContext = emojiProbe.getContext('2d', { willReadFrequently: true });
function supportsSystemEmoji(emoji) {
  // Keep the explicitly requested Iran flag available even if the font probe rejects it.
  if (emoji === '🇮🇷') return true;
  if (systemEmojiSupport.has(emoji)) return systemEmojiSupport.get(emoji);
  const draw = color => {
    emojiProbeContext.clearRect(0, 0, 96, 48);
    emojiProbeContext.font = '28px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    emojiProbeContext.fillStyle = color;
    emojiProbeContext.fillText(emoji, 2, 34);
    return emojiProbeContext.getImageData(0, 0, 96, 48).data;
  };
  const first = draw('#ff0000');
  const second = draw('#0000ff');
  const supported = first.some((value, index) => index % 4 === 3 && value > 0) && first.every((value, index) => value === second[index]);
  systemEmojiSupport.set(emoji, supported);
  return supported;
}

document.addEventListener('DOMContentLoaded', () => {
  for (const id of ['taskDescription', 'commentBody']) {
    const textarea = document.getElementById(id);
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'btn btn-ghost btn-sm';
    trigger.textContent = '😀';
    trigger.setAttribute('aria-label', 'Choose emoji');
    const picker = document.createElement('div');
    picker.id = `${id}EmojiPicker`;
    picker.className = 'emoji-picker';
    picker.setAttribute('popover', 'auto');
    picker.setAttribute('aria-label', 'Emoji picker');
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Search emoji…';
    search.setAttribute('aria-label', 'Search emoji');
    const heading = document.createElement('div');
    heading.className = 'emoji-picker-heading';
    heading.textContent = 'Emojis';
    const categories = document.createElement('div');
    categories.className = 'emoji-categories';
    categories.setAttribute('role', 'group');
    categories.setAttribute('aria-label', 'Emoji categories');
    let selectedCategory = '';
    const categoryIcons = ['☺', '♙', '♧', '♨', '✈', '⚽', '♧', '♡', '⚐'];
    const groupNames = [...new Set(EMOJI_CATALOG.map(item => item[2]))];
    for (const [index, category] of ['', ...groupNames].entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = index === 0 ? '▦' : categoryIcons[index - 1] || '◇';
      button.title = category || 'All emoji';
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        selectedCategory = category;
        search.value = '';
        for (const control of categories.children) control.setAttribute('aria-pressed', String(control === button));
        render();
      });
      categories.append(button);
    }
    const grid = document.createElement('div');
    grid.className = 'emoji-grid';
    const status = document.createElement('p');
    status.setAttribute('aria-live', 'polite');
    picker.append(heading, search, categories, status, grid);
    document.body.append(picker);
    trigger.setAttribute('popovertarget', picker.id);
    trigger.setAttribute('aria-expanded', 'false');
    let start = 0, end = 0;
    const rememberSelection = () => { start = textarea.selectionStart; end = textarea.selectionEnd; };
    textarea.addEventListener('select', rememberSelection);
    textarea.addEventListener('keyup', rememberSelection);
    textarea.addEventListener('click', rememberSelection);
    textarea.addEventListener('input', rememberSelection);
    const render = () => {
      const query = search.value.trim().toLowerCase();
      const matches = EMOJI_CATALOG.filter(([emoji, name, category]) => query ? name.toLowerCase().includes(query) || emoji.includes(query) : !selectedCategory || category === selectedCategory);
      const supportedMatches = matches.filter(([emoji]) => supportsSystemEmoji(emoji));
      grid.replaceChildren();
      const fragment = document.createDocumentFragment();
      for (const [emoji, name] of supportedMatches) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = emoji;
        button.title = name;
        button.setAttribute('aria-label', name);
        button.addEventListener('click', () => {
          if (id === 'taskDescription' && isPreviewMode) setPreviewMode(false);
          textarea.focus();
          textarea.setSelectionRange(start, end);
          textarea.setRangeText(emoji, start, end, 'end');
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
          picker.hidePopover();
        });
        fragment.append(button);
      }
      grid.append(fragment);
      grid.scrollTop = 0;
      status.textContent = supportedMatches.length ? query ? `${supportedMatches.length} results` : selectedCategory || 'All emoji' : 'No emoji found';
    };
    search.addEventListener('input', render);
    picker.addEventListener('toggle', event => {
      const open = event.newState === 'open';
      trigger.setAttribute('aria-expanded', String(open));
      if (!open) return;
      const rect = trigger.getBoundingClientRect();
      picker.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - 360))}px`;
      picker.style.top = `${Math.max(8, Math.min(rect.bottom + 4, innerHeight - 360))}px`;
      search.value = '';
      render();
      search.focus();
    });
    picker.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        picker.hidePopover();
        trigger.focus();
      }
    });
    const toolbar = id === 'taskDescription' ? textarea.previousElementSibling : textarea.nextElementSibling;
    if (id === 'commentBody') toolbar.prepend(trigger);
    else toolbar.append(trigger);
  }
});
