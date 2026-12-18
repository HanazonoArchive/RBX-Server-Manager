/**
 * RBX Server Manager - Optional Supabase Cloud Sync & Authentication Module
 * Username-Based Authentication & Real-Time Multi-Device Live Sync
 */

const AuthSync = {
  client: null,
  user: null,
  isSyncing: false,
  lastSyncTime: null,
  pushTimer: null,
  realtimeChannel: null,

  init() {
    if (typeof supabase === 'undefined' || typeof SUPABASE_CONFIG === 'undefined') {
      console.warn('Supabase SDK or configuration not loaded. Running in local-only mode.');
      this.updateHeaderBadge();
      return;
    }

    try {
      this.client = supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
    } catch (e) {
      console.error('Failed to initialize Supabase client:', e);
      this.updateHeaderBadge();
      return;
    }

    this.client.auth.getSession().then(({ data }) => {
      if (data && data.session && data.session.user) {
        this.user = data.session.user;
        this.updateHeaderBadge();
        this.pullFromCloud(true);
        this.subscribeRealtime();
      } else {
        this.user = null;
        this.updateHeaderBadge();
      }
    });

    this.client.auth.onAuthStateChange((event, session) => {
      if (session && session.user) {
        this.user = session.user;
        this.updateHeaderBadge();
        if (event === 'SIGNED_IN') {
          this.pullFromCloud(true);
          this.subscribeRealtime();
        }
      } else {
        this.user = null;
        if (this.realtimeChannel) {
          this.client.removeChannel(this.realtimeChannel);
          this.realtimeChannel = null;
        }
        this.updateHeaderBadge();
      }
    });
  },

  resolveEmail(input) {
    const clean = String(input || '').trim();
    if (!clean) return '';
    if (clean.includes('@')) return clean;
    const safeUser = clean.toLowerCase().replace(/[^a-z0-9_]/g, '');
    return `${safeUser}@rbxuser.local`;
  },

  updateHeaderBadge(isSyncing = false) {
    const badge = document.getElementById('sync-status-badge');
    const sidebarState = document.getElementById('sidebar-sync-state');

    if (this.user) {
      const name = this.user.user_metadata?.username || this.user.email?.split('@')[0] || 'User';
      if (badge) {
        badge.title = `Cloud Sync Active (${name}). Click to manage account.`;
        badge.innerHTML = isSyncing
          ? `<span class="sn-spinner-sm" aria-hidden="true"></span><span class="hide-md">Syncing</span>`
          : `<iconify-icon icon="lucide:cloud-check" style="font-size: 0.9rem; color: var(--deal);"></iconify-icon><span class="hide-md font-mono" style="font-size: 11px;">${escapeHtml(name)}</span>`;
        badge.onclick = () => this.showModal('account');
      }
      if (sidebarState) {
        sidebarState.textContent = isSyncing ? 'Syncing...' : name;
        sidebarState.style.color = 'var(--deal)';
      }
    } else {
      if (badge) {
        badge.title = 'Optional Cloud Sync across devices. Click to sign in.';
        badge.innerHTML = `
          <iconify-icon icon="lucide:cloud" style="font-size: 0.9rem; color: var(--ink-muted);"></iconify-icon>
          <span class="hide-md">Sync</span>
        `;
        badge.onclick = () => this.showModal('login');
      }
      if (sidebarState) {
        sidebarState.textContent = 'Local';
        sidebarState.style.color = 'var(--ink-muted)';
      }
    }
  },

  onLocalDataChanged() {
    if (!this.user || !this.client) return;

    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.pushToCloud(true);
    }, 400);
  },

  async pushToCloud(silent = true) {
    if (!this.user || !this.client) return;

    this.isSyncing = true;
    this.updateHeaderBadge(true);

    const bookmarks = Storage.getSavedServers();
    const gameProfiles = Storage.getGameProfiles();
    const theme = Storage.getTheme();
    const username = this.user.user_metadata?.username || this.user.email?.split('@')[0] || '';

    try {
      const { error } = await this.client
        .from('user_sync_data')
        .upsert({
          user_id: this.user.id,
          username: username,
          bookmarks: bookmarks,
          game_profiles: gameProfiles,
          theme: theme,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) {
        console.warn('Supabase push error:', error.message);
        if (!silent) Toast.show('Cloud sync error: ' + error.message, 'error');
      } else {
        this.lastSyncTime = new Date();
        if (!silent) Toast.sync('Saved to cloud!');
      }
    } catch (e) {
      console.warn('Sync push failed:', e);
    } finally {
      this.isSyncing = false;
      this.updateHeaderBadge(false);
    }
  },

  async pullFromCloud(silent = true) {
    if (!this.user || !this.client) return;

    this.isSyncing = true;
    try {
      const { data, error } = await this.client
        .from('user_sync_data')
        .select('*')
        .eq('user_id', this.user.id)
        .maybeSingle();

      if (error) return;

      if (data) {
        if (Array.isArray(data.bookmarks)) {
          const localBm = Storage.getSavedServers();
          const merged = [...data.bookmarks];

          localBm.forEach(l => {
            const exists = merged.some(m => m.id === l.id || (m.jobId && m.jobId === l.jobId && m.placeId === l.placeId));
            if (!exists) merged.push(l);
          });

          Storage.saveSavedServers(merged, false);
          if (typeof BookmarkManager !== 'undefined') BookmarkManager.render();
        }

        if (Array.isArray(data.game_profiles) && data.game_profiles.length > 0) {
          const localProfiles = Storage.getGameProfiles();
          const mergedProfiles = [...data.game_profiles];

          localProfiles.forEach(lp => {
            const exists = mergedProfiles.some(mp => String(mp.id).trim() === String(lp.id).trim());
            if (!exists) mergedProfiles.push(lp);
          });

          Storage.saveGameProfiles(mergedProfiles, false);
          if (typeof PresetsCarousel !== 'undefined') PresetsCarousel.render();
          if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
        }

        if (data.theme && typeof ThemeController !== 'undefined') {
          ThemeController.applyTheme(data.theme, false);
        }

        this.lastSyncTime = new Date();
        if (!silent) Toast.sync('Downloaded & merged cloud data!');
      } else {
        this.pushToCloud(true);
      }
    } catch (e) {
      console.warn('Sync pull failed:', e);
    } finally {
      this.isSyncing = false;
    }
  },

  subscribeRealtime() {
    if (!this.user || !this.client) return;

    if (this.realtimeChannel) {
      this.client.removeChannel(this.realtimeChannel);
    }

    this.realtimeChannel = this.client
      .channel('public:user_sync_data:' + this.user.id)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_sync_data',
        filter: `user_id=eq.${this.user.id}`
      }, (payload) => {
        if (payload.new && payload.new.bookmarks) {
          Storage.saveSavedServers(payload.new.bookmarks, false);
          if (typeof BookmarkManager !== 'undefined') BookmarkManager.render();
          Toast.sync('Live sync updated from another device!');
        }
      })
      .subscribe();
  },

  async handleSignUp() {
    const userIn = document.getElementById('auth-signup-user');
    const passIn = document.getElementById('auth-signup-pass');
    const confirmIn = document.getElementById('auth-signup-confirm');
    const btn = document.getElementById('auth-signup-btn');
    const errEl = document.getElementById('auth-error-msg');

    const username = userIn ? String(userIn.value || '').trim() : '';
    const pass = passIn ? String(passIn.value || '') : '';
    const confirm = confirmIn ? String(confirmIn.value || '') : '';

    if (errEl) errEl.style.display = 'none';

    if (!username || username.length < 3) {
      this.showAuthError('Username must be at least 3 characters');
      return;
    }
    if (!pass || pass.length < 6) {
      this.showAuthError('Password must be at least 6 characters');
      return;
    }
    if (pass !== confirm) {
      this.showAuthError('Passwords do not match');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="sn-spinner-sm"></span><span>Creating Account...</span>`;
    }

    const email = this.resolveEmail(username);

    try {
      const { data, error } = await this.client.auth.signUp({
        email: email,
        password: pass,
        options: { data: { username: username } }
      });

      if (error) {
        if (error.message?.includes('already registered')) {
          this.showAuthError('This username is already taken.');
        } else {
          this.showAuthError(error.message);
        }
        return;
      }

      let session = data?.session;
      if (!session) {
        const signInRes = await this.client.auth.signInWithPassword({ email, password: pass });
        if (signInRes.data && signInRes.data.session) {
          session = signInRes.data.session;
          this.user = signInRes.data.user;
        } else if (signInRes.error) {
          this.showAuthError(signInRes.error.message);
          return;
        }
      } else {
        this.user = data.user;
      }

      if (this.user) {
        Toast.show(`Account created! Welcome, ${username}.`, 'success');
        await this.pushToCloud(false);
        this.subscribeRealtime();
        this.closeModal();
        this.updateHeaderBadge();
      }
    } catch (e) {
      this.showAuthError(e.message || 'Signup failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<iconify-icon icon="lucide:user-plus"></iconify-icon><span>Create Account &amp; Sign In</span>`;
      }
    }
  },

  async handleSignIn() {
    const userIn = document.getElementById('auth-login-user');
    const passIn = document.getElementById('auth-login-pass');
    const btn = document.getElementById('auth-login-btn');
    const errEl = document.getElementById('auth-error-msg');

    const userInput = userIn ? String(userIn.value || '').trim() : '';
    const pass = passIn ? String(passIn.value || '') : '';

    if (errEl) errEl.style.display = 'none';

    if (!userInput) {
      this.showAuthError('Please enter your username');
      return;
    }
    if (!pass) {
      this.showAuthError('Please enter your password');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="sn-spinner-sm"></span><span>Signing In...</span>`;
    }

    const email = this.resolveEmail(userInput);

    try {
      const { data, error } = await this.client.auth.signInWithPassword({ email, password: pass });
      if (error) {
        this.showAuthError(error.message?.includes('Invalid login credentials') ? 'Incorrect username or password.' : error.message);
        return;
      }

      if (data && data.user) {
        this.user = data.user;
        const name = this.user.user_metadata?.username || userInput.split('@')[0];
        Toast.show(`Welcome back, ${name}! Syncing...`, 'success');
        await this.pullFromCloud(false);
        this.subscribeRealtime();
        this.closeModal();
        this.updateHeaderBadge();
      }
    } catch (e) {
      this.showAuthError(e.message || 'Login failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<iconify-icon icon="lucide:log-in"></iconify-icon><span>Log In &amp; Sync Devices</span>`;
      }
    }
  },

  async handleSignOut() {
    if (!this.client) return;
    try {
      await this.client.auth.signOut();
      this.user = null;
      if (this.realtimeChannel) {
        this.client.removeChannel(this.realtimeChannel);
        this.realtimeChannel = null;
      }
      this.updateHeaderBadge();
      this.closeModal();
      Toast.show('Signed out. Local bookmarks preserved.', 'info');
    } catch (e) {
      Toast.show('Sign out error: ' + e.message, 'error');
    }
  },

  showAuthError(msg) {
    const el = document.getElementById('auth-error-msg');
    if (el) {
      el.style.display = 'flex';
      el.textContent = msg;
    } else {
      Toast.show(msg, 'warning');
    }
  },

  showModal(tab = 'login') {
    let modal = document.getElementById('auth-sync-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'auth-sync-modal';
      modal.className = 'modal-backdrop active';
      document.body.appendChild(modal);
    } else {
      modal.classList.add('active');
    }
    this.renderModalContent(tab);
  },

  closeModal() {
    const modal = document.getElementById('auth-sync-modal');
    if (modal) modal.classList.remove('active');
  },

  renderModalContent(tab = 'login') {
    const modal = document.getElementById('auth-sync-modal');
    if (!modal) return;

    if (this.user) {
      const username = this.user.user_metadata?.username || this.user.email?.split('@')[0] || 'User';
      const bookmarkCount = Storage.getSavedServers().length;
      const profileCount = Storage.getGameProfiles().length;
      const syncTimeStr = this.lastSyncTime ? this.lastSyncTime.toLocaleTimeString() : 'Active';

      modal.innerHTML = `
        <div class="modal-dialog">
          <button type="button" onclick="AuthSync.closeModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
            <iconify-icon icon="lucide:x"></iconify-icon>
          </button>

          <div style="margin-bottom: 1rem;">
            <span class="kicker-label" style="color: var(--deal);">Cloud Sync Active</span>
            <h3 style="font-size: 1.05rem; font-weight: 600; margin-top: 0.15rem;">Multi-Device Sync Account</h3>
            <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Real-time sync across your signed-in browsers.</p>
          </div>

          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 0.875rem; display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1rem;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div style="display: flex; align-items: center; gap: 0.55rem;">
                <div style="width: 34px; height: 34px; border-radius: var(--radius-sm); background: var(--deal-soft); border: 1px solid var(--deal-border); color: var(--deal); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.85rem;">
                  ${escapeHtml(username.charAt(0).toUpperCase())}
                </div>
                <div>
                  <div style="font-weight: 600; font-size: 0.85rem; color: var(--ink-primary);">${escapeHtml(username)}</div>
                  <div class="font-mono" style="font-size: 11px; color: var(--ink-muted);">ID: ${escapeHtml(this.user.id.substring(0, 8))}...</div>
                </div>
              </div>
              <span class="badge badge-emerald">Live Sync</span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; border-top: 1px solid var(--border-hairline); padding-top: 0.65rem; text-align: center;">
              <div>
                <div class="font-mono" style="font-size: 10px; color: var(--ink-muted); text-transform: uppercase;">Bookmarks</div>
                <div class="font-mono tabular-nums" style="font-weight: 700; font-size: 0.95rem; color: var(--deal);">${bookmarkCount}</div>
              </div>
              <div>
                <div class="font-mono" style="font-size: 10px; color: var(--ink-muted); text-transform: uppercase;">Profiles</div>
                <div class="font-mono tabular-nums" style="font-weight: 700; font-size: 0.95rem; color: var(--info);">${profileCount}</div>
              </div>
              <div>
                <div class="font-mono" style="font-size: 10px; color: var(--ink-muted); text-transform: uppercase;">Last Sync</div>
                <div class="font-mono tabular-nums" style="font-weight: 500; font-size: 0.75rem; color: var(--ink-primary); margin-top: 2px;">${escapeHtml(syncTimeStr)}</div>
              </div>
            </div>
          </div>

          <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem;">
            <button type="button" onclick="AuthSync.pushToCloud(false)" class="btn btn-primary btn-sm" style="flex: 1;">
              <iconify-icon icon="lucide:upload-cloud"></iconify-icon>
              <span>Push to Cloud</span>
            </button>
            <button type="button" onclick="AuthSync.pullFromCloud(false)" class="btn btn-secondary btn-sm" style="flex: 1;">
              <iconify-icon icon="lucide:download-cloud"></iconify-icon>
              <span>Pull Cloud Data</span>
            </button>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-hairline); padding-top: 0.8rem;">
            <button type="button" onclick="AuthSync.handleSignOut()" class="btn btn-danger btn-sm">
              <iconify-icon icon="lucide:log-out"></iconify-icon>
              <span>Sign Out</span>
            </button>
            <button type="button" onclick="AuthSync.closeModal()" class="btn btn-secondary btn-sm">Close</button>
          </div>
        </div>
      `;
      return;
    }

    modal.innerHTML = `
      <div class="modal-dialog">
        <button type="button" onclick="AuthSync.closeModal()" class="btn btn-icon btn-ghost" style="position: absolute; top: 0.85rem; right: 0.85rem;" title="Close">
          <iconify-icon icon="lucide:x"></iconify-icon>
        </button>

        <div style="margin-bottom: 1rem;">
          <span class="kicker-label">Optional Cloud Sync</span>
          <h3 style="font-size: 1.05rem; font-weight: 600; margin-top: 0.15rem;">Multi-Device Account Sync</h3>
          <p style="font-size: 0.75rem; color: var(--ink-secondary); margin-top: 0.15rem;">Sync bookmarks &amp; game profiles across devices with a username.</p>
        </div>

        <div class="sn-segmented" style="margin-bottom: 1rem;">
          <button type="button" onclick="AuthSync.renderModalContent('login')" class="sn-segmented-btn ${tab === 'login' ? 'active' : ''}">Log In</button>
          <button type="button" onclick="AuthSync.renderModalContent('signup')" class="sn-segmented-btn ${tab === 'signup' ? 'active' : ''}">Create Account</button>
        </div>

        <div id="auth-error-msg" style="display: none; background: var(--danger-soft); border: 1px solid var(--danger-border); border-radius: var(--radius-sm); padding: 0.55rem 0.75rem; color: var(--danger); font-size: 0.75rem; margin-bottom: 0.85rem; align-items: center; gap: 0.35rem;"></div>

        ${tab === 'login' ? `
          <div style="display: flex; flex-direction: column; gap: 0.8rem;">
            <div class="input-group">
              <label class="input-label" for="auth-login-user">Username</label>
              <div class="input-wrapper">
                <input type="text" id="auth-login-user" placeholder="Enter username" class="input-control" style="font-family: var(--font-sans);" autocomplete="username" />
              </div>
            </div>

            <div class="input-group">
              <label class="input-label" for="auth-login-pass">Password</label>
              <div class="input-wrapper">
                <input type="password" id="auth-login-pass" placeholder="••••••••" class="input-control" autocomplete="current-password" />
              </div>
            </div>

            <button type="button" onclick="AuthSync.handleSignIn()" id="auth-login-btn" class="btn btn-primary" style="width: 100%; margin-top: 0.25rem;">
              <iconify-icon icon="lucide:log-in"></iconify-icon>
              <span>Log In &amp; Sync Devices</span>
            </button>
          </div>
        ` : `
          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            <div class="input-group">
              <label class="input-label" for="auth-signup-user">Username</label>
              <div class="input-wrapper">
                <input type="text" id="auth-signup-user" placeholder="Choose a username" class="input-control" style="font-family: var(--font-sans);" autocomplete="username" />
              </div>
            </div>

            <div class="grid-2col" style="gap: 0.5rem;">
              <div class="input-group">
                <label class="input-label" for="auth-signup-pass">Password</label>
                <div class="input-wrapper">
                  <input type="password" id="auth-signup-pass" placeholder="6+ characters" class="input-control" autocomplete="new-password" />
                </div>
              </div>

              <div class="input-group">
                <label class="input-label" for="auth-signup-confirm">Confirm</label>
                <div class="input-wrapper">
                  <input type="password" id="auth-signup-confirm" placeholder="Repeat password" class="input-control" autocomplete="new-password" />
                </div>
              </div>
            </div>

            <button type="button" onclick="AuthSync.handleSignUp()" id="auth-signup-btn" class="btn btn-primary" style="width: 100%; margin-top: 0.25rem;">
              <iconify-icon icon="lucide:user-plus"></iconify-icon>
              <span>Create Account &amp; Sign In</span>
            </button>
          </div>
        `}

        <div style="border-top: 1px solid var(--border-hairline); margin-top: 1rem; padding-top: 0.75rem; text-align: center; font-size: 11px; color: var(--ink-muted);">
          Cloud sync is completely optional. All features work locally in your browser.
        </div>
      </div>
    `;
  }
};

window.addEventListener('DOMContentLoaded', () => AuthSync.init());
