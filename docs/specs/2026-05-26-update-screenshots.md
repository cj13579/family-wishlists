# README Screenshot Refresh

## Goal

Refresh the screenshots used in the project README so they accurately reflect the current application UI and improve the overall first impression of the repository.

Repository: cj13579/family-wishlists

## Context

The README is one of the primary entry points for new users, contributors, and self-hosters evaluating the project.

Several screenshots are outdated and no longer reflect the current:

- UI styling
- Wishlist features
- Multi-list functionality
- Mobile responsiveness
- Theme support
- Navigation structure

Updated screenshots should present the application as polished, modern, and actively maintained.

## Requirements

### Screenshot Coverage

The updated README should include screenshots for:

1. Home/dashboard view
2. Wishlist view
3. Multiple wishlists (if implemented)
4. Item creation/edit flow
5. Suggestion functionality
6. Mobile responsive layout
7. Theme examples (if theme switching exists)
8. Login/authentication screen
9. Admin or profile settings page (optional)

## Screenshot Standards

### General

- Use realistic sample/demo data
- Avoid empty states unless intentionally demonstrating them
- Use consistent browser window sizes
- Use consistent theme selection across screenshots unless demonstrating themes
- Ensure screenshots are crisp and high resolution
- Crop screenshots cleanly
- Avoid exposing personal information, emails, or secrets

### Visual Quality

- Prefer screenshots with balanced spacing and populated content
- Avoid screenshots with debugging banners or development artifacts
- Ensure dropdowns/modals are intentionally opened when useful
- Avoid duplicated screenshots that show nearly identical views

### Mobile Screenshots

- Include at least one mobile-width screenshot
- Prefer realistic mobile viewport dimensions
- Ensure responsive layout is visually correct

## README Changes

### Existing Images

- Replace outdated screenshots
- Remove screenshots that no longer represent current functionality
- Ensure all image paths remain valid
- Remove unused image assets from the repository

### Organization

- Group screenshots into logical sections
- Add short captions where helpful
- Keep README skimmable and not image-heavy

Suggested structure:

```md
## Screenshots

### Dashboard

[screenshot]

### Wishlists

[screenshot]

### Mobile Experience

[screenshot]
```

## Implementation Notes

### Screenshot Generation

Preferred approaches:

- Run the application locally with seeded/demo data
- Use Playwright or Puppeteer to automate screenshots where practical
- Use consistent viewport sizes for reproducibility

Suggested viewport sizes:

- Desktop: 1440x900
- Tablet: 1024x768
- Mobile: 390x844

### Asset Storage

- Store screenshots in a dedicated directory "/screenshots"
- Use descriptive filenames

Examples:

- dashboard.png
- wishlist-mobile.png
- item-edit-modal.png

## Acceptance Criteria

- README screenshots reflect the current UI
- All screenshots render correctly on GitHub
- Images are optimized and not excessively large
- Mobile layout is represented
- No broken image links exist
- Obsolete screenshot assets are removed
- README remains readable and visually balanced

## Optional Enhancements

### Automated Screenshot Pipeline

Consider adding a script to:

- Start the application
- Seed demo data
- Capture screenshots automatically
- Save screenshots to the docs/images directory

This would make future README refreshes significantly easier.

### Animated Media

Optionally include:

- GIFs
- Short demo recordings
- Feature walkthrough clips

Use sparingly to avoid bloating the README.
