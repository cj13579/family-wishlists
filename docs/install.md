# Installation and Configuration

## Locally
For non-production purposes, the application can be installed and run locally very simply:
```sh
git clone https://github.com/cj13579/family-wishlists
cd family-wishlists
npm install
```

## Docker (Recommended)

```
docker run --detach --name family-wishlists -p 8080:80 --restart always cjb13579/family-wishlists
```

### Docker Compose (even better)

```yml
---
version: '3'
services:
  christmas-community:
    image: cjb13579/family-wishlists
    volumes:
      - ./data:/data
    ports:
      - 8080:80
    environment:
      # Table mode, set to 'false' to revert to box mode
      TABLE: 'true'
      # Single list mode
      # (for weddings, birthdays, etc. only the admin account's list is accessible)
      # Set to 'true' to enable
      SINGLE_LIST: 'false'
      # Some websites (like walmart) send headers that are larger than 8MB in
      # length. If issues are encountered, set the node.js limit to a higher
      # number than 8192
      #NODE_OPTIONS: "--max-http-header-size=32768"
    restart: always
```

## Root URL

If you want put Family Wishlists on a subdirectory, such as `/wishlists`, set `ROOT_URL` to that path. For legacy reasons, `ROOT_PATH` also does this. `ROOT_URL` takes precedence over `ROOT_PATH`.

## Setup

Visit `/` on the HTTP server to add an admin account.

## Default Profile Pictures

To replace the default snowman profile pictures, replace the files in `static/img/default-pfps`. In docker, mount `/usr/src/app/src/static/img/default-pfps`.

## Product Data

Family Wishlistsgets data about products automatically with [Wingysam/get-product-data](https://github.com/Wingysam/get-product-data). Please submit pull requests for new sites or fixes for changes to existing sites!

## Configuration Reference

| Property                       | Description                                                                                | Default                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `DB_PREFIX`                    | Where to store databases. Can be a CouchDB-compatible server or local directory.           | `dbs/`                                      |
| `DB_LOG_FILE`                  | Location of the database log file for debugging.                                           | `/dev/null`                                 |
| `DEFAULT_FAILURE_REDIRECT`     | URL to redirect users to when login is required.                                           | `/login`                                    |
| `PORT`                         | Port the application listens on.                                                           | `80`                                        |
| `DB_EXPOSE_PORT`               | Exposes the internal PouchDB with CouchDB API and Fauxton browser. Leave empty to disable. | *(empty / disabled)*                        |
| `PROXY_SERVER`                 | Proxy server used for item data requests. Leave empty to disable.                          | *(empty / disabled)*                        |
| `SECRET`                       | Secret string used to sign session cookies. Auto-generated if omitted.                     | *(auto-generated)*                          |
| `SESSION_MAX_AGE`              | How long a user stays logged in, in milliseconds.                                          | `604800000`                                 |
| `SITE_TITLE`                   | Site title shown in the browser title and navigation bar.                                  | `Christmas Community`                       |
| `SHORT_TITLE`                  | Short site title used when shared to a home screen.                                        | `Christmas`                                 |
| `ROOT_URL`                     | Root URL for forms, CSS, and some JS assets. Useful behind proxies or SSO setups.          | `/`                                         |
| `TRUST_PROXY`                  | Defines trusted `X-Forwarded-For` proxy sources.                                           | `loopback`                                  |
| `BULMASWATCH`                  | Bulmaswatch theme to use for styling.                                                      | `default`                                   |
| `UPDATE_CHECK`                 | Enables or disables update notices.                                                        | `true`                                      |
| `PFP`                          | Enables or disables profile picture support.                                               | `true`                                      |
| `LANGUAGE`                     | Default interface language.                                                                | `en-US`                                     |
| `GUEST_PASSWORD`               | Password used to enable guest mode access.                                                 | *(unset)*                                   |
| `SINGLE_LIST`                  | Prevents users from having separate wishlists when enabled.                                | `false`                                     |
| `LISTS_PUBLIC`                 | Allows viewing wishlists without logging in when enabled.                                  | `false`                                     |
| `TABLE`                        | Enables table view for wishlists. Set to `false` for legacy card view.                     | `true`                                      |
| `MARKDOWN`                     | Enables Markdown rendering in item notes. Requires `TABLE=true`.                           | `false`                                     |
| `AUTO_ARCHIVE_PLEDGES`         | Automatically archives pledged items.                                                      | `false`                                     |
| `CUSTOM_HTML_LOGIN`            | Custom HTML snippet injected into the login page.                                          | *(unset)*                                   |
| `CUSTOM_HTML_WISHLISTS`        | Custom HTML snippet injected into wishlist pages.                                          | *(unset)*                                   |
| `CUSTOM_CSS`                   | Filename of a custom CSS stylesheet to load.                                               | *(unset)*                                   |
| `GOOGLE_CLIENT_ID`             | Google OAuth client ID for Google SSO.                                                     | *(unset)*                                   |
| `GOOGLE_CLIENT_SECRET`         | Google OAuth client secret for Google SSO.                                                 | *(unset)*                                   |
| `OIDC_CLIENT_ID`               | OIDC provider client ID.                                                                   | *(unset)*                                   |
| `OIDC_CLIENT_SECRET`           | OIDC provider client secret.                                                               | *(unset)*                                   |
| `OIDC_AUTHORIZATION_URL`       | OIDC authorization endpoint URL.                                                           | `https://accounts.google.com/o/oauth2/auth` |
| `OIDC_TOKEN_URL`               | OIDC token endpoint URL.                                                                   | `https://oauth2.googleapis.com/token`       |
| `OIDC_ISSUER`                  | OIDC issuer URL.                                                                           | `https://accounts.google.com`               |
| `OIDC_PROVIDER_NAME`           | Display name for the OIDC provider.                                                        | `Google`                                    |
| `OIDC_AUTO_CREATE_USER`        | Automatically creates users after successful OIDC login.                                   | `false`                                     |
| `UPLOAD_PFP_MAX_SIZE`          | Maximum allowed profile picture upload size in MB.                                         | `5`                                         |
| `PLEDGE_SUGGEST`               | Allows pledge-only users to suggest items to other users’ wishlists.                       | `true`                                      |
| `SUGGESTIONS_ENABLED`          | Enables or disables all wishlist item suggestions globally.                                | `true`                                      |
| `ADMIN_CAN_EDIT_ALL_WISHLISTS` | Allows admins to edit, archive, remove, and reorder items on any wishlist.                 | `false`                                     |
