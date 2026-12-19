# Blanket Run design system

**Register:** hybrid. Public and authentication surfaces are warm and editorial; the signed-in workspace is a quiet operational product.
**Direction:** *Help, made human.* Bone paper, ink type, a vermilion stamp and documentary photography. Square edges, few rules, real records. The public page explains the work in one screen; the workspace names the next action in plain words.
**Token sources:** `apps/web/src/styles/tokens.css` (CSS custom properties) and `apps/web/tailwind.config.js` (Tailwind theme entries). Components consume Tailwind classes or the CSS variables; they do not repeat raw values.

---

## Color

The palette is a 60–30–10 system: bone/surface carry the page, ink carries type and structure, vermilion marks action and risk. State color is limited to waiting (ochre) and complete (moss). All pairs below were measured against their actual backgrounds.

| Role | Token | OKLCH | Hex | Use |
| --- | --- | --- | --- | --- |
| Canvas | `--color-bone` | `oklch(0.940 0.001 106.4)` | `#EBEBEA` | Page background, metric cells |
| Surface | `--color-surface` | `oklch(0.976 0.001 106.4)` | `#F7F7F6` | Inputs, light panels |
| Sunken | `--color-sunken` | `oklch(0.910 0.004 91.4)` | `#E2E1DE` | Hover fills, skeleton bars |
| Hairline | `--color-line` | `oklch(0.848 0.009 91.5)` | `#CFCDC7` | Dividers, table rows, decorative borders |
| Control edge | `--color-control` | `oklch(0.607 0.010 84.6)` | `#85827C` | Input and checkbox boundaries |
| Ink | `--color-ink` | `oklch(0.159 0.000 89.9)` | `#0D0D0D` | Primary type, primary buttons |
| Muted | `--color-muted` | `oklch(0.475 0.008 88.7)` | `#5E5C57` | Body and supporting copy |
| Subtle | `--color-subtle` | `oklch(0.518 0.009 80.7)` | `#6B6863` | Meta labels and timestamps |
| Accent | `--color-accent` | `oklch(0.605 0.205 30.8)` | `#E23D28` | Primary accent, danger fill |
| Accent hover | `--color-accent-hover` | `oklch(0.655 0.161 31.0)` | `#E26450` | Accent hover |
| Accent strong | `--color-accent-strong` | `oklch(0.550 0.189 30.6)` | `#C83220` | Strong red, large figures |
| Accent deep | `--color-accent-deep` | `oklch(0.485 0.167 30.3)` | `#A9291B` | Small red text |
| Accent darkest | `--color-accent-darkest` | `oklch(0.416 0.137 30.5)` | `#872317` | Error text on soft red |
| Accent soft | `--color-accent-soft` | `oklch(0.963 0.013 35.7)` | `#FBF0ED` | Critical / rejected background |
| Pending | `--color-pending-strong` | `oklch(0.397 0.083 77.7)` | `#5F4000` | Waiting and urgent text |
| Pending fill | `--color-pending-bg` | `oklch(0.959 0.016 86.4)` | `#F6F1E6` | Waiting / urgent background |
| Complete | `--color-complete-strong` | `oklch(0.370 0.051 145.4)` | `#2E472F` | Completed / delivered text |
| Complete fill | `--color-complete-bg` | `oklch(0.957 0.008 139.4)` | `#EEF2ED` | Completed / delivered background |

**Contrast rules**

- Small red text uses `vermilion-700` (`#A9291B`). `vermilion-500` is for fills, markers and display-size figures only. Accent buttons use ink text on vermilion.
- The supplied secondary `#888888` was not used for small copy because it measures below 4.5:1 on bone. The authored `--color-subtle` is `#6B6863`.
- Color never carries state alone. Every status label includes text and a square marker.
- The entire interface reads in grayscale; vermilion is emphasis, not the only signal.

---

## Typography

**Display:** Fraunces (variable, normal + italic, 400–700). Public headlines, auth titles and the wordmark.
**UI/body:** Archivo (400–700). Product page titles, section headings, labels, tables, controls and metadata.
**Numeric:** Archivo with `font-variant-numeric: tabular-nums` through `.data-number`.

| Token | Size | Use |
| --- | --- | --- |
| `text-label` | 11px | Badges, compact status text |
| `text-meta` | 12px | Navigation, field labels, metadata, supporting copy |
| `text-body` | 13px | Default product copy, tables |
| `text-lead` | 15px | Public supporting copy |
| `text-title` | 24px | Mobile product page titles |
| `text-display-xs` | 30px | Desktop product page titles |
| `text-display-lg` | 36px | Public section headings |
| `text-display-5xl` / `6xl` | 52px / 56px | Public headline |

**Rules**

- Public pages may use Fraunces for headlines. Product page titles use Archivo at 24–30px. Section headings inside the workspace use Archivo at 15px.
- There is no uppercase UI vocabulary. Buttons, labels, table headings, navigation and status text are sentence case.
- Body measure stays under ~65ch. Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`.
- Inputs are 16px below 640px to prevent iOS zoom.
- References such as `REQ-2026-8BBD5D` are secondary metadata, never the primary label for a person, place or task.

---

## Spacing and layout

- Base rhythm: **4px**. Component spacing: 8–20px. Section spacing: 32–40px. Page gutters: 16px mobile, 24px tablet, 40px desktop.
- Max page width: `90rem` (`max-w-ledger`).
- Public composition: a short hero with one message and three participation paths, a three-step explanation, real community activity, one closing action, a simple footer.
- Product composition: task-led sections and tables with fewer dividing lines. Section separation is usually spacing alone; a hairline appears when it helps scanning.
- No decorative wrappers or card grids. A section is never a card unless the content is genuinely discrete and self-contained.
- Mobile: tables recompose into stacked records with the same actions. The page itself never scrolls horizontally.

## Shape, border and depth

- Radius: **0** for controls and surfaces. Circles are reserved for loading indicators and native radios.
- Borders: 1px hairline for separation, 1px control border for inputs, 2–3px focus perimeter. Table and section rules use line, not ink, except where a stronger boundary is doing real work.
- Shadows: none for surfaces, cards, buttons or tables. A single overlay shadow is used only by toasts.
- No gradients, glass, glow or decorative texture.

## Buttons

| Variant | Fill / border | Text | Use |
| --- | --- | --- | --- |
| Primary | Ink fill | Bone | A clear action that is not the single most important one |
| Accent | Vermilion fill | Ink | The one consequential action on a screen |
| Secondary | Transparent, ink border | Ink | Refresh, filters, secondary navigation |
| Ghost | Transparent | Ink | Low-commitment actions |
| Danger | Vermilion fill | Ink | Confirmed destructive action |
| Danger outline | Vermilion border | Vermilion deep | Entry to cancellation or rejection |

- Sizes: `sm` 36px, `md` 40px, `lg` 44px. On coarse pointers, `sm`/`md` grow to 44px.
- Hover changes color; active darkens. Focus is a 2px vermilion outline with 2–4px offset. Disabled states lower contrast and block interaction.
- Labels are sentence case and name the outcome: “Confirm supplies”, “I can deliver this”, “Cancel request”, “Save changes”.

## Status vocabulary

| Domain state | Label |
| --- | --- |
| Request pending | Waiting for review |
| Request approved | Approved |
| Request allocated | Supplies confirmed |
| Request fulfilled | Completed |
| Request rejected | Not approved |
| Delivery available | Needs a volunteer |
| Delivery claimed | Volunteer assigned |
| Delivery picked up | Collected |
| Delivery in transit | On the way |
| Delivery delivered | Delivered |
| Priority high | Urgent |
| Priority critical | Very urgent |

Waiting and urgent use ochre. Supplies confirmed uses ink fill. Completed and delivered use moss. Not approved and very urgent use vermilion. No status is communicated by color alone.

## Photography

- Two real documentary images are used on the public page: volunteers sorting donated clothing (U.S. Navy, public domain) and winter clothing and blankets waiting to be sorted (Kim Siever, CC0). Credits live in `ATTRIBUTION.md` and the footer.
- One treatment across both: local JPEGs, muted grayscale, 1px line, short factual caption. No filters that imply a different event.
- Images show the work, not people receiving aid in distress. No posed charity advertising, no generic illustrations and no fabricated community scenes.
- Captions say when an image is an archive photo. Photography never implies that the people shown are Blanket Run users.

## Voice

- Short, everyday sentences. Address the reader as “you”. Name the action, object and next step.
- Preferred vocabulary: dashboard, community activity, supplies available, shelters supported, deliveries completed, supply requests, add supplies, confirm supplies, one place to coordinate winter relief.
- Avoid: operational record, network record, allocation, reservation, pipeline, handover, units, inventory line, claim a task.
- Empty states say what belongs there and how to fill it. Errors say what happened and what to do next without blaming the reader.

## Motion

- 120–160ms color transitions on controls. Toast enters over 140ms. No entrance choreography, scroll reveals, parallax, bounce or layout animation.
- `prefers-reduced-motion: reduce` cuts all durations to 0.01ms and disables smooth scrolling.
- Loading is communicated by compact skeletons or a spinner; spinners remain readable under reduced motion.

## Anti-references

This system does not use: gradient hero text, purple/blue tech gradients, glass panels, floating stat cards, uniform icon-card grids, pill-shaped badges and buttons, oversized centered hero stacks, decorative illustrations, fake charts, shadow-heavy dashboards, or a card around every section. It does not put display type in operational labels, uppercase tracking in product chrome, or technical system language in front of ordinary users.

The reference feeling is a **local winter relief network**: warm, practical, specific and accountable. The homepage should be understood in five seconds; the dashboard should make the next task obvious.
