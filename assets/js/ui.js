import { readJSON, writeJSON, getKey } from './storage.js';

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

export const escapeHTML = (value = '') =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const formatDate = (value) => {
  if (!value) return 'No due date';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
};

export const initials = (name = 'Employee') => name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

export const toastStack = () => {
  let stack = qs('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  return stack;
};

export const notify = (title, message) => {
  const stack = toastStack();
  const node = document.createElement('div');
  node.className = 'toast';
  node.innerHTML = `<strong>${escapeHTML(title)}</strong><p>${escapeHTML(message)}</p>`;
  stack.appendChild(node);
  setTimeout(() => node.remove(), 3500);

  const notes = readJSON(getKey('notifications'), []);
  notes.unshift({ id: crypto.randomUUID(), title, body: message, createdAt: Date.now(), read: false });
  writeJSON(getKey('notifications'), notes);
};

export const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  writeJSON(getKey('settings'), { ...readJSON(getKey('settings'), {}), theme });
};

export const getTheme = () => readJSON(getKey('settings'), {}).theme || 'dark';

export const renderShell = ({ pageTitle, active = 'dashboard' }) => {
  const app = qs('#app');
  if (!app) return;
  const session = readJSON(getKey('session'), null);
  if (!session) {
    window.location.replace('login.html');
    return;
  }

  const user = session.user;
  app.innerHTML = `
    <div class="app-shell">
      <aside class="side-nav">
        <div class="nav-brand">
          <div class="brand-mark">AP</div>
          <div>
            <h2>AI Productivity Suite</h2>
            <p>Enterprise Task Command Center</p>
          </div>
        </div>
        <nav class="nav-links">
          <a href="dashboard.html" class="${active === 'dashboard' ? 'active' : ''}">Dashboard <span>01</span></a>
          <a href="board.html" class="${active === 'board' ? 'active' : ''}">Task Board <span>02</span></a>
          <a href="analytics.html" class="${active === 'analytics' ? 'active' : ''}">Analytics <span>03</span></a>
          <a href="profile.html" class="${active === 'profile' ? 'active' : ''}">Profile <span>04</span></a>
          <a href="settings.html" class="${active === 'settings' ? 'active' : ''}">Settings <span>05</span></a>
        </nav>
        <div class="nav-footer">
          <div class="profile-card">
            <div class="profile-mini">
              <div class="avatar">${initials(user.name)}</div>
              <div>
            <strong>${escapeHTML(user.name)}</strong>
            <p class="section-subtitle">${escapeHTML(user.title || 'Employee')} - ${escapeHTML(user.department || 'Team Member')}</p>
              </div>
            </div>
          </div>
          <button class="btn btn-ghost" id="logoutBtn">Logout</button>
        </div>
      </aside>
      <section>
        <header class="topbar">
          <div>
            <p class="eyebrow" style="margin-bottom:6px;">${pageTitle}</p>
            <h1 class="page-title">${pageTitle}</h1>
          </div>
          <div class="search-wrap"><input id="globalSearch" class="search-input" placeholder="Search tasks, reminders, analytics..." /></div>
          <div class="topbar-actions">
            <button class="icon-btn" id="themeToggle" aria-label="Toggle theme">Theme</button>
            <button class="icon-btn" id="notifBtn" aria-label="Notifications">Alerts</button>
            <div class="avatar">${initials(user.name)}</div>
          </div>
        </header>
        <main class="main">
          <div id="page-content"></div>
        </main>
      </section>
    </div>
    <div id="modal-root"></div>
  `;

  qs('#logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem(getKey('session'));
    window.location.replace('login.html');
  });
};

export const bindCommonControls = ({ onSearch, onNotifications, onThemeToggle }) => {
  qs('#globalSearch')?.addEventListener('input', (e) => onSearch?.(e.target.value));
  qs('#notifBtn')?.addEventListener('click', () => onNotifications?.());
  qs('#themeToggle')?.addEventListener('click', () => onThemeToggle?.());
};

export const openModal = (html) => {
  const root = qs('#modal-root');
  if (!root) return;
  root.innerHTML = `<div class="modal-backdrop" id="modalBackdrop">${html}</div>`;
  qs('#modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') root.innerHTML = '';
  });
};

export const closeModal = () => {
  const root = qs('#modal-root');
  if (root) root.innerHTML = '';
};

export const currentUser = () => readJSON(getKey('session'), null)?.user || null;

export const notificationsPanel = () => {
  const notes = readJSON(getKey('notifications'), []);
  return `
    <div class="modal-panel">
      <div class="modal-head">
        <div>
          <h3 class="section-title">Notifications</h3>
          <p class="section-subtitle">System alerts, reminders, and task updates.</p>
        </div>
        <button class="icon-btn" id="closeModal">x</button>
      </div>
      <div class="notification-list">
        ${notes.length ? notes.map((note) => `<div class="notification-item"><strong>${escapeHTML(note.title)}</strong><p class="section-subtitle">${escapeHTML(note.body)}</p></div>`).join('') : '<div class="empty-state">No notifications yet.</div>'}
      </div>
    </div>
  `;
};

export const calendarPanel = (tasks) => {
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(`<div class="calendar-day" aria-hidden="true"></div>`);
  for (let d = 1; d <= days; d += 1) {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const count = tasks.filter((t) => t.dueDate === date).length;
    cells.push(`<div class="calendar-day"><strong>${d}</strong>${count ? `<span class="badge"><strong>${count}</strong> task${count > 1 ? 's' : ''}</span>` : '<span class="section-subtitle">Open</span>'}</div>`);
  }
  return `<section class="card calendar"><div class="section-head"><div><h3 class="section-title">Calendar integration</h3><p class="section-subtitle">This month at a glance.</p></div></div><div class="calendar-grid">${cells.join('')}</div></section>`;
};
