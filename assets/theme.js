(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const key = 'otherwise.theme';
  let button;
  let preference;
  function render() {
    const dark = preference ? preference === 'dark' : system.matches;
    root.dataset.theme = dark ? 'dark' : 'light';
    if (button) {
      button.setAttribute('aria-pressed', String(dark));
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
  }
  function restore() {
    try { preference = localStorage.getItem(key); } catch {}
    render();
  }
  restore();
  system.addEventListener('change', render);
  window.addEventListener('storage', restore);
  window.addEventListener('pageshow', restore);
  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('header');
    if (!header) return;
    button = document.createElement('button');
    button.type = 'button';
    button.id = 'ow-theme';
    button.setAttribute('aria-label', 'Dark mode');
    button.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, preference); } catch {}
      render();
    });
    render();
    (header.querySelector('nav') || header).append(button);
  });
})();
