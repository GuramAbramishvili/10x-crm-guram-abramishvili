// validation.js — shared validation helpers, used by every form.

function isValidEmail(email) {
  const at = email.indexOf('@');
  if (at < 1) return false;
  const afterAt = email.slice(at + 1);
  const dot = afterAt.indexOf('.');
  return dot > 0 && dot < afterAt.length - 1;
}

function hasLetterAndNumber(password) {
  return /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (field) field.classList.add('input-error');
  const errorEl = document.getElementById(fieldId + '-error');
  if (errorEl) errorEl.textContent = message;
}

function clearFieldError(fieldId) {
  const field = document.getElementById(fieldId);
  if (field) field.classList.remove('input-error');
  const errorEl = document.getElementById(fieldId + '-error');
  if (errorEl) errorEl.textContent = '';
}

function clearErrors(form) {
  form.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
  form.querySelectorAll('.field-error').forEach(el => el.textContent = '');
}

function attachLiveClear(fieldId) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.addEventListener('input', () => clearFieldError(fieldId));
}
