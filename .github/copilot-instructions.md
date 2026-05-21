# Copilot Instructions

## Build and Development Commands

- **`npm run build`** - TypeScript compilation to `./built`
- **`npm run dev`** - Development mode with auto-recompile and restart on file changes (watches src for `.ts`, `.js`, `.pug` changes)
- **`npm start`** - Run the built application (runs `node built/index.js`)
- **`npm run lint`** - Run ESLint and Prettier formatting
- **No tests** - The project does not have a test suite configured

The application uses TypeScript and JavaScript mixed throughout. The build output goes to `./built` and that's what gets executed. The development mode watches for changes in source files and restarts the server automatically. ESLint is configured to ignore certain directories and allows unused variables if they are prefixed with an underscore (`_`). The frontend code for the layout is written using pug templates, and static assets are served from `src/static/`.

## Architecture Overview

### Application Structure

**Family Wishlists** is an Express.js application for sharing wishlists among families and friends. It uses:

- **Express.js** - Web server and routing
- **PouchDB** - Document-based database (runs locally, can sync to remote)
- **Passport.js** - Authentication (local strategy + OpenID Connect)
- **Pug** - Server-side templating
- **Bulmaswatch** - UI framework (Bulma with themes)
- **TypeScript + JavaScript** - Mixed frontend/backend code

### Key Components

**Global Application Object (`_CC`)**

- Defined in `src/CC.ts` and exposed globally as `_CC`
- Contains shared state: config, language, databases, utilities
- Includes: `_CC.config`, `_CC.lang`, `_CC.usersDb`, `_CC.wishlistManager`, `_CC.moment`, `_CC._` (lodash)
- Used throughout routes and structures without explicit imports

**Route Organization**

- All routes in `src/routes/` organized by feature (each feature in its own subdirectory)
- Main route setup in `src/routes/index.js` that mounts sub-routers
- Features: setup, login, logout, profile, wishlist, api, admin settings, OIDC, etc.

**Database**

- PouchDB stores data locally in `config.dbPrefix` directory
- `CC.usersDb` is the main database for user documents
- Uses `express-pouchdb` for HTTP-based database access
- Migrations run on startup via `src/dbMigration.ts`
- Session store uses `session-pouchdb-store` for Express sessions

**WishlistManager**

- Located in `src/structures/WishlistManager.js`
- Caches wishlist objects to avoid repeated database lookups
- Provides `get(username)` method that returns Wishlist objects
- Has `clearCache()` for invalidating all cached wishlists

**Authentication**

- Passport.js with local strategy (bcrypt password hashing) and OpenID Connect
- Session management via express-session with PouchDB store
- Middleware: `verifyAuth.js` for protected routes, `publicRoute.js` for public pages

**Internationalization**

- Language definitions in `src/languages/` (one file per locale: `en-us.ts`, `fr-fr.ts`, etc.)
- `src/Language.ts` handles language resolution and string lookups
- Used in templates and routes via the global language object

**Static Files**

- Served from `src/static/`
- Includes CSS, JavaScript, images, Font Awesome libraries
- ESLint configured to ignore `src/static/libraries/**`

### Key File Locations

- `src/index.ts` - Application entry point, Express setup and middleware
- `src/CC.ts` - Global app state initialization
- `src/config/index.ts` - Configuration object
- `src/PouchDB.ts` - PouchDB initialization
- `src/dbMigration.ts` - Database schema/data migrations
- `src/structures/` - Data structures like Wishlist, WishlistManager
- `src/routes/` - Route handlers organized by feature
- `src/middlewares/` - Express middleware
- `src/languages/` - Localization strings by locale

## Code Conventions

**Mixed TypeScript and JavaScript**

- Use TypeScript (`.ts`) for new files when possible
- Existing JavaScript (`.js`) files are left as-is for compatibility
- Type checking via `@types/*` packages (node, pouchdb, lodash, etc.)
- Config: `tsconfig.json` targets ES2022, module Node16

**Global `_CC` Object**

- Do not redeclare `_CC` in route files
- Access shared state via `_CC.config`, `_CC.lang`, `_CC.usersDb`, etc.
- `_CC` is declared in `src/global.d.ts` as a global type

**ESLint Configuration**

- TypeScript ESLint rules configured in `eslint.config.js`
- Unused variable naming: prefix with `_` to avoid linting errors (e.g., `_req`, `_next`)
- ESLint ignores `src/static/libraries/**` and `built/**`
- No strict null/boolean/any rules enforced
- Prettier formatting is part of the lint script

**Route Pattern**

- Each route feature exports a function that takes `({ db, config, ...})` parameters
- Router setup happens in the exported function
- Sub-routers mounted in `src/routes/index.js`

**Database Access**

- Use `CC.usersDb` for user/account operations
- Use PouchDB queries (`.find()`, `.allDocs()`, etc.) for document lookups
- Run migrations in `src/dbMigration.ts` for schema changes
