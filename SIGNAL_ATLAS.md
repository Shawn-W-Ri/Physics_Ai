# Signal Atlas · 时序信号处理

The new Chinese-first academic learning platform is published from `docs/`.
It covers 34 representative models/mechanisms in 9 families and 5 task groups,
with 32 distinct primary/authoritative references, diagrams and adjustable local demonstrations.

The demos are small educational computations, not pretrained models or reproductions
of published benchmark results. Each entry explains its simplification and paper provenance.

## Maintenance

`docs/index.html`, `app.js`, `engine.js`, `style.css`, `catalog.json` and `favicon.svg`
are directly readable static website sources; `.nojekyll` enables direct Pages hosting.
The repository-root `source-code.zip` additionally contains editable model catalogs,
the Node build/preview scripts and 17 numerical/HTTP validation tests.

Extract the source archive to a separate working folder with Node.js 22 or newer:

```sh
node scripts/build.mjs
node --test
node scripts/serve.mjs
```

Preview at http://127.0.0.1:4173 . Copy the generated `dist/` contents to this
repository's `docs/` directory for the next release. No package installation is required.

## Hosting and preservation

- GitHub Pages: branch `main`, folder `/docs`, same repository URL and enforced HTTPS.
- Vercel: retain the existing project connection, publish `docs/` with framework Other
  and no install/build step. The existing Research Compass rewrite and cache headers remain.
- Original history is retained. The pre-migration branch
  `backup-before-signal-atlas-20261208` points to `0d98a68e831f109d85214eb12e026a3cff30a599`
  and preserves the 104 commits present before migration.
- Original Jekyll content, configuration and daily data-update workflow remain in the
  repository for recovery; they are outside the new public website's publishing directory.

## Recovery

Use a normal revert commit to undo this migration; do not force-push or erase history.
Restore Pages to `main` / `/(root)` and revert `vercel.json` to the backup version
when restoring the original Jekyll site. The backup branch remains available for comparison.

Build, offline bundle and 17 tests passed before upload. Browser and deployment
verification are performed separately after hosting completes.
