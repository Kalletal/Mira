# Revue quick — itération 1 (post-corrections triage) — plan story-multi-selection-canvas

> Invite autonome pour une session relectrice séparée (idéalement un autre LLM), conformément
> au repli « aucun sous-agent disponible » de bmad-build step-04. À lancer après l'itération 1 :
> les correctifs consignés du triage quick initial sont appliqués (ADV-1, ADV-2, ADV-4/EDGE-1,
> VG-1, VG-2) et la matrice gelée a été renégociée par le demandeur (Q1a persistance partielle
> assumée, Q2 marquee = devient la sélection, Q3 outil armé consommé en priorité).

---

Read `/home/gilles/Documents/ProjetsIA/Miro/_bmad-output/backlog/story-multi-selection-canvas-plan.md` — the plan holding the acceptance criteria and intent (incl. the `## Review Triage Log` of iteration 0: findings already verdicted and routed; do not re-litigate rows whose code still reads as logged) — and the files its frontmatter `context:` lists. Read the agent instruction files (`AGENTS.md`, `CLAUDE.md`, or equivalents) at the repository root and in the directories the diff touches; those are the rules. Then read the unified diff at `/tmp/mira-story-multisel-iteration1.diff` (staged for this iteration; regenerate with `git diff feb26f0` + untracked `app/web/src/selection.ts`, `app/web/tests/selection.test.ts` if it is missing) — it is the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.