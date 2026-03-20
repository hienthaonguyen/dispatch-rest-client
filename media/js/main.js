const vscode = acquireVsCodeApi();

// Listen for messages coming back FROM the extension host
window.addEventListener('message', event => {
  const msg = event.data;

  if (msg.command === 'response') {
    showResponse(msg.data);
  }

  if (msg.command === 'loadHistory') {
    renderHistory(msg.items);
  }
});