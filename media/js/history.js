// history.js — handles the left sidebar (render list, click to reload, clear)
//
// Data flows in from the extension host as an array of request objects.
// When the user clicks an item, we call populateForm() from compose.js.

const historyList  = document.getElementById('history-list');
const clearBtn     = document.getElementById('clear-history-btn');

// ── Render the history list ────────────────────────────────
// Called whenever the extension host sends an updated history array
function renderHistory(items) {
  historyList.innerHTML = ''; // clear current list before re-rendering

  if (items.length === 0) {
    historyList.innerHTML = '<p style="padding:12px;font-size:11px;color:var(--vscode-descriptionForeground)">No history yet.</p>';
    return;
  }

  // Build one DOM element per history item, newest first
  [...items].reverse().forEach(item => {
    const el = document.createElement('div');
    el.className = 'history-item';

    // Status colour: green for 2xx, red for everything else
    const statusClass = (item.status >= 200 && item.status < 300)
      ? 'history-status-ok'
      : 'history-status-err';

    el.innerHTML = `
      <span class="history-method">${item.method}</span>
      <span class="history-url">${item.url}</span>
      <span class="history-meta ${statusClass}">${item.status} · ${item.durationMs}ms</span>
    `;

    // Clicking the item re-populates the compose form
    // populateForm() lives in compose.js — both files share the same page scope
    el.addEventListener('click', () => populateForm(item));

    historyList.appendChild(el);
  });
}

// ── Clear history ──────────────────────────────────────────
clearBtn.addEventListener('click', () => {
  vscode.postMessage({ command: 'clearHistory' });
});
