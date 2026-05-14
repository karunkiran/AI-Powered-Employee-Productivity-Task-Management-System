import { readJSON, writeJSON, getKey } from './storage.js';
import { notify, formatDate } from './ui.js';

const normalize = (task) => ({
  completed: false,
  description: '',
  assignee: 'Unassigned',
  priority: 'medium',
  status: 'todo',
  ...task,
});

export const getTasks = () => readJSON(getKey('tasks'), []).map(normalize);
export const saveTasks = (tasks) => writeJSON(getKey('tasks'), tasks);

export const upsertTask = (task) => {
  const tasks = getTasks();
  const index = tasks.findIndex((item) => item.id === task.id);
  const next = normalize({
    ...task,
    completed: task.status === 'done' ? true : !!task.completed,
  });
  if (index >= 0) tasks[index] = next;
  else tasks.unshift(next);
  saveTasks(tasks);
  return next;
};

export const removeTask = (id) => {
  saveTasks(getTasks().filter((task) => task.id !== id));
  notify('Task deleted', 'The selected task was removed from the board.');
};

export const toggleCompletion = (id) => {
  const tasks = getTasks();
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  task.completed = !task.completed;
  task.status = task.completed ? 'done' : 'todo';
  saveTasks(tasks);
  notify('Task updated', `${task.title} was marked as ${task.completed ? 'completed' : 'active'}.`);
};

export const moveTask = (id, status) => {
  const tasks = getTasks();
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  task.status = status;
  task.completed = status === 'done';
  saveTasks(tasks);
};

export const taskStats = (tasks = getTasks()) => {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed || t.status === 'done').length;
  const pending = total - completed;
  const overdue = tasks.filter((t) => !t.completed && t.dueDate && new Date(t.dueDate) < new Date()).length;
  const inProgress = tasks.filter((t) => t.status === 'inprogress').length;
  return { total, completed, pending, overdue, inProgress };
};

export const productivityScore = (tasks = getTasks()) => {
  const stats = taskStats(tasks);
  const completionRate = stats.total ? stats.completed / stats.total : 0;
  const overduePenalty = stats.overdue * 4;
  const progressBonus = stats.inProgress * 2;
  return Math.max(42, Math.min(99, Math.round(50 + completionRate * 40 + progressBonus - overduePenalty)));
};

export const filteredTasks = ({ query = '', status = 'all', priority = 'all', assignee = 'all' } = {}) => {
  const q = query.trim().toLowerCase();
  return getTasks().filter((task) => {
    const matchesQuery = !q || [task.title, task.description, task.assignee].join(' ').toLowerCase().includes(q);
    const matchesStatus = status === 'all' || task.status === status;
    const matchesPriority = priority === 'all' || task.priority === priority;
    const matchesAssignee = assignee === 'all' || task.assignee === assignee;
    return matchesQuery && matchesStatus && matchesPriority && matchesAssignee;
  });
};

export const aiSuggestions = async () => {
  const tasks = getTasks();
  try {
    const response = await fetch('https://jsonplaceholder.typicode.com/todos?_limit=5');
    const todos = await response.json();
    return todos.map((todo, index) => ({
      title: todo.title.replace(/^\w/, (match) => match.toUpperCase()),
      reason: `AI suggests this because ${index % 2 === 0 ? 'it is a high-impact quick win' : 'it aligns with the current sprint rhythm'}.`,
      status: index < 2 ? 'todo' : 'inprogress',
    })).slice(0, 4);
  } catch {
    const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && !t.completed);
    return [
      { title: 'Resolve overdue items first', reason: overdue.length ? `${overdue.length} tasks need attention today.` : 'No overdue tasks. Maintain your delivery cadence.', status: 'todo' },
      { title: 'Batch similar work blocks', reason: 'Grouping tasks by category can raise focus and throughput.', status: 'inprogress' },
      { title: 'Close out at least one completed item', reason: 'Small wins improve morale and score consistency.', status: 'done' },
    ];
  }
};

export const dailySummary = (tasks = getTasks()) => {
  const stats = taskStats(tasks);
  const score = productivityScore(tasks);
  const nextDue = [...tasks].filter((t) => !t.completed && t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
  return {
    score,
    lines: [
      `You completed ${stats.completed} of ${stats.total} tasks.`,
      stats.overdue ? `${stats.overdue} task${stats.overdue > 1 ? 's are' : ' is'} overdue and should be reviewed.` : 'No overdue items detected.',
      nextDue ? `Next due item: ${nextDue.title} on ${formatDate(nextDue.dueDate)}.` : 'No upcoming due dates on the board.',
    ],
  };
};

export const reminders = (tasks = getTasks()) => {
  const now = new Date();
  const limit = new Date(now);
  limit.setDate(now.getDate() + 2);
  return tasks.filter((task) => task.dueDate && !task.completed && new Date(task.dueDate) <= limit).slice(0, 5);
};

