// clients.js — P4 Clients: loading, search, filter, sort, add, delete.

let allClients = [];
let searchTerm = '';
let statusFilter = 'All';
let sortOption = 'newest';
let editingClientId = null;

document.addEventListener('DOMContentLoaded', async function () {
  requireAuth();
  applyTheme();
  renderNav('clients');
  bindToolbar();
  bindAddClientModal();
  await initClients();
});

async function initClients() {
  const listEl = document.getElementById('clients-list');
  const cached = getClients();
  if (cached) {
    allClients = cached;
    renderClients(getVisibleClients());
    return;
  }
  listEl.innerHTML = '<p class="loading-text">Loading clients...</p>';
  try {
    allClients = await fetchInitialClients();
    saveClients(allClients);
    renderClients(getVisibleClients());
  } catch (err) {
    listEl.innerHTML = `
      <p class="error-text">Could not load clients. Check your connection and try again.</p>
      <button id="retry-btn" class="btn-primary" type="button">Retry</button>`;
    document.getElementById('retry-btn').addEventListener('click', initClients);
  }
}

function getVisibleClients() {
  let result = allClients.slice();
  if (statusFilter !== 'All') {
    result = result.filter(c => c.status === statusFilter);
  }
  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    result = result.filter(c =>
      c.name.toLowerCase().includes(term) || c.company.toLowerCase().includes(term)
    );
  }
  if (sortOption === 'newest') {
    result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (sortOption === 'name') {
    result.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortOption === 'value') {
    result.sort((a, b) => b.dealValue - a.dealValue);
  }
  return result;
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
    </div>`;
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
      renderClients(getVisibleClients());
    });
  });
  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', e => { e.stopPropagation(); handleDelete(e); });
  });
}

async function handleDelete(e) {
  const id = Number(e.target.dataset.id);
  if (!confirm('Delete this client? This cannot be undone.')) return;
  try {
    await fetch(`https://dummyjson.com/users/${id}`, { method: 'DELETE' });
  } catch (err) {}
  allClients = allClients.filter(c => c.id !== id);
  saveClients(allClients);
  renderClients(getVisibleClients());
  showToast('Client deleted', 'success');
}

function bindToolbar() {
  document.getElementById('search-input').addEventListener('input', function (e) {
    searchTerm = e.target.value;
    renderClients(getVisibleClients());
  });
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', function () {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      statusFilter = chip.dataset.status;
      renderClients(getVisibleClients());
    });
  });
  document.getElementById('sort-select').addEventListener('change', function (e) {
    sortOption = e.target.value;
    renderClients(getVisibleClients());
  });
}

function initialsOf(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}

function openClientModal(client) {
  const modal = document.getElementById('add-client-modal');
  const form = document.getElementById('add-client-form');
  clearErrors(form);
  editingClientId = null;
  document.getElementById('add-client-title').textContent = 'Add Client';
  document.getElementById('add-client-submit').textContent = 'Add Client';
  form.reset();
  modal.classList.add('open');
}

function bindAddClientModal() {
  const modal = document.getElementById('add-client-modal');
  const form = document.getElementById('add-client-form');
  ['new-name', 'new-email', 'new-phone', 'new-dealvalue'].forEach(attachLiveClear);
  document.getElementById('add-client-btn').addEventListener('click', () => openClientModal(null));
  document.getElementById('add-client-close').addEventListener('click', () => {
    modal.classList.remove('open'); form.reset();
  });
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors(form);
    const name = document.getElementById('new-name').value.trim();
    const email = document.getElementById('new-email').value.trim().toLowerCase();
    const phone = document.getElementById('new-phone').value.trim();
    const company = document.getElementById('new-company').value.trim();
    const dealValueRaw = document.getElementById('new-dealvalue').value;
    const status = document.getElementById('new-status').value;
    let hasError = false;
    if (name.length < 3) { showFieldError('new-name', 'Name must be at least 3 characters'); hasError = true; }
    if (!isValidEmail(email)) { showFieldError('new-email', 'Please enter a valid email address'); hasError = true; }
    else if (allClients.some(c => c.email.toLowerCase() === email)) {
      showFieldError('new-email', 'A client with this email already exists'); hasError = true;
    }
    const dealValue = Number(dealValueRaw);
    if (!dealValueRaw || isNaN(dealValue) || dealValue <= 0) {
      showFieldError('new-dealvalue', 'Deal value must be a positive number'); hasError = true;
    }
    if (hasError) return;

    let newId = Date.now();
    try {
      const res = await fetch('https://dummyjson.com/users/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: name.split(' ')[0], lastName: name.split(' ').slice(1).join(' ') })
      });
      const data = await res.json();
      if (data && data.id) newId = data.id;
    } catch (err) {}

    allClients.unshift({
      id: newId, name, email, phone, company, image: '', status, dealValue,
      notes: [], createdAt: new Date().toISOString()
    });
    saveClients(allClients);
    renderClients(getVisibleClients());
    modal.classList.remove('open');
    form.reset();
    showToast('Client added ✓', 'success');
  });
}
