@AGENTS.md

## Claude Code specifics

RTK hook and usage come from the global setup (`rtk init -g` adds `@RTK.md` to
`~/.claude/CLAUDE.md`). If `rtk init --show` reports the hook missing, run
`rtk init -g` before working in this repo.

Plugins enabled for this project in `.claude/settings.json`: ponytail, caveman,
frontend-design, pstack.

- `ponytail`: run `/ponytail-review` on the diff before every pull request.
- `frontend-design`: use for new screens and visual polish; follow the tokens and
  rules in `docs/ARCHITECTURE.md` (design system) and `docs/PRODUCT.md`.
- `pstack` ([cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack), by Lauren
  Tan): the engineering playbooks and principles for this repository. Start a version with
  `/pstack:poteto-mode` (Feature playbook: shape the data, build in small checked steps,
  verify on the real app). Fresh clone:
  `claude plugin marketplace add cursor/plugins && claude plugin install pstack@cursor-plugins`.
- `verify-habits` (`.claude/skills/`): drives the built app. Use it before every pull request.
