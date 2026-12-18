/**
 * RBX Server Manager - Theme Controller
 * SwitchNext-Style Header Theme Dropdown + 10 Palette Synchronization
 */

const THEMES = ['dark', 'cyber', 'emerald', 'synthwave', 'sakura', 'solar', 'ocean', 'dracula', 'monochrome', 'light'];

const THEME_META = [
  { id: 'dark', code: 'DARK', label: 'SwitchNext Dark', swatch: '#c94a43' },
  { id: 'cyber', code: 'CYBR', label: 'Cyber Neon', swatch: '#00e5ff' },
  { id: 'emerald', code: 'EMRD', label: 'Emerald Slate', swatch: '#10b981' },
  { id: 'synthwave', code: 'SYNT', label: 'Synthwave', swatch: '#d946ef' },
  { id: 'sakura', code: 'SAKR', label: 'Sakura Crimson', swatch: '#f43f5e' },
  { id: 'solar', code: 'SOLR', label: 'Solar Flare', swatch: '#f97316' },
  { id: 'ocean', code: 'OCEN', label: 'Ocean Abyss', swatch: '#38bdf8' },
  { id: 'dracula', code: 'DRAC', label: 'Dracula', swatch: '#bd93f9' },
  { id: 'monochrome', code: 'MONO', label: 'OLED Monochrome', swatch: '#edeff2' },
  { id: 'light', code: 'LGHT', label: 'Clean Light', swatch: '#c94a43' }
];

const ThemeController = {
  isOpen: false,
  filterQuery: '',

  init() {
    const saved = Storage.getTheme();
    this.applyTheme(saved, false);
    this.bindEvents();
  },

  bindEvents() {
    document.addEventListener('mousedown', (e) => {
      if (!this.isOpen) return;
      const wrap = document.getElementById('theme-dropdown-wrap');
      if (wrap && !wrap.contains(e.target)) {
        this.toggleDropdown(false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.toggleDropdown(false);
      }
    });
  },

  applyTheme(theme, triggerSync = true) {
    const valid = THEMES.includes(theme) ? theme : 'dark';
    document.documentElement.setAttribute('data-theme', valid);
    Storage.setTheme(valid, triggerSync);

    const meta = THEME_META.find(t => t.id === valid) || THEME_META[0];
    const labelEl = document.getElementById('theme-dropdown-label');
    if (labelEl) labelEl.textContent = meta.code;

    this.renderDropdown();
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const nextIdx = (THEMES.indexOf(current) + 1) % THEMES.length;
    this.applyTheme(THEMES[nextIdx]);
  },

  toggleDropdown(forceState) {
    const menu = document.getElementById('theme-dropdown-menu');
    const btn = document.getElementById('theme-dropdown-btn');
    if (!menu) return;

    this.isOpen = typeof forceState === 'boolean' ? forceState : !this.isOpen;
    if (this.isOpen) {
      this.filterQuery = '';
      const searchInput = document.getElementById('theme-dropdown-search');
      if (searchInput) searchInput.value = '';
      this.renderDropdown();
      menu.classList.remove('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    } else {
      menu.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  },

  filterDropdown(q) {
    this.filterQuery = String(q || '').trim().toLowerCase();
    this.renderDropdown();
  },

  renderDropdown() {
    const listEl = document.getElementById('theme-dropdown-list');
    if (!listEl) return;

    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const filtered = this.filterQuery
      ? THEME_META.filter(t =>
          t.label.toLowerCase().includes(this.filterQuery) ||
          t.code.toLowerCase().includes(this.filterQuery) ||
          t.id.toLowerCase().includes(this.filterQuery)
        )
      : THEME_META;

    if (filtered.length === 0) {
      listEl.innerHTML = `<p style="padding: 0.75rem; text-align: center; font-size: 11px; color: var(--ink-muted);">No matching theme</p>`;
      return;
    }

    listEl.innerHTML = filtered.map(t => {
      const active = t.id === current;
      return `
        <button
          type="button"
          onclick="ThemeController.applyTheme('${t.id}'); ThemeController.toggleDropdown(false);"
          class="header-dropdown-item ${active ? 'active' : ''}"
        >
          <span style="display: inline-flex; align-items: center; gap: 0.45rem; min-width: 0;">
            <span style="width: 8px; height: 8px; border-radius: 2px; background: ${t.swatch}; flex-shrink: 0;"></span>
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(t.label)}</span>
          </span>
          <span style="display: inline-flex; align-items: center; gap: 0.35rem; font-family: var(--font-mono); flex-shrink: 0;">
            <span style="color: var(--ink-muted); font-size: 10px;">${t.code}</span>
            <iconify-icon icon="lucide:check" style="font-size: 0.8rem; color: ${active ? 'var(--accent)' : 'transparent'};"></iconify-icon>
          </span>
        </button>
      `;
    }).join('');
  }
};

window.addEventListener('DOMContentLoaded', () => ThemeController.init());
