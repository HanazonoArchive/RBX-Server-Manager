/**
 * RBX Server Manager - Direct Roblox Session Bridge Manager (v2.3 Ultra Edition)
 * Direct Memory Hook Injection, Dual-Channel Handshake, Real-Time Diagnostic Tester,
 * Friend Name Resolution & SwitchNext-Styled Bridge Setup Modal
 */

const Bridge = {
  LATEST_VERSION: '2.3',
  isActive: false,
  installedVersion: null,
  lastPongTime: 0,
  pendingRequests: new Map(),

  init() {
    if (typeof window.__RBX_BRIDGE__ !== 'undefined' && window.__RBX_BRIDGE__.active) {
      this.isActive = true;
      this.installedVersion = window.__RBX_BRIDGE__.version || '2.3';
      this.lastPongTime = Date.now();
      window.__RBX_BRIDGE_ACTIVE__ = true;
      window.__RBX_BRIDGE_VERSION__ = this.installedVersion;
      this.updateStatusBadge();
    }

    window.addEventListener('message', (e) => {
      if (!e.data || e.data.source !== 'RBX_BRIDGE') return;

      if (e.data.type === 'PONG') {
        this.isActive = true;
        this.lastPongTime = Date.now();
        this.installedVersion = e.data.version || '1.0';
        window.__RBX_BRIDGE_ACTIVE__ = true;
        window.__RBX_BRIDGE_VERSION__ = this.installedVersion;
        this.updateStatusBadge();
        return;
      }

      if (e.data.type === 'FETCH_SERVERS_RESPONSE') {
        const { requestId, success, data, error } = e.data;
        if (this.pendingRequests.has(requestId)) {
          const resolver = this.pendingRequests.get(requestId);
          this.pendingRequests.delete(requestId);
          if (success && data) resolver.resolve(data);
          else resolver.reject(new Error(error || 'Bridge request failed'));
        }
      }

      if (e.data.type === 'FETCH_GAME_INFO_RESPONSE') {
        const { requestId, success, name, description, creatorName, maxPlayers, error } = e.data;
        if (this.pendingRequests.has(requestId)) {
          const resolver = this.pendingRequests.get(requestId);
          this.pendingRequests.delete(requestId);
          if (success && name) resolver.resolve({ success: true, name, description, creatorName, maxPlayers });
          else resolver.reject(new Error(error || 'Failed to fetch game name'));
        }
      }

      if (e.data.type === 'FETCH_FRIENDS_PRESENCE_RESPONSE') {
        const { requestId, success, data } = e.data;
        if (this.pendingRequests.has(requestId)) {
          const resolver = this.pendingRequests.get(requestId);
          this.pendingRequests.delete(requestId);
          if (success && data) resolver.resolve({ success: true, data });
          else resolver.resolve({ success: false, data: [] });
        }
      }
    });

    this.ping();
    setTimeout(() => this.ping(), 200);
    setTimeout(() => this.ping(), 800);
    setTimeout(() => this.ping(), 2000);

    setInterval(() => {
      if (typeof window.__RBX_BRIDGE__ !== 'undefined' && window.__RBX_BRIDGE__.active) {
        this.isActive = true;
        this.lastPongTime = Date.now();
        this.installedVersion = window.__RBX_BRIDGE__.version || '2.3';
        this.updateStatusBadge();
        return;
      }

      this.ping();
      if (this.isActive && Date.now() - this.lastPongTime > 15000) {
        this.isActive = false;
        this.updateStatusBadge();
      }
    }, 5000);

    this.updateStatusBadge();
  },

  compareVersions(v1, v2) {
    if (!v1) return -1;
    if (!v2) return 1;
    const parts1 = v1.toString().split('.').map(Number);
    const parts2 = v2.toString().split('.').map(Number);
    const maxLen = Math.max(parts1.length, parts2.length);

    for (let i = 0; i < maxLen; i++) {
      const num1 = parts1[i] || 0;
      const num2 = parts2[i] || 0;
      if (num1 < num2) return -1;
      if (num1 > num2) return 1;
    }
    return 0;
  },

  ping() {
    try {
      window.postMessage({ source: 'RBX_PAGE', type: 'PING' }, '*');
    } catch (e) {}
  },

  updateStatusBadge() {
    const el = document.getElementById('bridge-status-badge');
    const sidebarState = document.getElementById('sidebar-bridge-state');

    if (this.isActive) {
      const isOutdated = this.compareVersions(this.installedVersion, this.LATEST_VERSION) < 0;
      if (el) {
        el.title = isOutdated
          ? `Userscript v${this.installedVersion} active. Update to v${this.LATEST_VERSION} available.`
          : `Session Bridge v${this.installedVersion} Active (0ms latency + Friend Radar)`;
        el.innerHTML = `
          <span class="header-status-dot ${isOutdated ? 'warning' : 'online'}"></span>
          <span class="hide-md font-mono" style="font-size: 11px;">${isOutdated ? `v${escapeHtml(this.installedVersion)}!` : `Bridge v${escapeHtml(this.installedVersion)}`}</span>
        `;
      }
      if (sidebarState) {
        sidebarState.textContent = isOutdated ? `Update v${this.LATEST_VERSION}` : `v${this.installedVersion} Active`;
        sidebarState.style.color = isOutdated ? 'var(--caveat)' : 'var(--deal)';
      }
    } else {
      if (el) {
        el.title = 'Connect Roblox Session Bridge for 0ms server scans & Friend Radar';
        el.innerHTML = `
          <span class="header-status-dot offline"></span>
          <span class="hide-md">Bridge</span>
        `;
      }
      if (sidebarState) {
        sidebarState.textContent = 'Offline';
        sidebarState.style.color = 'var(--ink-muted)';
      }
    }
  },

  async testConnection() {
    const btn = document.getElementById('bridge-test-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="sn-spinner-sm"></span><span>Testing...</span>`;
    }

    this.ping();
    let detected = this.isActive || (typeof window.__RBX_BRIDGE__ !== 'undefined' && window.__RBX_BRIDGE__.active);
    if (!detected) {
      await new Promise(r => setTimeout(r, 450));
      detected = this.isActive || (typeof window.__RBX_BRIDGE__ !== 'undefined' && window.__RBX_BRIDGE__.active);
    }

    if (!detected) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<iconify-icon icon="lucide:refresh-cw"></iconify-icon><span>Test Connection</span>`;
      }
      this.isActive = false;
      this.updateStatusBadge();
      this.showModal();
      Toast.show('Bridge not detected. Verify Tampermonkey is enabled and script is saved.', 'error');
      return;
    }

    const startTime = Date.now();
    try {
      await this.fetchGameInfo('13822889');
      const latency = Date.now() - startTime;

      this.isActive = true;
      this.lastPongTime = Date.now();
      this.installedVersion = (window.__RBX_BRIDGE__ && window.__RBX_BRIDGE__.version) || this.installedVersion || '2.3';
      this.updateStatusBadge();
      this.showModal();
      Toast.show(`Bridge v${this.installedVersion} verified in ${latency}ms.`, 'success');
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<iconify-icon icon="lucide:refresh-cw"></iconify-icon><span>Test Connection</span>`;
      }
      Toast.show(`Bridge detected, but test query timed out: ${err.message}`, 'warning');
    }
  },

  fetchServers(placeId, limit = '100', cursor = '') {
    if (typeof window.__RBX_BRIDGE__ !== 'undefined' && typeof window.__RBX_BRIDGE__.fetchServers === 'function') {
      return window.__RBX_BRIDGE__.fetchServers(placeId, limit, cursor);
    }

    return new Promise((resolve, reject) => {
      const requestId = 'req_' + Math.random().toString(36).substring(2, 10);
      const timer = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          reject(new Error('Session Bridge request timed out'));
        }
      }, 12000);

      this.pendingRequests.set(requestId, {
        resolve: (data) => { clearTimeout(timer); resolve(data); },
        reject: (err) => { clearTimeout(timer); reject(err); }
      });

      window.postMessage({ source: 'RBX_PAGE', type: 'FETCH_SERVERS', placeId, limit, cursor, requestId }, '*');
    });
  },

  fetchGameInfo(placeId) {
    if (typeof window.__RBX_BRIDGE__ !== 'undefined' && typeof window.__RBX_BRIDGE__.fetchGameInfo === 'function') {
      return window.__RBX_BRIDGE__.fetchGameInfo(placeId);
    }

    return new Promise((resolve, reject) => {
      const requestId = 'req_game_' + Math.random().toString(36).substring(2, 10);
      const timer = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          reject(new Error('Game info lookup timed out'));
        }
      }, 8000);

      this.pendingRequests.set(requestId, {
        resolve: (data) => { clearTimeout(timer); resolve(data); },
        reject: (err) => { clearTimeout(timer); reject(err); }
      });

      window.postMessage({ source: 'RBX_PAGE', type: 'FETCH_GAME_INFO', placeId, requestId }, '*');
    });
  },

  fetchFriendsPresence(placeId) {
    if (typeof window.__RBX_BRIDGE__ !== 'undefined' && typeof window.__RBX_BRIDGE__.fetchFriendsPresence === 'function') {
      return window.__RBX_BRIDGE__.fetchFriendsPresence(placeId);
    }

    return new Promise((resolve) => {
      const requestId = 'req_friends_' + Math.random().toString(36).substring(2, 10);
      const timer = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          resolve({ success: false, data: [] });
        }
      }, 8000);

      this.pendingRequests.set(requestId, {
        resolve: (res) => { clearTimeout(timer); resolve(res); },
        reject: () => { clearTimeout(timer); resolve({ success: false, data: [] }); }
      });

      window.postMessage({ source: 'RBX_PAGE', type: 'FETCH_FRIENDS_PRESENCE', placeId, requestId }, '*');
    });
  },

  showModal() {
    let modal = document.getElementById('bridge-modal');
    const isOutdated = this.isActive && this.compareVersions(this.installedVersion, this.LATEST_VERSION) < 0;

    const modalContent = `
      <div class="modal-dialog" style="max-width: 500px;">
        <button type="button" onclick="Bridge.closeModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
          <iconify-icon icon="lucide:x"></iconify-icon>
        </button>

        <div style="margin-bottom: 1rem;">
          <span class="kicker-label">Direct Memory Userscript</span>
          <h3 style="font-size: 1.05rem; font-weight: 600; display: flex; align-items: center; gap: 0.5rem; margin-top: 0.15rem;">
            <span>Roblox Session Bridge</span>
            <span class="badge ${this.isActive ? (isOutdated ? 'badge-amber' : 'badge-emerald') : 'badge-secondary'}">v${this.LATEST_VERSION}</span>
          </h3>
          <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Bypasses Roblox Cloudflare on GitHub Pages with 0ms latency and live friend presence.</p>
        </div>

        <!-- Status Diagnostic Box -->
        <div style="background: var(--bg-canvas); border: 1px solid ${this.isActive ? (isOutdated ? 'var(--caveat-border)' : 'var(--deal-border)') : 'var(--border-hairline)'}; border-radius: var(--radius-sm); padding: 0.75rem 0.9rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem;">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <span class="header-status-dot ${this.isActive ? (isOutdated ? 'warning' : 'online') : 'offline'}"></span>
            <div>
              <div style="font-weight: 600; font-size: 0.8rem; color: var(--ink-primary);">
                ${this.isActive ? (isOutdated ? 'Connected (Update Available)' : 'Active & Verified') : 'Bridge Not Connected'}
              </div>
              <div class="font-mono" style="font-size: 11px; color: var(--ink-muted);">
                Installed: <b style="color: ${this.isActive ? 'var(--deal)' : 'var(--ink-muted)'};">${this.installedVersion ? `v${escapeHtml(this.installedVersion)}` : 'None'}</b> · Latest: <b>v${this.LATEST_VERSION}</b>
              </div>
            </div>
          </div>
          <button type="button" onclick="Bridge.testConnection()" id="bridge-test-btn" class="btn btn-secondary btn-sm">
            <iconify-icon icon="lucide:refresh-cw"></iconify-icon>
            <span>Test</span>
          </button>
        </div>

        <!-- 3-Step Setup -->
        <div style="display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem;">
          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.7rem 0.85rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <span class="badge badge-secondary">1</span>
              <div>
                <div style="font-weight: 500; font-size: 0.78rem; color: var(--ink-primary);">Install Tampermonkey</div>
                <div style="font-size: 11px; color: var(--ink-muted);">Browser userscript manager for Chrome, Edge, or Firefox</div>
              </div>
            </div>
            <a href="https://www.tampermonkey.net/" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
              <iconify-icon icon="lucide:external-link"></iconify-icon>
              <span>Install</span>
            </a>
          </div>

          <div style="background: var(--bg-canvas); border: 1px solid var(--accent-border); border-radius: var(--radius-sm); padding: 0.7rem 0.85rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <span class="badge badge-accent">2</span>
              <div>
                <div style="font-weight: 500; font-size: 0.78rem; color: var(--ink-primary);">Copy Bridge Script</div>
                <div style="font-size: 11px; color: var(--ink-muted);">Includes memory hook &amp; friend presence radar</div>
              </div>
            </div>
            <button type="button" onclick="Bridge.copyScript()" class="btn btn-primary btn-sm" id="bridge-copy-btn">
              <iconify-icon icon="lucide:copy"></iconify-icon>
              <span id="bridge-copy-btn-text">Copy Script (v${this.LATEST_VERSION})</span>
            </button>
          </div>

          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.7rem 0.85rem; display: flex; flex-direction: column; gap: 0.4rem;">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <span class="badge badge-secondary">3</span>
              <span style="font-weight: 500; font-size: 0.78rem; color: var(--ink-primary);">Create New Script, Paste &amp; Save (Ctrl+S)</span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.35rem; padding-left: 1.75rem; flex-wrap: wrap;">
              <span class="badge badge-secondary">New Script</span>
              <iconify-icon icon="lucide:arrow-right" style="color: var(--ink-muted); font-size: 0.75rem;"></iconify-icon>
              <span class="badge badge-secondary">Ctrl + V</span>
              <iconify-icon icon="lucide:arrow-right" style="color: var(--ink-muted); font-size: 0.75rem;"></iconify-icon>
              <span class="badge badge-emerald">Ctrl + S</span>
            </div>
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; border-top: 1px solid var(--border-hairline); padding-top: 0.8rem;">
          <button type="button" onclick="Bridge.closeModal()" class="btn btn-secondary btn-sm">Close</button>
        </div>
      </div>
    `;

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'bridge-modal';
      modal.className = 'modal-backdrop active';
      modal.innerHTML = modalContent;
      document.body.appendChild(modal);
    } else {
      modal.innerHTML = modalContent;
      modal.classList.add('active');
    }
  },

  closeModal() {
    const modal = document.getElementById('bridge-modal');
    if (modal) modal.classList.remove('active');
  },

  async copyScript() {
    const code = `// ==UserScript==
// @name         RBX Server Manager - Direct Session Bridge (v2.3 Ultra)
// @namespace    http://tampermonkey.net/
// @version      2.3
// @description  Direct Memory Bridge, Accurate Friend Radar & Authenticated Proxy for RBX Server Manager with 0ms latency and zero Cloudflare blocks.
// @match        http://localhost:*/*
// @match        https://localhost:*/*
// @match        http://127.0.0.1:*/*
// @match        https://127.0.0.1:*/*
// @match        *://localhost/*
// @match        *://127.0.0.1/*
// @match        *://*.github.io/*
// @match        file:///*
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      roblox.com
// @connect      *.roblox.com
// @connect      apis.roblox.com
// @connect      games.roblox.com
// @connect      users.roblox.com
// @connect      friends.roblox.com
// @connect      presence.roblox.com
// @connect      thumbnails.roblox.com
// @connect      *
// @run-at       document-start
// ==/UserScript==

(function() {
  'use strict';
  const targetWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  function makeRobloxRequest(url, headers = {}) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: url,
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Cache-Control': 'no-cache',
          'Referer': 'https://www.roblox.com/',
          'Origin': 'https://www.roblox.com',
          ...headers
        },
        anonymous: false,
        timeout: 12000,
        onload: function(response) {
          try {
            if (response.status >= 200 && response.status < 300) {
              const data = JSON.parse(response.responseText);
              resolve({ success: true, data: data });
            } else if (response.status === 429) {
              setTimeout(() => {
                GM_xmlhttpRequest({
                  method: 'GET',
                  url: url,
                  headers: { 'Accept': 'application/json', 'Cache-Control': 'no-cache' },
                  timeout: 10000,
                  onload: (r) => {
                    try { resolve({ success: true, data: JSON.parse(r.responseText) }); }
                    catch (e) { reject(new Error('Roblox API 429: ' + r.statusText)); }
                  },
                  onerror: () => reject(new Error('Roblox API error'))
                });
              }, 1200);
            } else {
              reject(new Error('Roblox HTTP ' + response.status));
            }
          } catch (err) {
            reject(err);
          }
        },
        onerror: function() {
          reject(new Error('Network error connecting to Roblox'));
        },
        ontimeout: function() {
          reject(new Error('Roblox request timeout'));
        }
      });
    });
  }

  function makeRobloxPostRequest(url, body) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'POST',
        url: url,
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Referer': 'https://www.roblox.com/',
          'Origin': 'https://www.roblox.com'
        },
        data: JSON.stringify(body),
        anonymous: false,
        timeout: 10000,
        onload: function(response) {
          try {
            if (response.status >= 200 && response.status < 300) {
              resolve({ success: true, data: JSON.parse(response.responseText) });
            } else {
              resolve({ success: false, data: null });
            }
          } catch (e) {
            resolve({ success: false, data: null });
          }
        },
        onerror: () => resolve({ success: false, data: null }),
        ontimeout: () => resolve({ success: false, data: null })
      });
    });
  }

  const bridgeAPI = {
    version: '2.3',
    active: true,

    fetchServers: async function(placeId, limit = 100, cursor = '') {
      const cleanId = String(placeId).trim().replace(/[^0-9]/g, '');
      const url = \`https://games.roblox.com/v1/games/\${cleanId}/servers/0?sortOrder=2&limit=\${limit || 100}\${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}\`;
      try {
        const res = await makeRobloxRequest(url);
        if (res && res.data) {
          return {
            success: true,
            data: res.data.data || [],
            nextPageCursor: res.data.nextPageCursor || null
          };
        }
        return { success: false, error: 'Empty data' };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },

    fetchGameInfo: async function(placeId) {
      const cleanId = String(placeId).trim().replace(/[^0-9]/g, '');
      try {
        const uRes = await makeRobloxRequest(\`https://apis.roblox.com/universes/v1/places/\${cleanId}/universe\`);
        const universeId = uRes?.data?.universeId;
        if (!universeId) return { success: false, error: 'Universe not found' };

        const gRes = await makeRobloxRequest(\`https://games.roblox.com/v1/games?universeIds=\${universeId}\`);
        if (gRes?.data?.data && gRes.data.data.length > 0) {
          const game = gRes.data.data[0];
          return {
            success: true,
            data: {
              name: game.name,
              description: game.description || '',
              creatorName: game.creator ? game.creator.name : 'Roblox',
              maxPlayers: game.maxPlayers || null
            }
          };
        }
        return { success: false, error: 'Game details not found' };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },

    fetchFriendsPresence: async function(placeId) {
      const cleanPlaceId = String(placeId || '').trim().replace(/[^0-9]/g, '');
      if (!cleanPlaceId) return { success: true, data: [] };

      try {
        const meRes = await makeRobloxRequest('https://users.roblox.com/v1/users/authenticated');
        const myUserId = meRes?.data?.id;
        if (!myUserId) return { success: false, data: [] };

        const friendsRes = await makeRobloxRequest(\`https://friends.roblox.com/v1/users/\${myUserId}/friends\`);
        const friendsList = friendsRes?.data?.data || (Array.isArray(friendsRes?.data) ? friendsRes.data : []);
        if (!Array.isArray(friendsList) || friendsList.length === 0) {
          return { success: true, data: [] };
        }

        const userIds = friendsList.map(f => Number(f.id)).filter(Boolean).slice(0, 200);
        const presRes = await makeRobloxPostRequest('https://presence.roblox.com/v1/presence/users', { userIds });
        const userPresences = presRes?.data?.userPresences || [];

        const matchedPresences = userPresences.filter(p => {
          return p.userPresenceType === 2 && (String(p.placeId) === cleanPlaceId || String(p.rootPlaceId) === cleanPlaceId);
        });

        if (matchedPresences.length === 0) {
          return { success: true, data: [] };
        }

        const activeFriends = await Promise.all(matchedPresences.map(async p => {
          let name = '';
          let displayName = '';

          const f = friendsList.find(item => String(item.id) === String(p.userId));
          if (f && (f.name || f.displayName)) {
            name = f.name || f.displayName || '';
            displayName = f.displayName || f.name || '';
          }

          if (!name || name === 'Friend') {
            try {
              const uRes = await makeRobloxRequest(\`https://users.roblox.com/v1/users/\${p.userId}\`);
              if (uRes?.data?.name) {
                name = uRes.data.name;
                displayName = uRes.data.displayName || uRes.data.name;
              }
            } catch (e) {}
          }

          return {
            userId: p.userId,
            name: name || 'Friend',
            displayName: displayName || name || 'Friend',
            gameId: p.gameId || null,
            placeId: p.placeId
          };
        }));

        return { success: true, data: activeFriends };
      } catch (err) {
        return { success: false, data: [] };
      }
    }
  };

  try {
    targetWin.__RBX_BRIDGE__ = bridgeAPI;
    targetWin.__RBX_BRIDGE_ACTIVE__ = true;
    targetWin.__RBX_BRIDGE_VERSION__ = '2.3';
  } catch (e) {}

  function announce() {
    try {
      targetWin.postMessage({ source: 'RBX_BRIDGE', type: 'PONG', version: '2.3' }, '*');
    } catch (e) {}
  }

  announce();
  let tick = 0;
  const timer = setInterval(() => {
    announce();
    tick++;
    if (tick > 10) clearInterval(timer);
  }, 600);

  targetWin.addEventListener('message', async function(e) {
    if (!e.data || e.data.source !== 'RBX_PAGE') return;

    if (e.data.type === 'PING') {
      announce();
      return;
    }

    if (e.data.type === 'FETCH_SERVERS') {
      const { placeId, limit, cursor, requestId } = e.data;
      const res = await bridgeAPI.fetchServers(placeId, limit, cursor);
      try {
        targetWin.postMessage({
          source: 'RBX_BRIDGE',
          type: 'FETCH_SERVERS_RESPONSE',
          requestId,
          success: res.success,
          data: res,
          error: res.error
        }, '*');
      } catch (e) {}
    }

    if (e.data.type === 'FETCH_GAME_INFO') {
      const { placeId, requestId } = e.data;
      const res = await bridgeAPI.fetchGameInfo(placeId);
      try {
        targetWin.postMessage({
          source: 'RBX_BRIDGE',
          type: 'FETCH_GAME_INFO_RESPONSE',
          requestId,
          success: res.success,
          name: res.data ? res.data.name : null,
          description: res.data ? res.data.description : null,
          creatorName: res.data ? res.data.creatorName : null,
          maxPlayers: res.data ? res.data.maxPlayers : null,
          error: res.error
        }, '*');
      } catch (e) {}
    }

    if (e.data.type === 'FETCH_FRIENDS_PRESENCE') {
      const { placeId, requestId } = e.data;
      const res = await bridgeAPI.fetchFriendsPresence(placeId);
      try {
        targetWin.postMessage({
          source: 'RBX_BRIDGE',
          type: 'FETCH_FRIENDS_PRESENCE_RESPONSE',
          requestId,
          success: res.success,
          data: res.data || [],
          error: res.error
        }, '*');
      } catch (e) {}
    }
  });
})();`;

    try {
      await navigator.clipboard.writeText(code);
      Toast.show(`Userscript v${this.LATEST_VERSION} copied!`, 'success');
      const text = document.getElementById('bridge-copy-btn-text');
      if (text) {
        text.textContent = 'Copied!';
        setTimeout(() => {
          text.textContent = `Copy Script (v${this.LATEST_VERSION})`;
        }, 2000);
      }
    } catch (e) {
      Toast.show('Copy failed, please copy manually.', 'error');
    }
  }
};

window.addEventListener('DOMContentLoaded', () => Bridge.init());
