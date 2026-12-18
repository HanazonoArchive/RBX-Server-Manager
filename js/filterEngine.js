/**
 * RBX Server Manager - Filter Engine
 * Advanced Filtering, Search Matching, Stepper Constraints & Mode Sorting
 */

const FilterEngine = {
  mode: 'lowest-players',
  isAdvancedOpen: true,
  advanced: {
    maxPlayers: 'all',
    maxPing: 'all',
    searchQuery: '',
    friendsOnly: false,
    customMaxPlayers: null,
    customMaxPing: null
  },

  init() {
    this.syncControls();
    this.updateBadge();
  },

  setMode(mode) {
    this.mode = mode;
    document.querySelectorAll('[data-filter-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-filter-btn') === mode);
    });

    const sortSel = document.getElementById('toolbar-sort-select');
    if (sortSel && sortSel.value !== mode) {
      sortSel.value = mode;
    }

    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  setScope(scope) {
    this.advanced.maxPlayers = scope === 'not-full' ? 'not-full' : 'all';
    const playerSelect = document.getElementById('filter-max-players');
    if (playerSelect) playerSelect.value = this.advanced.maxPlayers;
    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  onHideFullToggle(checked) {
    this.setScope(checked ? 'not-full' : 'all');
  },

  toggleQuickChip(chip) {
    if (chip === 'low-pop') {
      this.advanced.maxPlayers = this.advanced.maxPlayers === '4' ? 'all' : '4';
      const playerSelect = document.getElementById('filter-max-players');
      if (playerSelect) playerSelect.value = this.advanced.maxPlayers;
    } else if (chip === 'low-ping') {
      this.advanced.customMaxPing = this.advanced.customMaxPing === 100 ? null : 100;
    } else if (chip === 'friends') {
      this.advanced.friendsOnly = !this.advanced.friendsOnly;
      const friendsCb = document.getElementById('filter-friends-only');
      if (friendsCb) friendsCb.checked = this.advanced.friendsOnly;
    }

    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  stepPlayers(delta) {
    const cur = this.advanced.customMaxPlayers;
    const base = cur !== null ? cur : (delta > 0 ? 0 : 12);
    const next = Math.max(1, Math.min(100, base + delta));
    this.setCustomMaxPlayers(next);
  },

  onStepPlayersInput(val) {
    const raw = String(val || '').trim();
    if (!raw) {
      this.setCustomMaxPlayers(null);
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      this.setCustomMaxPlayers(Math.max(1, Math.min(100, parsed)));
    }
  },

  setCustomMaxPlayers(val) {
    this.advanced.customMaxPlayers = val;
    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  stepPing(delta) {
    const cur = this.advanced.customMaxPing;
    const base = cur !== null ? cur : (delta > 0 ? 60 : 140);
    const next = Math.max(20, Math.min(1000, base + delta));
    this.setCustomMaxPing(next);
  },

  onStepPingInput(val) {
    const raw = String(val || '').trim();
    if (!raw) {
      this.setCustomMaxPing(null);
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      this.setCustomMaxPing(Math.max(20, Math.min(1000, parsed)));
    }
  },

  setCustomMaxPing(val) {
    this.advanced.customMaxPing = val;
    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  toggleAdvanced() {
    this.isAdvancedOpen = !this.isAdvancedOpen;
    const panel = document.getElementById('advanced-filters-panel');
    const btn = document.getElementById('adv-filter-toggle-btn');
    const chevron = document.getElementById('adv-filter-chevron');
    if (panel) {
      panel.style.display = this.isAdvancedOpen ? 'flex' : 'none';
    }
    if (btn) btn.setAttribute('aria-expanded', String(this.isAdvancedOpen));
    if (chevron) chevron.setAttribute('icon', this.isAdvancedOpen ? 'lucide:chevron-down' : 'lucide:chevron-right');
  },

  onAdvancedChange() {
    const playerSelect = document.getElementById('filter-max-players');
    const pingSelect = document.getElementById('filter-max-ping');
    const searchInput = document.getElementById('filter-search-query');
    const friendsCb = document.getElementById('filter-friends-only');

    if (playerSelect) this.advanced.maxPlayers = playerSelect.value;
    if (pingSelect) this.advanced.maxPing = pingSelect.value;
    if (searchInput) this.advanced.searchQuery = String(searchInput.value || '').trim();
    if (friendsCb) this.advanced.friendsOnly = Boolean(friendsCb.checked);

    this.syncHeaderSearchFromFilter();
    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  setSearchQuery(q) {
    this.advanced.searchQuery = String(q || '').trim();
    const searchInput = document.getElementById('filter-search-query');
    if (searchInput && searchInput.value !== this.advanced.searchQuery) {
      searchInput.value = this.advanced.searchQuery;
    }
    this.syncHeaderSearchFromFilter();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
  },

  syncHeaderSearchFromFilter() {
    const headerInput = document.getElementById('header-search-input');
    const clearBtn = document.getElementById('header-search-clear-btn');
    if (headerInput && document.activeElement !== headerInput && headerInput.value !== this.advanced.searchQuery) {
      headerInput.value = this.advanced.searchQuery;
    }
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !this.advanced.searchQuery && !(headerInput && headerInput.value));
    }
  },

  resetAdvanced() {
    this.advanced = {
      maxPlayers: 'all',
      maxPing: 'all',
      searchQuery: '',
      friendsOnly: false,
      customMaxPlayers: null,
      customMaxPing: null
    };

    const playerSelect = document.getElementById('filter-max-players');
    const pingSelect = document.getElementById('filter-max-ping');
    const searchInput = document.getElementById('filter-search-query');
    const friendsCb = document.getElementById('filter-friends-only');
    const headerSearch = document.getElementById('header-search-input');

    if (playerSelect) playerSelect.value = 'all';
    if (pingSelect) pingSelect.value = 'all';
    if (searchInput) searchInput.value = '';
    if (friendsCb) friendsCb.checked = false;
    if (headerSearch) headerSearch.value = '';

    this.syncHeaderSearchFromFilter();
    this.syncControls();
    this.updateBadge();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.render(true);
    }
    Toast.show('Filters reset', 'info');
  },

  syncControls() {
    const scopeAll = document.getElementById('scope-btn-all');
    const scopeOpen = document.getElementById('scope-btn-open');
    const hideFullCb = document.getElementById('filter-hide-full');
    const friendsCb = document.getElementById('filter-friends-only');
    const stepPlayers = document.getElementById('filter-step-players');
    const clearPlayers = document.getElementById('clear-step-players');
    const stepPing = document.getElementById('filter-step-ping');
    const clearPing = document.getElementById('clear-step-ping');

    const isNotFull = this.advanced.maxPlayers === 'not-full';
    if (scopeAll) scopeAll.classList.toggle('active', !isNotFull);
    if (scopeOpen) scopeOpen.classList.toggle('active', isNotFull);
    if (hideFullCb) hideFullCb.checked = isNotFull;
    if (friendsCb) friendsCb.checked = Boolean(this.advanced.friendsOnly);

    if (stepPlayers) stepPlayers.value = this.advanced.customMaxPlayers ?? '';
    if (clearPlayers) clearPlayers.classList.toggle('hidden', this.advanced.customMaxPlayers === null);

    if (stepPing) stepPing.value = this.advanced.customMaxPing ?? '';
    if (clearPing) clearPing.classList.toggle('hidden', this.advanced.customMaxPing === null);

    document.querySelectorAll('[data-quick-chip]').forEach(btn => {
      const chip = btn.getAttribute('data-quick-chip');
      let active = false;
      if (chip === 'low-pop') active = this.advanced.maxPlayers === '4';
      if (chip === 'low-ping') active = this.advanced.customMaxPing === 100;
      if (chip === 'friends') active = this.advanced.friendsOnly;
      btn.classList.toggle('active', active);
    });
  },

  updateBadge() {
    const badge = document.getElementById('adv-filter-badge');
    if (!badge) return;

    let activeCount = 0;
    if (this.advanced.maxPlayers !== 'all') activeCount++;
    if (this.advanced.maxPing !== 'all') activeCount++;
    if (this.advanced.searchQuery) activeCount++;
    if (this.advanced.friendsOnly) activeCount++;
    if (this.advanced.customMaxPlayers !== null) activeCount++;
    if (this.advanced.customMaxPing !== null) activeCount++;

    if (activeCount > 0) {
      badge.style.display = 'inline-flex';
      badge.textContent = String(activeCount);
    } else {
      badge.style.display = 'none';
    }
  },

  process(rawServers = []) {
    let list = [...rawServers];

    if (this.advanced.maxPlayers !== 'all') {
      if (this.advanced.maxPlayers === 'not-full') {
        list = list.filter(s => (s.playing || 0) < (s.maxPlayers || 99));
      } else {
        const max = parseInt(this.advanced.maxPlayers, 10);
        list = list.filter(s => (s.playing || 0) <= max);
      }
    }

    if (this.advanced.customMaxPlayers !== null) {
      list = list.filter(s => (s.playing || 0) <= this.advanced.customMaxPlayers);
    }

    if (this.advanced.maxPing !== 'all') {
      const maxPing = parseInt(this.advanced.maxPing, 10);
      list = list.filter(s => (s.ping || 999) <= maxPing);
    }

    if (this.advanced.customMaxPing !== null) {
      list = list.filter(s => (s.ping || 999) <= this.advanced.customMaxPing);
    }

    if (this.advanced.friendsOnly) {
      list = list.filter(s => s.friends && s.friends.length > 0);
    }

    if (this.advanced.searchQuery) {
      const qRaw = String(this.advanced.searchQuery).toLowerCase().trim();
      const qClean = qRaw.replace(/[^a-z0-9]/g, '');
      list = list.filter(s => {
        const sId = String(s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (qClean && sId.includes(qClean)) return true;
        if (s.friends && s.friends.length > 0) {
          return s.friends.some(f =>
            String(f.name || '').toLowerCase().includes(qRaw) ||
            String(f.displayName || '').toLowerCase().includes(qRaw)
          );
        }
        return false;
      });
    }

    if (this.mode === 'lowest-players') {
      list.sort((a, b) => (a.playing || 0) - (b.playing || 0));
    } else if (this.mode === 'highest-players') {
      list.sort((a, b) => (b.playing || 0) - (a.playing || 0));
    } else if (this.mode === 'best-ping' || this.mode === 'lowest-ping') {
      list.sort((a, b) => (a.ping || 999) - (b.ping || 999));
    } else if (this.mode === 'smart-dupe' || this.mode === 'smart-match') {
      list.sort((a, b) => {
        const pingA = a.ping || 120;
        const pingB = b.ping || 120;
        const playA = a.playing || 0;
        const playB = b.playing || 0;
        const scoreA = (pingA * 0.35) + (playA * 12);
        const scoreB = (pingB * 0.35) + (playB * 12);
        return scoreA - scoreB;
      });
    }

    list.sort((a, b) => {
      const hasFriendA = (a.friends && a.friends.length > 0) ? 1 : 0;
      const hasFriendB = (b.friends && b.friends.length > 0) ? 1 : 0;
      return hasFriendB - hasFriendA;
    });

    return list;
  }
};
