// clients.js — P4 Clients: loading, render, add (POST).

let allClients = [];
let editingClientId = null;

document.addEventListener('DOMContentLoaded', async function () {
  requireAuth();
  applyTheme();
  renderNav('clients');
  bindAddClientModal();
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

  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', e => { e.stopPropagation(); handleDelete(e); });
  });
}

async function handleDelete(e) {
  const id = Number(e.target.dataset.id);
  const confirmed = confirm('Delete this client? This cannot be undone.');
  if (!confirmed) return;

  try {
    await fetch(`https://dummyjson.com/users/${id}`, { method: 'DELETE' });
  } catch (err) {
    // DummyJSON may 404 for locally added clients — localStorage is source of truth
  }

  allClients = allClients.filter(c => c.id !== id);
  saveClients(allClients);
  renderClients(allClients);
  showToast('Client deleted', 'success');
}

function initialsOf(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}

function openClientModal(client) {
  const modal = document.getElementById('add-client-modal');
  const form = document.getElementById('add-client-form');
  const title = document.getElementById('add-client-title');
  const submitBtn = document.getElementById('add-client-submit');
  clearErrors(form);
  editingClientId = null;
  title.textContent = 'Add Client';
  submitBtn.textContent = 'Add Client';
  form.reset();
  modal.classList.add('open');
}

function bindAddClientModal() {
  const openBtn = document.getElementById('add-client-btn');
  const modal = document.getElementById('add-client-modal');
  const closeBtn = document.getElementById('add-client-close');
  const form = document.getElementById('add-client-form');

  ['new-name', 'new-email', 'new-phone', 'new-dealvalue'].forEach(attachLiveClear);
  openBtn.addEventListener('click', () => openClientModal(null));
  closeBtn.addEventListener('click', () => { modal.classList.remove('open'); form.reset(); });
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
    if (name.length < 3) {
      showFieldError('new-name', 'Name must be at least 3 characters');
      hasError = true;
    }
    if (!isValidEmail(email)) {
      showFieldError('new-email', 'Please enter a valid email address');
      hasError = true;
    } else if (allClients.some(c => c.email.toLowerCase() === email)) {
      showFieldError('new-email', 'A client with this email already exists');
      hasError = true;
    }
    const dealValue = Number(dealValueRaw);
    if (!dealValueRaw || isNaN(dealValue) || dealValue <= 0) {
      showFieldError('new-dealvalue', 'Deal value must be a positive number');
      hasError = true;
    }
    if (hasError) return;

    let newId = Date.now();
    try {
      const res = await fetch('https://dummyjson.com/users/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: name.split(' ')[0],
          lastName: name.split(' ').slice(1).join(' ')
        })
      });
      const data = await res.json();
      if (data && data.id) newId = data.id;
    } catch (err) { /* local fallback */ }

    allClients.unshift({
      id: newId, name, email, phone, company, image: '', status, dealValue,
      notes: [], createdAt: new Date().toISOString()
    });
    saveClients(allClients);
    renderClients(allClients);
    modal.classList.remove('open');
    form.reset();
    showToast('Client added ✓', 'success');
  });
}
