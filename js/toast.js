/**
 * RBX Server Manager - Toast Notification System
 * Single-Active Queue with Clean SwitchNext Surface Styling
 */

const Toast = {
  currentTimer: null,
  activeToastEl: null,

  show(message, type = 'info', duration = 2600) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    let icon = 'lucide:info';
    let iconColor = 'var(--info)';
    if (type === 'success') {
      icon = 'lucide:check-circle-2';
      iconColor = 'var(--deal)';
    } else if (type === 'error') {
      icon = 'lucide:alert-circle';
      iconColor = 'var(--danger)';
    } else if (type === 'warning') {
      icon = 'lucide:alert-triangle';
      iconColor = 'var(--caveat)';
    }

    clearTimeout(this.currentTimer);

    const content = `
      <iconify-icon icon="${icon}" style="font-size: 1rem; color: ${iconColor}; flex-shrink: 0;"></iconify-icon>
      <span>${escapeHtml(message)}</span>
    `;

    if (this.activeToastEl && container.contains(this.activeToastEl)) {
      this.activeToastEl.className = `toast toast-${type}`;
      this.activeToastEl.innerHTML = content;
      this.activeToastEl.style.opacity = '1';
      this.activeToastEl.style.transform = 'translateY(0)';
    } else {
      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      toast.innerHTML = content;
      container.innerHTML = '';
      container.appendChild(toast);
      this.activeToastEl = toast;
    }

    this.currentTimer = setTimeout(() => {
      this.dismiss();
    }, duration);
  },

  dismiss() {
    if (this.activeToastEl) {
      const target = this.activeToastEl;
      target.style.opacity = '0';
      target.style.transform = 'translateY(8px)';
      target.style.transition = 'all 0.18s ease-out';
      setTimeout(() => {
        if (target.parentNode) target.parentNode.removeChild(target);
        if (this.activeToastEl === target) this.activeToastEl = null;
      }, 180);
    }
  },

  sync(message, type = 'info', duration = 2200) {
    let syncContainer = document.getElementById('sync-toast-container');
    if (!syncContainer) {
      syncContainer = document.createElement('div');
      syncContainer.id = 'sync-toast-container';
      document.body.appendChild(syncContainer);
    }

    const pill = document.createElement('div');
    pill.className = `sync-pill-toast sync-pill-${type}`;
    pill.innerHTML = `
      <iconify-icon icon="lucide:cloud" style="color: var(--deal); font-size: 0.9rem;"></iconify-icon>
      <span>${escapeHtml(message)}</span>
    `;

    syncContainer.innerHTML = '';
    syncContainer.appendChild(pill);

    setTimeout(() => {
      pill.style.opacity = '0';
      pill.style.transform = 'translateY(6px)';
      pill.style.transition = 'all 0.18s ease-out';
      setTimeout(() => {
        if (syncContainer.contains(pill)) syncContainer.removeChild(pill);
      }, 180);
    }, duration);
  }
};
