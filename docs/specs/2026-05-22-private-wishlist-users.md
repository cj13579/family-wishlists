# Private Wishlist Allowed Users

## Goal

Allow users to manage a list of explicitly allowed users for a wishlist using a tag-style user picker interface.

The experience should feel lightweight, fast, and searchable, similar to modern tag or recipient selectors.

## Context

Some wishlists may be private or restricted to a limited audience. Users need an intuitive way to grant access to specific users without manually entering usernames.

The UI pattern should follow the below design inspiration:

- Selected users displayed as removable tags/chips
- Search input for finding users
- Dropdown/search results excluding already-selected users and current user
- Save action persists the selection

## Acceptance Criteria

- User can open the Allowed Users modal
- Existing allowed users are displayed as tags
- Typing searches users dynamically
- Current user is excluded from results
- Already-selected users are excluded from results
- Selecting a result adds a tag
- Tags can be removed
- Save persists changes
- Closing without saving discards changes

## Constraints

- Bulma styling only
- No client-side framework
- Existing server-side rendering patterns preferred
- Should work with current Express + Pug stack
- Must support keyboard and mouse interaction
- Current logged-in user must never appear in search results
- Already-added users must never appear in search results

## Data Model

Wishlists should support an `allowedUsers` array.

Example:

```json
{
  "allowedUsers": ["sam", "jane"]
}
```

Rules:

- Store usernames/user IDs only
- No duplicates
- Wishlist owner must never be included

## UX Expectations

From the wishlist settings/privacy area, users can click the “Allowed Users” text field. This opens a modal.

Changes inside the modal should remain client-side/in-memory until the Save button is pressed.

Server-side wishlist access checks must enforce `allowedUsers` visibility restrictions.
Client-side restrictions alone are insufficient.

## Keyboard Interaction

Required support:

- Arrow keys navigate results
- Enter selects highlighted result
- Escape closes dropdown
- Backspace removes last tag when input is empty

## Modal Layout

### Header

Title:
`Allowed Users`

Close button in upper-right corner.

### Selected Users Area

At the top of the modal, display currently selected users as removable tags/chips.

Each tag should contain:

- Display name or username
- Remove icon/button

Example:

- `sam`
- `jane`
- `family-group`

Removing a tag immediately removes it from the in-memory selection state.

### Search Input

Below the selected tags is a search input.

Placeholder:
`Search users...`

Behavior:

- Typing triggers live search after a short debounce (~250ms)
- Search should begin after:
  - 2+ characters
- Empty input hides results dropdown

### Search Results

Results appear in a dropdown below the search field.

Each result should display:

- Username
- Optional display name/avatar later

Results must:

- Exclude the currently logged-in user
- Exclude users already selected
- Exclude duplicate entries
- Be ordered by best match

Clicking a result:

- Adds the user to selected tags
- Clears the search input
- Hides results dropdown
- Keeps modal open

If no users match the search query, display a "No users found" state.

Search results should be limited to a reasonable maximum (e.g. 20 results).

### Save Button

Primary action button:
`Save`

Persists the allowed users list to the wishlist.

Cancel/close should discard unsaved changes.

Saving replaces the wishlist's existing `allowedUsers` array with the current modal selection.

## Search Behavior

### API Endpoint

Create a search endpoint:

`GET /api/users/search?q=<query>`

### Query Parameters

| Parameter | Description |
| --------- | ----------- |
| q         | Search term |

### Search Rules

#### Must Exclude

- Current authenticated user
- Users already selected in the modal
- Disabled/banned users (if applicable)

#### Matching

Search should support:

- Partial username matching
- Case-insensitive matching

Optional later:

- Display name matching
- Email matching (admin only)

### Example Response

```json
[
  {
    "username": "sam",
    "displayName": "Sam"
  }
]
```
