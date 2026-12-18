/**
 * RBX Server Manager - Left Filter Sidebar & Game Profile Modal Controller
 * Mirrors SwitchNext's collapsible FilterSidebar & searchable Saved Games dropdown
 */

const Sidebar = {
  isOpen: true,
  isGamesDropdownOpen: false,
  gamesSearchQuery: '',
  modalLookupTimer: null,

  init() {
    this.isOpen = Storage.getSidebarOpen();
    this.applySidebarState(false);
    this.refreshGamesList();
    this.bindEvents();
  },

  bindEvents() {
    document.addEventListener('mousedown', (e) => {
      if (!this.isGamesDropdownOpen) return;
      const container = document.getElementById('sidebar-games-container');
      if (container && !container.contains(e.target)) {
        this.toggleGamesDropdown(false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isGamesDropdownOpen) {
        this.toggleGamesDropdown(false);
      }
    });
  },

  toggle(forceState) {
    this.isOpen = typeof forceState === 'boolean' ? forceState : !this.isOpen;
    Storage.setSidebarOpen(this.isOpen);
    this.applySidebarState(true);
  },

  applySidebarState() {
    const wrap = document.getElementById('filter-sidebar-wrap');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');

    if (wrap) {
      if (this.isOpen) {
        wrap.classList.remove('collapsed');
      } else {
        wrap.classList.add('collapsed');
      }
    }

    if (toggleBtn) {
      toggleBtn.title = this.isOpen ? 'Hide filters' : 'Show filters';
      toggleBtn.setAttribute('aria-label', this.isOpen ? 'Hide filters sidebar' : 'Show filters sidebar');
      toggleBtn.innerHTML = `<iconify-icon icon="${this.isOpen ? 'lucide:panel-left-close' : 'lucide:panel-left-open'}" style="font-size: 1rem;"></iconify-icon>`;
    }
  },

  toggleGamesDropdown(forceState) {
    const dropdown = document.getElementById('sidebar-games-dropdown');
    const toggleBtn = document.getElementById('sidebar-games-toggle');
    const chevron = document.getElementById('sidebar-games-chevron');
    if (!dropdown) return;

    this.isGamesDropdownOpen = typeof forceState === 'boolean' ? forceState : !this.isGamesDropdownOpen;
    if (this.isGamesDropdownOpen) {
      this.gamesSearchQuery = '';
      const searchEl = document.getElementById('sidebar-games-search');
      if (searchEl) searchEl.value = '';
      this.refreshGamesList();
      dropdown.classList.remove('hidden');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
      if (chevron) chevron.style.transform = 'rotate(180deg)';
    } else {
      dropdown.classList.add('hidden');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      if (chevron) chevron.style.transform = 'rotate(0deg)';
    }
  },

  onGamesSearch(val) {
    this.gamesSearchQuery = String(val || '').trim().toLowerCase();
    this.refreshGamesList();
  },

  selectGame(placeId, name = '') {
    const cleanId = String(placeId || '').trim();
    Storage.setActivePlaceId(cleanId);
    Storage.touchGameProfile(cleanId, name);
    this.refreshGamesList();
    this.toggleGamesDropdown(false);

    if (typeof App !== 'undefined') {
      App.switchTab('explorer');
      App.renderPresetChips();
      App.syncPlaceIdUI();
      App.scanServers();
    }
  },

  refreshGamesList() {
    const listEl = document.getElementById('sidebar-games-list');
    const summaryEl = document.getElementById('sidebar-games-summary');
    const profiles = Storage.getGameProfiles();
    const activePlaceId = Storage.getActivePlaceId();

    if (summaryEl) {
      const activeProf = profiles.find(g => String(g.id || '').trim() === activePlaceId);
      if (activeProf && activeProf.name) {
        summaryEl.textContent = activeProf.name;
      } else if (activePlaceId) {
        const cached = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[activePlaceId]);
        summaryEl.textContent = cached || `Place #${activePlaceId}`;
      } else if (profiles.length > 0) {
        summaryEl.textContent = `Saved Games (${profiles.length})`;
      } else {
        summaryEl.textContent = 'No Saved Games';
      }
    }

    if (!listEl) return;

    const q = this.gamesSearchQuery;
    const filtered = q
      ? profiles.filter(g =>
          String(g.name || '').toLowerCase().includes(q) ||
          String(g.id || '').includes(q)
        )
      : profiles;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 0.9rem 0.5rem; color: var(--ink-muted); font-size: 11px;">
          ${profiles.length === 0 ? 'No saved profiles. Click "+ New Place ID".' : 'No matching saved games.'}
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(g => {
      const origIdx = profiles.indexOf(g);
      const gId = String(g.id || '').trim();
      const isActive = gId === activePlaceId;
      return `
        <div class="sidebar-game-row">
          <button
            type="button"
            onclick="Sidebar.selectGame('${escapeHtml(gId)}')"
            class="sidebar-game-btn ${isActive ? 'active' : ''}"
            title="${escapeHtml(g.name)} (${escapeHtml(gId)})"
          >
            <div class="sidebar-game-info">
              <iconify-icon icon="${escapeHtml(g.icon || 'lucide:gamepad-2')}" style="font-size: 0.85rem; color: ${isActive ? 'var(--accent)' : 'var(--ink-muted)'}; flex-shrink: 0;"></iconify-icon>
              <span class="sidebar-game-title">${escapeHtml(g.name || `Place #${gId}`)}</span>
            </div>
            <span class="sidebar-game-id">${escapeHtml(gId)}</span>
          </button>
          <button
            type="button"
            onclick="Sidebar.deleteGame(${origIdx})"
            class="sidebar-game-delete-btn"
            title="Remove profile"
          >
            <iconify-icon icon="lucide:trash-2" style="font-size: 0.78rem;"></iconify-icon>
          </button>
        </div>
      `;
    }).join('');
  },

  showAddGameModal(initialPlaceId = '') {
    let modal = document.getElementById('add-game-modal');
    if (!modal) {
      const modalHtml = `
        <div id="add-game-modal" class="modal-backdrop active">
          <div class="modal-dialog">
            <button type="button" onclick="Sidebar.closeAddGameModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
              <iconify-icon icon="lucide:x"></iconify-icon>
            </button>

            <div style="margin-bottom: 1rem;">
              <span class="kicker-label">Game Profile</span>
              <h3 style="font-size: 1.05rem; font-weight: 600; margin-top: 0.15rem;">Add Game by Place ID</h3>
              <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Automatically resolves official title &amp; metadata from Roblox.</p>
            </div>

            <div style="display: flex; flex-direction: column; gap: 0.85rem;">
              <div class="input-group">
                <label class="input-label" for="modal-game-place-id">Place ID (Numbers Only)</label>
                <div style="display: flex; gap: 0.4rem;">
                  <div class="input-wrapper" style="flex: 1;">
                    <input type="text" id="modal-game-place-id" placeholder="e.g. 13822889 or 189707" oninput="Sidebar.onModalPlaceIdInput(this.value)" class="input-control" />
                  </div>
                  <button type="button" onclick="Sidebar.triggerModalGameLookup()" class="btn btn-secondary btn-sm" id="modal-lookup-btn">
                    <iconify-icon icon="lucide:search"></iconify-icon>
                    <span>Lookup</span>
                  </button>
                </div>
              </div>

              <div class="input-group">
                <label class="input-label" for="modal-game-name">
                  <span>Game Name</span>
                  <span id="modal-fetch-status" style="font-family: var(--font-mono); font-size: 10.5px; color: var(--info);"></span>
                </label>
                <div class="input-wrapper">
                  <input type="text" id="modal-game-name" placeholder="Resolved game title..." class="input-control" style="font-family: var(--font-sans);" />
                </div>
              </div>

              <div id="modal-game-preview" style="display: none; background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.75rem; font-size: 0.75rem; gap: 0.35rem; flex-direction: column;">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
                  <b style="color: var(--ink-primary); font-size: 0.8rem;" id="modal-preview-title"></b>
                  <span class="badge badge-emerald" id="modal-preview-creator"></span>
                </div>
                <p style="color: var(--ink-secondary); font-size: 11px; line-height: 1.4;" id="modal-preview-desc"></p>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1.15rem; padding-top: 0.85rem; border-top: 1px solid var(--border-hairline);">
              <button type="button" onclick="Sidebar.closeAddGameModal()" class="btn btn-secondary btn-sm">Cancel</button>
              <button type="button" onclick="Sidebar.saveNewGameProfile()" class="btn btn-primary btn-sm" id="modal-save-game-btn">
                <iconify-icon icon="lucide:check"></iconify-icon>
                <span>Save &amp; Scan</span>
              </button>
            </div>
          </div>
        </div>
      `;
      const div = document.createElement('div');
      div.innerHTML = modalHtml;
      document.body.appendChild(div.firstElementChild);
    } else {
      modal.classList.add('active');
    }

    const placeInput = document.getElementById('modal-game-place-id');
    const nameInput = document.getElementById('modal-game-name');
    const previewBox = document.getElementById('modal-game-preview');
    const statusEl = document.getElementById('modal-fetch-status');

    if (placeInput) placeInput.value = initialPlaceId || '';
    if (nameInput) nameInput.value = '';
    if (previewBox) previewBox.style.display = 'none';
    if (statusEl) statusEl.textContent = '';

    if (initialPlaceId) {
      this.triggerModalGameLookup();
    }
  },

  closeAddGameModal() {
    const modal = document.getElementById('add-game-modal');
    if (modal) modal.classList.remove('active');
  },

  onModalPlaceIdInput(val) {
    clearTimeout(this.modalLookupTimer);
    const cleanId = String(val || '').trim().replace(/[^0-9]/g, '');
    if (!cleanId) return;

    this.modalLookupTimer = setTimeout(() => {
      this.triggerModalGameLookup();
    }, 550);
  },

  async triggerModalGameLookup() {
    const placeInput = document.getElementById('modal-game-place-id');
    const nameInput = document.getElementById('modal-game-name');
    const statusEl = document.getElementById('modal-fetch-status');
    const previewBox = document.getElementById('modal-game-preview');
    const previewTitle = document.getElementById('modal-preview-title');
    const previewCreator = document.getElementById('modal-preview-creator');
    const previewDesc = document.getElementById('modal-preview-desc');

    if (!placeInput) return;
    const placeId = String(placeInput.value || '').trim().replace(/[^0-9]/g, '');
    if (!placeId) return;

    if (statusEl) statusEl.textContent = 'Resolving...';

    const details = await RobloxApi.fetchGameDetails(placeId);
    if (statusEl) statusEl.textContent = '';

    if (details && details.name) {
      if (nameInput) nameInput.value = details.name;
      if (previewBox) {
        previewBox.style.display = 'flex';
        if (previewTitle) previewTitle.textContent = details.name;
        if (previewCreator) previewCreator.textContent = details.creatorName ? `by ${details.creatorName}` : 'Roblox';
        if (previewDesc) previewDesc.textContent = details.description ? (details.description.substring(0, 120) + (details.description.length > 120 ? '...' : '')) : 'No description provided.';
      }
    } else {
      if (nameInput && !nameInput.value) nameInput.value = `Game #${placeId}`;
    }
  },

  saveNewGameProfile() {
    const placeInput = document.getElementById('modal-game-place-id');
    const nameInput = document.getElementById('modal-game-name');

    if (!placeInput) return;
    const placeId = String(placeInput.value || '').trim().replace(/[^0-9]/g, '');
    if (!placeId) {
      Toast.show('Please enter a valid Place ID (numbers only).', 'warning');
      return;
    }

    const name = (nameInput && String(nameInput.value || '').trim()) ? String(nameInput.value).trim() : `Game #${placeId}`;

    const list = Storage.getGameProfiles();
    const existingIdx = list.findIndex(g => String(g.id || '').trim() === placeId);
    if (existingIdx >= 0) {
      list[existingIdx].name = name;
      const [item] = list.splice(existingIdx, 1);
      list.unshift(item);
    } else {
      list.unshift({
        id: placeId,
        name: name,
        icon: 'lucide:gamepad-2'
      });
    }

    Storage.saveGameProfiles(list);
    Storage.setActivePlaceId(placeId);

    if (typeof QuickJoiner !== 'undefined') {
      QuickJoiner.gameTitlesCache[placeId] = name;
    }

    this.refreshGamesList();
    if (typeof App !== 'undefined') {
      App.switchTab('explorer');
      App.renderPresetChips();
      App.syncPlaceIdUI();
      App.scanServers();
    }

    this.closeAddGameModal();
    Toast.show(`Saved and activated "${name}"`, 'success');
  },

  deleteGame(idx) {
    const list = Storage.getGameProfiles();
    const removed = list.splice(idx, 1);
    Storage.saveGameProfiles(list);
    this.refreshGamesList();
    if (typeof App !== 'undefined') App.renderPresetChips();
    if (removed[0]) Toast.show(`Removed profile "${removed[0].name}"`, 'info');
  }
};
