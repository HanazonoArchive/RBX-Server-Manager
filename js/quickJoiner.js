/**
 * RBX Server Manager - Quick Joiner
 * Instant Server Launch Execution & Active Game Title Resolution
 */

const QuickJoiner = {
  gameTitlesCache: {},
  placeInputTimer: null,

  init() {
    const profiles = Storage.getGameProfiles();
    profiles.forEach(p => {
      if (p.id && p.name) {
        this.gameTitlesCache[String(p.id).trim()] = p.name;
      }
    });

    this.syncUI();

    const input = document.getElementById('quick-place-id');
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.onPlaceIdChange(input.value);
        }
      });
    }

    const jobInput = document.getElementById('quick-job-id');
    if (jobInput) {
      jobInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.handleLaunch();
        }
      });
    }
  },

  async syncUI() {
    let placeId = Storage.getActivePlaceId();
    const input = document.getElementById('quick-place-id');
    if (input && String(input.value || '').trim() && !placeId) {
      placeId = String(input.value || '').trim().replace(/[^0-9]/g, '');
      Storage.setActivePlaceId(placeId);
    }
    if (input && input.value !== placeId) input.value = placeId;

    const subtitleEl = document.getElementById('header-brand-subtitle');
    const nameEl = document.getElementById('header-game-name');
    const idEl = document.getElementById('header-place-id');

    const cleanPlaceId = String(placeId || '').trim();

    if (!cleanPlaceId) {
      if (subtitleEl) subtitleEl.style.display = 'none';
      if (nameEl) nameEl.textContent = '';
      if (idEl) idEl.textContent = '';
      if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
      return;
    }

    if (subtitleEl) subtitleEl.style.display = 'inline-flex';
    if (idEl) idEl.textContent = `ID ${cleanPlaceId}`;

    if (this.gameTitlesCache[cleanPlaceId]) {
      if (nameEl) nameEl.textContent = this.gameTitlesCache[cleanPlaceId];
      if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
      return;
    }

    const profiles = Storage.getGameProfiles();
    const match = profiles.find(g => String(g.id || '').trim() === cleanPlaceId);
    if (match && match.name) {
      this.gameTitlesCache[cleanPlaceId] = match.name;
      if (nameEl) nameEl.textContent = match.name;
      if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
      return;
    }

    if (nameEl) nameEl.textContent = 'Resolving game title...';

    const details = await RobloxApi.fetchGameDetails(cleanPlaceId);
    if (details && details.name) {
      this.gameTitlesCache[cleanPlaceId] = details.name;
      if (nameEl) nameEl.textContent = details.name;
      Storage.touchGameProfile(cleanPlaceId, details.name);
      if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.render();
      if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
    } else {
      if (nameEl) nameEl.textContent = `Place #${cleanPlaceId}`;
    }
  },

  onPlaceIdInput(val) {
    clearTimeout(this.placeInputTimer);
    const clean = String(val || '').trim().replace(/[^0-9]/g, '');

    this.placeInputTimer = setTimeout(() => {
      this.onPlaceIdChange(clean);
    }, 350);
  },

  onPlaceIdChange(val) {
    const clean = String(val || '').trim().replace(/[^0-9]/g, '');
    Storage.setActivePlaceId(clean);
    if (clean) Storage.touchGameProfile(clean);

    if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.render();
    if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
    this.syncUI();

    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      if (clean) {
        ServerExplorer.scan();
      } else {
        ServerExplorer.stopStreaming();
        ServerExplorer.servers = [];
        ServerExplorer.render();
      }
    }
  },

  async handleLaunch() {
    const input = document.getElementById('quick-place-id');
    const placeId = (input ? String(input.value || '').trim().replace(/[^0-9]/g, '') : '') || Storage.getActivePlaceId();
    if (!placeId) {
      Toast.show('Please enter a Place ID first.', 'warning');
      return;
    }

    Storage.setActivePlaceId(placeId);
    this.syncUI();

    const jobInput = document.getElementById('quick-job-id');
    const jobId = jobInput ? String(jobInput.value || '').trim() : '';
    const statusEl = document.getElementById('quick-status');

    if (statusEl) {
      statusEl.style.display = 'inline-flex';
      statusEl.className = 'badge badge-cyan';
      statusEl.innerHTML = `<span class="sn-spinner-sm" aria-hidden="true"></span><span>Resolving ${jobId ? `"${escapeHtml(jobId)}"` : 'place'} &amp; launching...</span>`;
    }

    await RobloxApi.launch(placeId, jobId, (st) => {
      if (!statusEl) return;
      if (st.loading) {
        statusEl.className = 'badge badge-cyan';
        statusEl.innerHTML = `<span class="sn-spinner-sm" aria-hidden="true"></span><span>${escapeHtml(st.message)}</span>`;
      } else if (st.success) {
        statusEl.className = 'badge badge-emerald';
        statusEl.innerHTML = `<iconify-icon icon="lucide:check-circle-2"></iconify-icon><span>${escapeHtml(st.message)}</span>`;
        Toast.show('Launching Roblox server...', 'success');
      } else if (st.error || st.warning) {
        statusEl.className = 'badge badge-amber';
        statusEl.innerHTML = `<iconify-icon icon="lucide:alert-triangle"></iconify-icon><span>${escapeHtml(st.message)}</span>`;
      }
    });
  }
};
