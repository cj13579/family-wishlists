# Multiple Wishlists per User

Status: Draft
Owner: Chris
Created: 2026-05-21

## Goal
The purpose of this feature is to allow users to have multiple wishlists.

## Context
At the moment there is a one-to-one relationship between users and wishlists. This means that a user must stick everything on one list. This isn't always appropriate. For example, a user might want some specific things for their birthday, some things for Christmas, and others for an upcoming vacation. In some instances, the user may want for their wishlist to be a private list, only visible to themselves or a select number of other users.


## Definitions

- Wishlist: A collection of wishlist items owned by a user
- Default Wishlist: The primary wishlist for a user
- Archived Wishlist: A hidden but recoverable wishlist

## Constraints
- Bulma styling only
- No client framework
- Upgrades to the database must be automatic when starting a new version

## Wishlist Naming Rules

- Names are required
- Max length: 256 characters
- Duplicate names are allowed
- Names are case preserving
- Emojis are allowed

## Data Model

A wishlist should contain:
- id
- ownerUserId
- name
- description (optional)
- visibility (public/private)
- allowedUsers[]
- items[]
- createdAt
- updatedAt
- archivedAt

Migration must create exactly one default wishlist for each existing user. This wishlist must contain all items from the user's existing wishlist. Migrated default wishlists should be named "Wishlist" unless a better existing display name is available.

A wishlist is considered archived when the "archivedAt" value is not `null`.

Current state:
- Wishlist items are embedded within the user document.

Desired state:
- Wishlist items remain embedded within wishlist documents.

Wishlist items remain embedded objects within the wishlist document and retain stable item ids that are globally unique.

Wishlist ids must be stable and unique.

## Acceptance Criteria
- Users must be able to create new wishlists themselves.
- A user can only create a wishlist for themselves
- Other users, unless suggestions are disabled, can add items to all wishlists that they can see
- When a wishlist is private, by default only the owning user can see the list
- When named users are added to a private list, only those users and the owning user can see the list.
- Wishlists can be renamed
- Users may not delete their final remaining wishlist.
- Wishlist visibility can be changed after creation.
- Database migrations must be idempotent and safe to run multiple times.
- Users should never observe partially migrated wishlist data.
- Wishlist ownership cannot be changed after creation.
- Wishlist owners and application administrators may archive or delete wishlists.
- Archived wishlists do not count towards a user's wishlist count
- Users must not be able to discover the existence of private wishlists unless explicitly allowed.
- Wishlists should be ordered by: default list first, then creation date descending.
- Existing wishlist items must be migrated intact, including suggestions and pledge state.


## Non-Functional Requirements

- Existing wishlist functionality must remain backward compatible
- Existing non-wishlist urls should continue functioning
- Permission checks must be enforced server-side
- Wishlist visibility must never rely solely on UI hiding
- No additional frontend build tooling
- All users, including pledge only users, must have at least one wishlist at all times.
- Existing wishlist item ordering must be preserved during migration.
- Each user has exactly one default wishlist.
- The first wishlist created for a user becomes the default wishlist.
- The default wishlist cannot be deleted until another wishlist is promoted to default
- Wishlist migrations should log progress and failures clearly.
- Migrated default wishlists should be named "Wishlist" unless a better existing display name is available.


## Routing Expectations

Existing wishlists will receive generated wishlist ids during migration. They will then follow the below routing rules:

New routes for viewing wishlists will be /wishlist/:userId/:wishlistId

## Authorization Rules

| User Type                 | View         | Edit Wishlist | Add Suggestions |
| ------------------------- | ------------ | ------------- | --------------- |
| Owner                     | Yes          | Yes           | Yes             |
| Allowed User              | Yes          | No            | Yes             |
| Other Authenticated Users | Public Only  | No            | Public Only     |
| Anonymous Users           | Configurable | No            | Configurable    |


## UX Expectations

- Users should see a list selector when viewing their own wishlists
- Creating a wishlist should happen from the existing wishlists page
- Private wishlists should display a visibility indicator (a padlock emoji, for example)
- Mobile layout must remain usable but this is not a priority
- Existing wishlist URLs should redirect to the user's default wishlist where possible.

Archived wishlists:
- Do not appear in standard wishlist navigation or listing views
- Remain accessible to owners
- Preserve all items and suggestions
- Can be restored
- Only visible to the owner or an application administrator
- Are read-only

Deleted wishlists:
- Are permanently removed
- Remove all associated wishlist items
- Cannot be restored

Wishlist visibility determines who can see a wishlist. It does not enable suggestions or pledges when those features are globally disabled.

## Migration Rollback Expectations

If migration fails:
- Existing wishlist data must remain intact
- The application must not start in a partially migrated state

## Out of Scope

The following are not included in this feature:
- Shared ownership
- Collaborative editing
- Nested wishlists
- Wishlist categories/tags
- Public share links
- Wishlist transfer
- Wishlist slugs
- User-controlled wishlist ordering

## Implementation Guidance

Preferred implementation order:
1. Database migration
2. Wishlist document model
3. Authorization layer updates
4. Routing updates
5. Wishlist selector UI
6. Wishlist creation UI
7. Archive/delete flows

