/**
 * RBX Server Manager - Server Explorer
 * Live Server Scanning, Tile/List/Detailed Views (SwitchNext Card Variants),
 * Friend Radar, Dossier Drawer Trigger & Pagination
 */

const ServerExplorer = {
  servers: [],
  isStreaming: false,
  isLoading: false,
  streamAbort: false,
  streamScanId: 0,
  placeMaxPlayersCache: {},
  currentPage: 1,
  pageSize: 15,
  viewMode: 'tile',
  renderedServersById: {},

  init() {
    this.viewMode = Storage.getViewMode();
    this.pageSize = Storage.getPageSize();
    this.syncViewControls();

    const activeId = Storage.getActivePlaceId();
    if (activeId) {
      this.scan();
    } else {
      this.render();
    }
  },

  setViewMode(mode) {
    if (!['tile', 'list', 'detailed'].includes(mode)) return;
    this.viewMode = mode;
    Storage.setViewMode(mode);
    this.syncViewControls();
    this.render(false);
  },

  setPageSize(size) {
    const parsed = parseInt(size, 10);
    if (![15, 24, 48].includes(parsed)) return;
    this.pageSize = parsed;
    Storage.setPageSize(parsed);
    this.currentPage = 1;
    this.syncViewControls();
    this.render(true);
  },

  syncViewControls() {
    document.querySelectorAll('[data-view-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view-btn') === this.viewMode);
    });

    const pageSizeSelect = document.getElementById('filter-page-size');
    if (pageSizeSelect) pageSizeSelect.value = String(this.pageSize);
  },

  setRefreshSpin(spinning) {
    const refreshBtn = document.getElementById('explorer-refresh-btn');
    if (!refreshBtn) return;
    const icon = refreshBtn.querySelector('iconify-icon');
    if (icon) {
      if (spinning) icon.classList.add('animate-spin');
      else icon.classList.remove('animate-spin');
    }
  },

  stopStreaming() {
    this.streamAbort = true;
    this.isStreaming = false;
    this.setRefreshSpin(false);
    const streamStatusEl = document.getElementById('explorer-stream-status');
    if (streamStatusEl) streamStatusEl.style.display = 'none';
  },

  async scan() {
    this.stopStreaming();

    const input = document.getElementById('quick-place-id');
    if (input && String(input.value || '').trim()) {
      Storage.setActivePlaceId(String(input.value).trim().replace(/[^0-9]/g, ''));
      if (typeof QuickJoiner !== 'undefined') QuickJoiner.syncUI();
    }

    const placeId = Storage.getActivePlaceId();
    if (!placeId) {
      this.render();
      return;
    }

    const grid = document.getElementById('explorer-grid');
    const paginationEl = document.getElementById('explorer-pagination');
    const loader = document.getElementById('explorer-loading');
    const errorEl = document.getElementById('explorer-error');
    const streamStatusEl = document.getElementById('explorer-stream-status');
    const streamTextEl = document.getElementById('explorer-stream-text');
    const headerEl = document.getElementById('explorer-results-header');

    this.isLoading = true;
    this.setRefreshSpin(true);
    if (loader) loader.style.display = 'flex';
    if (errorEl) errorEl.style.display = 'none';
    if (paginationEl) paginationEl.style.display = 'none';
    if (streamStatusEl) streamStatusEl.style.display = 'none';
    if (headerEl) headerEl.style.display = 'none';
    if (grid) grid.innerHTML = '';

    const currentScanId = ++this.streamScanId;
    this.streamAbort = false;

    const [res, friendsInGame] = await Promise.all([
      RobloxApi.fetchServers(placeId, '100'),
      RobloxApi.fetchFriendsInGame(placeId)
    ]);

    if (this.streamScanId !== currentScanId) return;

    this.isLoading = false;
    if (loader) loader.style.display = 'none';

    this.currentPage = 1;
    if (res.success) {
      if (errorEl) errorEl.style.display = 'none';

      if (Array.isArray(res.data) && res.data.length > 0) {
        this.servers = [...res.data];

        if (friendsInGame && friendsInGame.length > 0) {
          friendsInGame.forEach(fr => {
            if (fr.gameId) {
              const cleanFId = String(fr.gameId).toLowerCase().replace(/[^a-z0-9]/g, '');
              const match = this.servers.find(s => String(s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '') === cleanFId);
              if (match) {
                match.friends = match.friends || [];
                if (!match.friends.some(f => String(f.userId) === String(fr.userId))) {
                  match.friends.push(fr);
                }
              } else {
                const validPings = this.servers.filter(s => typeof s.ping === 'number' && s.ping > 0).map(s => s.ping);
                const baselinePing = validPings.length > 0 ? Math.round(validPings.reduce((a, b) => a + b, 0) / validPings.length) : 48;

                this.servers.unshift({
                  id: fr.gameId,
                  playing: 1,
                  maxPlayers: this.placeMaxPlayersCache?.[placeId] || 7,
                  ping: baselinePing,
                  friends: [fr]
                });
              }
            }
          });
        }

        this.render(true);

        if (res.nextPageCursor) {
          this.isStreaming = true;
          if (streamStatusEl) streamStatusEl.style.display = 'flex';

          let cursor = res.nextPageCursor;
          let batchCount = 1;

          while (cursor && !this.streamAbort && this.streamScanId === currentScanId) {
            batchCount++;
            if (streamTextEl) {
              streamTextEl.textContent = `Streaming servers in background... (${this.servers.length} loaded, Page ${batchCount})`;
            }

            await new Promise(r => setTimeout(r, 250));
            if (this.streamAbort || this.streamScanId !== currentScanId) break;

            const nextBatch = await RobloxApi.fetchServers(placeId, '100', cursor);
            if (this.streamAbort || this.streamScanId !== currentScanId) break;

            if (nextBatch && nextBatch.success && Array.isArray(nextBatch.data) && nextBatch.data.length > 0) {
              nextBatch.data.forEach(batchSrv => {
                const bId = String(batchSrv.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                const friendSrv = this.servers.find(s => {
                  const sId = String(s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                  return sId === bId && s.friends && s.friends.length > 0;
                });
                if (friendSrv) {
                  friendSrv.playing = batchSrv.playing;
                  friendSrv.maxPlayers = batchSrv.maxPlayers;
                  friendSrv.ping = batchSrv.ping;
                }
              });

              const existingIds = new Set(this.servers.map(s => String(s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
              const newServers = nextBatch.data.filter(s => !existingIds.has(String(s.id || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
              this.servers.push(...newServers);

              cursor = nextBatch.nextPageCursor || null;
              this.render(false);
            } else {
              break;
            }
          }

          this.isStreaming = false;
          this.setRefreshSpin(false);
          if (streamStatusEl) streamStatusEl.style.display = 'none';
          if (this.servers.length > 100) {
            Toast.show(`Loaded all ${this.servers.length} servers.`, 'success');
          }
        } else {
          this.setRefreshSpin(false);
        }
      } else {
        this.servers = [];
        this.setRefreshSpin(false);
        this.render(true);
      }
    } else {
      this.servers = [];
      this.setRefreshSpin(false);
      if (errorEl) errorEl.style.display = 'flex';
      this.render(true);
    }
  },

  getPingBadgeStyle(ping) {
    if (typeof ping !== 'number' || ping <= 0) {
      return { badge: 'grade-unrated', label: 'N/A', textClass: 'grade-text-unrated' };
    }
    if (ping <= 65) return { badge: 'grade-great', label: `${ping}ms`, textClass: 'grade-text-great' };
    if (ping <= 105) return { badge: 'grade-good', label: `${ping}ms`, textClass: 'grade-text-good' };
    if (ping <= 155) return { badge: 'grade-fair', label: `${ping}ms`, textClass: 'grade-text-fair' };
    if (ping <= 220) return { badge: 'grade-poor', label: `${ping}ms`, textClass: 'grade-text-poor' };
    return { badge: 'grade-bad', label: `${ping}ms`, textClass: 'grade-text-bad' };
  },

  buildServerVm(srv, placeId, savedIdsSet) {
    const shortCode = RobloxApi.formatShortCode(srv.id);
    const isFriendServer = Array.isArray(srv.friends) && srv.friends.length > 0;
    const isBookmarked = savedIdsSet.has(String(srv.id || '').trim());
    const maxP = (srv.maxPlayers && srv.maxPlayers !== '?') ? Number(srv.maxPlayers) : (this.placeMaxPlayersCache?.[placeId] || 12);
    const playP = (srv.playing !== undefined && srv.playing !== '?') ? Number(srv.playing) : (isFriendServer ? 1 : 0);
    const freeSlots = Math.max(0, maxP - playP);
    const fillPct = maxP > 0 ? Math.min(100, Math.round((playP / maxP) * 100)) : 0;
    const ping = (typeof srv.ping === 'number' && srv.ping > 0) ? srv.ping : null;
    const pingStyle = this.getPingBadgeStyle(ping);
    const fps = (typeof srv.fps === 'number' && srv.fps > 0) ? `${srv.fps.toFixed(0)} FPS` : '60 FPS';
    const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[placeId]) || `Place #${placeId}`;

    let friendSummary = '';
    if (isFriendServer) {
      const names = srv.friends.map(f => {
        const dName = (f.displayName && f.displayName !== 'Friend') ? f.displayName : '';
        const uName = (f.name && f.name !== 'Friend') ? f.name : '';
        if (dName && uName && dName !== uName) return `${dName} (@${uName})`;
        return dName || uName || 'Online Friend';
      });
      if (names.length === 1) friendSummary = `Friend: ${names[0]}`;
      else if (names.length === 2) friendSummary = `Friends: ${names[0]}, ${names[1]}`;
      else friendSummary = `Friends: ${names[0]}, ${names[1]} (+${names.length - 2})`;
    }

    const chips = [];
    if (isFriendServer) chips.push({ text: 'FRIEND', cls: 'chip-friend' });
    if (isBookmarked) chips.push({ text: 'SAVED', cls: 'chip-accent' });
    if (playP <= 2) chips.push({ text: 'LOW POP', cls: '' });
    else if (freeSlots === 0) chips.push({ text: 'FULL', cls: 'chip-caveat' });
    if (ping !== null && ping <= 70) chips.push({ text: 'FAST', cls: 'chip-friend' });

    const tags = [];
    if (ping !== null) tags.push(ping <= 80 ? 'Ultra Low Ping' : ping <= 130 ? 'Smooth Latency' : 'High Ping');
    tags.push(freeSlots > 0 ? `${freeSlots} Open Slots` : 'Full Server');
    tags.push(fps);
    if (isFriendServer) tags.push('Friend Active');

    return {
      shortCode,
      isFriendServer,
      isBookmarked,
      maxP,
      playP,
      freeSlots,
      fillPct,
      ping,
      pingStyle,
      fps,
      gameTitle,
      friendSummary,
      chips,
      tags
    };
  },

  renderActionButtons(placeId, srvId, isBookmarked, hoverReveal) {
    return `
      <div class="srv-action-buttons ${hoverReveal ? 'hover-reveal' : ''}" onclick="event.stopPropagation()">
        <button
          type="button"
          title="${isBookmarked ? 'Bookmarked' : 'Bookmark server'}"
          onclick="BookmarkManager.showAddModal('${escapeHtml(placeId)}', '${escapeHtml(srvId)}')"
          class="srv-icon-btn ${isBookmarked ? 'active-saved' : ''}"
        >
          <iconify-icon icon="lucide:bookmark" style="font-size: 0.8rem;"></iconify-icon>
        </button>
        <button
          type="button"
          title="Copy short code"
          onclick="ServerExplorer.copyCode('${escapeHtml(RobloxApi.formatShortCode(srvId))}')"
          class="srv-icon-btn"
        >
          <iconify-icon icon="lucide:copy" style="font-size: 0.8rem;"></iconify-icon>
        </button>
        <button
          type="button"
          title="Join server"
          onclick="RobloxApi.launch('${escapeHtml(placeId)}', '${escapeHtml(srvId)}')"
          class="srv-icon-btn join-btn"
        >
          <iconify-icon icon="lucide:play" style="font-size: 0.8rem;"></iconify-icon>
        </button>
      </div>
    `;
  },

  renderTileCard(srv, vm, placeId, animIdx) {
    const delayMs = Math.min(animIdx, 16) * 16;
    const caveatLine = vm.friendSummary
      ? `<span style="color: var(--deal);">${escapeHtml(vm.friendSummary)}</span>`
      : vm.ping !== null && vm.ping > 180
        ? `<span style="color: var(--caveat);">High latency (${vm.ping}ms)</span>`
        : vm.freeSlots === 0
          ? `<span style="color: var(--caveat);">Server currently full</span>`
          : `<span style="color: var(--ink-muted);">Click card to inspect telemetry</span>`;

    return `
      <article
        onclick="ServerExplorer.openDossier('${escapeHtml(placeId)}', '${escapeHtml(srv.id)}')"
        class="srv-card srv-card-tile srv-card-anim"
        style="animation-delay: ${delayMs}ms;"
      >
        <div class="srv-tile-visual">
          <div class="srv-chip-row">
            ${vm.chips.map(c => `<span class="srv-chip ${c.cls}">${escapeHtml(c.text)}</span>`).join('')}
          </div>

          <div class="srv-tile-code-row">
            <span class="srv-short-code">${escapeHtml(vm.shortCode)}</span>
            ${this.renderActionButtons(placeId, srv.id, vm.isBookmarked, true)}
          </div>
        </div>

        <div class="srv-tile-body">
          <div>
            <h3 class="srv-tile-title">Server ${escapeHtml(vm.shortCode)}</h3>
            <p class="srv-tile-sub">${escapeHtml(vm.gameTitle)} | ${vm.freeSlots} free slots</p>
          </div>

          <div class="meter-track" title="Server capacity: ${vm.playP} / ${vm.maxP}">
            <div class="meter-fill ${vm.freeSlots === 0 ? 'grade-bar-poor' : 'grade-bar-great'}" style="width: ${vm.fillPct}%;"></div>
          </div>

          <div class="srv-meta-divider-row">
            <div class="srv-meta-left">
              <span class="ping-grade-badge ${vm.pingStyle.badge}">${escapeHtml(vm.pingStyle.label)}</span>
              <span style="color: var(--border-strong);">|</span>
              <span>${vm.playP}/${vm.maxP}</span>
            </div>
            <span style="color: ${vm.freeSlots > 0 && vm.playP <= 4 ? 'var(--deal)' : 'var(--ink-secondary)'}; font-weight: ${vm.playP <= 4 ? '500' : '400'};">
              ${escapeHtml(vm.fps)}
            </span>
          </div>

          <div class="srv-signal-block">
            <p class="srv-uuid-line" title="${escapeHtml(srv.id)}">${escapeHtml(srv.id)}</p>
            <p class="srv-caveat-line">${caveatLine}</p>
          </div>
        </div>
      </article>
    `;
  },

  renderListCard(srv, vm, placeId, animIdx) {
    const delayMs = Math.min(animIdx, 16) * 14;
    return `
      <article
        onclick="ServerExplorer.openDossier('${escapeHtml(placeId)}', '${escapeHtml(srv.id)}')"
        class="srv-card srv-card-list srv-card-anim"
        style="animation-delay: ${delayMs}ms;"
      >
        <div class="srv-list-code-box">
          <span class="srv-short-code" style="font-size: 0.95rem;">${escapeHtml(vm.shortCode)}</span>
          <span style="font-family: var(--font-mono); font-size: 10px; color: var(--ink-muted);">${vm.playP}/${vm.maxP} slots</span>
        </div>

        <div class="srv-list-main">
          <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;">
            <h3 style="font-size: 0.875rem; font-weight: 600; color: var(--ink-primary);">Server ${escapeHtml(vm.shortCode)}</h3>
            <div class="srv-chip-row">
              ${vm.chips.map(c => `<span class="srv-chip ${c.cls}">${escapeHtml(c.text)}</span>`).join('')}
            </div>
          </div>
          <p style="font-size: 11px; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            ${escapeHtml(vm.gameTitle)} · ${escapeHtml(vm.tags.slice(0, 3).join(' · '))}
          </p>
          <p class="srv-uuid-line">${escapeHtml(srv.id)}</p>
          ${vm.friendSummary ? `<p style="font-size: 11px; color: var(--deal);">${escapeHtml(vm.friendSummary)}</p>` : ''}
        </div>

        <div class="srv-list-metrics">
          <div style="width: 68px; text-align: right; color: var(--ink-secondary);">${vm.playP}/${vm.maxP}</div>
          <span class="srv-list-divider" aria-hidden="true"></span>
          <div style="width: 58px; text-align: right; color: var(--ink-secondary);">${escapeHtml(vm.fps)}</div>
          <span class="ping-grade-badge ${vm.pingStyle.badge}" style="min-width: 50px; height: 30px;">${escapeHtml(vm.pingStyle.label)}</span>
        </div>

        <div class="srv-list-actions">
          ${this.renderActionButtons(placeId, srv.id, vm.isBookmarked, false)}
        </div>
      </article>
    `;
  },

  renderDetailedCard(srv, vm, placeId, animIdx) {
    const delayMs = Math.min(animIdx, 16) * 18;
    const footerNote = vm.friendSummary
      ? `<span style="color: var(--deal);">${escapeHtml(vm.friendSummary)}</span>`
      : vm.ping !== null && vm.ping > 180
        ? `<span style="color: var(--caveat);">Elevated latency (${vm.ping}ms)</span>`
        : `<span style="color: var(--ink-muted);">Click card for server dossier &amp; quick join</span>`;

    return `
      <article
        onclick="ServerExplorer.openDossier('${escapeHtml(placeId)}', '${escapeHtml(srv.id)}')"
        class="srv-card srv-card-detailed srv-card-anim"
        style="animation-delay: ${delayMs}ms;"
      >
        <div class="srv-detailed-left">
          <div class="srv-detailed-visual">
            <div class="srv-chip-row">
              ${vm.chips.map(c => `<span class="srv-chip ${c.cls}">${escapeHtml(c.text)}</span>`).join('')}
            </div>
            <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 0.4rem;">
              <span class="srv-short-code">${escapeHtml(vm.shortCode)}</span>
              <span style="font-family: var(--font-mono); font-size: 10px; color: var(--ink-muted);">${vm.fillPct}%</span>
            </div>
          </div>

          <div class="srv-detailed-inset-box">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; font-size: 0.75rem;">
              <span style="color: ${vm.freeSlots > 0 ? 'var(--deal)' : 'var(--caveat)'}; font-weight: 500;">${vm.playP} / ${vm.maxP} Players</span>
              <span class="ping-grade-badge ${vm.pingStyle.badge}">${escapeHtml(vm.pingStyle.label)}</span>
            </div>
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; font-size: 11px; color: var(--ink-muted); padding-top: 0.25rem; border-top: 1px solid color-mix(in srgb, var(--border-hairline) 75%, transparent);">
              <span>${escapeHtml(vm.fps)}</span>
              <span>${vm.freeSlots} free</span>
            </div>
          </div>
        </div>

        <div class="srv-detailed-right">
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem;">
              <div style="min-width: 0;">
                <h3 style="font-size: 0.95rem; font-weight: 600; color: var(--ink-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                  Server ${escapeHtml(vm.shortCode)}
                </h3>
                <p style="font-size: 11.5px; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px;">
                  ${escapeHtml(vm.gameTitle)} · Place #${escapeHtml(placeId)}
                </p>
              </div>
              <div style="flex-shrink: 0;">
                ${this.renderActionButtons(placeId, srv.id, vm.isBookmarked, false)}
              </div>
            </div>

            <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.4rem 0.55rem; font-family: var(--font-mono); font-size: 11px; color: var(--ink-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${escapeHtml(srv.id)}
            </div>

            <div class="srv-tags-row">
              ${vm.tags.map(t => `<span class="srv-tag-pill">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>

          <div class="srv-detailed-footer">
            <span style="min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${footerNote}</span>
            <span class="font-mono" style="color: var(--ink-muted); flex-shrink: 0;">Inspect →</span>
          </div>
        </div>
      </article>
    `;
  },

  openDossier(placeId, serverId) {
    const srv = this.renderedServersById[serverId] || this.servers.find(s => String(s.id) === String(serverId));
    if (srv && typeof DossierDrawer !== 'undefined') {
      DossierDrawer.openServer(placeId, srv);
    }
  },

  render(resetPage = false) {
    const grid = document.getElementById('explorer-grid');
    const paginationEl = document.getElementById('explorer-pagination');
    const matchedCountEl = document.getElementById('explorer-matched-count');
    const headerEl = document.getElementById('explorer-results-header');
    const titleEl = document.getElementById('explorer-results-title');
    const subEl = document.getElementById('explorer-results-sub');
    const searchStatusEl = document.getElementById('explorer-search-status');
    const placeId = Storage.getActivePlaceId();
    if (!grid) return;

    // Apply layout class for view mode
    grid.className = this.viewMode === 'list'
      ? 'servers-grid-list'
      : this.viewMode === 'detailed'
        ? 'servers-grid-detailed'
        : 'servers-grid-tile';

    const filteredList = (typeof FilterEngine !== 'undefined') ? FilterEngine.process(this.servers) : this.servers;
    const totalMatched = placeId ? filteredList.length : 0;

    if (matchedCountEl) {
      matchedCountEl.textContent = `${totalMatched} matched`;
    }

    // Active Search Status Bar (mirrors SearchStatusBar.tsx)
    const activeQuery = (typeof FilterEngine !== 'undefined') ? FilterEngine.advanced.searchQuery : '';
    if (searchStatusEl) {
      if (activeQuery && placeId) {
        searchStatusEl.classList.remove('hidden');
        searchStatusEl.innerHTML = `
          <button type="button" onclick="App.clearHeaderSearch()" class="search-chip-clear">
            <span>Search: &ldquo;${escapeHtml(activeQuery)}&rdquo;</span>
            <iconify-icon icon="lucide:x" style="font-size: 0.75rem; color: var(--ink-muted);"></iconify-icon>
          </button>
          <span class="font-mono tabular-nums" style="color: var(--ink-muted);">
            ${totalMatched} ${totalMatched === 1 ? 'match' : 'matches'}
          </span>
        `;
      } else {
        searchStatusEl.classList.add('hidden');
        searchStatusEl.innerHTML = '';
      }
    }

    if (!placeId) {
      if (paginationEl) paginationEl.style.display = 'none';
      if (headerEl) headerEl.style.display = 'none';
      grid.className = 'servers-grid-tile';
      grid.innerHTML = `
        <div class="empty-state-box">
          <iconify-icon icon="lucide:gamepad-2" style="font-size: 2rem; color: var(--accent); margin-bottom: 0.5rem;"></iconify-icon>
          <div style="font-weight: 600; font-size: 0.95rem; color: var(--ink-primary);">No Place ID Selected</div>
          <p style="font-size: 0.75rem; color: var(--ink-secondary); max-width: 440px; margin: 0.35rem auto 1rem;">
            Enter any Roblox Place ID above or click <b>"+ Add Game"</b> to explore active public servers, filter by ping, and launch instances in 1 click.
          </p>
          <button type="button" onclick="Sidebar.showAddGameModal()" class="btn btn-primary btn-sm">
            <iconify-icon icon="lucide:plus"></iconify-icon>
            <span>Add Game Profile</span>
          </button>
        </div>
      `;
      return;
    }

    if (this.servers.length === 0) {
      if (paginationEl) paginationEl.style.display = 'none';
      if (headerEl) headerEl.style.display = 'none';
      const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[placeId]) || `Place #${placeId}`;
      grid.className = 'servers-grid-tile';
      grid.innerHTML = `
        <div class="empty-state-box">
          <iconify-icon icon="lucide:layers" style="font-size: 2rem; color: var(--accent); margin-bottom: 0.5rem;"></iconify-icon>
          <div style="font-weight: 600; font-size: 0.95rem; color: var(--ink-primary);">0 Public Browseable Servers Found</div>
          <div class="font-mono" style="font-size: 11px; color: var(--ink-secondary); margin-top: 0.25rem;">${escapeHtml(gameTitle)} · Place ID ${escapeHtml(placeId)}</div>
          <p style="font-size: 0.75rem; color: var(--ink-muted); max-width: 500px; margin: 0.65rem auto 1rem; line-height: 1.5;">
            Roblox returned 0 public servers for this Place ID. This is common for matchmaking/lobby games or when all instances are private.
          </p>
          <div style="display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap;">
            <button type="button" onclick="ServerExplorer.scan()" class="btn btn-secondary btn-sm">
              <iconify-icon icon="lucide:refresh-cw"></iconify-icon>
              <span>Scan Again</span>
            </button>
            <button type="button" onclick="RobloxApi.launch('${escapeHtml(placeId)}')" class="btn btn-primary btn-sm">
              <iconify-icon icon="lucide:play"></iconify-icon>
              <span>Join Lobby</span>
            </button>
          </div>
        </div>
      `;
      return;
    }

    if (filteredList.length === 0) {
      if (paginationEl) paginationEl.style.display = 'none';
      if (headerEl) headerEl.style.display = 'none';
      grid.className = 'servers-grid-tile';
      grid.innerHTML = `
        <div class="empty-state-box">
          <iconify-icon icon="lucide:filter" style="font-size: 1.5rem; color: var(--ink-muted); margin-bottom: 0.4rem;"></iconify-icon>
          <p style="font-size: 0.875rem; color: var(--ink-primary); font-weight: 500;">No servers match this exact filter combination.</p>
          <p style="font-size: 0.75rem; color: var(--ink-muted); margin-top: 0.25rem;">Try loosening your Player Count, Max Ping, or search constraints.</p>
          <div style="margin-top: 0.85rem;">
            <button type="button" onclick="FilterEngine.resetAdvanced()" class="btn btn-secondary btn-sm">Reset All Filters</button>
          </div>
        </div>
      `;
      return;
    }

    const totalServers = filteredList.length;
    const totalPages = Math.ceil(totalServers / this.pageSize);
    if (resetPage && this.currentPage > totalPages) this.currentPage = 1;

    const startIndex = (this.currentPage - 1) * this.pageSize;
    const pageServers = filteredList.slice(startIndex, startIndex + this.pageSize);
    const rangeStart = startIndex + 1;
    const rangeEnd = Math.min(startIndex + this.pageSize, totalServers);

    if (headerEl) {
      headerEl.style.display = 'flex';
      if (titleEl) {
        titleEl.textContent = activeQuery
          ? `Search Results for "${activeQuery}" (${rangeStart}–${rangeEnd} of ${totalServers})`
          : `Live Public Servers (${rangeStart}–${rangeEnd} of ${totalServers})`;
      }
      if (subEl) {
        subEl.textContent = `Showing ${this.pageSize} per page · Page ${this.currentPage} of ${totalPages}`;
      }
    }

    const savedIdsSet = new Set(Storage.getSavedServers().map(b => String(b.jobId || '').trim()).filter(Boolean));
    this.renderedServersById = {};

    grid.innerHTML = pageServers.map((srv, idx) => {
      this.renderedServersById[srv.id] = srv;
      const vm = this.buildServerVm(srv, placeId, savedIdsSet);
      if (this.viewMode === 'list') return this.renderListCard(srv, vm, placeId, idx);
      if (this.viewMode === 'detailed') return this.renderDetailedCard(srv, vm, placeId, idx);
      return this.renderTileCard(srv, vm, placeId, idx);
    }).join('');

    this.renderPagination(paginationEl, totalServers, totalPages, rangeStart, rangeEnd);
  },

  buildPageList(current, total) {
    if (total <= 7) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }
    const pages = [1];
    const left = Math.max(2, current - 1);
    const right = Math.min(total - 1, current + 1);
    if (left > 2) pages.push('ellipsis');
    for (let p = left; p <= right; p++) pages.push(p);
    if (right < total - 1) pages.push('ellipsis');
    pages.push(total);
    return pages;
  },

  renderPagination(paginationEl, totalServers, totalPages, rangeStart, rangeEnd) {
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.style.display = 'none';
      return;
    }

    paginationEl.style.display = 'flex';
    const pages = this.buildPageList(this.currentPage, totalPages);

    paginationEl.innerHTML = `
      <span class="pagination-info">
        Showing ${rangeStart}–${rangeEnd} of ${totalServers} | Page ${this.currentPage} of ${totalPages}
      </span>

      <div class="pagination-controls">
        <button type="button" onclick="ServerExplorer.goToPage(${this.currentPage - 1})" class="pagination-page-btn" ${this.currentPage <= 1 ? 'disabled' : ''}>
          <iconify-icon icon="lucide:chevron-left" style="font-size: 0.85rem;"></iconify-icon>
          <span>Prev</span>
        </button>

        ${pages.map(entry => {
          if (entry === 'ellipsis') {
            return `<span style="padding: 0 0.35rem; color: var(--ink-muted); user-select: none;">…</span>`;
          }
          const isCurrent = entry === this.currentPage;
          return `
            <button
              type="button"
              onclick="ServerExplorer.goToPage(${entry})"
              class="pagination-page-btn ${isCurrent ? 'active' : ''}"
              ${isCurrent ? 'aria-current="page"' : ''}
            >
              ${entry}
            </button>
          `;
        }).join('')}

        <button type="button" onclick="ServerExplorer.goToPage(${this.currentPage + 1})" class="pagination-page-btn" ${this.currentPage >= totalPages ? 'disabled' : ''}>
          <span>Next</span>
          <iconify-icon icon="lucide:chevron-right" style="font-size: 0.85rem;"></iconify-icon>
        </button>
      </div>
    `;
  },

  goToPage(page) {
    const filteredList = (typeof FilterEngine !== 'undefined') ? FilterEngine.process(this.servers) : this.servers;
    const totalPages = Math.ceil(filteredList.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    this.currentPage = page;
    this.render(true);

    const scroller = document.getElementById('workspace-scroll-host');
    if (scroller) {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  async copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      Toast.show(`Copied ${code}`, 'success');
    } catch (e) {
      Toast.show('Copy failed', 'error');
    }
  }
};
