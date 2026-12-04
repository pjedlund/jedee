# Tooltip

A label under an icon-only control, on hover and on keyboard focus.

Content comes from `data-tooltip`. It is CSS-only — there is no script and no timer.

## When to use

Only on a control whose meaning is carried by an icon alone. Never as a substitute for a visible label on anything that has room for one, and never for text that matters: generated content is not a reliable accessible name, so the control still needs a `.visually-hidden` label.

## Placement

Centered below the control by default. Two exceptions combine freely:

- `data-tooltip-align="start"` / `"end"` — anchor to that edge. A centered tooltip on a control at the page edge overflows the viewport.
- `data-tooltip-position="top"` — open upward. A hidden tooltip still takes part in layout, so one below a control near the foot of the page adds dead scroll.

A small arrow (`::before`) always sits at the control's center, on the side the tooltip opens, so it points at the control in all six combinations without a separate rule for each.

## Behaviour worth knowing

A control marked `aria-current` shows no tooltip — it is inert on the page you are already on. Pressing a control dismisses its tooltip, which would otherwise sit under the cursor; the control's script clears that when the pointer or focus leaves.
