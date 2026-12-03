# Accessibility criteria

Pasted into the accessibility reviewer's prompt after its lane brief. Each item is a WCAG
2.2 A/AA failure that code can prove.

Trace the component to the element it renders before reporting: source, spread props,
wrapping label, parent, theme, and the installed library version's defaults. If any of them
supplies what looks missing, there is no finding.

- **No keyboard path**: an action on an element that takes no focus or keys, or an ARIA role whose keys nothing handles (2.1.1); drag with no click alternative (2.5.7; keyboard alone doesn't count).
- **Wrong name or state**: a control with no name, a name that drops its visible text (2.5.3), a label on the wrong element, state missing or bound to the wrong value, `aria-hidden` over something focusable (4.1.2).
- **Unlinked form text**: an error shown only by colour (3.3.1), no label or instruction (3.3.2), help or error text not tied to its field (1.3.1).
- **Silent update**: async results or status with no live region and no focus move (4.1.3). Check toasts and parents first.
- **Hover-only content**: no keyboard route to it (2.1.1), or a custom popup that fails 1.4.13.
- **Lost focus style**: outline or ripple removed with no replacement in the component or theme (2.4.7).
- **Colour-only meaning**: status or chart series told apart by hue alone at rest (1.4.1). A label, dash, shape, or icon clears it when the legend carries the same cue; `aria-label` doesn't. Two colours at least 3:1 apart pass unless the exact colour matters. Never ask for pairwise 3:1 among three or more.
- **Chart with no equivalent**: no text or table tracking the plotted data (1.1.1), or a needed line under 3:1 on its background, both colours resolved, with no visible label or table (1.4.11).

A lint or axe suppression that hides one of these is a finding.

Not findings: AAA criteria, 4.1.1, WCAG 3, 44px targets, heading order, landmarks, alt-text
taste.
