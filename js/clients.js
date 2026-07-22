// clients.js — P4 Clients: loading from API and localStorage.

let allClients = [];

document.addEventListener('DOMContentLoaded', async function () {
  requireAuth();
  applyTheme();
  renderNav('clients');
  await initClients();
});

async function initClients() {
  const listEl = document.getElementById('clients-list');
  const cached = getClients();

  if (cached) {
    allClients = cached;
    renderClients(allClients);
    return;
  }

  listEl.innerHTML = '<p class="loading-text">Loading clients...</p>';
  try {
    allClients = await fetchInitialClients();
    saveClients(allClients);
    renderClients(allClients);
  } catch (err) {
    listEl.innerHTML = `
      <p class="error-text">Could not load clients. Check your connection and try again.</p>
      <button id="retry-btn" class="btn-primary" type="button">Retry</button>
    `;
    document.getElementById('retry-btn').addEventListener('click', initClients);
  }
}

function renderClients(list) {
  const container = document.getElementById('clients-list');
  if (list.length === 0) {
    container.innerHTML = '<p class="empty-state">No clients found.</p>';
    return;
  }
  container.innerHTML = list.map(c => `
    <div class="client-card" data-id="${c.id}">
      <div class="client-avatar">${initialsOf(c.name)}</div>
      <div class="client-info">
        <strong class="client-name">${escapeHtml(c.name)}</strong>
        <span class="client-meta">${escapeHtml(c.company)} &middot; ${escapeHtml(c.email)}</span>
      </div>
      <span class="client-value">$${c.dealValue.toLocaleString()}</span>
    </div>
  `).join('');
}

function initialsOf(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}
