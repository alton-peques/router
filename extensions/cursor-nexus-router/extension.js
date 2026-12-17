const vscode = require('vscode');
const https = require('https');

const KEYBOARD_SECRET_KEY = 'nexusRouter.openrouterKey';
const DASHBOARD_URL = 'https://openrouter.ai/settings/keys';

let statusItem;
let pollTimer;
let extContext;

function activate(context) {
  extContext = context;
  statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 1000);
  statusItem.command = 'nexusRouter.openKeyDashboard';
  context.subscriptions.push(statusItem);

  registerCommands(context);

  refreshNow(context);
  schedulePolling(context);

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('nexusRouter.pollIntervalSeconds')) {
        schedulePolling(context);
      }
    })
  );
}

function registerCommands(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('nexusRouter.setApiKey', async () => {
      const key = await vscode.window.showInputBox({
        prompt: 'Paste your OpenRouter API key (sk-or-...)',
        password: true,
        ignoreFocusOut: true,
        placeHolder: 'sk-or-v1-...'
      });
      if (!key) return;
      await context.secrets.store(KEYBOARD_SECRET_KEY, key.trim());
      vscode.window.showInformationMessage('Nexus Router: API key saved. Refreshing usage...');
      refreshNow();
    }),
    vscode.commands.registerCommand('nexusRouter.refresh', () => refreshNow()),
    vscode.commands.registerCommand('nexusRouter.openKeyDashboard', () =>
      vscode.env.openExternal(vscode.Uri.parse(DASHBOARD_URL))
    )
  );
}

function schedulePolling(context) {
  if (pollTimer) clearInterval(pollTimer);
  const seconds = vscode.workspace
    .getConfiguration('nexusRouter')
    .get('pollIntervalSeconds', 300);
  const ms = Math.max(30, seconds) * 1000;
  pollTimer = setInterval(() => refreshNow(context), ms);
}

async function getApiKey(context) {
  const ctx = context || extContext;
  try {
    if (ctx && ctx.secrets) {
      const stored = await ctx.secrets.get(KEYBOARD_SECRET_KEY);
      if (stored) return stored;
    }
  } catch (e) {
    // Secrets service unavailable; fall through to env.
  }
  const env = process.env.OPENROUTER_API_KEY;
  return env && env.trim() ? env.trim() : null;
}

// https GET returning parsed JSON or throwing with the HTTP status
function getJson(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            const msg =
              (parsed && parsed.error && parsed.error.message) ||
              `HTTP ${res.statusCode}`;
            reject(new Error(msg));
          }
        } catch (e) {
          reject(new Error(`Bad JSON from OpenRouter (HTTP ${res.statusCode})`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('Request timed out'));
    });
    req.end();
  });
}

function fmtMoney(n) {
  const v = Number(n) || 0;
  return v >= 10 ? `$${v.toFixed(0)}` : `$${v.toFixed(2)}`;
}

function fmtTokens(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return `${v}`;
}

async function refreshNow(context) {
  if (!statusItem) return;

  let key;
  try {
    key = await getApiKey(context);
  } catch (e) {
    statusItem.text = '$(error) Nexus Router: key error';
    statusItem.tooltip = String(e && e.message ? e.message : e);
    statusItem.show();
    return;
  }
  if (!key) {
    statusItem.text = '$(key) Nexus Router: set API key';
    statusItem.tooltip = 'Click to open OpenRouter keys, or run "Nexus Router: Set OpenRouter API key"';
    statusItem.show();
    return;
  }

  statusItem.text = '$(sync~spin) Nexus Router';
  statusItem.show();

  try {
    const headers = { Authorization: `Bearer ${key}` };
    // Fetch both endpoints in parallel; each is independently useful.
    const [keyInfo, credits] = await Promise.all([
      getJson('https://openrouter.ai/api/v1/key', headers).catch(() => null),
      getJson('https://openrouter.ai/api/v1/credits', headers).catch(() => null)
    ]);

    if (!keyInfo && !credits) {
      statusItem.text = '$(error) Nexus Router: fetch failed';
      statusItem.tooltip = 'Both /api/v1/key and /api/v1/credits failed. Check the API key.';
      return;
    }

    const showTokens = vscode.workspace
      .getConfiguration('nexusRouter')
      .get('showTokens', true);

    // Preferred: key spend limit if one exists.
    const limit = Number(keyInfo && keyInfo.data && keyInfo.data.limit);
    const usage = Number(keyInfo && keyInfo.data && keyInfo.data.usage);
    const hasLimit = Number.isFinite(limit) && limit > 0;

    if (hasLimit) {
      const pct = Math.min(100, Math.round((usage / limit) * 100));
      statusItem.text = `$(pie-chart) Nexus Router: ${pct}% used`;
      statusItem.tooltip = showTokens
        ? `Key usage ${fmtMoney(usage)} of ${fmtMoney(limit)} limit`
        : `OpenRouter key usage vs limit`;
      statusItem.show();
      return;
    }

    // Fallback: credits consumed out of total purchased.
    const totalCredits = credits
      ? Number(credits.data && credits.data.total_credits)
      : NaN;
    const totalUsage = credits
      ? Number(credits.data && credits.data.total_usage)
      : NaN;
    if (Number.isFinite(totalCredits) && totalCredits > 0) {
      const pct = Math.min(100, Math.round((totalUsage / totalCredits) * 100));
      const remaining = Math.max(0, totalCredits - totalUsage);
      statusItem.text = `$(pie-chart) Nexus Router: ${pct}% used`;
      statusItem.tooltip = showTokens
        ? `${fmtTokens(totalUsage)} credits used of ${fmtTokens(totalCredits)} (${fmtTokens(remaining)} left)`
        : 'OpenRouter credits consumed';
      statusItem.show();
      return;
    }

    // Nothing quantifiable: show raw spend if available.
    if (keyInfo && keyInfo.data && Number.isFinite(usage)) {
      statusItem.text = `$(pie-chart) Nexus Router: ${fmtMoney(usage)} spent`;
      statusItem.tooltip = 'No spend limit on this key. Showing total spend.';
      statusItem.show();
      return;
    }

    statusItem.text = '$(info) Nexus Router: connected';
    statusItem.tooltip = 'Key is valid but no usage/credit data available yet.';
  } catch (err) {
    statusItem.text = '$(error) Nexus Router: error';
    statusItem.tooltip = String(err && err.message ? err.message : err);
  }
}

function deactivate() {
  if (pollTimer) clearInterval(pollTimer);
}

module.exports = { activate, deactivate };
