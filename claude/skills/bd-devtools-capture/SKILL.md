---
name: bd-devtools-capture
description: Screenshot the real Chrome DevTools Network or Console panel, filtered, with the page above it, as evidence for behaviour that shows nothing on screen. Use when a change affects analytics or tracking calls, API requests, request headers, beacons or console output, when before and after page screenshots would look the same, when the user asks for a "network tab" or "DevTools" screenshot, and from browser-tester Step 7b.
argument-hint: "network|console <filter> — e.g. network heapanalytics"
---

# Capture Chrome DevTools as evidence

Playwright and `playwright-cli` screenshots contain only the page, never DevTools. This skill runs its own headed Chrome with DevTools docked at the bottom. It clicks the panel tab, types the filter, and takes a CDP screenshot of the DevTools frontend itself. Then it pastes the page screenshot into the window's page area. The result is the real inspector, and it needs no macOS Screen Recording permission.

Needs Google Chrome, the global `@playwright/cli` (`npm install -g @playwright/cli`), and Python 3 with Pillow.

## 1. Write a driver

The driver holds the app steps only. The tool handles DevTools. Copy `example-driver.js` from this folder to the run's artifact folder, for example `.playwright-cli/verification/<name>-driver.js`, and edit it:

```js
module.exports = async ({ page, capture, showPanel, sleep }) => {
  await page.goto("http://localhost:3001/");
  // sign in here if the app redirects to a login form; read passwords from process.env
  await sleep(8000);
  await page.reload();
  await sleep(8000);
  await capture("unl702-1-normal-session");
};
```

- Capture one image per state. Use matched pairs: the same page under each condition, so the only difference is the one under test.
- Reload once DevTools is open. Requests made before the panel opened are missing, and "Keep log" is off, so each navigation shows only its own requests.
- Wait for slow calls. Analytics beacons can take several seconds after load on a dev server.
- `showPanel("console", "text")` switches the panel and filter in the middle of a run.
- Never write a password in the driver. Pass it through an environment variable.

## 2. Run it

```bash
node ~/.claude/skills/bd-devtools-capture/devtools-capture.js \
  --driver .playwright-cli/verification/<name>-driver.js \
  --out .playwright-cli/verification \
  --panel network --filter heapanalytics --profile <app>-<user>
```

- The profile is kept in `~/.cache/devtools-capture/<profile>`, so a login carries over to later runs. Use one profile per app and user.
- Each capture prints its path and byte count. For the Network panel it also prints the status text, its box in CSS pixels, the scale, and a ready `--mark` value: `"6 / 957 requests" box=8,1083,122,1104 scale=2 mark="..."`.
- "6 / 957 requests" means 6 of 957 requests match the filter. When every request matches, DevTools shows only "2 requests", and the image no longer shows the unfiltered total. Say so in the caption, or widen the filter so the total stays visible.
- A run stops with an error after 10 minutes. Set `DEVTOOLS_CAPTURE_TIMEOUT_MS` for a longer driver.

## 3. Swap code for a before shot safely

To show the old behaviour, the driver can write the base branch's version of a file into the worktree, for example `git show origin/main:<file> > <file>`. Restore it in a `finally` block with `git checkout HEAD -- <file>`, then confirm that `git status --short` shows nothing for it. A failed run must never leave the old code in place.

## 4. Check and annotate every image

Read each image with the Read tool. The filter text must be visible in the filter box, and the status bar must show the count, for example "6 / 957 requests" or "0 / 949 requests". If the filter box is empty or the wrong panel is selected, the capture failed: run it again, and never report it as evidence.

Then invoke the `bd-annotate-screenshot` skill. Pass the printed `mark` value as `--mark` and the printed scale as `--scale`. That mark puts the arrow tail in the empty table area above the status bar, because a level arrow runs through the other status-bar text. Mark the request rows too when their names are the proof.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "DevTools target never appeared" | Another Chrome is using port 9333. Close it, or set `DEVTOOLS_CAPTURE_PORT`. |
| "Chrome opened no tab" | Chrome stalled at launch, which has happened on the first run after a Chrome update. Run it again. |
| "playwright not found" | Install `@playwright/cli` globally, or set `PLAYWRIGHT_MODULE` to a folder whose `node_modules` holds `playwright`. |
| The filter text is in the Elements styles box | The panel switch failed. The tool clicks `#tab-network` or `#tab-console` with a CDP mouse event, because a synthetic `click()` does not switch DevTools tabs. If Chrome renames those ids, update `PANEL_TAB_IDS`. |
| `composite.py`: "No module named PIL" | Run it with plain `python3`, not `python3 -I`, which hides the user site-packages. |

## Never

- Report a capture whose filter box is empty or whose panel is wrong.
- Leave base-branch code in the worktree after a before shot.
- Put a password in the driver file or the command line.
- Present a mock-up or a redrawn table as a DevTools screenshot.
