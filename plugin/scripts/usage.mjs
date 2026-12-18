#!/usr/bin/env node
// Router Usage — query OpenRouter key + credits endpoints, print usage summary.
// Env: OPENROUTER_API_KEY (required). Flags: --json | --summary (default).

const KEY_ENDPOINT = 'https://openrouter.ai/api/v1/key';
const CREDITS_ENDPOINT = 'https://openrouter.ai/api/v1/credits';

function getKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || !key.trim()) {
    console.error('OPENROUTER_API_KEY is not set. Add your OpenRouter key to the environment.');
    process.exit(2);
  }
  return key.trim();
}

async function getJson(url, key) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || `HTTP ${res.status}`;
    throw new Error(`${url} failed: ${msg}`);
  }
  return body;
}

function fmtMoney(n) {
  const v = Number(n) || 0;
  return v >= 10 ? `$${v.toFixed(0)}` : `$${v.toFixed(2)}`;
}

function fmtCredits(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return `${v}`;
}

function summarize(keyInfo, credits) {
  const limit = Number(keyInfo?.data?.limit);
  const usage = Number(keyInfo?.data?.usage);
  const hasLimit = Number.isFinite(limit) && limit > 0;

  if (hasLimit) {
    const pct = Math.min(100, Math.round((usage / limit) * 100));
    return `OpenRouter key: ${pct}% used (${fmtMoney(usage)} of ${fmtMoney(limit)} limit)`;
  }

  const totalCredits = Number(credits?.data?.total_credits);
  const totalUsage = Number(credits?.data?.total_usage);
  if (Number.isFinite(totalCredits) && totalCredits > 0) {
    const pct = Math.min(100, Math.round((totalUsage / totalCredits) * 100));
    const remaining = Math.max(0, totalCredits - totalUsage);
    return `OpenRouter credits: ${pct}% consumed (${fmtCredits(totalUsage)} of ${fmtCredits(totalCredits)}, ${fmtCredits(remaining)} left)`;
  }

  if (Number.isFinite(usage)) {
    return `OpenRouter: ${fmtMoney(usage)} spent (no limit set on this key)`;
  }

  return 'OpenRouter: connected, but no usage or credit data available yet.';
}

async function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const key = getKey();

  const [keyInfo, credits] = await Promise.all([
    getJson(KEY_ENDPOINT, key).catch((e) => ({ error: e.message })),
    getJson(CREDITS_ENDPOINT, key).catch((e) => ({ error: e.message }))
  ]);

  if (asJson) {
    console.log(JSON.stringify({ key: keyInfo, credits }, null, 2));
    return;
  }

  const keyFailed = keyInfo.error && !keyInfo.data;
  const creditsFailed = credits.error && !credits.data;
  if (keyFailed && creditsFailed) {
    console.error(`Both endpoints failed. Key error: ${keyInfo.error}`);
    process.exit(1);
  }

  console.log(summarize(keyInfo, credits));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
