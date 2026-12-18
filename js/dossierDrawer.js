/**
 * RBX Server Manager - Right Slide-Over Drawers
 * Mirrors SwitchNext's Decision Dossier Drawer & My Library Quick Drawer
 */

const DossierDrawer = {
  mode: null, // 'server' | 'bookmarks' | null
  activePlaceId: '',
  activeServer: null,
  bookmarkQuery: '',

  ensureDom() {
    let backdrop = document.getElementById('slide-drawer-backdrop');
    let drawer = document.getElementById('slide-drawer');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'slide-drawer-backdrop';
      backdrop.className = 'slide-drawer-backdrop';
      backdrop.onclick = () => this.close();
      document.body.appendChild(backdrop);
    }
    if (!drawer) {
      drawer = document.createElement('aside');
      drawer.id = 'slide-drawer';
      drawer.className = 'slide-drawer';
      drawer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(drawer);

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.mode !== null) {
          this.close();
        }
      });
    }
    return { backdrop, drawer };
  },

  openServer(placeId, serverObj) {
    if (!serverObj) return;
    this.mode = 'server';
    this.activePlaceId = String(placeId || Storage.getActivePlaceId() || '').trim();
    this.activeServer = serverObj;

    const { backdrop, drawer } = this.ensureDom();
    this.renderServerDossier(drawer);

    requestAnimationFrame(() => {
      backdrop.classList.add('active');
      drawer.classList.add('active');
      drawer.setAttribute('aria-hidden', 'false');
    });
  },

  openBookmarks() {
    this.mode = 'bookmarks';
    this.bookmarkQuery = '';

    const { backdrop, drawer } = this.ensureDom();
    this.renderBookmarksDrawer(drawer);

    requestAnimationFrame(() => {
      backdrop.classList.add('active');
      drawer.classList.add('active');
      drawer.setAttribute('aria-hidden', 'false');
    });
  },

  close() {
    this.mode = null;
    const backdrop = document.getElementById('slide-drawer-backdrop');
    const drawer = document.getElementById('slide-drawer');
    if (backdrop) backdrop.classList.remove('active');
    if (drawer) {
      drawer.classList.remove('active');
      drawer.setAttribute('aria-hidden', 'true');
    }
  },

  getLatencyScore(ping) {
    if (typeof ping !== 'number' || ping <= 0) return null;
    return Math.max(5, Math.min(100, Math.round(115 - ping * 0.45)));
  },

  getPingBadgeStyle(ping) {
    if (typeof ping !== 'number' || ping <= 0) {
      return { badge: 'grade-unrated', text: 'grade-text-unrated', bar: 'grade-bar-unrated', label: 'N/A' };
    }
    if (ping <= 65) return { badge: 'grade-great', text: 'grade-text-great', bar: 'grade-bar-great', label: `${ping}ms` };
    if (ping <= 105) return { badge: 'grade-good', text: 'grade-text-good', bar: 'grade-bar-good', label: `${ping}ms` };
    if (ping <= 155) return { badge: 'grade-fair', text: 'grade-text-fair', bar: 'grade-bar-fair', label: `${ping}ms` };
    if (ping <= 220) return { badge: 'grade-poor', text: 'grade-text-poor', bar: 'grade-bar-poor', label: `${ping}ms` };
    return { badge: 'grade-bad', text: 'grade-text-bad', bar: 'grade-bar-bad', label: `${ping}ms` };
  },

  getScoreColorStyle(score) {
    if (score === null) return { text: 'grade-text-unrated', bar: 'grade-bar-unrated' };
    if (score >= 85) return { text: 'grade-text-great', bar: 'grade-bar-great' };
    if (score >= 70) return { text: 'grade-text-good', bar: 'grade-bar-good' };
    if (score >= 55) return { text: 'grade-text-fair', bar: 'grade-bar-fair' };
    if (score >= 40) return { text: 'grade-text-poor', bar: 'grade-bar-poor' };
    return { text: 'grade-text-bad', bar: 'grade-bar-bad' };
  },

  renderMeter(label, value, hint) {
    const clamped = value === null ? null : Math.max(0, Math.min(100, Math.round(value)));
    const style = this.getScoreColorStyle(clamped);
    return `
      <div class="meter-block">
        <div class="meter-header">
          <span style="color: var(--ink-secondary);">${escapeHtml(label)}</span>
          <span class="font-mono tabular-nums">
            ${clamped === null
              ? `<span style="color: var(--ink-muted);">—</span>`
              : `<span class="${style.text}" style="font-weight: 600;">${clamped}</span><span style="color: var(--ink-muted);">/100</span>`}
          </span>
        </div>
        <div class="meter-track">
          ${clamped !== null ? `<div class="meter-fill ${style.bar}" style="width: ${clamped}%;"></div>` : ''}
        </div>
        <p style="font-size: 11px; color: var(--ink-muted);">${escapeHtml(hint)}</p>
      </div>
    `;
  },

  renderServerDossier(drawer) {
    const srv = this.activeServer;
    const placeId = this.activePlaceId;
    const shortCode = RobloxApi.formatShortCode(srv.id);
    const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[placeId]) || `Place #${placeId}`;
    const maxP = Number(srv.maxPlayers) > 0 ? Number(srv.maxPlayers) : 12;
    const playP = Number(srv.playing) >= 0 ? Number(srv.playing) : 0;
    const freeSlots = Math.max(0, maxP - playP);
    const ping = typeof srv.ping === 'number' && srv.ping > 0 ? srv.ping : null;
    const pingStyle = this.getPingBadgeStyle(ping);
    const fps = typeof srv.fps === 'number' && srv.fps > 0 ? `${srv.fps.toFixed(1)}` : '60.0';
    const isBookmarked = Storage.getSavedServers().some(b => String(b.jobId || '').trim() === String(srv.id || '').trim());

    const latencyScore = this.getLatencyScore(ping) ?? 78;
    const capacityScore = maxP > 0 ? Math.round((freeSlots / maxP) * 100) : 50;
    const smartFitScore = Math.round((latencyScore * 0.6) + (capacityScore * 0.4));

    const friendsList = Array.isArray(srv.friends) ? srv.friends : [];
    const friendNames = friendsList.map(f => {
      const d = f.displayName && f.displayName !== 'Friend' ? f.displayName : '';
      const u = f.name && f.name !== 'Friend' ? f.name : '';
      return d && u && d !== u ? `${d} (@${u})` : (d || u || 'Online Friend');
    });

    const tags = [];
    if (friendsList.length > 0) tags.push('Friends Present');
    if (ping !== null && ping <= 80) tags.push('Ultra Low Ping');
    else if (ping !== null && ping <= 130) tags.push('Smooth Latency');
    if (playP <= 4) tags.push('Low Population');
    if (freeSlots > 0) tags.push(`${freeSlots} Open Slots`);
    else tags.push('Server Full');
    if (isBookmarked) tags.push('Bookmarked');

    const deepLink = `roblox://experiences/start?placeId=${placeId}&gameInstanceId=${srv.id}`;

    drawer.innerHTML = `
      <div class="slide-drawer-header">
        <div style="min-width: 0;">
          <span style="display: block; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">Server Instance</span>
          <h2 style="font-size: 1.05rem; font-weight: 600; color: var(--ink-primary); margin-top: 2px;">Server ${escapeHtml(shortCode)}</h2>
        </div>
        <button type="button" onclick="DossierDrawer.close()" class="btn btn-icon btn-ghost" title="Close">
          <iconify-icon icon="lucide:x" style="font-size: 1rem;"></iconify-icon>
        </button>
      </div>

      <div class="slide-drawer-body overlay-scroll-host">
        <!-- Hero Telemetry Block -->
        <div style="background: var(--bg-surface); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); padding: 0.875rem; display: flex; flex-direction: column; gap: 0.75rem;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <span class="ping-grade-badge ${pingStyle.badge}" style="min-width: 48px; height: 40px; font-size: 0.85rem;">${escapeHtml(pingStyle.label)}</span>
            <div style="min-width: 0;">
              <div style="font-size: 0.85rem; font-weight: 600; color: var(--ink-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(gameTitle)}</div>
              <div style="font-family: var(--font-mono); font-size: 11px; color: var(--ink-muted); margin-top: 2px;">Place #${escapeHtml(placeId)} · ${playP}/${maxP} Players · ${escapeHtml(fps)} FPS</div>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem;">
            <button type="button" onclick="RobloxApi.launch('${escapeHtml(placeId)}', '${escapeHtml(srv.id)}')" class="btn btn-primary btn-sm" style="width: 100%;">
              <iconify-icon icon="lucide:play"></iconify-icon>
              <span>Join</span>
            </button>
            <button type="button" onclick="BookmarkManager.showAddModal('${escapeHtml(placeId)}', '${escapeHtml(srv.id)}')" class="btn btn-secondary btn-sm" style="width: 100%;">
              <iconify-icon icon="lucide:bookmark" style="color: ${isBookmarked ? 'var(--deal)' : 'var(--accent)'};"></iconify-icon>
              <span>${isBookmarked ? 'Saved' : 'Bookmark'}</span>
            </button>
            <button type="button" onclick="ServerExplorer.copyCode('${escapeHtml(srv.id)}')" class="btn btn-secondary btn-sm" style="width: 100%;">
              <iconify-icon icon="lucide:copy"></iconify-icon>
              <span>Copy UUID</span>
            </button>
          </div>
        </div>

        <!-- Tags & Signals -->
        <div style="display: flex; flex-direction: column; gap: 0.45rem;">
          <span style="font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">Signals &amp; Flags</span>
          <div class="srv-tags-row">
            ${tags.map(t => `<span class="srv-tag-pill">${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>

        <!-- Connection Breakdown Meters -->
        <div style="background: var(--bg-surface); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); padding: 0.875rem; display: flex; flex-direction: column; gap: 0.9rem;">
          <span style="font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">Connection Breakdown</span>
          ${this.renderMeter('Latency Health', latencyScore, ping ? `Measured round-trip ping: ${ping} ms` : 'Estimated baseline ping')}
          ${this.renderMeter('Open Capacity', capacityScore, `${freeSlots} of ${maxP} slots currently available`)}
          ${this.renderMeter('Smart Match Fit', smartFitScore, 'Weighted composite of low ping and available slots')}
        </div>

        <!-- Key-Value Server Details Table -->
        <div style="display: flex; flex-direction: column; gap: 0.45rem;">
          <span style="font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">Server Details</span>
          <div class="dossier-table-wrap">
            <table class="dossier-table">
              <tbody>
                <tr>
                  <th>Short Code</th>
                  <td class="font-mono" style="font-weight: 600; color: var(--accent);">${escapeHtml(shortCode)}</td>
                </tr>
                <tr>
                  <th>Full Job ID</th>
                  <td class="font-mono" style="font-size: 11px;">${escapeHtml(srv.id)}</td>
                </tr>
                <tr>
                  <th>Place ID</th>
                  <td class="font-mono">${escapeHtml(placeId)}</td>
                </tr>
                <tr>
                  <th>Population</th>
                  <td class="font-mono tabular-nums">${playP} / ${maxP} Players</td>
                </tr>
                <tr>
                  <th>Ping / FPS</th>
                  <td class="font-mono tabular-nums">${ping ? `${ping} ms` : 'Baseline'} · ${escapeHtml(fps)} FPS</td>
                </tr>
                <tr>
                  <th>Friends Online</th>
                  <td>${friendNames.length > 0 ? `<span style="color: var(--deal);">${escapeHtml(friendNames.join(', '))}</span>` : '<span style="color: var(--ink-muted);">None detected</span>'}</td>
                </tr>
                <tr>
                  <th>Protocol URI</th>
                  <td class="font-mono" style="font-size: 10.5px; color: var(--ink-secondary);">${escapeHtml(deepLink)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="slide-drawer-footer">
        <span>Click Join to invoke Roblox client protocol</span>
        <button type="button" onclick="DossierDrawer.close()" class="btn btn-secondary btn-sm">Close</button>
      </div>
    `;
  },

  setBookmarkSearch(q) {
    this.bookmarkQuery = String(q || '').trim().toLowerCase();
    const drawer = document.getElementById('slide-drawer');
    if (drawer && this.mode === 'bookmarks') {
      this.renderBookmarksListBody();
    }
  },

  renderBookmarksDrawer(drawer) {
    const bookmarks = Storage.getSavedServers();
    const profiles = Storage.getGameProfiles();

    drawer.innerHTML = `
      <div class="slide-drawer-header">
        <div style="min-width: 0;">
          <span style="display: block; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent);">My Bookmarks</span>
          <h2 style="font-size: 1.05rem; font-weight: 600; color: var(--ink-primary); margin-top: 2px;">Quick Launch &amp; Saved Profiles</h2>
        </div>
        <button type="button" onclick="DossierDrawer.close()" class="btn btn-icon btn-ghost" title="Close">
          <iconify-icon icon="lucide:x" style="font-size: 1rem;"></iconify-icon>
        </button>
      </div>

      <div class="slide-drawer-body overlay-scroll-host">
        <!-- Search & Backup Actions (mirrors my-library-drawer.png) -->
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <div class="input-wrapper" style="height: 36px; border-color: var(--border-strong);">
            <iconify-icon icon="lucide:search" style="font-size: 0.9rem; color: var(--ink-muted); flex-shrink: 0;"></iconify-icon>
            <input
              type="text"
              id="drawer-bm-search"
              value="${escapeHtml(this.bookmarkQuery)}"
              oninput="DossierDrawer.setBookmarkSearch(this.value)"
              placeholder="Search saved servers by label, code, or Place ID..."
              class="input-control"
              style="font-family: var(--font-sans);"
            />
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem;">
            <button type="button" onclick="DossierDrawer.close(); BookmarkManager.showAddModal();" class="btn btn-primary btn-sm">
              <iconify-icon icon="lucide:plus"></iconify-icon>
              <span>Add Server</span>
            </button>
            <div style="display: flex; align-items: center; gap: 0.4rem;">
              <button type="button" onclick="BookmarkManager.exportJson()" class="btn btn-secondary btn-sm">
                <iconify-icon icon="lucide:download"></iconify-icon>
                <span>Export</span>
              </button>
              <label class="btn btn-secondary btn-sm" style="cursor: pointer;">
                <iconify-icon icon="lucide:upload"></iconify-icon>
                <span>Import</span>
                <input type="file" accept="application/json" onchange="BookmarkManager.importJsonFile(event)" class="hidden" />
              </label>
            </div>
          </div>
        </div>

        <!-- Bookmarks List -->
        <div style="display: flex; flex-direction: column; gap: 0.45rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">
            <span>Saved Servers (${bookmarks.length})</span>
            <button type="button" onclick="DossierDrawer.close(); App.switchTab('saved');" style="color: var(--ink-secondary); font-size: 11px; text-transform: none; letter-spacing: 0;">Full View →</button>
          </div>
          <div id="drawer-bookmarks-list-container"></div>
        </div>

        <!-- Saved Game Profiles List -->
        <div style="display: flex; flex-direction: column; gap: 0.45rem; padding-top: 0.5rem; border-top: 1px solid var(--border-hairline);">
          <div style="display: flex; align-items: center; justify-content: space-between; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-muted);">
            <span>Saved Game Profiles (${profiles.length})</span>
            <button type="button" onclick="DossierDrawer.close(); Sidebar.showAddGameModal();" style="color: var(--accent); font-size: 11px; text-transform: none; letter-spacing: 0;">+ Add Game</button>
          </div>
          <div id="drawer-profiles-list-container"></div>
        </div>
      </div>

      <div class="slide-drawer-footer">
        <span>Saved locally · Cloud sync ready</span>
        <button type="button" onclick="DossierDrawer.close()" class="btn btn-secondary btn-sm">Close</button>
      </div>
    `;

    this.renderBookmarksListBody();
  },

  renderBookmarksListBody() {
    const bmWrap = document.getElementById('drawer-bookmarks-list-container');
    const profWrap = document.getElementById('drawer-profiles-list-container');
    if (!bmWrap) return;

    const allBookmarks = Storage.getSavedServers();
    const q = this.bookmarkQuery;
    const filtered = q
      ? allBookmarks.filter(b => {
          const pId = String(b.placeId || '').trim();
          const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || '';
          const hay = `${b.name || ''} ${b.jobId || ''} ${pId} ${gameTitle} ${b.notes || ''}`.toLowerCase();
          return hay.includes(q);
        })
      : allBookmarks;

    if (filtered.length === 0) {
      bmWrap.innerHTML = `
        <div style="padding: 1.5rem 0.75rem; border: 1px dashed var(--border-hairline); border-radius: var(--radius-sm); text-align: center; font-size: 0.75rem; color: var(--ink-muted);">
          ${allBookmarks.length === 0 ? 'No saved bookmarks yet.' : 'No bookmarks match your search.'}
        </div>
      `;
    } else {
      bmWrap.innerHTML = `
        <div class="library-list-box">
          ${filtered.map(b => {
            const origIdx = allBookmarks.indexOf(b);
            const pId = String(b.placeId || '').trim();
            const shortCode = b.jobId ? RobloxApi.formatShortCode(b.jobId) : 'Lobby';
            const gameTitle = (typeof QuickJoiner !== 'undefined' && QuickJoiner.gameTitlesCache[pId]) || `Place #${pId}`;
            return `
              <div class="library-row">
                <div style="min-width: 0; flex: 1;">
                  <div style="color: var(--ink-primary); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(b.name || 'Saved Server')}</div>
                  <div style="font-family: var(--font-mono); font-size: 10.5px; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${escapeHtml(shortCode)} · ${escapeHtml(gameTitle)}
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 0.25rem; flex-shrink: 0;">
                  <button type="button" onclick="BookmarkManager.launchByIdx(${origIdx})" class="btn btn-primary" style="padding: 0.22rem 0.5rem; font-size: 11px;">
                    Join
                  </button>
                  <button type="button" onclick="BookmarkManager.copyByIdx(${origIdx})" class="btn btn-secondary" style="padding: 0.22rem 0.45rem; font-size: 11px;" title="Copy">
                    <iconify-icon icon="lucide:copy" style="font-size: 0.72rem;"></iconify-icon>
                  </button>
                  <button type="button" onclick="BookmarkManager.showDeleteModal(${origIdx})" class="btn btn-secondary" style="padding: 0.22rem 0.45rem; font-size: 11px; color: var(--ink-muted);" title="Delete">
                    <iconify-icon icon="lucide:trash-2" style="font-size: 0.72rem;"></iconify-icon>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    if (profWrap) {
      const profiles = Storage.getGameProfiles();
      if (profiles.length === 0) {
        profWrap.innerHTML = `<div style="padding: 0.9rem; border: 1px dashed var(--border-hairline); border-radius: var(--radius-sm); text-align: center; font-size: 11px; color: var(--ink-muted);">No saved game profiles yet.</div>`;
      } else {
        profWrap.innerHTML = `
          <div class="library-list-box">
            ${profiles.map((g, idx) => {
              const gId = String(g.id || '').trim();
              return `
                <div class="library-row">
                  <button type="button" onclick="Sidebar.selectGame('${escapeHtml(gId)}'); DossierDrawer.close();" style="display: flex; align-items: center; gap: 0.45rem; min-width: 0; flex: 1; text-align: left;">
                    <span style="font-family: var(--font-mono); font-size: 10px; padding: 0.1rem 0.35rem; border-radius: 3px; border: 1px solid var(--accent-border); color: var(--accent); flex-shrink: 0;">GAME</span>
                    <span style="color: var(--ink-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(g.name || `Place #${gId}`)}</span>
                  </button>
                  <button type="button" onclick="Sidebar.deleteGame(${idx}); DossierDrawer.renderBookmarksListBody();" style="padding: 0.2rem; color: var(--ink-muted);" title="Remove profile">
                    <iconify-icon icon="lucide:trash-2" style="font-size: 0.82rem;"></iconify-icon>
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    }
  }
};
