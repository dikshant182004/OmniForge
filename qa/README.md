# Running OmniForge QA locally

The QA suite runs against a local Vite preview; a public deployment is not required.

## Windows (PowerShell) / macOS / Linux

From the repository root:

```powershell
npm ci
npm run qa:install
npm run build
npm run qa:self-test
npm run qa
npm run qa:shell
```

- `npm run qa:self-test` runs a small smoke-test sample.
- `npm run qa` runs every tool registered in `qa/registry.ts` and writes `qa/results.json`.
- `npm run qa:shell` runs the UI/navigation/theme regression checks and writes `qa/shell-results.json`.
- `npm run lint` runs TypeScript type-checking.

The runner uses the Chromium browser installed by Playwright and starts Vite through the current Node executable, avoiding Linux-only browser and shell paths.

## Useful targeted runs

```powershell
npx tsx qa/run.ts --studio=pdf
npx tsx qa/run.ts --only=merge-pdf,csv-to-json
npx tsx qa/run.ts --range=0:25
```

Use studio names and tool slugs exactly as they appear in `qa/registry.ts`.

## Sharing results for review

After a full run, share:

- `qa/results.json`
- `qa/shell-results.json` (if shell regression was run)
- Any relevant screenshots from `qa/failures/`

Do not put API keys or other secrets in the report or commit them to Git. A test marked BROKEN means the harness could not complete the workflow; it is not automatically proof that the tool's core logic is defective. Review the error and screenshot before classifying the root cause.
