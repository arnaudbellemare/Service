# Service App

The `Service` TypeScript/React application has Gestion Velora branding. Its in-app guide describes service tickets, quotes, and project tracking; feature behavior has not been verified. It is a separate checkout from `~/ServiceSyndicat`. Read `README.md` and inspect the relevant source before deciding whether the two projects share implementation or which one the user means. The checkout has additional Git worktrees; check the current working tree before edits and do not merge or delete worktrees based on names.

Application code is in `src/`, tests are under `src/test/`, and Remotion material is in `remotion/`. `package.json` documents `npm run test:run`, `npm run typecheck`, and `npm run build`; run checks appropriate to the change and report results. Protect user data, credentials, and existing work; inspect configuration before starting or changing connected services.
