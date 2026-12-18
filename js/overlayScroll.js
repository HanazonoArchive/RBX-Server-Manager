/**
 * RBX Server Manager - Overlay Scroll Controller (SwitchNext OverlayScrollArea)
 * Renders floating pill scrollbar thumbs without reserving layout width
 */

const OverlayScroll = {
  initAll() {
    document.querySelectorAll('[data-overlay-scroll]').forEach(area => {
      this.attach(area);
    });
  },

  attach(area) {
    if (!area || area.dataset.overlayBound === '1') return;
    const scroller = area.querySelector('.overlay-scroll-host');
    if (!scroller) return;
    area.dataset.overlayBound = '1';

    const thumb = document.createElement('div');
    thumb.className = 'overlay-scroll-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    thumb.style.display = 'none';
    thumb.style.opacity = '0';
    area.appendChild(thumb);

    let hideTimer = null;
    let hovered = false;
    let dragState = null;

    const showTemporarily = () => {
      if (hideTimer !== null) clearTimeout(hideTimer);
      thumb.style.opacity = '1';
      hideTimer = setTimeout(() => {
        if (!hovered && !dragState) {
          thumb.style.opacity = '0';
        }
      }, 950);
    };

    const syncThumb = () => {
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      if (scrollHeight <= clientHeight + 2) {
        thumb.style.display = 'none';
        return;
      }
      thumb.style.display = 'block';
      const pad = 6;
      const trackH = Math.max(24, clientHeight - pad * 2);
      const ratio = clientHeight / scrollHeight;
      const thumbH = Math.max(30, Math.round(trackH * ratio));
      const maxScroll = scrollHeight - clientHeight;
      const maxOffset = Math.max(0, trackH - thumbH);
      const offsetY = maxScroll > 0 ? pad + (scrollTop / maxScroll) * maxOffset : pad;

      thumb.style.height = `${thumbH}px`;
      thumb.style.transform = `translate3d(0, ${offsetY}px, 0)`;
    };

    scroller.addEventListener('scroll', () => {
      syncThumb();
      showTemporarily();
    }, { passive: true });

    area.addEventListener('mouseenter', () => {
      hovered = true;
      syncThumb();
      if (thumb.style.display !== 'none') thumb.style.opacity = '0.85';
    });

    area.addEventListener('mouseleave', () => {
      hovered = false;
      if (!dragState) thumb.style.opacity = '0';
    });

    thumb.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragState = { startY: e.clientY, startTop: scroller.scrollTop };

      const onMove = (ev) => {
        if (!dragState) return;
        const { scrollHeight, clientHeight } = scroller;
        const thumbH = thumb.getBoundingClientRect().height || 36;
        const maxTravel = Math.max(1, clientHeight - 12 - thumbH);
        const maxScroll = Math.max(1, scrollHeight - clientHeight);
        const delta = ev.clientY - dragState.startY;
        scroller.scrollTop = dragState.startTop + (delta / maxTravel) * maxScroll;
      };

      const onUp = () => {
        dragState = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!hovered) thumb.style.opacity = '0';
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncThumb);
      ro.observe(scroller);
      Array.from(scroller.children).forEach(c => ro.observe(c));
    }

    if (typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => syncThumb());
      mo.observe(scroller, { childList: true, subtree: true });
    }

    window.addEventListener('resize', syncThumb, { passive: true });
    requestAnimationFrame(syncThumb);
  }
};

window.addEventListener('DOMContentLoaded', () => OverlayScroll.initAll());
