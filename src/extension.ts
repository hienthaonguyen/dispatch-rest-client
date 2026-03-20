import * as vscode from 'vscode';
import * as path   from 'path';
import * as fs     from 'fs';
import * as crypto from 'crypto';

let currentPanel: vscode.WebviewPanel | undefined;

export function activate(context: vscode.ExtensionContext) {
  const mediaPath = path.join(context.extensionPath, 'media');

  context.subscriptions.push(
    vscode.commands.registerCommand('dispatch-rest-client.open', () => {
      if (currentPanel) {
        currentPanel.reveal();
        return;
      }

      currentPanel = vscode.window.createWebviewPanel(
        'dispatchRestClient',
        'Dispatch',
        vscode.ViewColumn.One,
        {
          enableScripts:       true,
          localResourceRoots:  [vscode.Uri.file(mediaPath)],
          retainContextWhenHidden: true,
        }
      );

      currentPanel.webview.html = getWebviewContent(currentPanel.webview, mediaPath);
      currentPanel.onDidDispose(() => {
        currentPanel = undefined;
      }, null, context.subscriptions);

      currentPanel.webview.onDidReceiveMessage(async msg => {
        if (msg.command === 'sendRequest') {
          const { method, url, headers, body } = msg.payload;
          const start = Date.now();

          try {
            const fetchHeaders: Record<string, string> = {};
            for (const h of headers) {
              if (h.key) { fetchHeaders[h.key] = h.value; }
            }

            const res = await fetch(url, {
              method,
              headers: fetchHeaders,
              body:    ['GET', 'HEAD'].includes(method) ? undefined : body || undefined,
            });

            const durationMs = Date.now() - start;
            const text       = await res.text();

            currentPanel?.webview.postMessage({
              command: 'response',
              data:    { status: res.status, body: text, durationMs },
            });
          } catch (err: any) {
            currentPanel?.webview.postMessage({
              command: 'response',
              data:    { status: 0, body: err.message, durationMs: Date.now() - start },
            });
          }
        }

        if (msg.command === 'clearHistory') {
          context.globalState.update('requestHistory', []);
          currentPanel?.webview.postMessage({ command: 'loadHistory', items: [] });
        }
      }, undefined, context.subscriptions);

      const history = context.globalState.get<any[]>('requestHistory', []);
      currentPanel.webview.postMessage({ command: 'loadHistory', items: history });
    })
  );
}

function getWebviewContent(webview: vscode.Webview, mediaPath: string): string {
  // Convert each file path into a vscode-resource:// URI that the webview can load.
  // Without this conversion the browser inside the webview would block the files.
  const stylesUri      = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'css', 'styles.css')));
  const fontAwesomeUri = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'vendor', 'fontawesome', 'css', 'all.min.css')));
  const composeUri = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'js',  'compose.js')));
  const historyUri = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'js',  'history.js')));
  const responseUri = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'js', 'response.js')));

  // cspSource is the allowed origin for the Content-Security-Policy header.
  // It looks like: "vscode-resource://file/..." and is provided by VS Code.
  const cspSource = webview.cspSource;

  const nonce = crypto.randomBytes(16).toString('base64');
  const mainUri = webview.asWebviewUri(vscode.Uri.file(path.join(mediaPath, 'js', 'main.js')));

  console.log('=== DISPATCH DEBUG ===');
  console.log('stylesUri:', stylesUri.toString());
  // Read the HTML template and replace each {{placeholder}} with the real URI
  let html = fs.readFileSync(path.join(mediaPath, 'webview.html'), 'utf8');
  console.log('before replace:', html.includes('{{stylesUri}}'));
  console.log('after replace:', html.includes('{{stylesUri}}'));

  // Resolve {{include:path}} placeholders by inlining the referenced component file
  html = html.replace(/\{\{include:([^}]+)\}\}/g, (_, relPath) => {
    const filePath = path.join(mediaPath, relPath.trim());
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  });

  html = html.replace(/\{\{nonce\}\}/g,       nonce);
  html = html.replace(/\{\{mainUri\}\}/g,     mainUri.toString());
  html = html.replace(/\{\{stylesUri\}\}/g,   stylesUri.toString());
  html = html.replace(/\{\{composeUri\}\}/g,  composeUri.toString());
  html = html.replace(/\{\{historyUri\}\}/g,  historyUri.toString());
  html = html.replace(/\{\{responseUri\}\}/g, responseUri.toString());
  html = html.replace(/\{\{fontAwesomeUri\}\}/g, fontAwesomeUri.toString());
  html = html.replace(/\{\{cspSource\}\}/g,   cspSource);
  return html;
}

export function deactivate() {}
