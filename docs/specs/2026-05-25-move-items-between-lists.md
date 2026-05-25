# Move Wishlist Items Between Lists

## Goal

Allow a user to move an item from one of their wishlists to another of their own wishlists.

## Context

Users can now maintain multiple wishlists. Items are currently stored inside a single wishlist document, and users can reorder, archive, restore, pledge, unpledge, edit, and delete items within that document.

When a user puts an item on the wrong list, there is no direct way to move it to another list. The user must recreate the item on the destination list and delete the original, which risks losing notes, product data, pledge state, archive state, and stable item identity.

This feature should provide a server-rendered way to transfer an existing item between wishlist documents while preserving the item data.

## Constraints

- Bulma styling only.
- No client framework.
- Forms must work without JavaScript.
- Use existing wishlist routes, templates, and `Wishlist` / `WishlistManager` patterns.
- Authorization must be enforced server-side.
- Existing wishlist item ids must remain stable.
- Existing deployments must continue functioning without database migrations.
- Moving an item must not expose private wishlist names or existence to unauthorized users.

## Definitions

- Source list: The wishlist currently containing the item.
- Destination list: The wishlist that will receive the item.
- Movable item: An item the current user is allowed to move out of the source list.
- Active wishlist: a wishlist that is not archived.

## User Experience

- On the wishlist item controls, owners can choose another of their own active wishlists as the destination.
- The destination selector should not include the current source list.
- The destination selector should not include archived wishlists.
- The move action should use a normal POST form.
- After a successful move, the user should return to the destination wishlist or the source wishlist with a success flash. The implementation should choose one behavior and keep it consistent.
- If the user has only one active wishlist, move controls should not be shown.
- Mobile layouts should remain usable in both table and card views.
- JavaScript enhancement is optional and must not be required for the feature to work.
- Move controls should only be shown to users who are authorized to move the specific item.

## Data Rules

- The item object should be moved intact from the source wishlist document to the destination wishlist document.
- The existing item id must be preserved.
- The following fields must be preserved:
  - `id`
  - `name`
  - `url`
  - `price`
  - `image`
  - `note`
  - `addedBy`
  - `pledgedBy`
  - `archived`
- The moved item should be appended to the end of the destination list by default.
- Moving an archived item should preserve its archived state.
- Moving a pledged item should preserve its pledge state.
- Moving a suggested item should preserve its `addedBy` value.
- The move operation must not require schema changes to existing wishlist documents or wishlist item objects.
- The destination wishlist id provided in POST data must not be trusted.
- The server must independently:
  - fetch the destination wishlist
  - validate ownership/permissions
  - validate non-archived state
  - validate destination differs from source
- Moved items should be appended to the end of the destination wishlist items array.

## Authorization Rules

- Wishlist owners may move items between their own active wishlists.
- Users who suggested an item may move their own suggested item between active wishlists owned by the same user, provided the item has not yet become visible to the wishlist owner.
- Suggestors must not gain visibility into wishlists they could not otherwise access.
- Application administrators with existing global wishlist edit permissions may move items between wishlists they are authorized to edit.
- Pledge-only users must not receive new list-management abilities beyond existing wishlist behavior.
- Guests and public users must not be able to move items.
- A user must not be able to move an item into a wishlist they do not own or otherwise have permission to edit.
- A user must not be able to move an item out of an archived wishlist.
- A user must not be able to move an item into an archived wishlist.
- If the destination wishlist is missing, archived, unauthorized, or otherwise invalid, the request must fail safely.
- Wishlist owners may move suggested items added by another user only after the item is visible to them under normal wishlist rules.
- Hidden suggested items may only be moved by the original suggestor.

### Suggested Item Rules

- Suggested items that are still hidden from the wishlist owner retain their original suggestor ownership semantics.
- The original suggestor may move their hidden suggested items between eligible wishlists belonging to the same owner.
- Once a suggested item becomes visible to the wishlist owner, normal wishlist ownership rules apply.

## Acceptance Criteria

- A wishlist owner with at least two active wishlists can move an item from one list to another.
- The move control lists only the owner’s other active wishlists.
- The item disappears from the source wishlist after a successful move.
- The item appears at the end of the destination wishlist after a successful move.
- Item data is preserved exactly, including pledge and archive state.
- Invalid destination wishlist ids are rejected safely and are not persisted.
- Unauthorized users cannot move items between lists by crafting POST requests.
- Private wishlist names are only shown to users who are authorized to see them.
- The feature works with JavaScript disabled.
- Existing item reorder, archive, restore, pledge, unpledge, edit, and delete actions still work.
- Existing deployments do not require a migration.
- User-facing text is localized through `src/languages/en-us.ts`.
- `npm run build` passes.
- The move operation must behave atomically from the user perspective.
- An item must never exist in both lists after a successful operation.
- An item must never disappear from both lists due to partial persistence failure.
- If persistence fails, neither wishlist should be modified.
- After a successful move, the user lands on the destination list.
- A suggestor can move their own hidden suggested item between eligible active wishlists owned by the same wishlist owner.

## Implementation Notes

- Add the transfer behavior to `src/structures/Wishlist.js` or a nearby wishlist-domain helper rather than duplicating document mutation logic in routes.
- Prefer a method that fetches both wishlist documents, validates ownership and archive state, removes the item from the source list, appends it to the destination list, and persists both documents.
- Use PouchDB revision handling carefully. If either document has changed, fail with the existing conflict messaging pattern rather than dropping updates.
- Consider `db.bulkDocs()` for the two-document write, but account for partial failure behavior and surface a safe error.
- Reuse `_CC.wishlistManager.get()` / `getById()` style lookup if available, and validate with `canEditDoc()` where it matches the rule.
- Route shape should follow current wishlist POST route conventions, for example:
  - `POST /wishlist/:user/:wishlistId/move-to-list/:itemId`
  - Body: `destinationWishlistId`
- The route should redirect back to an appropriate wishlist page with flash messages.
- Template changes belong in `src/views/wishlist.pug`.
- Keep the control compact. A dropdown plus submit button is acceptable; a modal is not required.
- If the destination selector appears in repeated item rows/cards, avoid loading or computing destination lists repeatedly per item.

## Edge Cases

- Source and destination wishlist ids are the same.
- Destination wishlist id is empty.
- Destination wishlist does not exist.
- Destination wishlist belongs to another user.
- Destination wishlist is archived.
- Source wishlist is archived.
- Item id does not exist in the source list.
- Item is already pledged.
- Item is archived.
- Item was suggested by another user.
- Source or destination document changes between render and submit.
- Implementations must detect destination item id collisions before persistence.
- A suggestor attempts to move an item after it becomes visible to the wishlist owner.

## Out of Scope

- Copying items between lists.
- Moving multiple items at once.
- Drag-and-drop between lists.
- Cross-user item transfer.
- Changing item ownership while moving.
- Reordering during the move.
- Moving items into archived wishlists.
- Live preview or JavaScript-only movement.

## Open Questions

- Should suggested items added by another user be movable by the wishlist owner before they are accepted or edited?
