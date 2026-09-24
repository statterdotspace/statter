# docs

API documentation for Statter, built with [Fumadocs](https://fumadocs.dev)
(Next.js, static export). The API reference is generated from the OpenAPI
specification that `apps/api` produces — it is not written by hand.

## How it works

```
apps/api  ──nest build──▶ dist ──generate:openapi──▶ apps/api/openapi.json
                                                            │
apps/docs ──openapi:mdx──▶ copies the spec + fumadocs-openapi generates
            MDX pages under content/docs/api/**  ──next build──▶ out/
```

- `apps/api` exposes a Swagger UI at `/docs` at runtime and can emit the spec to
  a file offline (Nest preview mode — no DB/Redis needed):
  `yarn workspace api generate:openapi` → `apps/api/openapi.json`.
- `apps/docs` turns that spec into MDX with `fumadocs-openapi`
  (`scripts/generate-openapi-docs.mts`, one page per operation, grouped by tag)
  and renders it with an interactive playground.

Turbo wires the chain: `docs#build`/`docs#dev` depend on `openapi:mdx`, which
depends on `api#generate:openapi`. So a plain build just works:

```bash
# from the monorepo root
yarn turbo run build --filter=docs      # generate spec + pages, then build
yarn start:docs                         # dev server on http://localhost:4001
```

The generated `openapi.json` and `content/docs/api/**` are git-ignored (they are
build outputs). Prose lives in `content/docs/*.mdx`.

## Notes

- Update `gitConfig` and `appName` in `lib/shared.ts` if the GitHub repo differs
  (drives the "Edit on GitHub" links and nav title).
- The site is a static export (`output: 'export'`), so it can be served from any
  static host (`serve out`).
