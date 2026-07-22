// clients.js — P4 Clients: loading, render with status badges.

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

function cardHtml(c) {
  return `
    <div class="client-card" data-id="${c.id}">
      <div class="client-avatar">${c.image
        ? `<img src="${c.image}" alt="${escapeHtml(c.name)}" onerror="this.parentElement.textContent='${initialsOf(c.name)}'">`
        : initialsOf(c.name)}</div>
      <div class="client-info">
        <strong class="client-name">${escapeHtml(c.name)}</strong>
        <span class="client-meta">${escapeHtml(c.company)} &middot; ${escapeHtml(c.email)}</span>
      </div>
      <span class="client-value">$${c.dealValue.toLocaleString()}</span>
      <select class="status-select status-bg-${c.status.toLowerCase()}" data-id="${c.id}">
        ${['Lead', 'Contacted', 'Won', 'Lost'].map(s =>
          `<option value="${s}" ${s === c.status ? 'selected' : ''}>${s}</option>`
        ).join('')}
      </select>
      <button class="btn-outline edit-btn" data-id="${c.id}" type="button">Edit</button>
      <button class="btn-danger delete-btn" data-id="${c.id}" type="button">Delete</button>
    </div>
  `;
}

function renderClients(list) {
  const container = document.getElementById('clients-list');
  if (list.length === 0) {
    container.innerHTML = '<p class="empty-state">No clients found.</p>';
    return;
  }
  container.innerHTML = list.map(cardHtml).join('');
  bindCardEvents(container);
}

function bindCardEvents(container) {
  container.querySelectorAll('.status-select').forEach(sel => {
    sel.addEventListener('click', e => e.stopPropagation());
    sel.addEventListener('change', function (e) {
      const id = Number(e.target.dataset.id);
      const client = allClients.find(c => c.id === id);
      if (!client) return;
      client.status = e.target.value;
      saveClients(allClients);
      renderClients(allClients);
    });
  });
}

function initialsOf(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}
