const KEYS = {
  users: 'aipm_users',
  session: 'aipm_session',
  tasks: 'aipm_tasks',
  settings: 'aipm_settings',
  notifications: 'aipm_notifications',
};

export const readJSON = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

export const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));
export const getKey = (name) => KEYS[name];

export const seedSettings = () => {
  if (!localStorage.getItem(KEYS.settings)) {
    writeJSON(KEYS.settings, {
      theme: 'dark',
      notifications: true,
      calendarStart: new Date().toISOString().slice(0, 10),
      workHours: 8,
    });
  }
};

export const seedDemoUser = () => {
  const users = readJSON(KEYS.users, []);
  if (!users.some((u) => u.email === 'demo@company.com')) {
    users.push({
      id: 'demo-user',
      name: 'Demo Employee',
      email: 'demo@company.com',
      password: 'Demo@123',
      department: 'Product Operations',
      title: 'Operations Lead',
      role: 'Admin',
    });
    writeJSON(KEYS.users, users);
  }
};

export const seedTasks = () => {
  if (!localStorage.getItem(KEYS.tasks)) {
    const today = new Date();
    const addDays = (days) => {
      const next = new Date(today);
      next.setDate(today.getDate() + days);
      return next.toISOString().slice(0, 10);
    };

    writeJSON(KEYS.tasks, [
      { id: crypto.randomUUID(), title: 'Finalize release plan', description: 'Sync milestones with engineering and QA.', status: 'todo', priority: 'high', dueDate: addDays(1), assignee: 'Alex Johnson', completed: false, createdAt: Date.now() - 86400000 },
      { id: crypto.randomUUID(), title: 'Review sprint analytics', description: 'Inspect weekly throughput and blockers.', status: 'inprogress', priority: 'medium', dueDate: addDays(3), assignee: 'Priya Sharma', completed: false, createdAt: Date.now() - 43200000 },
      { id: crypto.randomUUID(), title: 'Prepare leadership summary', description: 'Generate executive summary for Monday review.', status: 'done', priority: 'low', dueDate: addDays(-1), assignee: 'Megan Fox', completed: true, createdAt: Date.now() - 172800000 },
    ]);
  }
};

export const seedNotifications = () => {
  if (!localStorage.getItem(KEYS.notifications)) {
    writeJSON(KEYS.notifications, [
      { id: crypto.randomUUID(), title: 'Daily summary ready', body: 'Your productivity report has been updated.', createdAt: Date.now() - 1800000, read: false },
      { id: crypto.randomUUID(), title: 'Task due tomorrow', body: 'Finalize release plan is due in less than 24 hours.', createdAt: Date.now() - 5400000, read: false },
    ]);
  }
};

export const initStorage = () => {
  seedSettings();
  seedDemoUser();
  seedTasks();
  seedNotifications();
};

