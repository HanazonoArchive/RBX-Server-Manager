/**
 * RBX Server Manager - Bookmark Manager
 * Saved Server Bookmarks, JSON Export/Import, Game Filtering & SwitchNext Modals
 */

const BookmarkManager = {
  gameFilter: 'all',
  sort: 'recent',
  searchQuery: '',
  modalPlaceTimer: null,
  modalJobTimer: null,

  init() {
    this.updateHeaderCount();
  },

  updateHeaderCount() {
    const countEl = document.getElementById('header-bookmarks-count');
    if (countEl) {
      countEl.textContent = String(Storage.getSavedServers().length);
    }
  },

  setGameFilter(placeId) {
    this.gameFilter = placeId;
    this.render();
  },

  setSort(sortMode) {
    this.sort = sortMode;
    this.render();
  },

  setSearchQuery(q) {
    this.searchQuery = String(q || '').trim().toLowerCase();
    this.render();
  },

  launchByIdx(idx) {
    const item = Storage.getSavedServers()[idx];
    if (!item) return;
    RobloxApi.launch(item.placeId || '', item.jobId || '');
  },

  copyByIdx(idx) {
    const item = Storage.getSavedServers()[idx];
    if (!item) return;
    const target = item.jobId ? RobloxApi.formatShortCode(item.jobId) : item.placeId;
    if (target) ServerExplorer.copyCode(target);
  },

  exportJson() {
    const data = Storage.getSavedServers();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rbx-server-bookmarks.json';
    a.click();
    URL.revokeObjectURL(url);
    Toast.show(`Exported ${data.length} bookmarks`, 'success');
  },

  async importJsonFile(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      Toast.show('Backup file must be valid JSON under 512 KB.', 'warning');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        Toast.show('Invalid JSON format: expected an array of bookmarks.', 'error');
        return;
      }

      const existing = Storage.getSavedServers();
      const merged = [...existing];
      let added = 0;

      parsed.forEach(item => {
        if (!item || typeof item !== 'object') return;
        const pId = String(item.placeId || '').replace(/[^0-9]/g, '').trim();
        const jId = String(item.jobId || '').trim();
        if (!pId && !jId) return;
        const dup = merged.some(m => (jId && m.jobId === jId && m.placeId === pId) || (item.id && m.id === item.id));
        if (!dup) {
          merged.unshift({
            id: item.id || `srv-${Date.now()}-${added}`,
            name: String(item.name || (jId ? `Server (${RobloxApi.formatShortCode(jId)})` : `Place #${pId}`)).slice(0, 80),
            placeId: pId,
            jobId: jId,
            tag: String(item.tag || 'Saved').slice(0, 24),
            notes: String(item.notes || '').slice(0, 160)
          });
          added++;
        }
      });

      Storage.saveSavedServers(merged);
      this.updateHeaderCount();
      this.render();
      if (typeof ServerExplorer !== 'undefined') ServerExplorer.render(false);
      if (typeof DossierDrawer !== 'undefined' && DossierDrawer.mode === 'bookmarks') {
        DossierDrawer.renderBookmarksListBody();
      }
      Toast.show(`Imported ${added} new bookmarks`, 'success');
    } catch (e) {
      Toast.show('Could not parse JSON backup file.', 'error');
    } finally {
      if (event?.target) event.target.value = '';
    }
  },

  render() {
    this.updateHeaderCount();
    const grid = document.getElementById('saved-servers-grid');
    const toolbar = document.getElementById('bookmarks-toolbar');
    const gameFiltersContainer = document.getElementById('bookmarks-game-filters');
    const list = Storage.getSavedServers();
    if (!grid) return;

    if (list.length === 0) {
      if (toolbar) toolbar.style.display = 'none';
      grid.innerHTML = `
        <div class="empty-state-box">
          <iconify-icon icon="lucide:bookmark" style="font-size: 2rem; color: var(--accent); margin-bottom: 0.5rem;"></iconify-icon>
          <div style="font-weight: 600; font-size: 0.95rem; color: var(--ink-primary);">No saved bookmarks yet</div>
          <p style="font-size: 0.75rem; color: var(--ink-secondary); margin: 0.35rem auto 1rem; max-width: 420px;">
            Bookmark any active server from the Explorer or click "+ Add Server" to store Place IDs and short codes for 1-click launching.
          </p>
          <button type="button" onclick="BookmarkManager.showAddModal()" class="btn btn-primary btn-sm">
            <iconify-icon icon="lucide:plus"></iconify-icon>
            <span>Add Your First Server</span>
          </button>
        </div>
      `;
      return;
    }

    if (toolbar) toolbar.style.display = 'flex';

    const gameCounts = {};
    list.forEach(s => {
      const pId = String(s.placeId || 'unknown').trim();
      gameCounts[pId] = (gameCounts[pId] || 0) + 1;
    });

    if (this.gameFilter !== 'all' && !gameCounts[this.gameFilter]) {
      this.gameFilter = 'all';
    }

    if (gameFiltersContainer) {
      let filtersHtml = `
        <button type="button" onclick="BookmarkManager.setGameFilter('all')" class="mode-chip-btn ${this.gameFilter === 'all' ? 'active' : ''}">
          <span>All (${list.length})</span>
        </button>
      `;

      Object.keys(gameCounts).forEach(pId => {
        const title = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || `Place #${pId}`;
        const active = this.gameFilter === pId;
        filtersHtml += `
          <button type="button" onclick="BookmarkManager.setGameFilter('${escapeHtml(pId)}')" class="mode-chip-btn ${active ? 'active' : ''}" title="${escapeHtml(title)}">
            <span style="max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(title)}</span>
            <span class="font-mono" style="opacity: 0.8; font-size: 10.5px;">${gameCounts[pId]}</span>
          </button>
        `;
      });

      gameFiltersContainer.innerHTML = filtersHtml;
    }

    let filtered = [...list];
    if (this.gameFilter !== 'all') {
      filtered = filtered.filter(s => String(s.placeId || '').trim() === this.gameFilter);
    }

    if (this.searchQuery) {
      filtered = filtered.filter(s => {
        const pId = String(s.placeId || '').trim();
        const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || '';
        const hay = `${s.name || ''} ${s.jobId || ''} ${pId} ${gameTitle} ${s.notes || ''}`.toLowerCase();
        return hay.includes(this.searchQuery);
      });
    }

    if (this.sort === 'game-title') {
      filtered.sort((a, b) => {
        const cache = (typeof QuickJoiner !== 'undefined') ? QuickJoiner.gameTitlesCache : {};
        const nameA = cache[String(a.placeId).trim()] || a.name || '';
        const nameB = cache[String(b.placeId).trim()] || b.name || '';
        return nameA.localeCompare(nameB);
      });
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state-box">
          <p style="font-size: 0.85rem; color: var(--ink-primary);">No saved bookmarks match your filter.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map((s, animIdx) => {
      const origIdx = list.indexOf(s);
      const pId = String(s.placeId || '').trim();
      const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || (pId ? `Place #${pId}` : 'Roblox');
      const shortCode = s.jobId ? RobloxApi.formatShortCode(s.jobId) : 'Lobby Only';

      return `
        <article class="srv-card srv-card-tile srv-card-anim" style="animation-delay: ${Math.min(animIdx, 16) * 16}ms;">
          <div class="srv-tile-visual">
            <div class="srv-chip-row">
              <span class="srv-chip chip-accent">SAVED</span>
              <span class="srv-chip">ID ${escapeHtml(pId || '—')}</span>
            </div>

            <div class="srv-tile-code-row">
              <span class="srv-short-code">${escapeHtml(shortCode)}</span>
              <div class="srv-action-buttons">
                <button type="button" onclick="BookmarkManager.copyByIdx(${origIdx})" class="srv-icon-btn" title="Copy code">
                  <iconify-icon icon="lucide:copy" style="font-size: 0.8rem;"></iconify-icon>
                </button>
              </div>
            </div>
          </div>

          <div class="srv-tile-body">
            <div>
              <h3 class="srv-tile-title" title="${escapeHtml(s.name)}">${escapeHtml(s.name || 'Saved Server')}</h3>
              <p class="srv-tile-sub">${escapeHtml(gameTitle)}</p>
            </div>

            <div class="srv-signal-block">
              <p class="srv-uuid-line" title="${escapeHtml(s.jobId || '')}">${escapeHtml(s.jobId || 'Place-level quick join')}</p>
              ${s.notes
                ? `<p class="srv-caveat-line" style="color: var(--ink-secondary);" title="${escapeHtml(s.notes)}">${escapeHtml(s.notes)}</p>`
                : `<p class="srv-caveat-line" style="color: var(--ink-muted);">Ready for 1-click protocol launch</p>`}
            </div>

            <div style="display: flex; align-items: center; gap: 0.4rem; padding-top: 0.35rem; border-top: 1px solid var(--border-hairline);">
              <button type="button" onclick="BookmarkManager.showDeleteModal(${origIdx})" class="btn btn-secondary btn-sm" title="Remove bookmark">
                <iconify-icon icon="lucide:trash-2" style="color: var(--danger);"></iconify-icon>
              </button>
              <button type="button" onclick="BookmarkManager.launchByIdx(${origIdx})" class="btn btn-primary btn-sm" style="flex: 1;">
                <iconify-icon icon="lucide:play"></iconify-icon>
                <span>Join Server</span>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  },

  showAddModal(initialPlaceId = '', initialJobId = '') {
    const activePlaceId = String(initialPlaceId || Storage.getActivePlaceId() || '').trim();
    const shortCode = initialJobId ? RobloxApi.formatShortCode(initialJobId) : '';

    let modal = document.getElementById('bookmark-modal');
    if (!modal) {
      const modalHtml = `
        <div id="bookmark-modal" class="modal-backdrop active">
          <div class="modal-dialog">
            <button type="button" onclick="BookmarkManager.closeAddModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
              <iconify-icon icon="lucide:x"></iconify-icon>
            </button>

            <div style="margin-bottom: 1rem;">
              <span class="kicker-label">Bookmark Instance</span>
              <h3 style="font-size: 1.05rem; font-weight: 600; margin-top: 0.15rem;">Add Server Bookmark</h3>
              <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Save a Place ID and Job ID for instant 1-click joining.</p>
            </div>

            <div style="display: flex; flex-direction: column; gap: 0.85rem;">
              <div class="input-group">
                <label class="input-label" for="modal-bm-place-id">
                  <span>Place ID</span>
                  <span id="modal-bm-game-name" style="color: var(--deal); font-weight: 500; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px;"></span>
                </label>
                <div class="input-wrapper">
                  <input type="text" id="modal-bm-place-id" placeholder="Enter Place ID..." oninput="BookmarkManager.onModalPlaceInput(this.value)" class="input-control" />
                </div>
              </div>

              <div class="input-group">
                <label class="input-label" for="modal-bm-job-id">
                  <span>Server Code or Full UUID</span>
                  <span id="modal-bm-server-status" style="color: var(--info); font-family: var(--font-mono); font-size: 11px;"></span>
                </label>
                <div class="input-wrapper">
                  <input type="text" id="modal-bm-job-id" placeholder="e.g. 27eb-4606 or UUID..." oninput="BookmarkManager.onModalJobInput(this.value)" class="input-control" />
                </div>
              </div>

              <div class="input-group">
                <label class="input-label" for="modal-bm-name">Bookmark Label</label>
                <div class="input-wrapper">
                  <input type="text" id="modal-bm-name" placeholder="e.g. Server (27eb-4606)" class="input-control" style="font-family: var(--font-sans);" />
                </div>
              </div>

              <div class="input-group">
                <label class="input-label" for="modal-bm-notes">Notes (Optional)</label>
                <div class="input-wrapper">
                  <input type="text" id="modal-bm-notes" placeholder="e.g. Low population, friend lobby" class="input-control" style="font-family: var(--font-sans);" />
                </div>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1.15rem; padding-top: 0.85rem; border-top: 1px solid var(--border-hairline);">
              <button type="button" onclick="BookmarkManager.closeAddModal()" class="btn btn-secondary btn-sm">Cancel</button>
              <button type="button" onclick="BookmarkManager.saveFromModal()" class="btn btn-primary btn-sm" id="modal-bm-save-btn">
                <iconify-icon icon="lucide:check"></iconify-icon>
                <span>Save Bookmark</span>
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

    const placeInput = document.getElementById('modal-bm-place-id');
    const jobInput = document.getElementById('modal-bm-job-id');
    const nameInput = document.getElementById('modal-bm-name');
    const notesInput = document.getElementById('modal-bm-notes');
    const gameNameStatus = document.getElementById('modal-bm-game-name');
    const serverStatus = document.getElementById('modal-bm-server-status');

    if (placeInput) placeInput.value = activePlaceId;
    if (jobInput) jobInput.value = initialJobId || '';
    if (notesInput) notesInput.value = '';
    if (nameInput) {
      nameInput.value = shortCode ? `Server (${shortCode})` : (activePlaceId ? `Place #${activePlaceId}` : '');
    }

    if (gameNameStatus) gameNameStatus.textContent = '';
    if (serverStatus) serverStatus.textContent = shortCode ? `Code: ${shortCode}` : '';

    if (activePlaceId) {
      this.onModalPlaceInput(activePlaceId);
    }
  },

  closeAddModal() {
    const modal = document.getElementById('bookmark-modal');
    if (modal) modal.classList.remove('active');
  },

  onModalPlaceInput(val) {
    clearTimeout(this.modalPlaceTimer);
    const clean = String(val || '').trim().replace(/[^0-9]/g, '');
    const gameNameStatus = document.getElementById('modal-bm-game-name');
    if (!clean) {
      if (gameNameStatus) gameNameStatus.textContent = '';
      return;
    }

    this.modalPlaceTimer = setTimeout(async () => {
      if (gameNameStatus) gameNameStatus.textContent = 'Resolving...';
      const details = await RobloxApi.fetchGameDetails(clean);
      if (gameNameStatus) {
        gameNameStatus.textContent = details && details.name ? details.name : `Place #${clean}`;
      }
    }, 350);
  },

  onModalJobInput(val) {
    clearTimeout(this.modalJobTimer);
    const raw = String(val || '').trim();
    const serverStatus = document.getElementById('modal-bm-server-status');
    const nameInput = document.getElementById('modal-bm-name');
    if (!raw) {
      if (serverStatus) serverStatus.textContent = '';
      return;
    }

    const shortCode = RobloxApi.formatShortCode(raw);
    if (serverStatus) serverStatus.textContent = shortCode ? `Code: ${shortCode}` : '';
    if (nameInput && (!nameInput.value || nameInput.value.startsWith('Server') || nameInput.value.startsWith('Place'))) {
      nameInput.value = `Server (${shortCode || raw})`;
    }
  },

  saveFromModal() {
    const placeInput = document.getElementById('modal-bm-place-id');
    const jobInput = document.getElementById('modal-bm-job-id');
    const nameInput = document.getElementById('modal-bm-name');
    const notesInput = document.getElementById('modal-bm-notes');

    const placeId = (placeInput ? String(placeInput.value || '').trim().replace(/[^0-9]/g, '') : '') || Storage.getActivePlaceId();
    const jobId = jobInput ? String(jobInput.value || '').trim() : '';
    const name = nameInput && String(nameInput.value || '').trim() ? String(nameInput.value).trim() : (jobId ? `Server (${RobloxApi.formatShortCode(jobId)})` : 'Saved Server');
    const notes = notesInput ? String(notesInput.value || '').trim() : '';

    if (!placeId && !jobId) {
      Toast.show('Please enter at least a Place ID or Server Code.', 'warning');
      return;
    }

    const list = Storage.getSavedServers();
    list.unshift({
      id: `srv-${Date.now()}`,
      name: name,
      placeId: placeId,
      jobId: jobId,
      tag: 'Saved',
      notes: notes
    });

    Storage.saveSavedServers(list);
    this.updateHeaderCount();
    this.render();
    if (typeof ServerExplorer !== 'undefined') ServerExplorer.render(false);
    if (typeof DossierDrawer !== 'undefined' && DossierDrawer.mode === 'bookmarks') {
      DossierDrawer.renderBookmarksListBody();
    }
    this.closeAddModal();
    Toast.show(`Saved bookmark "${name}"`, 'success');
  },

  showDeleteModal(idx) {
    const list = Storage.getSavedServers();
    const bookmark = list[idx];
    if (!bookmark) return;

    const pId = String(bookmark.placeId || '').trim();
    const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || (pId ? `Place #${pId}` : 'Roblox');
    const shortCode = bookmark.jobId ? RobloxApi.formatShortCode(bookmark.jobId) : 'No Job ID';

    let modal = document.getElementById('delete-bookmark-modal');
    const modalContent = `
      <div class="modal-dialog" style="max-width: 420px;">
        <button type="button" onclick="BookmarkManager.closeDeleteModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
          <iconify-icon icon="lucide:x"></iconify-icon>
        </button>

        <div style="margin-bottom: 1rem;">
          <span class="kicker-label" style="color: var(--danger);">Confirm Deletion</span>
          <h3 style="font-size: 1.05rem; font-weight: 600; margin-top: 0.15rem;">Delete Bookmark</h3>
          <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Remove this saved server instance from your bookmarks?</p>
        </div>

        <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.75rem; margin-bottom: 1.15rem; display: flex; flex-direction: column; gap: 0.35rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
            <span style="font-weight: 600; font-size: 0.85rem; color: var(--ink-primary);">${escapeHtml(bookmark.name || 'Unnamed Bookmark')}</span>
            <span class="badge badge-secondary">${escapeHtml(gameTitle)}</span>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; font-family: var(--font-mono); font-size: 11px; color: var(--ink-muted);">
            <span>Code: <b style="color: var(--accent);">${escapeHtml(shortCode)}</b></span>
            <span>Place #${escapeHtml(pId)}</span>
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 0.5rem; border-top: 1px solid var(--border-hairline); padding-top: 0.85rem;">
          <button type="button" onclick="BookmarkManager.closeDeleteModal()" class="btn btn-secondary btn-sm">Cancel</button>
          <button type="button" onclick="BookmarkManager.confirmDelete(${idx})" class="btn btn-danger btn-sm">
            <iconify-icon icon="lucide:trash-2"></iconify-icon>
            <span>Delete</span>
          </button>
        </div>
      </div>
    `;

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'delete-bookmark-modal';
      modal.className = 'modal-backdrop active';
      modal.innerHTML = modalContent;
      document.body.appendChild(modal);
    } else {
      modal.innerHTML = modalContent;
      modal.classList.add('active');
    }
  },

  closeDeleteModal() {
    const modal = document.getElementById('delete-bookmark-modal');
    if (modal) modal.classList.remove('active');
  },

  confirmDelete(idx) {
    const list = Storage.getSavedServers();
    if (idx >= 0 && idx < list.length) {
      const removed = list.splice(idx, 1);
      Storage.saveSavedServers(list);
      this.updateHeaderCount();
      this.render();
      if (typeof ServerExplorer !== 'undefined') ServerExplorer.render(false);
      if (typeof DossierDrawer !== 'undefined' && DossierDrawer.mode === 'bookmarks') {
        DossierDrawer.renderBookmarksListBody();
      }
      this.closeDeleteModal();
      Toast.show(`Deleted "${removed[0]?.name || 'Server'}"`, 'info');
    }
  }
};
