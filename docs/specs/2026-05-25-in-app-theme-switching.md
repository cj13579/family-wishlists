# In-App Theme Switcher

## Goal

Allow each user to choose their preferred application theme from their profile page.

Currently, the application theme is controlled globally by an administrator using an environment variable. This feature moves theme preference to the user level while preserving the current admin-configured theme as the default fallback.

## Context

The application currently applies a single global theme configured through an environment variable.

This feature introduces per-user theme preferences using themes provided by Bulmaswatch while preserving the existing environment variable as the application-wide default fallback.

## Requirements

### User Experience

- Users can select a theme from their profile page.
- Theme options are shown in a dropdown/select field.
- The selected theme is saved when the user updates their profile.
- The chosen theme is applied across the application after saving.
- The chosen theme persists across sessions and devices.
- Users who have not selected a theme use the current application default.
- Theme should be applied during initial server-side render to avoid visible theme flashing during page load.

## Theme Options

The available themes must come from Bulmaswatch.

Bulmaswatch provides an API endpoint that returns the available themes and their CSS URLs:

`GET https://jenil.github.io/bulmaswatch/api/themes.json`

Each returned theme includes fields such as `name`, `preview`, `thumb`, `css`, `scss`, and `scssVariables`.

The Bulmaswatch theme list is the source of truth for valid themes.

Only themes present in the locally configured Bulmaswatch theme list may be selected or persisted.

## Recommended Implementation

Do not call the Bulmaswatch API on every request. Theme CSS files are stored and served locally by the application. The application must not depend on Bulmaswatch availability during runtime.

Instead, maintain a local cached/generated list of themes from the Bulmaswatch API. Each user preference should store the theme key/slug, for example:

```js
{
  theme: 'darkly'
}
```

## Fallback Behaviour

Theme resolution order:

1. User’s saved theme preference
2. Admin-configured default theme environment variable
3. Application hardcoded default, likely `light`

## Acceptance Criteria

- User can see a theme selector on their profile page.
- Theme selector shows all configured Bulmaswatch themes.
- Current saved theme is pre-selected.
- User can change their theme and save their profile.
- Saved theme is persisted to the user document.
- Application renders with the saved theme on subsequent pages.
- If the user has no saved theme, the environment variable theme is used.
- If the environment variable is missing or invalid, the app falls back to `light`.
- Invalid submitted theme values are rejected or ignored safely.
- Theme is applied server-side during page render, not only after client-side JavaScript runs.
- Existing administrator environment variable continues to work as the default theme.
- Available themes match the themes provided by Bulmaswatch.
- Theme values are validated against the Bulmaswatch theme list.
- Theme CSS files are stored and served locally by the application.
- The application does not depend on calling the Bulmaswatch API during normal page loads.
- Theme preference is persisted in the user database, not only in session state.
- Existing deployments must continue functioning without requiring database migrations.
- Users without a saved theme preference should automatically continue using the administrator-configured default theme.

## Suggested Data Model

Add a nullable theme preference to the user document:

```js
{
  _id: "username",
  theme: "darkly"
}
```

## Validation Rules

- Theme values are case-sensitive.
- Invalid theme values must not be persisted.
- Removing a user theme preference should revert the user to the application default theme.

## Out of Scope

- User-created custom themes
- Theme editing/customization
- Per-page themes
- Automatic OS/browser theme detection
- Live preview without page refresh
