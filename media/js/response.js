// response.js — displays the response from the extension host

const responseSection     = document.getElementById('response-section');
const responsePlaceholder = document.getElementById('response-placeholder');
const statusIndicator     = document.getElementById('status-indicator');
const statusBadge        = document.getElementById('status-badge');
const responseTime       = document.getElementById('response-time');
const responseSize       = document.getElementById('response-size');
const responseBody       = document.getElementById('response-body');
const responseLineNums   = document.getElementById('response-line-numbers');
const responseFormat     = document.getElementById('response-format');
const responseCopyBtn    = document.getElementById('response-copy-btn');
const responseDownloadBtn = document.getElementById('response-download-btn');

let lastRawBody = '';
let lastPrettyBody = '';

// ── Syntax highlighting ─────────────────────────────────────
function highlightJson(text) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped.replace(
    /("(?:\\.|[^"\\])*")(\s*:)|("(?:\\.|[^"\\])*")|(true|false|null)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (_, key, colon, str, kw, num) => {
      if (key) return `<span class="json-key">${key}</span>${colon}`;
      if (str) return `<span class="json-string">${str}</span>`;
      if (kw)  return `<span class="json-keyword">${kw}</span>`;
      if (num) return `<span class="json-number">${num}</span>`;
      return _;
    }
  );
}

// ── Line numbers ────────────────────────────────────────────
function renderLineNumbers(text) {
  const count = text.split('\n').length;
  responseLineNums.innerHTML = Array.from({ length: count }, (_, i) => i + 1).join('\n');
}

// ── Render body ─────────────────────────────────────────────
function renderBody(text, highlight) {
  if (highlight) {
    responseBody.innerHTML = highlightJson(text);
  } else {
    responseBody.textContent = text;
  }
  renderLineNumbers(text);
}

// ── Show a response ────────────────────────────────────────
function showResponse(data) {
  const isOk = data.status >= 200 && data.status < 300;

  statusIndicator.className = isOk ? 'ok' : 'err';
  statusBadge.textContent   = `${data.status} ${data.statusText}`;
  statusBadge.className     = isOk ? 'ok' : 'err';
  responseTime.textContent  = `${data.durationMs}ms`;

  const bytes = new TextEncoder().encode(data.body).length;
  responseSize.textContent = bytes < 1024
    ? `${bytes} B`
    : `${(bytes / 1024).toFixed(1)} KB`;

  lastRawBody = data.body;
  try {
    lastPrettyBody = JSON.stringify(JSON.parse(data.body), null, 2);
    responseFormat.value = 'pretty';
    renderBody(lastPrettyBody, true);
  } catch {
    lastPrettyBody = '';
    responseFormat.value = 'raw';
    renderBody(lastRawBody, false);
  }

  responsePlaceholder.classList.add('hidden');
  document.getElementById('response-toolbar').classList.remove('hidden');
  document.getElementById('response-body-wrap').classList.remove('hidden');

  resetSendButton();
}

// ── Format toggle ───────────────────────────────────────────
responseFormat.addEventListener('change', () => {
  if (responseFormat.value === 'pretty' && lastPrettyBody) {
    renderBody(lastPrettyBody, true);
  } else {
    renderBody(lastRawBody, false);
  }
});

// ── Copy ────────────────────────────────────────────────────
responseCopyBtn.addEventListener('click', () => {
  const text = responseFormat.value === 'pretty' && lastPrettyBody ? lastPrettyBody : lastRawBody;
  if (text) navigator.clipboard.writeText(text);
});

// ── Download ────────────────────────────────────────────────
responseDownloadBtn.addEventListener('click', () => {
  if (!lastRawBody) return;
  const text = responseFormat.value === 'pretty' && lastPrettyBody ? lastPrettyBody : lastRawBody;
  const blob = new Blob([text], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'response.json';
  a.click();
  URL.revokeObjectURL(url);
});
