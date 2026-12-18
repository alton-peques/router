---
name: router-usage
description: This skill should be used when the user asks "what is my OpenRouter usage", "how much credit did I spend", "check my API usage", "am I near my limit", "OpenRouter spend", or wants to know their OpenRouter key usage or credit balance before routing work to a model.
version: 0.1.0
---

# Router Usage

Reports the user's OpenRouter API usage so routing decisions and spend questions are answered with real numbers instead of guesses.

## What it does

Reads the OpenRouter API key from the environment (`OPENROUTER_API_KEY`) and queries:

- `GET https://openrouter.ai/api/v1/key` — key info: usage, limit, status
- `GET https://openrouter.ai/api/v1/credits` — credit balance: total purchased, total used

## How to run it

Run the bundled script. It prints one JSON line per endpoint result, or a human-readable summary:

```bash
node "${CURSOR_PLUGIN_ROOT}/scripts/usage.mjs"
```

If `CURSOR_PLUGIN_ROOT` is not set, the script also lives at `scripts/usage.mjs` relative to this skill's parent folder.

Flags:

- `--json` — emit raw JSON from both endpoints (for programmatic use)
- `--summary` — human-readable percent-used line (default)

## Interpreting the result

- If the key has a spend **limit**, report `usage / limit` as percent used.
- Otherwise report **credits**: `total_usage / total_credits` as percent consumed, with remaining credits.
- If both endpoints fail, say the key is missing or invalid and point the user at https://openrouter.ai/settings/keys.
- Never print the raw API key. Mask it as `sk-or-...****` if the user asks to see it.

## When Router uses this

The `router` skill consults this skill when it needs the context-pressure rule: if live usage shows the session or key is near a limit, prefer a big-context model and trim loaded context. Run `router-usage` before escalating a model tier on expensive or long tasks.
