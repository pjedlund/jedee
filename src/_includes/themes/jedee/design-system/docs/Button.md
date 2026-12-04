# Button

One block with every variant as a data attribute, never a modifier class.

The default button is pale with slate text in the light theme and slate with pale text in the dark theme. Colors derive from `--button-bg` through `color-mix()`, so a variant sets the background and the text, border and hover colors follow. Every button has squircle medium corners (`--border-radius-medium`). That is why there is no `--button-hover-bg` to set: change the background and the rest stays in proportion.

## When to use

For actions and for links that should read as actions. Ordinary links inside prose stay links — the orange underline already carries them.

## Variants

- `data-button-variant="primary"` — the orange accent. At most one per view.
- `data-button-variant="secondary"` — the blue accent.
- `data-button-variant="tertiary"` — the page background tinted with accent green. Used for the draft badge.
- `data-ghost-button` — background drops to the page, border to the text color.
- `data-button-radius="pill"` — a pill instead of the squircle corners.
- `data-button-radius="hard"` — square corners.
- `data-small-button` — uppercase and tracked. Geometry matches the nav's MENU trigger; keep the two in step.
- `data-icon` — icon only. Holds a 48×48 hit area for WCAG 2.5.5 even though the glyph is small.

An outbound button (`href` starting `http`) inside prose or on the design system page gets the ↗ in its text color, at 60% at rest and full on hover.

## What the consumer provides

An icon-only button needs a real `.visually-hidden` label — a `data-tooltip` is generated content and is not a reliable accessible name. `aria-current="page"` and `aria-pressed="true"` take the hover treatment automatically.
