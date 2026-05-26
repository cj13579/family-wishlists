# Development

Family Wishlists is a server-rendered Express application with Pug templates, Passport authentication, PouchDB storage, and a small amount of progressive-enhancement JavaScript.

## Local Setup

```sh
git clone https://github.com/cj13579/family-wishlists.git
cd family-wishlists
npm install
npm run dev
```

`npm run dev` watches `src/`, rebuilds with TypeScript, and starts the app from `built/index.js`.

By default, source runs on port `3000` and stores data in `dbs/`. For isolated local runs, prefer an explicit temporary database path:

```sh
DB_PREFIX=/tmp/family-wishlists-dev/ PORT=4317 PFP=false UPDATE_CHECK=false npm run dev
```

## Scripts

| Command           | Purpose                                                      |
| ----------------- | ------------------------------------------------------------ |
| `npm run dev`     | Rebuild on source changes and run the development server.    |
| `npm run build`   | Compile source files into `built/`.                          |
| `npm start`       | Start the built app through `built/manager.js`.              |
| `npm run lint`    | Run ESLint and Prettier. Prettier writes formatting changes. |
| `npm test`        | Placeholder only; it exits with an error.                    |
| `npm run release` | Build and push multi-architecture Docker images.             |

## Repository Map

```text
src/
  index.ts              Express bootstrap, sessions, auth, routes
  config/               Environment-backed configuration
  routes/               Server-rendered route modules
  structures/           Wishlist business logic
  views/                Pug templates
  static/               CSS, browser JavaScript, and static assets
  languages/            Localization files
docs/                   Install, development, and feature specs
chart/                  Helm chart
screenshots/            README screenshots
```

## Architecture Notes

- Rendering is server-side through Pug.
- Wishlist and user documents live in the same PouchDB-backed users database.
- Wishlist business rules belong in `src/structures/Wishlist.js` and `src/structures/WishlistManager.js`.
- Routes should validate input, enforce permissions, call domain methods, flash messages, and redirect or render.
- Browser JavaScript should progressively enhance forms and tables rather than replace server-rendered behavior.
- User-facing text belongs in `src/languages/en-us.ts` first, with non-English language files kept in sync.

## Verification

For documentation-only changes:

```sh
npm run lint
```

For code changes:

```sh
npm run build
npm run lint
```

Useful local smoke command after building:

```sh
DB_PREFIX=/tmp/family-wishlists-smoke/ PORT=4317 PFP=false UPDATE_CHECK=false SUGGESTIONS_ENABLED=true node built/index.js
```

Then open `http://localhost:4317`.

## Contributing

Contributions are welcome, especially focused fixes, documentation improvements, translations, deployment examples, and small feature work that fits the existing server-rendered architecture.

Before opening a PR:

1. Keep changes scoped and compatible with existing data.
2. Add or update localization keys for user-facing strings.
3. Run `npm run build`.
4. Run `npm run lint` and inspect the resulting diff.
5. Describe any manual smoke testing, especially for auth, wishlist permissions, migrations, or deployment changes.

## Contribution Guidelines

- Keep changes small and compatible with existing production data.
- Preserve server-rendered flows and existing route/session behavior.
- Prefer existing helpers, route patterns, Pug templates, and Bulma styles.
- Add localization keys for every user-facing string.
- Do not edit generated `built/` files as source.
- Do not edit vendored assets in `src/static/libraries/`.
- Include migrations for any data-shape changes and make them idempotent.
- Describe manual verification in PRs, especially for auth, permissions, migrations, public/private visibility, and Docker behavior.

## Known Testing Gap

There is not a meaningful automated test suite yet. `npm test` is currently a placeholder. Until that changes, build, lint, and focused manual smoke testing are the baseline for changes.
