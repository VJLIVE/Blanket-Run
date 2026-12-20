# Blanket Run design system

**Direction:** Human, local and dependable. Blanket Run is a coordination platform for winter essentials: shelters request supplies, collection centres share what is available, and volunteers move confirmed deliveries.

**Token sources:** `apps/web/src/styles/tokens.css` and `apps/web/tailwind.config.js`. Shared controls and page patterns live in `apps/web/src/components/ui.tsx`.

## Colour

| Purpose | Token | Value |
| --- | --- | --- |
| Warm page canvas | `--color-canvas` | `#F5F2EA` |
| Brand bone | `--color-bone` | `#EBEBEA` |
| Light surface | `--color-surface` | `#FFFDF8` |
| Sunken surface | `--color-sunken` | `#E9E4D9` |
| Primary text | `--color-ink` | `#0D0D0D` |
| Supporting text | `--color-muted` | `#4B574F` |
| Secondary text | `--color-subtle` | `#5D675F` |
| Community forest | `--color-forest` | `#28523D` |
| Deep forest | `--color-forest-deep` | `#173A2B` |
| Brand vermilion | `--color-accent` | `#E23D28` |
| Pending state | `--color-pending` | `#7A5200` |
| Complete state | `--color-complete` | `#3D5C3F` |

Use forest for navigation, headings, primary actions and trusted operational status. Vermilion marks consequential actions and urgency; pair its button fill with ink text. Pending and completed states also include readable text labels, so colour is never the only signal. Keep body text at accessible contrast and use `--color-subtle` rather than the original low-contrast `#888888` for small copy.

## Typography

Use the local system sans-serif stack for navigation, headings, body copy, forms, tables and status. Display headings are bold and compact; serif typography is not a default product style. Use tabular numerals for quantities and dates through `.data-number`. Keep paragraphs to a readable measure and allow long labels to wrap instead of forcing horizontal overflow.

The site uses system fonts and does not depend on remote font delivery. Mobile form controls remain at least 16px to prevent browser zoom.

## Layout and components

- Use the `90rem` `max-w-ledger` page width and responsive gutters.
- Public pages explain the service, offer the three participation paths, show actual network data, explain supply tracking and provide clear sign-in/join routes.
- The signed-in shell keeps role-specific navigation visible on desktop and provides a keyboard-operable modal menu on small screens.
- Dashboards put the user’s next real-world action before summaries and records. Values come from existing API responses; do not substitute fixtures or imply unsupported impact.
- Use cards for discrete records, dashboard actions and forms. Avoid wrapping every text section in a card or repeating metric grids without a task reason.
- Tables retain semantic headers and use contained overflow at smaller widths. Prefer stacked records where the same information can be read more easily on mobile.
- Buttons, inputs, selects, textareas and menu controls share rounded corners, visible focus, disabled and loading states, and touch-friendly targets.
- Use shared `PageHeader`, `SectionCard`, `Badge`, `Alert`, `EmptyState`, `Pagination` and skeleton components rather than creating one-off visual patterns.

## Photography

The public website uses locally stored, documentary photographs with verified open licences:

- Volunteers sorting donated clothing — U.S. Navy, public domain.
- Winter clothing and blankets waiting to be sorted — Kim Siever, CC0.

Credits appear in `ATTRIBUTION.md` and alongside public photography. Captions describe the image as archival; it does not imply the pictured volunteers are Blanket Run users. Images show community work without identifying people receiving aid or using distress as decoration. Do not invent beneficiaries, partnerships, endorsements or impact.

## Accessibility and interaction

- Use semantic headings, landmarks, fieldsets and table headers; every field has a visible label.
- Keep keyboard focus visible, preserve browser-native radio and form behaviour, and use `aria-current` for active navigation and registration progress.
- Errors identify the problem and remain exposed as alerts; loading and refresh states are announced.
- Respect `prefers-reduced-motion`. Use colour and layout changes for interaction, not animation as required feedback.
- Check the homepage, authentication, and authenticated shell at 1440px, 768px, 390px and 320px. No page-level horizontal overflow is acceptable.
