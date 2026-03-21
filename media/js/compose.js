// compose.js — handles the request form (method, url, headers, body, send)
//
// The `vscode` object is created in webview.html before this file loads.
// It's how we send messages to the extension host (Node.js side).

const methodSelect    = document.getElementById('method-select');
const urlInput        = document.getElementById('url-input');
const bodyTextarea    = document.getElementById('body-textarea');
const headersList     = document.getElementById('headers-list');
const addHeaderBtn    = document.getElementById('add-header-btn');
const paramsList      = document.getElementById('params-list');
const addParamBtn     = document.getElementById('add-param-btn');
const paramsPreviewEl  = document.getElementById('params-preview-url');
const paramsPreviewBar = document.getElementById('params-preview-bar');
const authType        = document.getElementById('auth-type');
const authBearer      = document.getElementById('auth-bearer');
const authBasic       = document.getElementById('auth-basic');
const sendBtn         = document.getElementById('send-btn');
const layoutToggleBtn = document.getElementById('layout-toggle-btn');
const contentArea     = document.getElementById('content-area');

// ── Layout toggle ────────────────────────────────────────────
let userStacked = false;
layoutToggleBtn.classList.add('active');

layoutToggleBtn.addEventListener('click', () => {
  userStacked = !userStacked;
  contentArea.classList.toggle('stacked', userStacked);
  layoutToggleBtn.classList.toggle('active', !userStacked);
});

new ResizeObserver(([entry]) => {
  const isNarrow = entry.contentRect.width < window.screen.width / 2;
  document.body.classList.toggle('narrow', isNarrow);
  contentArea.classList.toggle('stacked', isNarrow || userStacked);
}).observe(document.body);

// ── Tab switching ───────────────────────────────────────────
const tabBtns   = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    if (target === 'body' && ['GET', 'HEAD'].includes(methodSelect.value)) return;

    tabBtns.forEach(b => b.classList.remove('active'));
    tabPanels.forEach(p => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${target}`).classList.remove('hidden');
  });
});

// ── Body tab availability ───────────────────────────────────
function updateBodyTab() {
  const noBody = ['GET', 'HEAD'].includes(methodSelect.value);
  const bodyTabBtn = document.querySelector('.tab-btn[data-tab="body"]');
  bodyTabBtn.style.opacity = noBody ? '0.4' : '';
  bodyTabBtn.style.cursor  = noBody ? 'not-allowed' : '';
  if (noBody && !document.getElementById('tab-body').classList.contains('hidden')) {
    document.querySelector('.tab-btn[data-tab="params"]').click();
  }
}

methodSelect.addEventListener('change', updateBodyTab);
updateBodyTab();

// ── Auth type toggle ────────────────────────────────────────
authType.addEventListener('change', () => {
  authBearer.classList.add('hidden');
  authBasic.classList.add('hidden');
  if (authType.value === 'bearer') authBearer.classList.remove('hidden');
  if (authType.value === 'basic')  authBasic.classList.remove('hidden');
});

// ── Preview URL ─────────────────────────────────────────────
function buildPreviewUrl() {
  const base   = urlInput.value.trim();
  const params = collectParams();

  if (!base) {
    paramsPreviewEl.textContent = '';
    paramsPreviewBar.style.display = 'none';
    return;
  }
  paramsPreviewBar.style.display = 'flex';

  if (!params.length) {
    paramsPreviewEl.textContent = base;
    return;
  }

  const qs = new URLSearchParams(params.map(p => [p.key, p.value])).toString();
  const sep = base.includes('?') ? '&' : '?';

  paramsPreviewEl.innerHTML =
    `${escHtml(base)}<span class="qs">${escHtml(sep + qs)}</span>`;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

urlInput.addEventListener('input', buildPreviewUrl);

// ── Param rows ──────────────────────────────────────────────
function addParamRow(key = '', value = '', desc = '', enabled = true) {
  const row = paramsList.insertRow();
  row.className = 'param-row' + (enabled ? '' : ' disabled');

  // Checkbox cell
  const checkCell = row.insertCell();
  checkCell.className = 'param-check-cell';
  const checkbox = document.createElement('input');
  checkbox.type    = 'checkbox';
  checkbox.checked = enabled;
  checkbox.addEventListener('change', () => {
    row.classList.toggle('disabled', !checkbox.checked);
    buildPreviewUrl();
  });
  checkCell.appendChild(checkbox);

  const keyInput = document.createElement('input');
  keyInput.type        = 'text';
  keyInput.className   = 'param-key';
  keyInput.placeholder = 'Key';
  keyInput.value       = key;
  keyInput.addEventListener('input', buildPreviewUrl);
  row.insertCell().appendChild(keyInput);

  const valInput = document.createElement('input');
  valInput.type        = 'text';
  valInput.className   = 'param-value';
  valInput.placeholder = 'Value';
  valInput.value       = value;
  valInput.addEventListener('input', buildPreviewUrl);
  row.insertCell().appendChild(valInput);

  const descInput = document.createElement('input');
  descInput.type        = 'text';
  descInput.className   = 'param-desc';
  descInput.placeholder = 'Description';
  descInput.value       = desc;
  row.insertCell().appendChild(descInput);

  const removeBtn = document.createElement('button');
  removeBtn.className   = 'btn-ghost';
  removeBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
  removeBtn.addEventListener('click', () => {
    row.remove();
    buildPreviewUrl();
  });
  row.insertCell().appendChild(removeBtn);

  buildPreviewUrl();
}

addParamBtn.addEventListener('click', () => addParamRow());

// Default empty row
addParamRow();

// ── Collect enabled params ──────────────────────────────────
function collectParams() {
  return [...paramsList.querySelectorAll('.param-row')].flatMap(row => {
    const cb  = row.querySelector('input[type="checkbox"]');
    const key = row.querySelector('.param-key').value.trim();
    const val = row.querySelector('.param-value').value.trim();
    if (!key || !cb.checked) { return []; }
    return [{ key, value: val }];
  });
}

// ── Header rows ─────────────────────────────────────────────
function addHeaderRow(key = '', value = '') {
  const row = document.createElement('div');
  row.className = 'header-row';

  const keyInput = document.createElement('input');
  keyInput.type        = 'text';
  keyInput.className   = 'header-key';
  keyInput.placeholder = 'Key';
  keyInput.value       = key;

  const valInput = document.createElement('input');
  valInput.type        = 'text';
  valInput.className   = 'header-value';
  valInput.placeholder = 'Value';
  valInput.value       = value;

  const removeBtn = document.createElement('button');
  removeBtn.className   = 'btn-ghost';
  removeBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
  removeBtn.addEventListener('click', () => row.remove());

  row.appendChild(keyInput);
  row.appendChild(valInput);
  row.appendChild(removeBtn);
  headersList.appendChild(row);
}

addHeaderBtn.addEventListener('click', () => addHeaderRow());

// ── Collect header rows ─────────────────────────────────────
function collectHeaders() {
  return [...headersList.querySelectorAll('.header-row')].map(row => ({
    key:   row.querySelector('.header-key').value.trim(),
    value: row.querySelector('.header-value').value.trim(),
  })).filter(h => h.key);
}

// ── Populate form from a history item ──────────────────────
function populateForm(request) {
  methodSelect.value = request.method;
  urlInput.value     = request.url;
  bodyTextarea.value = request.body || '';

  headersList.innerHTML = '';
  (request.headers || []).forEach(h => addHeaderRow(h.key, h.value));

  document.getElementById('params-list').innerHTML = '';
  (request.params || []).forEach(p => addParamRow(p.key, p.value, p.desc, p.enabled !== false));

  authType.value = request.auth?.type || 'none';
  authType.dispatchEvent(new Event('change'));
  if (request.auth?.token)    document.getElementById('auth-token').value    = request.auth.token;
  if (request.auth?.username) document.getElementById('auth-username').value = request.auth.username;
  if (request.auth?.password) document.getElementById('auth-password').value = request.auth.password;

  updateBodyTab();
  buildPreviewUrl();
}

// ── Send button ────────────────────────────────────────────
sendBtn.addEventListener('click', () => {
  const method = methodSelect.value;
  let   url    = urlInput.value.trim();

  if (!url) { urlInput.focus(); return; }

  const params = collectParams();
  if (params.length) {
    const qs = new URLSearchParams(params.map(p => [p.key, p.value])).toString();
    url += (url.includes('?') ? '&' : '?') + qs;
  }

  const headers = collectHeaders();

  if (authType.value === 'bearer') {
    const token = document.getElementById('auth-token').value.trim();
    if (token) headers.push({ key: 'Authorization', value: `Bearer ${token}` });
  } else if (authType.value === 'basic') {
    const user = document.getElementById('auth-username').value;
    const pass = document.getElementById('auth-password').value;
    headers.push({ key: 'Authorization', value: `Basic ${btoa(`${user}:${pass}`)}` });
  }

  const body = bodyTextarea.value.trim();

  sendBtn.disabled    = true;
  sendBtn.textContent = 'Sending…';

  vscode.postMessage({ command: 'sendRequest', payload: { method, url, headers, body } });
});

// ── Re-enable send button after response arrives ───────────
function resetSendButton() {
  sendBtn.disabled    = false;
  sendBtn.textContent = 'Send';
}
