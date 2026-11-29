---
name: bd-annotate-screenshot
description: Draw a red box and arrow on the element that proves a check in a screenshot, so a reader sees it without hunting. Use before any screenshot goes into a PR body, review comment or report, when the user asks to annotate, mark, highlight or point at something in an image, and from browser-tester Step 7a.
---

# Annotate a screenshot

Marks one to three regions per image with an anti-aliased, rounded red box, an arrow, and an optional short label. Writes a copy; the raw screenshot is never changed. Needs Python 3 and Pillow.

## 1. Get the region from the element, not the image

While the page still shows the state, measure the element by its snapshot ref:

```bash
playwright-cli -s={profile} eval "el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, devicePixelRatio] }" {ref}
```

Mark the smallest element that proves the claim: the one axis label, table header cell or count badge, not the whole card. For an image you did not capture, read the coordinates off the image with the Read tool and use `--scale 1`.

## 2. Draw

```bash
python3 ~/.claude/skills/bd-annotate-screenshot/annotate.py raw.png raw-marked.png \
  --mark "LEFT,TOP,RIGHT,BOTTOM[:TAIL_X,TAIL_Y][|LABEL]" [--mark ...] --scale {devicePixelRatio}
```

- Coordinates are CSS pixels; `--scale` turns them into image pixels.
- The arrow head lands on the box edge nearest the tail. Without a tail it starts 90px left of and 80px below the box.
- `|LABEL` draws a short callout (a few words, e.g. `19,528 → 3,264 subjects`) at the arrow's tail, on the side away from the box. Quote the whole `--mark` value. Add a label only when the box alone doesn't say what changed; the PR caption carries the full sentence.
- Labels are bold red text on a light pink pill. Each needs empty space about 15px per character wide and 45px tall, so keep them to two or three words. Pick the tail so the label lands in blank chart area, a panel gap or an unused sidebar.
- The arrowhead is wider than its shaft. Near text, bring the arrow in level with the box (same y as the box's middle) instead of at an angle into a corner.

## 3. Look at the result

Read every marked image. The box must surround the element, and no arrow or label may cover text, a chart bar or another mark. When one does, put the tail in empty space (blank chart area, a panel gap) and redraw. Never ship an annotation you have not looked at.

Report the `-marked.png` as the evidence, with the raw file beside it.
