# `decision-engine/` — placeholder (future recommendations)

The future home of the recommendation / decision-support layer that embodies the
product philosophy: *software handles routine work, humans handle judgement.*

Intended responsibilities (not implemented in Phase 0):
- Turn data + events into **suggested actions** surfaced on each role's
  "what needs my attention today?" screen (e.g. "3 students crossed the
  attendance-risk threshold — send guardians a nudge?").
- Evaluate configurable rules (thresholds, policies) sourced from
  `src/configuration/` and feature flags.
- Feed the `workflow-engine` with recommended workflow triggers; a human
  approves, the workflow executes.

Intended shape:
```
decision-engine/
  DecisionEngine.js        // evaluate(context, signals) -> recommendations[]
  rules/                   // declarative rule sets (attendance, fees, academics)
  RecommendationTypes.js
```

Kept strictly separate from the deterministic `workflow-engine`: this layer
*recommends*, the workflow engine *executes*. Deterministic orchestration must
never depend on probabilistic recommendation logic.

See `ARCHITECTURE.md` → "Decision Layer" and `DECISIONS.md` (D-004).
