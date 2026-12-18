/**
 * RBX Server Manager - Game Presets Carousel Shelf
 * Mirrors SwitchNext's ShelfCarousel with < / > arrow controls & drag-to-scroll
 */

const PresetsCarousel = {
  isDragBound: false,

  init() {
    this.render();
    this.initDraggable();
  },

  render() {
    const container = document.getElementById('presets-bar');
    if (!container) return;

    const currentPlaceId = Storage.getActivePlaceId();
    const profiles = Storage.getGameProfiles();

    let html = profiles.map(g => {
      const gId = String(g.id || '').trim();
      const active = gId === currentPlaceId;
      return `
        <button
          type="button"
          onclick="PresetsCarousel.select('${escapeHtml(gId)}')"
          class="preset-chip ${active ? 'active' : ''}"
          title="${escapeHtml(g.name)} (Place #${escapeHtml(gId)})"
        >
          <div class="preset-chip-top">
            <span class="preset-chip-title">${escapeHtml(g.name || `Place #${gId}`)}</span>
            <iconify-icon icon="${escapeHtml(g.icon || 'lucide:gamepad-2')}" style="font-size: 0.85rem; color: var(--accent); flex-shrink: 0;"></iconify-icon>
          </div>
          <span class="preset-chip-id">ID ${escapeHtml(gId)}</span>
        </button>
      `;
    }).join('');

    html += `
      <button
        type="button"
        onclick="Sidebar.showAddGameModal()"
        class="preset-chip"
        style="border-style: dashed;"
        title="Add and lookup a new Place ID"
      >
        <div class="preset-chip-top">
          <span class="preset-chip-title" style="color: var(--accent);">+ Add Game</span>
          <iconify-icon icon="lucide:plus" style="font-size: 0.85rem; color: var(--accent); flex-shrink: 0;"></iconify-icon>
        </div>
        <span class="preset-chip-id">Lookup Place ID</span>
      </button>
    `;

    container.innerHTML = html;
    requestAnimationFrame(() => this.updateNavArrows());
  },

  select(placeId) {
    const cleanId = String(placeId || '').trim();
    Storage.setActivePlaceId(cleanId);
    Storage.touchGameProfile(cleanId);

    this.render();
    if (typeof Sidebar !== 'undefined') Sidebar.refreshGamesList();
    if (typeof QuickJoiner !== 'undefined') QuickJoiner.syncUI();
    if (typeof ServerExplorer !== 'undefined') {
      ServerExplorer.currentPage = 1;
      ServerExplorer.scan();
    }
  },

  scrollBy(dir) {
    const track = document.getElementById('presets-bar');
    if (!track) return;
    const step = track.clientWidth >= 600 ? Math.round(track.clientWidth * 0.75) : 240;
    track.scrollBy({ left: dir * step, behavior: 'smooth' });
  },

  updateNavArrows() {
    const track = document.getElementById('presets-bar');
    const prevBtn = document.getElementById('presets-prev-btn');
    const nextBtn = document.getElementById('presets-next-btn');
    if (!track) return;

    const canLeft = track.scrollLeft > 4;
    const canRight = track.scrollLeft + track.clientWidth < track.scrollWidth - 4;
    if (prevBtn) prevBtn.disabled = !canLeft;
    if (nextBtn) nextBtn.disabled = !canRight;
  },

  initDraggable() {
    const slider = document.getElementById('presets-bar');
    if (!slider || this.isDragBound) return;
    this.isDragBound = true;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let hasMoved = false;

    slider.addEventListener('scroll', () => this.updateNavArrows(), { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.updateNavArrows());
      ro.observe(slider);
    }

    slider.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDown = true;
      hasMoved = false;
      slider.classList.add('grabbing');
      startX = e.pageX - slider.offsetLeft;
      scrollLeft = slider.scrollLeft;
    });

    const onEnd = () => {
      if (!isDown) return;
      isDown = false;
      slider.classList.remove('grabbing');
    };

    window.addEventListener('mouseup', onEnd);
    slider.addEventListener('mouseleave', onEnd);

    slider.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - slider.offsetLeft;
      const walk = (x - startX) * 1.4;
      if (Math.abs(x - startX) > 4) {
        hasMoved = true;
      }
      slider.scrollLeft = scrollLeft - walk;
    });

    slider.addEventListener('click', (e) => {
      if (hasMoved) {
        e.preventDefault();
        e.stopPropagation();
        hasMoved = false;
      }
    }, true);
  }
};
