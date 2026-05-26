# AGENTS.md

Operational guide for AI coding agents working in this repository.

This is a production Express/Pug/PouchDB application. Optimize for small, compatible changes that preserve existing data, sessions, routes, and server-rendered UI.

## 1. Project Overview

- **Product:** Family Wishlists, an app for families, friends, and colleagues to share wishlist items, pledge items, and manage users.
- **Audience:** Small private communities using self-hosted deployments.
- **Architecture:** Server-rendered Express app with Pug templates, Bulma/Bulmaswatch CSS, Passport.js authentication, PouchDB local document storage, and lightweight progressive-enhancement JavaScript.
- **Runtime:** Node.js 20 in Docker. Source is TypeScript plus JavaScript ESM; `tsc` builds to `built/`.
- **Deployment:** Docker image, Docker Compose, or Helm chart. Persistent data is stored under `DB_PREFIX`, usually `/data/dbs/` in containers.
- **Coding philosophy:** Prefer incremental server-side changes, preserve legacy behavior, keep dependencies minimal, and maintain automatic data upgrades.

Key principles:

- Keep rendering server-side unless a feature clearly needs progressive enhancement.
- Treat existing PouchDB documents as user-owned production data.
- Extend current route/template/helper patterns before adding new abstractions.
- Keep UI consistent with Bulma, Font Awesome, and existing Pug mixins/structure.

## 2. Repository Structure

- `src/index.ts`
  - App bootstrap: env loading, DB setup, migrations, Passport strategies, sessions, middleware, route mounting, optional PouchDB HTTP exposure.
- `src/CC.ts`
  - Initializes global `_CC`: config, language helper, users DB, wishlist manager, package metadata, profile-picture URL helper.
- `src/env.ts`
  - Loads `.env` with `dotenv`.
- `src/config/`
  - Environment-backed configuration.
  - `src/config/index.ts`: main config object.
  - `src/config/wishlist/index.js`: wishlist-specific feature flags such as `SINGLE_LIST`, `LISTS_PUBLIC`, `TABLE`, `MARKDOWN`.
  - `src/config/secret/index.js`: generated/default session secret source.
- `src/PouchDB.ts`
  - PouchDB factory with `pouchdb-find` plugin and configured local prefix.
- `src/dbMigration.ts`
  - Startup migrations. Migrations must be automatic and idempotent.
- `src/routes/`
  - Express routers. Each route area usually has `index.js`.
  - Examples:
    - `src/routes/index.js`: top-level router, static assets, route composition.
    - `src/routes/wishlist/index.js`: wishlist views and mutations.
    - `src/routes/api/wishlist/index.js`: small JSON API for wishlist item movement.
    - `src/routes/adminSettings/index.js`: admin user management.
    - `src/routes/login/index.js`, `src/routes/oidc/index.js`, `src/routes/logout/index.js`: auth flows.
- `src/middlewares/`
  - Shared Express middleware.
  - `verifyAuth.js`: requires login or guest password.
  - `publicRoute.js`: allows public wishlist access only when configured.
  - `locals.js`: exposes `config`, `req`, and `lang` to Pug templates.
- `src/structures/`
  - Business logic classes.
  - `WishlistManager.js`: wishlist lookup, creation, visibility/edit/suggest permissions, list ordering.
  - `Wishlist.js`: item-level wishlist behavior: add, pledge, move, archive, restore, settings, persistence.
- `src/views/`
  - Pug templates.
  - `layout.pug`: shared page layout, CSS assets, navbar, messages, update notice.
  - `wishlist.pug`, `wishlists.pug`: primary user flows.
  - `includes/`: reusable includes such as navbar and flash messages.
- `src/static/`
  - Static assets served from the app root.
  - `src/static/css/main.css`: small site-specific CSS on top of Bulma.
  - `src/static/js/`: browser JS for nav, wishlist interactions, profile behavior.
  - `src/static/libraries/`: vendored CSS/JS assets such as Font Awesome and animate.css. Avoid editing vendored files.
- `src/languages/`
  - Localization modules. `en-us.ts` is the native/fallback language.
- `docs/`
  - Human docs and specs.
  - `docs/specs/`: lightweight feature specs.
- `chart/`
  - Helm chart and Kubernetes manifests.
- Root files:
  - `package.json`: scripts and dependencies.
  - `tsconfig.json`: builds JS and TS from `src/` to `built/`.
  - `eslint.config.js`: lint rules.
  - `Dockerfile`, `docker-compose.yml`, `docker-compose.debug.yml`, `Dockerstart.sh`: container deployment.

## 3. Architecture Overview

### Request Lifecycle

1. `src/index.ts` loads `.env`, initializes `_CC`, creates upload directories, and runs `doDbMigrations()`.
2. Express configures base URL handling, body parsing, cookies, PouchDB-backed sessions, flash messages, Passport, locals, and request logging.
3. `src/routes/index.js` is mounted at `config.base`.
4. Route handlers fetch or mutate PouchDB docs, then render Pug templates or redirect with flash messages.
5. Pug templates render Bulma markup and load small static JS files from `src/static/js/`.

### Authentication and Sessions

- Passport local strategy is configured in `src/index.ts`.
- User documents live in `_CC.usersDb`; local auth loads `db.get(username)` and compares `doc.password` with `bcrypt-nodejs`.
- `passport.serializeUser()` stores `user._id`.
- `passport.deserializeUser()` reloads the user doc from the DB into `req.user`.
- Sessions use `express-session` with `session-pouchdb-store` and a PouchDB database named `sessions`.
- Session cookie name is `christmas_community.connect.sid`.
- Some legacy cookie path cleanup exists in `src/index.ts`; do not remove or simplify it without testing subpath deployments.
- OIDC is configured only when client id and secret are present. OIDC strategies are in `src/index.ts`; OIDC routes are in `src/routes/oidc/index.js`.

Use these patterns:

- Use `verifyAuth()` for authenticated pages and POSTs.
- Use `publicRoute()` for wishlist pages/actions that should respect `LISTS_PUBLIC` and guest mode.
- Use `req.user._id` for the current effective user.
- Some flows read `req.session.passport.user` directly, especially OIDC link/unlink. Preserve that assumption.

### Data and Rendering Shape

- `_CC.usersDb` stores both user documents and wishlist documents.
- Wishlist docs are identified as:
  - `_id: "wishlist:<wishlistId>"`
  - `type: "wishlist"`
- User docs do not have `type: "wishlist"` and are not `_design/*`.
- Business logic should go in `src/structures/Wishlist.js` or `src/structures/WishlistManager.js` when it belongs to wishlist behavior.
- Route handlers should stay thin: validate/authorize, call structures, flash, redirect/render.
- Templates receive explicit render locals plus `res.locals.config`, `res.locals.req`, and `res.locals.lang`.

### Frontend Loading

- Shared CSS and scripts are loaded from `layout.pug` and specific templates.
- `src/static/js/nav.js` handles Bulma navbar burger behavior.
- `src/static/js/wishlist.js` provides progressive enhancement for wishlist movement and sorting.
- Prefer server-rendered form submissions first. JS should enhance working HTML, not replace it.

### Configuration

- Read environment variables only through `src/config/index.ts` or a config submodule.
- `ROOT_URL`/`ROOT_PATH` determine `config.base`; templates should prefix app-relative asset and form URLs with `_CC.config.base`.
- Boolean wishlist flags use `yes-no` parsing in `src/config/wishlist/index.js`.
- `DB_PREFIX` must be a local path. External CouchDB URLs are rejected at startup.

## 4. Development Workflow

Install dependencies:

```sh
npm install
```

Run locally with rebuild-on-change:

```sh
npm run dev
```

Build:

```sh
npm run build
```

Run built app:

```sh
npm start
```

Lint/format:

```sh
npm run lint
```

Important: `npm run lint` runs ESLint and `prettier . --write`, so it may rewrite files beyond the lines directly edited. Agents must still run `npm run lint` before completing code or documentation changes, then inspect `git diff` afterward and call out any formatting-only churn.

Tests:

```sh
npm test
```

Current state: `npm test` is a placeholder that exits with an error. Pattern unclear from repository inspection for automated app tests.

Useful local smoke command:

```sh
DB_PREFIX=/tmp/family-wishlists-smoke/ PORT=4317 PFP=false UPDATE_CHECK=false SUGGESTIONS_ENABLED=true node built/index.js
```

Deployment:

- Docker image build happens through `npm run release`.
- Container runtime starts `Dockerstart.sh`, which also handles an old `/data/db` to `/data/dbs/users` migration.
- Helm chart lives in `chart/`.

Expected versions:

- Docker uses `node:20-alpine`.
- `@types/node` is v20.
- Use Node 20-compatible APIs.

## 5. Coding Standards

- Source uses ESM imports/exports.
- This is a mixed TS/JS codebase. Do not convert files to TypeScript unless the change needs it.
- Keep route modules as `src/routes/<area>/index.js` unless nearby code uses another pattern.
- Use `async/await` for new asynchronous code where practical.
- Follow existing flash/redirect behavior for form POSTs:
  - success: `req.flash('success', _CC.lang('KEY'))`
  - failure: `req.flash('error', `${error}`)` or localized error
  - redirect back to the relevant page
- Use `_CC.lang()` for errors and user-facing messages.
- Keep comments sparse and useful. Do not narrate obvious assignments.
- Prefer small helpers near use sites before creating shared utilities.
- If logic is wishlist-domain behavior, prefer `Wishlist`/`WishlistManager` over duplicating it in routes.
- Clear `_CC.wishlistManager` cache after mutations that change wishlist ownership, deletion, or cross-document identity.
- Avoid broad refactors, formatting-only diffs, or modernization during feature work.

Preferred patterns:

- `router.get(..., verifyAuth(), async (req, res) => { ... })`
- `router.post(..., verifyAuth(), async (req, res) => { try { ... } catch (error) { ... } })`
- PouchDB updates by fetching the current doc, mutating allowed fields, then `db.put(doc)`.
- Bulk updates with `db.bulkDocs()` only when cross-document consistency requires it.

Anti-patterns:

- Adding a client framework for one interaction.
- Duplicating permission checks already available in `WishlistManager`.
- Reading `process.env` directly in route/template/business logic.
- Hardcoding UI strings in Pug or route flash messages.
- Changing document shape without migration/backward compatibility.
- Replacing server forms with JS-only behavior.

## 6. UI/Frontend Guidelines

- Use **Bulma/Bulmaswatch styling only** for app UI.
- Use Pug templates and mixins/includes. Do not introduce React, Vue, Svelte, Alpine, HTMX, or a frontend build step without explicit approval.
- Avoid custom CSS unless Bulma cannot express the needed behavior.
- Put reusable template fragments in mixins or `src/views/includes/` when reuse is real.
- Prefer progressive enhancement:
  - Forms must work without JS where possible.
  - JS can improve movement, sorting, toggles, and menu behavior.
- Use Font Awesome classes already loaded by `layout.pug`, for example `i.fas.fa-plus`, `i.fas.fa-cog`, `i.far.fa-edit`.
- Prefix links, forms, scripts, and assets with `_CC.config.base` unless the existing local pattern proves otherwise.
- Use `lang()` for visible text, placeholders, labels, buttons, table headings, and confirmations.

Existing patterns:

- Dropdown menus use Bulma structure:
  - `.dropdown.is-right.is-hoverable`
  - `.dropdown-trigger`
  - `.dropdown-menu`
  - `.dropdown-content`
  - `.dropdown-item`
- Responsive tables use `table.table.has-mobile-cards` plus `td(data-label=lang('KEY'))`.
- Sort/move progressive enhancement lives in `src/static/js/wishlist.js`.
- Navbar mobile behavior uses `src/static/js/nav.js`.
- Modal pattern unclear from repository inspection. Prefer Bulma modal markup if adding one, but only when a normal form/detail section is insufficient.
- Inline JS currently exists in a few templates. For new non-trivial behavior, prefer `src/static/js/*.js`.

Good:

```pug
.field
  label.label= lang('WISHLIST_NAME')
  .control
    input.input(type='text', name='name', maxlength='256', required)
```

Bad:

```pug
label Wishlist Name
input(type='text' style='border: 1px solid #999')
```

Good:

```pug
button.button.is-primary(type='submit')
  span.icon
    i.fas.fa-save
  span= lang('WISHLIST_SAVE_SETTINGS')
```

Bad:

```pug
button.saveButton(type='submit') Save settings
```

Accessibility expectations:

- Keep labels associated with inputs through nearby `label.label`.
- Preserve button semantics for actions and anchors for navigation.
- Use `rel='noopener noreferrer'` with `target='_blank'`.
- Maintain mobile usability; verify `has-mobile-cards` tables have `data-label` values.

## 7. Backend Guidelines

- Keep routes organized under `src/routes/<feature>/index.js`.
- Mount new top-level route modules in `src/routes/index.js`.
- Use middleware consistently:
  - `verifyAuth()` for authenticated-only pages and mutations.
  - `publicRoute()` for wishlist flows that may allow public/guest access.
- Authorization must be server-side. UI hiding is never enough.
- Use existing permission methods:
  - `_CC.wishlistManager.canViewDoc(wishlist, req.user)`
  - `_CC.wishlistManager.canEditDoc(wishlist, req.user)`
  - `_CC.wishlistManager.canSuggestDoc(wishlist, req.user)`
- Ownership checks commonly compare:
  - `req.user._id === req.params.user`
  - `req.user._id === wishlist.ownerUserId`
  - `item.addedBy === req.user._id`
  - `req.user.admin && _CC.config.adminCanEditAllWishlists`
- Preserve admin behavior. Current `canEditDoc()` allows admins to edit docs; some item actions additionally require `ADMIN_CAN_EDIT_ALL_WISHLISTS`.
- Keep API responses simple JSON objects, e.g. `{ error: false }` or `{ error: error.message }`.
- For form routes, prefer flash plus redirect over rendering partial error responses.
- Use `logger` for app-level logging; avoid stray `console.log` in new code except migrations or startup failures.
- Validate all body parameters before storing them. Do not trust template controls.
- Avoid changing authentication/session flows unless explicitly requested.

Security considerations:

- Do not expose private wishlist existence through listings or redirects.
- Do not allow user-controlled file paths for uploads or custom assets.
- Maintain profile-picture type/size validation.
- Keep Markdown rendering sanitized with DOMPurify when `MARKDOWN=true`.
- Avoid leaking password hashes or auth tokens into templates.

## 8. Database/Data Model Rules

This app uses Couch/Pouch-style JSON documents in `_CC.usersDb`.

User doc pattern:

```js
{
  _id: username,
  password,
  admin,
  wishlist: [],        // legacy embedded wishlist items
  wishlistIds: [],
  defaultWishlistId,
  pfp,
  oauthConnections,
  pledgeOnly
}
```

Wishlist doc pattern:

```js
{
  _id: `wishlist:${id}`,
  type: 'wishlist',
  id,
  ownerUserId,
  name,
  description,
  visibility: 'public' | 'private',
  allowedUsers: [],
  items: [],
  isDefault,
  createdAt,
  updatedAt,
  archivedAt
}
```

Wishlist item pattern:

```js
{
  ;(id, name, url, price, image, note, addedBy, pledgedBy, archived)
}
```

Rules:

- Upgrades must remain automatic at startup.
- Existing user data must not break.
- Migrations must be idempotent and safe to run more than once.
- Avoid destructive schema changes.
- Keep legacy fields readable unless a migration fully accounts for them.
- New fields should be optional on read and defaulted on write.
- Prefer nullish-safe reads such as `doc.field ?? default` and optional chaining for old docs.
- Store timestamps as ISO strings when matching existing wishlist docs.
- Preserve stable IDs. Do not regenerate wishlist item IDs during migration.
- Use `_CC.wishlistManager.getDocId(id)` for wishlist document IDs.
- Use `allDocs({ include_docs: true, startkey: 'wishlist:', endkey: 'wishlist:\ufff0' })` for wishlist doc scans.
- Mango queries via `db.find()` are used where selector lookup is needed, such as OIDC account lookup.
- If adding a Mango query that must perform on larger data, add or verify indexes. Existing index pattern is unclear from repository inspection.
- For multi-doc changes, consider partial-failure behavior and log migration failures clearly.

Migration expectations:

- Add new migration functions in `src/dbMigration.ts`.
- Call them from `doDbMigrations()` in deterministic order.
- Filter out design docs.
- Use an `isUserDoc()` helper pattern: `doc.type !== 'wishlist' && !doc._id?.startsWith('_design/')`.
- Make migrations no-op when already applied.
- Throw on migration failure so the app does not start with partially upgraded assumptions.

## 9. Internationalization (i18n)

- Translations live in `src/languages/*.ts`.
- `src/languages/en-us.ts` is the native/fallback language and should receive every new key.
- `src/Language.ts` loads `config.language` and falls back to the native string or key when missing.
- Templates access localization through `lang('KEY', ...args)`.
- Backend code uses `_CC.lang('KEY', ...args)`.
- User-facing strings should not be hardcoded in templates, routes, or business logic.

Key conventions:

- Use uppercase, underscore-separated keys.
- Prefix keys by area:
  - `WISHLIST_*`
  - `PROFILE_*`
  - `ADMIN_SETTINGS_*`
  - `ADMIN_USER_EDIT_*`
  - `LOGIN_*`
  - `RESET_PASSWORD_*`
- Use functions for interpolated strings:

```ts
WISHLIST_TITLE: (name) => `${_CC.config.siteTitle} - Wishlist - ${name}`,
```

Template example:

```pug
label.label= lang('WISHLIST_VISIBILITY')
option(value='private')= lang('WISHLIST_PRIVATE')
```

Route example:

```js
throw new Error(_CC.lang('WISHLIST_EDIT_GUARD'))
```

When adding UI text, add `en-us.ts` first. Updating every translated language is ideal but pattern expectations for incomplete translations are handled by fallback behavior.

## 10. Testing Expectations

Automated testing pattern unclear from repository inspection. `npm test` intentionally fails with a placeholder.

Minimum verification for changes:

- Run `npm run build`.
- Run `npm run lint`. This is required before completing work so ESLint and Prettier enforce consistent code and document style.
- Smoke-test the changed flow locally with an isolated `DB_PREFIX` under `/tmp`.
- For auth/session changes, verify:
  - setup flow
  - local login/logout
  - authenticated route guard
  - guest/public behavior when relevant
  - admin-only behavior when relevant
- For wishlist changes, verify:
  - owner view
  - non-owner view
  - pledge/unpledge
  - suggest item
  - archive/restore
  - private wishlist visibility
  - admin behavior
- For UI changes, verify desktop and mobile widths.
- For table changes, verify `has-mobile-cards` layout and `data-label` coverage.
- For migrations, verify on:
  - empty DB
  - legacy user docs with `wishlist: []`
  - already-migrated DB
  - repeated startup

Regression risk areas:

- Session cookie/base path behavior.
- OIDC link/unlink and `req.session.passport.user`.
- Wishlist document migration and cache invalidation.
- Private wishlist visibility.
- Pledge-only users.
- Public/guest access with `_CCUNKNOWN`.
- Markdown sanitization.

## 11. Feature Spec Workflow

Feature specs live in:

```text
docs/specs/YYYY-MM-DD-feature-name.md
```

Use `docs/specs/YYYY-MM-DD-template.md` as the base. Recommended sections:

- Goal
- Context
- Constraints
- Acceptance Criteria
- Technical Notes or Implementation Notes
- Rollout Considerations
- Open Questions

Agent workflow:

1. Read the spec completely before editing.
2. Identify routes, templates, structures, config, language keys, and migrations touched by the spec.
3. Write a short implementation plan.
4. Implement only what is in scope.
5. Identify ambiguity early. If requirements conflict with current behavior, ask before choosing.
6. Preserve existing behavior unless the spec explicitly changes it.
7. Update docs/spec status only when requested or clearly part of the work.

Do not add speculative features from examples in a spec. Treat acceptance criteria as the contract.

## 12. Common Pitfalls

- Breaking `req.user` assumptions. Guest/public access may set `req.user = { _id: '_CCUNKNOWN' }`.
- Breaking `req.session.passport.user` assumptions in OIDC routes.
- Bypassing `_CC.lang()` and hardcoding visible text.
- Creating UI that does not use Bulma or existing layout conventions.
- Adding frontend dependencies for simple interactions.
- Adding custom CSS where Bulma classes are enough.
- Forgetting `_CC.config.base` in links, form actions, scripts, and assets.
- Treating every doc in `usersDb` as a user doc. Wishlist docs and `_design/*` docs also exist.
- Updating wishlist docs without clearing `WishlistManager` cache when identity/ownership/deletion changes.
- Making private wishlist visibility a template-only concern.
- Breaking mobile table layout by omitting `data-label`.
- Assuming `npm test` is meaningful.
- Editing `built/` directly. Build output is generated from `src/`.
- Editing vendored static files in `src/static/libraries/`.
- Running `npm run lint` without expecting Prettier write changes.
- Introducing external CouchDB behavior. Current config rejects URL-style `DB_PREFIX`.

## 13. AI Agent Operating Rules

Required behavior:

- Always inspect nearby code before editing.
- Prefer existing patterns over new abstractions.
- Keep diffs minimal and scoped.
- Preserve backward compatibility for routes, env vars, sessions, and data.
- Do not rewrite unrelated files.
- Do not modernize unrelated code.
- Do not introduce TypeScript into JS route modules unless explicitly requested.
- Do not introduce React/Vue/Svelte/etc.
- Do not replace server-rendered flows with SPA behavior.
- Do not introduce ORMs, alternate databases, or web frameworks without explicit approval.
- Do not rewrite working Pug templates for style alone.
- Avoid dependencies unless the need is clear and local code cannot reasonably solve it.
- Update localization whenever adding user-facing strings.
- Update docs/specs when behavior changes and documentation is part of the task.
- Ask for clarification when requirements conflict or data loss is possible.

Planning changes:

- Map the feature to current files first:
  - route
  - structure/business logic
  - template
  - language keys
  - config
  - migration
  - static JS/CSS
- Identify compatibility risks before editing.
- Prefer one vertical change at a time over broad cleanup.

Verification before completion:

- At minimum, run `npm run build` and `npm run lint` for code changes.
- Run `npm run lint` for documentation-only changes too, because Prettier owns repository document style.
- Run focused smoke checks for auth, wishlist, migration, or UI changes.
- State clearly if automated tests are unavailable or not run.
- Check `git diff` and ensure unrelated user changes were not modified.

Commit/PR hygiene:

- Keep commits focused by behavior.
- Do not combine refactors with feature work.
- Use commit messages that describe the user-visible or architectural change.
- Include migrations and compatibility handling in the same change as schema use.

Risky changes:

- Auth/session/passport changes.
- PouchDB document shape changes.
- Migrations or bulk updates.
- Permission logic changes.
- Public/private wishlist visibility.
- Root URL/base path behavior.
- File upload handling.
- Markdown/HTML rendering.
- Helm/Docker persistence paths.

## 14. Golden Path Example

Example: Add a new wishlist visibility option.

1. **Identify routes**
   - Start in `src/routes/wishlist/index.js`.
   - Find create/settings POST handlers:
     - `POST /wishlist/:user/create`
     - `POST /wishlist/:user/:wishlistId/settings`
2. **Identify business logic**
   - Update `WishlistManager.create()` and `Wishlist.setSettings()`.
   - Update permission checks in `WishlistManager.canViewDoc()` if the new visibility changes access.
3. **Identify templates**
   - Update `src/views/wishlists.pug` create form.
   - Update `src/views/wishlist.pug` settings form and any visibility indicator.
4. **Update data model safely**
   - Preserve existing `public` and `private` values.
   - Default unknown/missing values to current behavior.
   - Add migration only if existing docs need normalization.
5. **Add validation**
   - Whitelist allowed visibility values in structures, not just in `<select>`.
6. **Update localization**
   - Add labels and error strings to `src/languages/en-us.ts`.
   - Use `lang()` in templates and `_CC.lang()` in backend code.
7. **Preserve compatibility**
   - Keep old URLs working.
   - Do not expose private list existence in listings.
   - Ensure old docs without the new field still render and authorize correctly.
8. **Verify**
   - Build.
   - Smoke-test owner, allowed user, unrelated user, guest/public mode, and admin.
   - Check mobile layout for the create/settings form.

## 15. Never Do This Examples

- **Do not introduce React for a simple dropdown or sort.**
  - Harm: adds a build/runtime model that conflicts with server-rendered Pug and progressive enhancement.
- **Do not hardcode UI strings.**
  - Harm: bypasses existing localization and fallback behavior.
- **Do not create duplicate permission helpers in routes.**
  - Harm: risks divergence from `WishlistManager.canViewDoc/canEditDoc/canSuggestDoc`.
- **Do not bypass `verifyAuth()` or `publicRoute()`.**
  - Harm: breaks guest/public behavior or exposes protected mutations.
- **Do not replace Bulma components with custom CSS components.**
  - Harm: creates inconsistent UI and increases mobile/accessibility risk.
- **Do not change document structures without compatibility handling.**
  - Harm: existing production data may fail at startup or render incorrectly.
- **Do not edit `built/` as the source of truth.**
  - Harm: changes are overwritten by `npm run build`.
- **Do not perform broad refactors during feature work.**
  - Harm: makes regressions hard to review and risks conflicting with active maintenance.
- **Do not assume all users can edit all wishlist docs.**
  - Harm: private lists, pledge-only users, guests, and admin config all affect behavior.

## 16. Pull Request Expectations

- Keep PRs small and focused.
- Include schema migrations with the code that depends on the new schema.
- Include localization keys for all new user-facing strings.
- Include docs/spec updates when behavior or workflow changes.
- Avoid generated or formatting-only churn unless the PR is specifically for formatting.
- Describe manual verification steps, especially when automated tests are absent.
- Call out risk areas:
  - auth/session
  - migrations
  - permissions
  - public/private visibility
  - mobile UI
  - deployment configuration
- Review readiness checklist:
  - `npm run build` passes
  - `npm run lint` passes
  - relevant smoke flow verified
  - no unrelated files changed
  - old data shape considered
  - root/base path links considered
  - user-facing text localized
