# Reading and tab navigation checks

- Focus on an off-screen learning tab reveals the focused tab inside the row,
  without deliberately moving the document. Layout reflow follows the focused
  tab where available. A label wider than the viewport uses a steady start edge.
- The overflow affordance updates when individual tabs grow while the viewport
  stays fixed. A window resize listener is the fallback when ResizeObserver is
  unavailable. Observers and event handlers are removed on view cleanup.
- The overflow hint is added to existing tab descriptions rather than replacing
  them. Hiding the hint or leaving the tab view removes only the ID added by
  this behavior.
- Returning to Standard restores the previous inline font size (and its CSS
  priority), or removes the size override so the browser/site baseline applies.
  Spacing and motion fall back to their existing values; preferences remain
  device-local.

```sh
cd sidekick
node --test tests/reading-tab-access.test.js tests/tab-navigation.test.js tests/workspace-shell.test.js
```

These are local simulated layout, focus, and DOM checks. They are not
evidence of Safari, iPhone, VoiceOver, or another real device/accessibility
session. Existing device acceptance remains separate.
