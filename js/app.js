/**
 * RBX Server Manager - Application Orchestrator (js/app.js)
 * Application Bootstrap, SPA Tab Switching, Header Search & Event Routing
 */

const App = {
  activeTab: 'explorer',

  init() {
    if (typeof Sidebar !== 'undefined') Sidebar.init();
    if (typeof QuickJoiner !== 'undefined') QuickJoiner.init();
    if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.init();
    if (typeof FilterEngine !== 'undefined') FilterEngine.init();
    if (typeof ServerExplorer !== 'undefined') ServerExplorer.init();
    if (typeof BookmarkManager !== 'undefined') BookmarkManager.init();
    if (typeof OverlayScroll !== 'undefined') OverlayScroll.initAll();

    // Global Cmd/Ctrl+K search focus shortcut (SwitchNext AppHeader)
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('header-search-input');
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      }
    });

    const params = new URLSearchParams(window.location.search);
    const qPlaceId = params.get('placeId');
    if (qPlaceId && typeof QuickJoiner !== 'undefined') {
      QuickJoiner.onPlaceIdChange(qPlaceId);
    }
  },

  switchTab(tab) {
    this.activeTab = tab;
    const tabExplorer = document.getElementById('tab-explorer');
    const tabSaved = document.getElementById('tab-saved');
    const heroSection = document.getElementById('explorer-hero-section');
    const sidebarWrap = document.getElementById('filter-sidebar-wrap');
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    const btnExplorer = document.getElementById('tab-btn-explorer');
    const btnSaved = document.getElementById('tab-btn-saved');
    const mobExplorer = document.getElementById('mob-tab-btn-explorer');
    const mobSaved = document.getElementById('mob-tab-btn-saved');

    if (tab === 'explorer') {
      if (heroSection) heroSection.classList.remove('hidden');
      if (tabExplorer) tabExplorer.classList.remove('hidden');
      if (tabSaved) tabSaved.classList.add('hidden');
      if (sidebarWrap) sidebarWrap.classList.remove('hidden');
      if (sidebarToggleBtn) sidebarToggleBtn.classList.remove('hidden');
      if (btnExplorer) btnExplorer.classList.add('active');
      if (btnSaved) btnSaved.classList.remove('active');
      if (mobExplorer) mobExplorer.classList.add('active');
      if (mobSaved) mobSaved.classList.remove('active');
    } else {
      if (heroSection) heroSection.classList.add('hidden');
      if (tabExplorer) tabExplorer.classList.add('hidden');
      if (tabSaved) tabSaved.classList.remove('hidden');
      if (sidebarWrap) sidebarWrap.classList.add('hidden');
      if (sidebarToggleBtn) sidebarToggleBtn.classList.add('hidden');
      if (btnExplorer) btnExplorer.classList.remove('active');
      if (btnSaved) btnSaved.classList.add('active');
      if (mobExplorer) mobExplorer.classList.remove('active');
      if (mobSaved) mobSaved.classList.add('active');

      if (typeof BookmarkManager !== 'undefined') {
        BookmarkManager.render();
      }
    }

    const scroller = document.getElementById('workspace-scroll-host');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
  },

  onHeaderSearchInput(val) {
    const clearBtn = document.getElementById('header-search-clear-btn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !String(val || '').trim());

    if (this.activeTab === 'saved') {
      if (typeof BookmarkManager !== 'undefined') {
        BookmarkManager.setSearchQuery(val);
      }
      return;
    }

    if (typeof FilterEngine !== 'undefined') {
      FilterEngine.setSearchQuery(val);
    }
  },

  handleHeaderSearchSubmit(event) {
    if (event) event.preventDefault();
    const input = document.getElementById('header-search-input');
    const raw = input ? String(input.value || '').trim() : '';

    if (!raw) {
      this.clearHeaderSearch();
      return;
    }

    // If user typed a pure numeric Place ID (4+ digits), switch to Explorer & scan that Place ID
    if (/^\d{4,}$/.test(raw)) {
      this.switchTab('explorer');
      if (typeof FilterEngine !== 'undefined') {
        FilterEngine.setSearchQuery('');
      }
      if (input) input.value = '';
      const clearBtn = document.getElementById('header-search-clear-btn');
      if (clearBtn) clearBtn.classList.add('hidden');
      if (typeof QuickJoiner !== 'undefined') {
        QuickJoiner.onPlaceIdChange(raw);
      }
      Toast.show(`Scanning Place #${raw}`, 'info');
      return;
    }

    // Otherwise check if query matches a saved game profile exactly when no servers match
    if (this.activeTab === 'saved') {
      if (typeof BookmarkManager !== 'undefined') {
        BookmarkManager.setSearchQuery(raw);
      }
    } else {
      if (typeof FilterEngine !== 'undefined') {
        FilterEngine.setSearchQuery(raw);
      }
    }
  },

  clearHeaderSearch() {
    const input = document.getElementById('header-search-input');
    const clearBtn = document.getElementById('header-search-clear-btn');
    if (input) input.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');

    if (this.activeTab === 'saved') {
      const bmInput = document.getElementById('bookmarks-search-input');
      if (bmInput) bmInput.value = '';
      if (typeof BookmarkManager !== 'undefined') BookmarkManager.setSearchQuery('');
    }
    if (typeof FilterEngine !== 'undefined') {
      FilterEngine.setSearchQuery('');
    }
  },

  onSelectPreset(placeId) { if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.select(placeId); },
  renderPresetChips() { if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.render(); },
  syncPlaceIdUI() { if (typeof QuickJoiner !== 'undefined') QuickJoiner.syncUI(); },
  onPlaceIdInput(val) { if (typeof QuickJoiner !== 'undefined') QuickJoiner.onPlaceIdInput(val); },
  onPlaceIdChange(val) { if (typeof QuickJoiner !== 'undefined') QuickJoiner.onPlaceIdChange(val); },
  handleQuickJoin() { if (typeof QuickJoiner !== 'undefined') QuickJoiner.handleLaunch(); },
  scanServers() { if (typeof ServerExplorer !== 'undefined') ServerExplorer.scan(); },
  stopStreaming() { if (typeof ServerExplorer !== 'undefined') ServerExplorer.stopStreaming(); },
  renderExplorer(resetPage) { if (typeof ServerExplorer !== 'undefined') ServerExplorer.render(resetPage); },
  goToPage(page) { if (typeof ServerExplorer !== 'undefined') ServerExplorer.goToPage(page); },
  copyCode(code) { if (typeof ServerExplorer !== 'undefined') ServerExplorer.copyCode(code); },
  setFilter(mode) { if (typeof FilterEngine !== 'undefined') FilterEngine.setMode(mode); },
  toggleAdvancedFilters() { if (typeof FilterEngine !== 'undefined') FilterEngine.toggleAdvanced(); },
  onAdvancedFilterChange() { if (typeof FilterEngine !== 'undefined') FilterEngine.onAdvancedChange(); },
  resetAdvancedFilters() { if (typeof FilterEngine !== 'undefined') FilterEngine.resetAdvanced(); },
  renderBookmarks() { if (typeof BookmarkManager !== 'undefined') BookmarkManager.render(); },
  setBookmarkGameFilter(filter) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.setGameFilter(filter); },
  onBookmarkSortChange(sort) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.setSort(sort); },
  showAddBookmarkModal(placeId, jobId) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.showAddModal(placeId, jobId); },
  closeBookmarkModal() { if (typeof BookmarkManager !== 'undefined') BookmarkManager.closeAddModal(); },
  onModalBmPlaceInput(val) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.onModalPlaceInput(val); },
  onModalBmJobInput(val) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.onModalJobInput(val); },
  saveBookmarkFromModal() { if (typeof BookmarkManager !== 'undefined') BookmarkManager.saveFromModal(); },
  showDeleteBookmarkModal(idx) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.showDeleteModal(idx); },
  closeDeleteBookmarkModal() { if (typeof BookmarkManager !== 'undefined') BookmarkManager.closeDeleteModal(); },
  confirmDeleteBookmark(idx) { if (typeof BookmarkManager !== 'undefined') BookmarkManager.confirmDelete(idx); }
};

window.addEventListener('DOMContentLoaded', () => App.init());
