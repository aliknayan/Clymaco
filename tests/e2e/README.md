# End to end checks

These drive a real browser against a running server, so they are not part of
`pnpm test`. They need a built app, a database and Chromium.

```bash
pnpm build
pnpm start &
pnpm test:e2e
```

`check-flow.mjs` walks the public diagnostic from the first screen to the stored
response: it answers every question the engine produces, proves the per country
stages repeat once per country selected, and asserts the submission lands on a
result page with a real id. Screenshots are written to the directory passed as
the first argument, or the current one.

Phase 12 replaces this with the full chain: diagnostic, determination, products,
shipments, period close, data pack.
