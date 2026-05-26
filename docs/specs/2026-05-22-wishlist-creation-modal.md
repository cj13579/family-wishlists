# Multi Wishlist UX Polish

## Goal

Move the "Create Wishlist" section into a modal that appears when a user clicks a "Create Wishlist" button.

## Constraints

- Bulma styling only
- No client framework

## Acceptance Criteria

- The create wishlist form should be displayed inside a Bulma modal
- The modal should appear when the user clicks a "Create Wishlist" button
- The button should be placed in the top right corner of the user card
- The modal should be dismissible via:
  - the close button
  - clicking the modal background
  - the escape key
- Existing form validation and submission behavior must remain unchanged
- Existing create wishlist functionality must remain backward compatible
- The modal must remain usable on mobile devices

## UX Expectations

- The "Create Wishlist" button should be visually prominent
- Focus should move to the wishlist name input when the modal opens
- The modal should close after successful wishlist creation
- Validation errors should appear within the modal

## Out of Scope

- AJAX form submission
- Multi-step wishlist creation
- Client-side validation changes
