# Family Wishlists

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
[![Node.js 20](https://img.shields.io/badge/node-20-43853d.svg)](./Dockerfile)
[![Docker](https://img.shields.io/badge/deploy-Docker-2496ed.svg)](./docs/install.md)

Private, self-hosted wishlists for families, friends, teams, and small communities.

Family Wishlists gives a trusted group one shared place to collect gift ideas, reserve items, suggest gifts, and manage multiple wishlists without turning the experience into a public registry or a shopping platform.

![Family Wishlists dashboard](./screenshots/dashboard.png)

## Why Use It?

- **Keep gift planning private.** Host the app yourself and keep wishlist data under your control.
- **Avoid duplicate gifts.** Users can pledge items so other shoppers know what has already been claimed.
- **Supports real communities.** Multiple users, pledge-only accounts, admin tools, private lists, and guest access cover household and extended-family workflows.
- **Make lists useful.** Add items by URL or name, fetch product data when supported, include notes, prices, and images, and archive completed items.

## Features

| Area           | Highlights                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Wishlists      | Multiple lists per user, item URLs or free-form names, notes, images, prices, sorting, archiving, and restore support.                       |
| Sharing        | Public or private wishlist visibility, allowed users for private lists, guest password mode, and item suggestions.                           |
| Gift Planning  | Pledge and unpledge items, pledge-only users, optional automatic archival of pledged items, and admin editing controls.                      |
| Administration | Setup flow, user management, display names, password reset links, profile pictures, impersonation, and wishlist deletion tools.              |
| Authentication | Local accounts plus optional OpenID Connect/Google-compatible SSO.                                                                           |
| Customization  | Themes through Bulmaswatch, in-app theme selection, localization, custom CSS, custom login/list HTML snippets, and configurable site titles. |
| Deployment     | Docker image, Docker Compose, Helm chart, local filesystem persistence, reverse-proxy-friendly root URL handling.                            |

## Quick Start

The fastest production-like setup is Docker with a mounted data directory:

```sh
mkdir -p family-wishlists-data

docker run --detach \
  --name family-wishlists \
  --publish 8080:80 \
  --volume "$PWD/family-wishlists-data:/data" \
  --restart unless-stopped \
  cjb13579/family-wishlists
```

Then open:

```text
http://localhost:8080
```

On first visit, the app walks you through creating the initial admin account.

For Docker Compose, reverse proxies, root paths, profile-picture storage, and the full environment reference, see [Installation and Configuration](./docs/install.md).

## Migrating from Christmas Community
Migrating from Christmas Community to Family Wishlists is simple. If you're running a docker image via docker compose, you need only to update the image. When you first start the application your existing data will be migrated.

As with all things, backup your data first. Just to be on the safe side!

## Screenshots

### Dashboard And Lists

| Dashboard with multiple users and lists        | Wishlist with item details                   |
| ---------------------------------------------- | -------------------------------------------- |
| ![Dashboard view](./screenshots/dashboard.png) | ![Wishlist view](./screenshots/wishlist.png) |

### Wishlist Workflows

| Item editing flow                              | Pledge and suggestion flow                           |
| ---------------------------------------------- | ---------------------------------------------------- |
| ![Item edit form](./screenshots/item-edit.png) | ![Suggest item form](./screenshots/suggest-item.png) |

### Mobile, Themes, And Authentication

| Mobile wishlist layout                                     | Profile appearance settings                                | Login screen                             |
| ---------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------- |
| ![Mobile wishlist view](./screenshots/mobile-wishlist.png) | ![Profile theme settings](./screenshots/profile-theme.png) | ![Login screen](./screenshots/login.png) |

## Core Concepts

- **Users** own one or more wishlists.
- **Wishlist items** are gift ideas with optional URL, price, image, and note fields.
- **Pledges** let someone reserve an item without revealing that reservation to the list owner in normal gift-planning flows.
- **Private wishlists** can be limited to the owner, admins, and explicitly allowed users.
- **Pledge-only users** can participate in gift planning without maintaining their own full wishlist.

## Configuration At A Glance

Most deployments only need a persistent data directory and, for public hosting, a stable session secret.

| Variable                                | Purpose                                                                                           | Typical value                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `DB_PREFIX`                             | Local path for PouchDB data. Docker defaults to `/data/dbs/`.                                     | `/data/dbs/`                                      |
| `SECRET`                                | Session signing secret. Auto-generated if omitted, but explicit is better for stable deployments. | long random string                                |
| `ROOT_URL`                              | Base URL or subpath when running behind a reverse proxy.                                          | `/wishlists/` or `https://example.com/wishlists/` |
| `SITE_TITLE`                            | Browser title and navbar name.                                                                    | `Family Wishlists`                                |
| `LANGUAGE`                              | Default UI language.                                                                              | `en-us`                                           |
| `LISTS_PUBLIC`                          | Allows unauthenticated wishlist viewing when enabled.                                             | `false`                                           |
| `GUEST_PASSWORD`                        | Enables guest-password access.                                                                    | unset                                             |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | Enables OpenID Connect login.                                                                     | provider credentials                              |

See the full table in [docs/install.md](./docs/install.md#configuration-reference).

## Development

Family Wishlists is a Node.js 20 application built with Express, Pug, Passport, PouchDB, and TypeScript.

```sh
git clone https://github.com/cj13579/family-wishlists.git
cd family-wishlists
npm install
npm run dev
```

Useful scripts:

| Command         | What it does                                                          |
| --------------- | --------------------------------------------------------------------- |
| `npm run dev`   | Rebuilds on source changes and starts the app.                        |
| `npm run build` | Compiles TypeScript and JavaScript from `src/` into `built/`.         |
| `npm start`     | Starts the built app through `built/manager.js`.                      |
| `npm run lint`  | Runs ESLint and Prettier. This writes formatting changes.             |
| `npm test`      | Placeholder only; there is not a meaningful automated test suite yet. |

Read [Development](./docs/develop.md) for repository structure, workflow notes, and local smoke-test commands.

## Project Structure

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

## Contributing

Contributions are welcome! For more detail, see [docs/develop.md](./docs/develop.md).

## Security And Privacy

Family Wishlists is designed for small trusted groups and self-hosted deployments. Wishlist data, sessions, profile pictures, and local account information are stored in the configured local data directory.

Operational recommendations:

- Put the app behind HTTPS when exposed outside a private network.
- Back up the directory used by `DB_PREFIX`.
- Set a stable `SECRET` for long-running deployments.
- Keep the container image or source checkout updated.
- Treat `DB_EXPOSE_PORT` as a debugging feature and do not expose it publicly.

## Credits

Family Wishlists builds on the work of the original [Christmas Community](https://github.com/Wingysam/Christmas-Community) project by [@Wingysam](https://github.com/Wingysam).

## License

Family Wishlists is released under the [AGPL-3.0 license](./LICENSE).
