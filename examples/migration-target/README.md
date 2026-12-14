# Migration target fixture

This directory contains source fixtures for Q-Shift's analyzer. They are not a
deployed service. Run `npm run agent -- scan --root examples/migration-target
--out .qshift/example.json` from the main project; do not install this fixture.
The dependency declaration is inventory test data, not an installable dependency.

The isolated `src/signer.mjs` adapter matches the bounded automated recipe.
`src/session.ts` needs protocol/consumer review. `tests/fixture.ts` is
classified separately as non-runtime evidence. The scanner does not infer
deployment status merely from these example labels.
