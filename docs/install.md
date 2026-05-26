# Installation And Configuration

Family Wishlists is designed to run as a small self-hosted web app with local filesystem persistence. Docker is the recommended deployment path.

## Requirements

- Docker or Docker Compose for production-style deployments.
- Node.js 20 if running directly from source.
- A persistent local directory for application data and uploads.
- HTTPS through a reverse proxy when exposing the app outside a trusted network.

## Docker

```sh
mkdir -p family-wishlists-data

docker run --detach \
  --name family-wishlists \
  --publish 8080:80 \
  --volume "$PWD/family-wishlists-data:/data" \
  --restart unless-stopped \
  cjb13579/family-wishlists
```

Open `http://localhost:8080` and create the first admin account.

The container defaults to:

- `PORT=80`
- `DB_PREFIX=/data/dbs/`
- `DB_EXPOSE_PORT=8080`
- `DB_LOG_FILE=/dev/null`

## Docker Compose

```yaml
services:
  family-wishlists:
    image: cjb13579/family-wishlists
    ports:
      - 8080:80
    volumes:
      - ./data:/data
    environment:
      SITE_TITLE: Family Wishlists
      SECRET: change-this-to-a-long-random-string
      UPDATE_CHECK: 'true'
    restart: unless-stopped
```

Start it with:

```sh
docker compose up -d
```

## Running From Source

For development or local evaluation:

```sh
git clone https://github.com/cj13579/family-wishlists.git
cd family-wishlists
npm install
npm run build
DB_PREFIX=/tmp/family-wishlists/ PORT=4317 PFP=false UPDATE_CHECK=false npm start
```

Open `http://localhost:4317`.

For active development, use `npm run dev` instead. See [Development](./develop.md).

## First Setup

After starting a fresh instance, visit `/` on the app. The setup flow creates the initial admin account. From there, the admin can add users and configure wishlists.

## Persistent Data

Back up the directory used by `DB_PREFIX`.

In the Docker examples above, all application data is stored under the host directory mounted at `./data`. That includes PouchDB databases, sessions, and uploads.

`DB_PREFIX` must be a local filesystem path. External CouchDB-compatible URLs are not supported.

## Root URL And Reverse Proxies

Use `ROOT_URL` when the app is served from a subpath or when generated links need to match a public URL.

Examples:

```sh
ROOT_URL=/wishlists/
ROOT_URL=https://example.com/wishlists/
```

For legacy deployments, `ROOT_PATH` is still accepted when `ROOT_URL` is not set.

If the app is behind a reverse proxy, set `TRUST_PROXY` to the proxy configuration Express should trust. The default is `loopback`.

## Default Profile Pictures

Profile pictures are enabled by default. To replace the default images in Docker, mount your own files over:

```text
/usr/src/app/src/static/img/default-pfps
```

To disable profile pictures:

```sh
PFP=false
```

## Product Data

Family Wishlists can fetch product names and metadata for supported product URLs using the `get-product-data` ecosystem. If a site is missing or broken, check the upstream product-data project linked from the app's supported-sites page.

## Configuration Reference

Environment variables are read at startup.

| Property                       | Description                                                                                   | Default                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `DB_PREFIX`                    | Local path where PouchDB databases are stored. URL-style external databases are rejected.     | `dbs/` from source, `/data/dbs/` in Docker  |
| `DB_LOG_FILE`                  | Database log file path for debugging.                                                         | `/dev/null`                                 |
| `DEFAULT_FAILURE_REDIRECT`     | URL used when login is required.                                                              | `/login`                                    |
| `PORT`                         | Port the application listens on.                                                              | `3000` from source, `80` in Docker          |
| `DB_EXPOSE_PORT`               | Exposes internal PouchDB through the CouchDB API and Fauxton browser. Leave empty to disable. | disabled from source, `8080` in Docker      |
| `PROXY_SERVER`                 | Proxy server used for product data requests. Leave empty to disable.                          | unset                                       |
| `SECRET`                       | Secret string used to sign session cookies. Auto-generated if omitted.                        | auto-generated                              |
| `SESSION_MAX_AGE`              | How long a user stays logged in, in milliseconds.                                             | `604800000`                                 |
| `SITE_TITLE`                   | Site title shown in the browser title and navigation bar.                                     | `Family Wishlists`                          |
| `SHORT_TITLE`                  | Short site title used when installed to a home screen.                                        | `Christmas`                                 |
| `ROOT_URL`                     | Root URL or subpath for forms, CSS, and browser scripts.                                      | `/`                                         |
| `ROOT_PATH`                    | Legacy fallback for `ROOT_URL`. Ignored when `ROOT_URL` is set.                               | `/`                                         |
| `TRUST_PROXY`                  | Express trusted proxy setting.                                                                | `loopback`                                  |
| `BULMASWATCH`                  | Bulmaswatch theme used for styling.                                                           | `default`                                   |
| `UPDATE_CHECK`                 | Enables update notices.                                                                       | `true`                                      |
| `PFP`                          | Enables profile picture support.                                                              | `true`                                      |
| `LANGUAGE`                     | Default interface language.                                                                   | `en-us`                                     |
| `GUEST_PASSWORD`               | Password used to enable guest access. Setting this disables public wishlist mode.             | unset                                       |
| `SINGLE_LIST`                  | Prevents users from having separate wishlists when enabled.                                   | `false`                                     |
| `LISTS_PUBLIC`                 | Allows viewing wishlists without logging in when enabled.                                     | `false`                                     |
| `TABLE`                        | Enables table view for wishlists. Set to `false` for legacy card view.                        | `true`                                      |
| `MARKDOWN`                     | Enables Markdown rendering in item notes. Requires table view.                                | `false`                                     |
| `AUTO_ARCHIVE_PLEDGES`         | Automatically archives pledged items.                                                         | `false`                                     |
| `CUSTOM_HTML_LOGIN`            | Custom HTML snippet injected into the login page.                                             | unset                                       |
| `CUSTOM_HTML_WISHLISTS`        | Custom HTML snippet injected into wishlist pages.                                             | unset                                       |
| `CUSTOM_CSS`                   | Filename of a custom stylesheet to load.                                                      | unset                                       |
| `GOOGLE_CLIENT_ID`             | Legacy Google OAuth client ID alias for OIDC.                                                 | unset                                       |
| `GOOGLE_CLIENT_SECRET`         | Legacy Google OAuth client secret alias for OIDC.                                             | unset                                       |
| `OIDC_CLIENT_ID`               | OpenID Connect provider client ID.                                                            | unset                                       |
| `OIDC_CLIENT_SECRET`           | OpenID Connect provider client secret.                                                        | unset                                       |
| `OIDC_AUTHORIZATION_URL`       | OIDC authorization endpoint URL.                                                              | `https://accounts.google.com/o/oauth2/auth` |
| `OIDC_TOKEN_URL`               | OIDC token endpoint URL.                                                                      | `https://oauth2.googleapis.com/token`       |
| `OIDC_USERINFO_URL`            | Optional OIDC userinfo endpoint URL.                                                          | unset                                       |
| `OIDC_ISSUER`                  | OIDC issuer URL.                                                                              | `https://accounts.google.com`               |
| `OIDC_PROVIDER_NAME`           | Display name for the OIDC provider.                                                           | `Google`                                    |
| `OIDC_AUTO_CREATE_USER`        | Automatically creates users after successful OIDC login.                                      | `false`                                     |
| `UPLOAD_PFP_MAX_SIZE`          | Maximum profile picture upload size in MB.                                                    | `5`                                         |
| `PLEDGE_SUGGEST`               | Allows pledge-only users to suggest wishlist items.                                           | `false`                                     |
| `SUGGESTIONS_ENABLED`          | Enables all wishlist item suggestions globally.                                               | `false`                                     |
| `ADMIN_CAN_EDIT_ALL_WISHLISTS` | Allows admins to edit, archive, remove, and reorder items on any wishlist.                    | `false`                                     |

## Operational Checklist

- Mount and back up persistent storage.
- Set a stable `SECRET`.
- Use HTTPS when the app is reachable over the internet.
- Avoid exposing `DB_EXPOSE_PORT` publicly.
- Keep the image or source checkout updated.
- Test `ROOT_URL` carefully when hosting under a subpath.
