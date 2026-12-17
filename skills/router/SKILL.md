---
name: router
description: This skill should be used when the user asks to "route this", "which skill should handle this", "pick the right model", "what context do I need", "use Router", "route my work", or hands over an open-ended task and wants it dispatched to the right skill, context, and model. Router is the meta-skill that decides HOW a task gets done, then hands off.
version: 0.1.0
---

# Router

Router is the dispatch layer above every other skill. It does not do the work itself. It reads the task, matches it to the right **skill**, the right **context**, and the right **model tier**, then invokes that skill with the context loaded. One task in, one routed plan out.

Think of it as the front desk: it never performs the surgery, it knows which specialist to call, what chart to bring them, and how senior to make them.

## When to use

Trigger Router when:

- The user says "route this", "use Router", "what should I use for this", "pick a skill/model/context".
- A task is open-ended and maps to more than one skill, or it is unclear which skill owns it.
- The user is about to do expensive work and wants the cheapest correct path first.
- You are about to reach for a model by instinct and want a deliberate tier choice.

Do NOT use Router for a task that is already unambiguous and single-skill. If the answer is obviously one skill, just use that skill. Router adds value only when there is a real choice.

## The three outputs of a route

Every routing decision produces exactly three things, in this order:

1. **Skill** — which skill (or subagent, or direct tool) owns the work.
2. **Context** — what files, rules, skills, or data must be loaded for that skill to do the job well.
3. **Model tier** — how much reasoning and context window the job needs.

State all three before executing. Never silently route.

## Routing procedure

### 1. Parse the task

Extract: the verb (build / analyze / design / deploy / research / write / debug), the object (UI, Liquid, billing, pitch, video, data, infra), the domain (commerce, marketing, legal, personal), and any hard constraints (deadline, must-be-live, no-new-deps).

### 2. Match to a skill

Scan the routing table below top to bottom. Take the first row whose domain and verb match. If two rows match, prefer the more specific one. If nothing matches, fall through to the "Unclassified" rule at the bottom.

### 3. Load context

For the matched skill, load everything in its "Context to load" column. Context is loaded BEFORE the skill runs, not discovered mid-run. This is the whole point: a skill that has to stop and ask for context is a failed route.

### 4. Choose the model tier

Pick a tier from the model tiers table. Default to `inherit` unless the task has a specific reason to escalate or downshift. Do not over-model: a rename does not need frontier reasoning, and a migration does not run on the smallest model.

### 5. Hand off

Invoke the skill (or spawn the subagent) with the loaded context and the chosen tier. Announce the route in one line:

```
Route: <skill> · context: <what loaded> · model: <tier>
```

Then execute.

## Routing table

Match on domain + verb. First hit wins; more specific beats more general.

| # | Domain | Task looks like | Route to skill | Context to load | Model tier |
|---|--------|-----------------|----------------|-----------------|-----------|
| 1 | Commerce / Shopify theme | compose a section, page, PDP, template JSON | `liquid-page-design`, `liquid-section-design`, `theme-compose`, `library-section-deploy` | `nexus-theme-composition.mdc`, live theme inventory, `certifiedLiquidLibrary.ts` | inherit |
| 2 | Commerce / theme redesign | redesign a section/page, "make it look like our store" | `figma-section-redesign`, `shopify-live-to-figma` workflow | `shopify-live-to-figma.mdc`, `figma-section-redesign.mdc`, live theme pull | inherit |
| 3 | Commerce / Figma build | build a frame, slide, diagram, or design system in Figma | `figma-design-workflow`, `figma-library-compose`, `investor-pitch-figma` | `figma-use` skill, target fileKey, design system tokens | inherit |
| 4 | Commerce / copy | write product UI copy, marketing, pitch, email, outreach | `nexus-copywriting`, `nexus-outreach`, `nexus-pitch` | `nexus-copy-no-em-dash.mdc`, `NEXUS_PRODUCT_CANON.md`, `NEXUS_BUSINESS_INTELLIGENCE.md` | inherit |
| 5 | Commerce / strategy | CRO diagnosis, opportunity strategy, competitive intel, storefront research | `cro-diagnosis`, `nexus-opportunity-strategy`, `competitive-intel`, `storefront-research` | store analytics, competitor set, brand breakdown | inherit |
| 6 | Commerce / delivery | turn a scoped project into deliverables (Liquid + preview, PDF, images) | `nexus-agent-delivery`, `agent-queue-deliverables`, `design-deliverable-qa` | project build packet, deliverable rules (no Figma/Google Docs output) | inherit |
| 7 | Commerce / deploy & ops | deploy, env change, migration, prod debug, Stripe object, Railway/Vercel op | `deploy` skill | `deployment.mdc`, `agent-ops-ownership.mdc`, target env vars | inherit |
| 8 | Commerce / launch audit | pre-launch scan, production readiness | `preflight` | `preflight.yml`, repo root, prod URLs | inherit |
| 9 | Commerce / data & billing | query Postgres, Stripe snapshot, credits, entitlements | direct DB/Stripe tools | `workspaceEntitlements.ts`, `creditPricing.ts`, `DATABASE_PUBLIC_URL` | inherit |
| 10 | Marketing / social & ads | meta ads, postiz social, social creative | `meta-ad-creative`, `postiz-social` | brand kit, campaign brief, `marketing/README.md` | inherit |
| 11 | Video / editing | cut, caption, reel, beat-sync, ffmpeg, capcut | `reel-editor`, `capcut`, `ffmpeg`, `beat-sync-video-editing`, `media-use` | source media, brand style, target platform specs | inherit |
| 12 | SEO / content | keyword research, audit, on-page, local SEO | `seo-audit`, `keyword-research`, `keyword-clustering`, `local-seo`, `seo-coach` | target site, sitemap, competitor SERPs | inherit |
| 13 | Personal / finance | Mercury transactions, spend analysis, receipts | `mercury-analyst` subagent | Mercury account scope, date range | inherit |
| 14 | Personal / planning | tasks, projects, docs in Plane/Linear/Notion | the relevant MCP namespace tools | workspace/project id, the issue or doc | inherit |
| 15 | Any / CI failure | a specific failing PR check | `ci-investigator` subagent | PR number, failing job logs | inherit |
| 16 | Any / review | review local diff for bugs or security | `review-bugbot` / `review-security` skills, or the matching subagent | branch changes / uncommitted changes | inherit |
| 17 | Any / parallel attempts | best-of-N experiments, isolated tries | `best-of-n-runner` subagent | task prompt, isolation constraint | inherit |

## Model tiers

Router chooses a tier, not a hard-coded model. Map the tier to whatever the current environment offers. When the environment exposes a fixed slug list, prefer the latest version of the chosen family; never invent a slug that is not offered.

| Tier | Use when | Reasoning | Context window | Cost posture |
|------|----------|-----------|----------------|--------------|
| `inherit` | Default. Most routed work. | Follow the session | Follow the session | Neutral |
| `fast` | Renames, small edits, formatting, single-file changes, lookups | Low | Small | Cheapest correct |
| `big-context` | Long files, whole-repo analysis, many docs at once, migration review | Medium | Large | Moderate |
| `reasoning` | Architecture, tricky debugging, multi-constraint planning, billing logic, security | High | Large | Higher, justified |

Escalation rule: start at `inherit` or `fast`. Escalate to `reasoning` only when the task is genuinely hard or high-stakes. Downshift to `fast` only for mechanical, verifiable changes.

Context-pressure rule: if the live session context is already high (check the usage meter when available), prefer a `big-context` model and trim loaded context to what the skill actually needs. Do not stack every rule file "just in case".

## Unclassified

If no row matches:

1. Do not guess a niche skill. Fall back to the general-purpose subagent with `inherit`.
2. Load the minimum context: the task text plus any rule file whose name contains a keyword from the task.
3. Say the route is unclassified and ask whether to add a row to this table so future runs route it deterministically.

## Feeding the loop

Router is layer one of three. Layers two and three feed it:

- **Usage-tracking plugin** writes per-task API/token/context usage into the shared store. Router can read it to make the context-pressure call above with real numbers instead of guessing.
- **Dashboard** visualizes spend and context pressure. It is the human view of the same store Router reads.

Until those exist, Router estimates tier from the task alone. When they exist, Router reads them first. This is the intended evolution, not a gap.

## Anti-patterns

- Routing a one-skill task through Router. Just use the skill.
- Loading every rule "for safety". Load only the matched row's context.
- Silently picking a model. Always state skill, context, and tier.
- Reaching for `reasoning` on mechanical work. It is slower and costlier for no gain.
- Inventing a skill or model that is not in the environment. If the ideal owner does not exist, route to the general-purpose subagent and flag it.
