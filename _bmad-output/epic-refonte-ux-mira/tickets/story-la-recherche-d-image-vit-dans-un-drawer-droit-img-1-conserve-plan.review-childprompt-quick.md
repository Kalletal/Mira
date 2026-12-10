# Revue quick — itération 0 — plan story « drawer recherche d'image » (épique refonte UX, ticket 7)

> Invite autonome pour une session relectrice séparée (idéalement un autre LLM), conformément
> au repli « aucun sous-agent disponible » de bmad-build step-04. Diff de la story : drawer droit
> flottant 320 px + overlay < 1280 px, attributs [data-image-drawer], section S7 des tests manuels ;
> logique IMG-1 et moteur canvas inchangés par conception.

---

Read `/home/gilles/Documents/ProjetsIA/Miro/_bmad-output/epic-refonte-ux-mira/tickets/story-la-recherche-d-image-vit-dans-un-drawer-droit-img-1-conserve-plan.md` — the plan holding the acceptance criteria and intent — and the files its frontmatter `context:` lists. Read the agent instruction files (`AGENTS.md`, `CLAUDE.md`, or equivalents) at the repository root and in the directories the diff touches; those are the rules. Then read the unified diff at `/home/gilles/.lmstudio/scratchpads/ss/story7-diff.diff` (staged for this run from baseline `6021b4f252ac8a8346bcb7a2137aeae279a8d2fb`; regenerate with `git diff 6021b4f -- app/` from the repo root if it is missing — untracked `_bmad-output/epic-cadre/walkthrough-*` files in that range are unrelated E02 artefacts, out of scope) — it is the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.