import { getTasks, taskStats, productivityScore } from './tasks.js';
import { escapeHTML, formatDate } from './ui.js';

export const analyticsData = () => {
  const tasks = getTasks();
  const stats = taskStats(tasks);
  const byStatus = {
    todo: tasks.filter((t) => t.status === 'todo').length,
    inprogress: tasks.filter((t) => t.status === 'inprogress').length,
    done: tasks.filter((t) => t.status === 'done' || t.completed).length,
  };

  const weekly = Array.from({ length: 7 }, (_, index) => 40 + ((index * 7 + stats.completed * 3 - stats.overdue * 4) % 28));
  const team = ['Engineering', 'Design', 'Operations', 'QA'];
  const teamPerformance = team.map((_, index) => 55 + ((stats.completed * 7 + index * 11 - stats.overdue * 3) % 34));

  return { tasks, stats, byStatus, weekly, teamPerformance, score: productivityScore(tasks) };
};

export const renderAnalyticsView = (root) => {
  const data = analyticsData();
  root.innerHTML = `
    <div class="analytics-grid">
      <section class="card chart-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Weekly productivity</h3>
            <p class="section-subtitle">Seven-day trend of work output.</p>
          </div>
        </div>
        <canvas id="weeklyChart"></canvas>
      </section>
      <section class="card chart-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Task breakdown</h3>
            <p class="section-subtitle">Completed versus pending workload.</p>
          </div>
        </div>
        <canvas id="statusChart"></canvas>
      </section>
      <section class="card chart-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Team performance</h3>
            <p class="section-subtitle">Visualization by department.</p>
          </div>
        </div>
        <canvas id="teamChart"></canvas>
      </section>
      <section class="card">
        <h3 class="section-title">Performance snapshot</h3>
        <div class="summary-list" style="margin-top:14px;">
          <div class="summary-item"><strong>Productivity score</strong><p class="section-subtitle">${data.score}/100</p></div>
          <div class="summary-item"><strong>Completed tasks</strong><p class="section-subtitle">${data.stats.completed} items delivered</p></div>
          <div class="summary-item"><strong>Upcoming work</strong><p class="section-subtitle">${data.tasks.filter((t) => !t.completed).length} active tasks in progress</p></div>
          <div class="summary-item"><strong>Next milestone</strong><p class="section-subtitle">${escapeHTML(data.tasks.find((t) => !t.completed)?.title || 'All caught up')}${data.tasks.find((t) => !t.completed)?.dueDate ? ` by ${formatDate(data.tasks.find((t) => !t.completed).dueDate)}` : ''}</p></div>
        </div>
      </section>
    </div>
  `;

  new Chart(document.getElementById('weeklyChart'), {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Productivity',
        data: data.weekly,
        borderColor: '#5eead4',
        backgroundColor: 'rgba(94, 234, 212, 0.16)',
        tension: 0.36,
        fill: true,
      }],
    },
    options: { responsive: true, plugins: { legend: { labels: { color: getComputedStyle(document.body).color } } }, scales: { x: { ticks: { color: getComputedStyle(document.body).color } }, y: { ticks: { color: getComputedStyle(document.body).color } } } },
  });

  new Chart(document.getElementById('statusChart'), {
    type: 'doughnut',
    data: {
      labels: ['Todo', 'In Progress', 'Done'],
      datasets: [{
        data: [data.byStatus.todo, data.byStatus.inprogress, data.byStatus.done],
        backgroundColor: ['#7c8cff', '#fbbf24', '#34d399'],
        borderWidth: 0,
      }],
    },
    options: { responsive: true, plugins: { legend: { labels: { color: getComputedStyle(document.body).color } } } },
  });

  new Chart(document.getElementById('teamChart'), {
    type: 'bar',
    data: {
      labels: ['Engineering', 'Design', 'Operations', 'QA'],
      datasets: [{
        label: 'Performance',
        data: data.teamPerformance,
        backgroundColor: ['#5eead4', '#7c8cff', '#fbbf24', '#34d399'],
      }],
    },
    options: { responsive: true, plugins: { legend: { labels: { color: getComputedStyle(document.body).color } } }, scales: { x: { ticks: { color: getComputedStyle(document.body).color } }, y: { ticks: { color: getComputedStyle(document.body).color } } } },
  });
};
