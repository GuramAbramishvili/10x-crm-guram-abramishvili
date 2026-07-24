// dashboard.js — P3 Dashboard.

document.addEventListener('DOMContentLoaded', async function () {
  requireAuth();
  applyTheme();
  renderNav('dashboard');

  const user = getCurrentUser();
  if (!user) return;

  document.getElementById('welcome-name').textContent = user.fullName.split(' ')[0];
  updateClock();
  setInterval(updateClock, 1000);

  const clients = await loadClientsForDashboard();
  renderStats(clients);
});

function updateClock() {
  const now = new Date();
  const dateEl = document.getElementById('current-date');
  const timeEl = document.getElementById('current-time');
  if (dateEl) dateEl.textContent = now.toLocaleDateString();
  if (timeEl) timeEl.textContent = now.toLocaleTimeString();
}

async function loadClientsForDashboard() {
  const cached = getClients();
  if (cached) return cached;
  try {
    const clients = await fetchInitialClients();
    saveClients(clients);
    return clients;
  } catch (err) {
    return [];
  }
}

function renderStats(clients) {
  document.getElementById('stat-total').textContent = clients.length;

  const active = clients.filter(c => c.status !== 'Won' && c.status !== 'Lost').length;
  document.getElementById('stat-active').textContent = active;

  const wonRevenue = clients
    .filter(c => c.status === 'Won')
    .reduce((sum, c) => sum + c.dealValue, 0);
  document.getElementById('stat-revenue').textContent = '$' + wonRevenue.toLocaleString();

  const newThisWeek = clients.filter(c => (Date.now() - new Date(c.createdAt)) / 86400000 <= 7).length;
  document.getElementById('stat-new').textContent = newThisWeek;

  renderPipeline(clients);
  renderRecent(clients);
}

function renderPipeline(clients) {
  const statuses = ['Lead', 'Contacted', 'Won', 'Lost'];
  const total = clients.length || 1;
  const counts = statuses.map(s => clients.filter(c => c.status === s).length);

  const bar = document.getElementById('pipeline-bar');
  bar.innerHTML = statuses.map((s, i) => {
    const pct = (counts[i] / total * 100).toFixed(2);
    if (counts[i] === 0) return '';
    return `<div class="pipeline-segment status-bg-${s.toLowerCase()}" style="width:${pct}%" title="${s}: ${counts[i]}"></div>`;
  }).join('');

  const legend = document.getElementById('pipeline-legend');
  legend.innerHTML = statuses.map((s, i) =>
    `<span class="legend-item"><span class="dot status-bg-${s.toLowerCase()}"></span>${s}: ${counts[i]}</span>`
  ).join('');

}

// Bonus: mini donut chart drawn on <canvas>, showing the same pipeline proportions as the bar above
function renderRecent(clients) {
  const recent = [...clients]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const container = document.getElementById('recent-clients');
  if (recent.length === 0) {
    container.innerHTML = '<p class="empty-state">No clients found.</p>';
    return;
  }

  container.innerHTML = recent.map(c => `
    <div class="recent-item">
      <div class="recent-info">
        <strong>${escapeHtml(c.name)}</strong>
        <span class="recent-company">${escapeHtml(c.company)}</span>
      </div>
      <span class="badge status-bg-${c.status.toLowerCase()}">${c.status}</span>
      <span class="recent-date">${new Date(c.createdAt).toLocaleDateString()}</span>
    </div>
  `).join('');
}
