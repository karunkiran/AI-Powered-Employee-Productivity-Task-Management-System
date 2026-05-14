import { initStorage, readJSON, writeJSON, getKey } from './storage.js';
import { bindCommonControls, calendarPanel, closeModal, currentUser, escapeHTML, getTheme, notificationsPanel, openModal, qs, qsa, renderShell, setTheme, notify, formatDate } from './ui.js';
import { aiSuggestions, dailySummary, filteredTasks, getTasks, moveTask, productivityScore, removeTask, reminders, taskStats, toggleCompletion, upsertTask } from './tasks.js';
import { renderAnalyticsView } from './analytics.js';

initStorage();
document.documentElement.dataset.theme = getTheme();

const page = document.body.dataset.page || 'dashboard';
const user = currentUser();
if (!user) window.location.replace('login.html');
const boardState = { query: '', priority: 'all', status: 'all' };

renderShell({
  pageTitle: {
    dashboard: 'Executive Dashboard',
    board: 'Task Board',
    analytics: 'Analytics Center',
    settings: 'Workspace Settings',
    profile: 'User Profile',
  }[page] || 'Dashboard',
  active: page,
});

const content = qs('#page-content');

const renderStats = () => {
  const stats = taskStats();
  const score = productivityScore();
  return `
    <section class="stats-grid">
      <article class="card stat-card"><h3>Total Tasks</h3><p class="value">${stats.total}</p><div class="delta">Live workspace backlog</div></article>
      <article class="card stat-card"><h3>Completed</h3><p class="value">${stats.completed}</p><div class="delta">Delivery momentum</div></article>
      <article class="card stat-card"><h3>Pending</h3><p class="value">${stats.pending}</p><div class="delta">Open commitments</div></article>
      <article class="card stat-card"><h3>Productivity Score</h3><p class="value">${score}</p><div class="delta">${score >= 85 ? 'Excellent pace' : 'Room to improve'}</div></article>
    </section>
  `;
};

const taskCard = (task) => `
  <article class="task-item" draggable="true" data-task-id="${task.id}">
    <header>
      <div>
        <p class="task-title">${escapeHTML(task.title)}</p>
        <div class="task-meta">
          <span class="priority ${task.priority}">${task.priority.toUpperCase()}</span>
          <span>${escapeHTML(task.assignee)}</span>
          <span>${formatDate(task.dueDate)}</span>
        </div>
      </div>
      <button class="btn btn-ghost" data-edit="${task.id}">Edit</button>
    </header>
    <p class="section-subtitle">${escapeHTML(task.description || 'No description provided.')}</p>
    <div class="task-actions">
      <button class="btn btn-secondary" data-toggle="${task.id}">${task.completed ? 'Reopen' : 'Complete'}</button>
      <button class="btn btn-ghost" data-delete="${task.id}">Delete</button>
    </div>
  </article>
`;

const taskModal = (task = {}) => `
  <div class="modal-panel">
    <div class="modal-head">
      <div>
        <h3 class="section-title">${task.id ? 'Edit Task' : 'Add Task'}</h3>
        <p class="section-subtitle">Create or update work items instantly.</p>
      </div>
      <button class="icon-btn" id="closeModal">x</button>
    </div>
    <form id="taskForm" class="modal-form">
      <input type="hidden" name="id" value="${task.id || ''}" />
      <label><span class="field-label">Task Title</span><input class="control" name="title" required value="${escapeHTML(task.title || '')}" /></label>
      <label><span class="field-label">Description</span><textarea class="control" name="description" rows="3">${escapeHTML(task.description || '')}</textarea></label>
      <div class="modal-grid">
        <label><span class="field-label">Assignee</span><input class="control" name="assignee" required value="${escapeHTML(task.assignee || user.name)}" /></label>
        <label><span class="field-label">Due Date</span><input class="control" type="date" name="dueDate" value="${task.dueDate || ''}" /></label>
        <label><span class="field-label">Priority</span>
          <select class="select" name="priority">
            ${['low', 'medium', 'high'].map((p) => `<option value="${p}" ${task.priority === p ? 'selected' : ''}>${p.toUpperCase()}</option>`).join('')}
          </select>
        </label>
        <label><span class="field-label">Status</span>
          <select class="select" name="status">
            ${[['todo', 'To Do'], ['inprogress', 'In Progress'], ['done', 'Done']].map(([value, label]) => `<option value="${value}" ${task.status === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <button class="btn btn-primary" type="submit">Save task</button>
    </form>
  </div>
`;

const attachTaskEvents = (scope = document) => {
  scope.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => {
    const task = getTasks().find((item) => item.id === btn.dataset.edit);
    openModal(taskModal(task));
    bindModalForm();
  }));
  scope.querySelectorAll('[data-delete]').forEach((btn) => btn.addEventListener('click', () => {
    removeTask(btn.dataset.delete);
    renderPage();
  }));
  scope.querySelectorAll('[data-toggle]').forEach((btn) => btn.addEventListener('click', () => {
    toggleCompletion(btn.dataset.toggle);
    renderPage();
  }));
};

const bindModalForm = () => {
  qs('#closeModal')?.addEventListener('click', closeModal);
  qs('#taskForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const task = {
      id: formData.get('id') || crypto.randomUUID(),
      title: String(formData.get('title')).trim(),
      description: String(formData.get('description')).trim(),
      assignee: String(formData.get('assignee')).trim(),
      dueDate: String(formData.get('dueDate')) || '',
      priority: String(formData.get('priority')),
      status: String(formData.get('status')),
      completed: String(formData.get('status')) === 'done',
      createdAt: Date.now(),
    };
    upsertTask(task);
    notify('Task saved', `${task.title} was updated successfully.`);
    closeModal();
    renderPage();
  });
};

const renderDashboard = async () => {
  const summary = dailySummary();
  const suggestions = await aiSuggestions();
  const tasks = getTasks();
  content.innerHTML = `
    <section class="hero-grid">
      <article class="card welcome-card">
        <p class="eyebrow">AI Productivity Command Center</p>
        <h1>Welcome, ${escapeHTML(user.name)}. Your team is moving with ${summary.score}% productivity this cycle.</h1>
        <p>${summary.lines.map((line) => escapeHTML(line)).join(' ')}</p>
        <div class="badge-row">
          <span class="badge"><strong>${taskStats().inProgress}</strong> active in progress</span>
          <span class="badge"><strong>${reminders().length}</strong> smart reminders</span>
          <span class="badge"><strong>${tasks.filter((task) => task.priority === 'high').length}</strong> high priority items</span>
        </div>
      </article>
      <article class="card">
        <h3 class="section-title">User Profile</h3>
          <div class="profile-mini" style="margin-top:14px;">
            <div class="avatar">${user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>${escapeHTML(user.name)}</strong>
              <p class="section-subtitle">${escapeHTML(user.title || 'Employee')} - ${escapeHTML(user.department || 'Team')}</p>
            </div>
          </div>
          <div class="summary-list" style="margin-top:16px;">
          <div class="summary-item"><strong>Email</strong><p class="section-subtitle">${escapeHTML(user.email)}</p></div>
          <div class="summary-item"><strong>Role</strong><p class="section-subtitle">${escapeHTML(user.role || 'User')}</p></div>
          <div class="summary-item"><strong>Score</strong><p class="section-subtitle">${summary.score}/100</p></div>
        </div>
      </article>
    </section>
    ${renderStats()}
    <section class="grid-two section">
      <article class="card">
        <div class="section-head">
          <div><h3 class="section-title">AI Suggestions</h3><p class="section-subtitle">Generated from task context and live data.</p></div>
          <button class="btn btn-secondary" id="refreshAi">Refresh</button>
        </div>
        <div class="summary-list" id="aiList" style="margin-top:14px;">
          ${suggestions.map((item) => `<div class="summary-item"><strong>${escapeHTML(item.title)}</strong><p class="section-subtitle">${escapeHTML(item.reason)}</p></div>`).join('')}
        </div>
      </article>
      <article class="card">
        <div class="section-head">
          <div><h3 class="section-title">Smart Reminders</h3><p class="section-subtitle">Work due soon and overdue alerts.</p></div>
          <button class="btn btn-primary" id="addTaskBtn">Add Task</button>
        </div>
        <div class="notification-list" style="margin-top:14px;">
          ${reminders().map((task) => `<div class="notification-item"><strong>${escapeHTML(task.title)}</strong><p class="section-subtitle">Due ${formatDate(task.dueDate)} - ${task.priority.toUpperCase()}</p></div>`).join('') || '<div class="empty-state">No urgent reminders right now.</div>'}
        </div>
      </article>
    </section>
    <section class="section">
      <div class="section-head">
        <div><h3 class="section-title">Active Tasks</h3><p class="section-subtitle">Quick glance at live work items.</p></div>
      </div>
      <div class="task-list">${tasks.slice(0, 4).map(taskCard).join('')}</div>
    </section>
    <section class="grid-two section">
      ${calendarPanel(tasks)}
      <article class="card">
        <h3 class="section-title">Daily Work Summary</h3>
        <div class="summary-list" style="margin-top:14px;">
          ${summary.lines.map((line) => `<div class="summary-item"><p class="section-subtitle">${line}</p></div>`).join('')}
        </div>
        <div class="task-actions" style="margin-top:14px;">
          <button class="btn btn-secondary" id="exportPdf">Export PDF</button>
          <button class="btn btn-ghost" id="openBoard">Open Kanban Board</button>
        </div>
      </article>
    </section>
  `;
  qs('#addTaskBtn')?.addEventListener('click', () => { openModal(taskModal()); bindModalForm(); });
  qs('#refreshAi')?.addEventListener('click', renderDashboard);
  qs('#openBoard')?.addEventListener('click', () => window.location.href = 'board.html');
  qs('#exportPdf')?.addEventListener('click', exportPdfReport);
  attachTaskEvents(content);
};

const renderBoard = () => {
  const categories = ['todo', 'inprogress', 'done'];
  const labels = { todo: 'To Do', inprogress: 'In Progress', done: 'Done' };
  const tasks = filteredTasks(boardState);
  content.innerHTML = `
    <section class="section">
      <div class="section-head">
        <div><h3 class="section-title">Drag and drop Kanban Board</h3><p class="section-subtitle">Move cards across workflow stages.</p></div>
        <div class="section-tools">
          <button class="btn btn-primary" id="addTaskBtn">Add Task</button>
          <select class="select" id="priorityFilter"><option value="all" ${boardState.priority === 'all' ? 'selected' : ''}>All Priorities</option><option value="high" ${boardState.priority === 'high' ? 'selected' : ''}>High</option><option value="medium" ${boardState.priority === 'medium' ? 'selected' : ''}>Medium</option><option value="low" ${boardState.priority === 'low' ? 'selected' : ''}>Low</option></select>
          <select class="select" id="statusFilter"><option value="all" ${boardState.status === 'all' ? 'selected' : ''}>All Status</option><option value="todo" ${boardState.status === 'todo' ? 'selected' : ''}>To Do</option><option value="inprogress" ${boardState.status === 'inprogress' ? 'selected' : ''}>In Progress</option><option value="done" ${boardState.status === 'done' ? 'selected' : ''}>Done</option></select>
        </div>
      </div>
      <div class="kanban">
        ${categories.map((status) => `<div class="kanban-column" data-column="${status}"><h3>${labels[status]} <span class="badge">${tasks.filter((task) => task.status === status).length}</span></h3><div class="kanban-items">${tasks.filter((task) => task.status === status).map(task => `<div class="kanban-card" draggable="true" data-task-id="${task.id}"><strong>${escapeHTML(task.title)}</strong><p class="section-subtitle">${escapeHTML(task.assignee)} - ${formatDate(task.dueDate)}</p><div class="tag-row"><span class="tag">${task.priority.toUpperCase()}</span><span class="tag">${task.completed ? 'Completed' : 'Active'}</span></div></div>`).join('') || '<div class="empty-state">Drop tasks here</div>'}</div></div>`).join('')}
      </div>
    </section>
    <section class="section">
      <div class="section-head"><div><h3 class="section-title">Task List</h3><p class="section-subtitle">Search, edit, complete, and delete work.</p></div></div>
      <div class="task-list" id="taskList">${tasks.map(taskCard).join('')}</div>
    </section>
  `;
  qs('#addTaskBtn')?.addEventListener('click', () => { openModal(taskModal()); bindModalForm(); });
  qs('#priorityFilter')?.addEventListener('change', (e) => {
    boardState.priority = e.target.value;
    renderBoard();
  });
  qs('#statusFilter')?.addEventListener('change', (e) => {
    boardState.status = e.target.value;
    renderBoard();
  });

  qs('#taskList').innerHTML = tasks.map(taskCard).join('');
  attachTaskEvents(content);
  enableDnD();
};

const enableDnD = () => {
  const cards = qsa('.kanban-card');
  const columns = qsa('.kanban-column');
  cards.forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', card.dataset.taskId);
    });
  });
  columns.forEach((column) => {
    column.addEventListener('dragover', (e) => { e.preventDefault(); column.classList.add('drag-over'); });
    column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
    column.addEventListener('drop', (e) => {
      e.preventDefault();
      column.classList.remove('drag-over');
      moveTask(e.dataTransfer.getData('text/plain'), column.dataset.column);
      renderPage();
    });
  });
};

const renderAnalytics = () => {
  renderAnalyticsView(content);
};

const renderSettings = () => {
  const settings = readJSON(getKey('settings'), {});
  content.innerHTML = `
    <section class="settings-grid">
      <article class="card">
        <h3 class="section-title">Workspace Preferences</h3>
        <div class="summary-list" style="margin-top:14px;">
          <label class="summary-item"><span class="field-label">Theme</span><select class="select" id="themeSelect"><option value="dark">Dark</option><option value="light">Light</option></select></label>
          <label class="summary-item"><span class="field-label">Notifications</span><select class="select" id="notifSelect"><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
          <label class="summary-item"><span class="field-label">Work Hours</span><input class="control" type="number" id="hoursInput" min="1" max="24" value="${settings.workHours || 8}" /></label>
        </div>
        <div class="task-actions" style="margin-top:14px;">
          <button class="btn btn-primary" id="saveSettings">Save Settings</button>
          <button class="btn btn-secondary" id="exportTasks">Export PDF</button>
        </div>
      </article>
      <article class="card">
        <h3 class="section-title">Notifications</h3>
        <div class="notification-list" style="margin-top:14px;">
          ${(readJSON(getKey('notifications'), [])).map((item) => `<div class="notification-item"><strong>${escapeHTML(item.title)}</strong><p class="section-subtitle">${escapeHTML(item.body)}</p></div>`).join('') || '<div class="empty-state">No notifications found.</div>'}
        </div>
      </article>
    </section>
  `;
  qs('#themeSelect').value = settings.theme || 'dark';
  qs('#notifSelect').value = String(settings.notifications !== false);
  qs('#saveSettings')?.addEventListener('click', () => {
    writeJSON(getKey('settings'), {
      ...settings,
      theme: qs('#themeSelect').value,
      notifications: qs('#notifSelect').value === 'true',
      workHours: Number(qs('#hoursInput').value || 8),
    });
    setTheme(qs('#themeSelect').value);
    notify('Settings saved', 'Workspace preferences updated.');
  });
  qs('#exportTasks')?.addEventListener('click', exportPdfReport);
};

const renderProfile = () => {
  const stats = taskStats();
  const summary = dailySummary();
  content.innerHTML = `
    <section class="profile-grid">
      <article class="card">
        <div class="profile-mini">
          <div class="avatar">${user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
          <div>
            <h3 class="section-title">${escapeHTML(user.name)}</h3>
            <p class="section-subtitle">${escapeHTML(user.title || 'Employee')} - ${escapeHTML(user.department || 'Team')}</p>
          </div>
        </div>
        <div class="summary-list" style="margin-top:18px;">
          <div class="summary-item"><strong>Email</strong><p class="section-subtitle">${escapeHTML(user.email)}</p></div>
          <div class="summary-item"><strong>Role</strong><p class="section-subtitle">${escapeHTML(user.role || 'User')}</p></div>
          <div class="summary-item"><strong>Task Completion</strong><p class="section-subtitle">${stats.completed}/${stats.total}</p></div>
          <div class="summary-item"><strong>Productivity Score</strong><p class="section-subtitle">${summary.score}/100</p></div>
        </div>
      </article>
      <article class="card">
        <h3 class="section-title">Daily Summary</h3>
        <div class="summary-list" style="margin-top:14px;">${summary.lines.map((line) => `<div class="summary-item"><p class="section-subtitle">${escapeHTML(line)}</p></div>`).join('')}</div>
      </article>
    </section>
  `;
};

const exportPdfReport = async () => {
  if (!window.jspdf?.jsPDF) {
    notify('PDF export unavailable', 'jsPDF is not loaded on this page.');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const tasks = getTasks();
  const stats = taskStats(tasks);
  doc.setFontSize(18);
  doc.text('AI Productivity Suite - Report', 14, 18);
  doc.setFontSize(11);
  doc.text(`Employee: ${user.name}`, 14, 30);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 38);
  doc.text(`Total Tasks: ${stats.total}`, 14, 52);
  doc.text(`Completed: ${stats.completed}`, 14, 60);
  doc.text(`Pending: ${stats.pending}`, 14, 68);
  doc.text(`Productivity Score: ${productivityScore(tasks)}`, 14, 76);
  let y = 92;
  tasks.slice(0, 18).forEach((task, index) => {
    doc.text(`${index + 1}. ${task.title} | ${task.priority.toUpperCase()} | ${formatDate(task.dueDate)}`, 14, y);
    y += 8;
  });
  doc.save('productivity-report.pdf');
  notify('PDF exported', 'Your productivity report has been downloaded.');
};

const renderPage = () => {
  if (page === 'dashboard') return renderDashboard();
  if (page === 'board') return renderBoard();
  if (page === 'analytics') return renderAnalytics();
  if (page === 'settings') return renderSettings();
  if (page === 'profile') return renderProfile();
  return renderDashboard();
};

bindCommonControls({
  onSearch: (value) => {
    if (page === 'board') {
      boardState.query = value;
      renderBoard();
    }
  },
  onNotifications: () => openModal(notificationsPanel()),
  onThemeToggle: () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    notify('Theme updated', `Switched to ${next} mode.`);
  },
});

qs('#modal-root')?.addEventListener('click', (e) => {
  if (e.target.id === 'closeModal') closeModal();
});

renderPage();
