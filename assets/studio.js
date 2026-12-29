/* Change this selection when your attention changes.
   Project keys: intent-signal, elsewhere, felt, dreamscatcher.
   The HTML includes a usable default even when JavaScript is disabled. */
(() => {
  const desk = { project: 'felt', focus: 'Currently exploring sampling and the music-making workflow.', update: { project: 'felt', href: './felt/release-notes/', meta: 'From the release journal · 0.19.0', title: 'Play a sound you found. ↗' } };
  const featured = document.getElementById('desk-project');
  const around = document.getElementById('studio-projects');
  const focus = document.getElementById('desk-focus');
  if (!featured || !around || !focus) return;
  const cards = [...featured.querySelectorAll('[data-project]'), ...around.querySelectorAll('[data-project]')];
  const selected = cards.find(card => card.dataset.project === desk.project);
  if (!selected) return;
  if (selected.parentElement !== featured) {
    const remaining = cards.filter(card => card !== selected).sort((a,b) => Number(a.dataset.order) - Number(b.dataset.order));
    featured.replaceChildren(selected);
    around.replaceChildren(...remaining);
  }
  focus.textContent = desk.focus;
  focus.hidden = !desk.focus;
  const update = document.getElementById('desk-update');
  if (update) {
    update.hidden = !desk.update || desk.update.project !== desk.project;
    if (!update.hidden) {
      update.href = desk.update.href;
      update.querySelector('span').textContent = desk.update.meta;
      update.querySelector('strong').textContent = desk.update.title;
    }
  }
})();
