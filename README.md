# Router

Router routes your work to the right **skill**, the right **context**, and the right **model**, then reports your OpenRouter API usage with real numbers.

Two skills ship in this plugin:

| Skill | What it does |
|-------|--------------|
| `router` | Meta-skill: parse a task, match it to a skill, load the right context, choose a model tier, then hand off. One task in, one routed plan out. |
| `router-usage` | Query OpenRouter's key + credits endpoints and report percent used, so spend and context-pressure questions get real numbers. |

## Why Router exists

Most agent work fails the same way: the right tool exists, but the agent picks the wrong skill, loads no context, or reaches for an expensive model on a mechanical task. Router is a dispatch layer that makes the choice deliberate and stated before executing:

```
Route: <skill> · context: <what loaded> · model: <tier>
```

## Requirements

- Node.js 18+ (for `router-usage`)
- An OpenRouter API key in the environment: `OPENROUTER_API_KEY`

Get a key at https://openrouter.ai/settings/keys. The key is read from the environment only; it is never stored, logged, or printed by this plugin.

## Install

Clone this repo, then copy the repo root to `~/.cursor/plugins/local/router`, restart Cursor or run **Developer: Reload Window**. Verify under **Customize** that the `router` and `router-usage` skills appear.

Or install from the Cursor Marketplace once listed: search for **Router**.

## Usage

Ask the agent:

- "Route this: redesign our PDP hero to match our store" → it states the skill, context, and model tier, then executes.
- "What is my OpenRouter usage?" → it runs `router-usage` and reports percent used.

## Configuration

`router-usage` reads `OPENROUTER_API_KEY` from the environment. No other configuration is required. The `router` skill's routing table lives in `skills/router/SKILL.md` and is plain markdown you can edit.

## Privacy

This plugin collects no data. It reads your OpenRouter key from the environment, calls OpenRouter's public API on your behalf, and prints results to your terminal. Nothing is stored, transmitted elsewhere, or used for training.

- Privacy policy: [PRIVACY.md](./PRIVACY.md)
- Terms: [TERMS.md](./TERMS.md)

## License

MIT — see [LICENSE](./LICENSE).
