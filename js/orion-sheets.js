// orion-sheets.js: the Orion schematic sheets. Tabs come from js/site.js ([data-tabs]); this file
// - shows one sheet at a time (without JavaScript every sheet is listed, one after another),
// - links each numbered marker on a sheet with its note, both ways, on hover and focus,
// - opens a sheet full size in a dialog, scrolled to where it was clicked (the plain link still works).

export function initOrionSheets(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  if (!tabs.length) return;
  panels.forEach((p) => { p.hidden = p.id !== tabs[0].getAttribute('aria-controls'); });
  root.classList.add('is-tabbed');

  // marker <-> note
  for (const panel of panels) {
    const pairs = [...panel.querySelectorAll('.sch-spot')].map((a) => [a, panel.querySelector(`.sch-callouts li[data-spot="${a.dataset.spot}"]`)]);
    for (const [spot, note] of pairs) {
      const on = (v) => { spot.classList.toggle('is-on', v); note?.classList.toggle('is-on', v); };
      for (const el of [spot, note]) {
        if (!el) continue;
        el.addEventListener('pointerenter', () => on(true));
        el.addEventListener('pointerleave', () => on(false));
      }
      spot.addEventListener('focus', () => on(true));
      spot.addEventListener('blur', () => on(false));
      // the marker scrolls to its note on small screens; on wide ones the note is already beside the sheet
      spot.addEventListener('click', (e) => {
        if (!note) return;
        e.preventDefault();
        on(true);
        note.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        setTimeout(() => on(false), 1600);
      });
    }
  }

  // full size
  const dialog = document.querySelector('[data-sch-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const body = dialog.querySelector('[data-sch-dialog-body]');
  const title = dialog.querySelector('[data-sch-dialog-title]');
  let opener = null;
  dialog.querySelector('[data-sch-dialog-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { body.textContent = ''; opener?.focus(); });
  root.querySelectorAll('.sch-zoom').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      opener = a;
      const r = a.getBoundingClientRect();
      const fx = e.clientX ? (e.clientX - r.left) / r.width : 0.5, fy = e.clientY ? (e.clientY - r.top) / r.height : 0.5;
      const img = new Image();
      img.src = a.href;
      img.width = Number(a.dataset.fullW); img.height = Number(a.dataset.fullH);
      img.alt = a.querySelector('img').alt;
      img.decoding = 'async';
      body.textContent = '';
      body.append(img);
      title.textContent = a.closest('.sch-panel').querySelector('.sch-bar span:last-child').textContent;
      dialog.showModal();
      // centre on the point that was clicked
      body.scrollLeft = Math.max(0, fx * img.width - body.clientWidth / 2);
      body.scrollTop = Math.max(0, fy * img.height - body.clientHeight / 2);
      body.focus({ preventScroll: true });
    });
  });
}
