@AGENTS.md

## Claude Code specifics

RTK hook and usage come from the global setup (`rtk init -g` adds `@RTK.md` to
`~/.claude/CLAUDE.md`). If `rtk init --show` reports the hook missing, run
`rtk init -g` before working in this repo.

Plugins enabled for this project in `.claude/settings.json`: ponytail, caveman,
frontend-design.

- `ponytail`: run `/ponytail-review` on the diff before every pull request.
- `frontend-design`: use for new screens and visual polish; follow the tokens and
  rules in `docs/ARCHITECTURE.md` (design system) and `docs/PRODUCT.md`.
