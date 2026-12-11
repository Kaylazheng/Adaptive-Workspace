# Adaptive Workspace 0.3

A task-aware Chrome side-panel extension with on-device preference learning, reversible URL archives, and user-selected colors. Its companion C++17 simulation remains in `../src`; the browser extension runs JavaScript independently, not through a native bridge.

## Install or update

### First installation
1. Unzip the download to a permanent folder.
2. Open `chrome://extensions` and enable Developer mode.
3. Click Load unpacked and select the folder containing `manifest.json`.
4. Pin Adaptive Workspace in Chrome's Extensions menu and click its icon.
5. Click Start tracking in the side panel.

### Update version 0.2 without losing local data
1. Keep the currently installed extension in Chrome; do not click Remove.
2. Find its existing folder (Chrome's extension Details page in Developer mode shows the source path).
3. Copy the contents of the new extension folder into that existing folder, replacing its source files. Keep the original folder location.
4. On `chrome://extensions`, click the circular Reload arrow on Adaptive Workspace's card.
5. Close and reopen the side panel. Check for version 0.3 in its header.

If you load a different folder as a new extension, Chrome may give it a different ID and a separate local store. The original installation keeps its data until removed. The version-0.2 archive, labels, and tab metadata migrate to Inbox; model weights are recomputed from the retained labels. Previously corrected labels remain as stored; migration cannot reconstruct their original meaning.

## What's new

### Workspaces for tasks

Create tasks such as Job applications, COGS research, or Personal. Existing tabs retain their assigned task when you switch. New tabs inherit the current task. To assign an existing tab, turn on All tasks and change its Task dropdown. Task choice is manual; no page-content classification is performed.

Each task has a separate model trained only from that task's feedback. Other-task tabs receive no archive suggestions and cannot be archived until you switch to their task. Selected, pinned, audio-playing, and Chrome non-discardable tabs remain protected regardless of model score.

### Better feedback and delayed outcomes

- **Needed soon:** a Keep label for the current task and 24-hour recommendation protection.
- **Done for now…:** after confirmation, stores the URL and closes the tab; records an archive-preference label, not a declaration that its contents are unimportant.
- **Restore:** reopens the URL and records elapsed time since archive. Restoration alone no longer changes its training label.
- **Wrong suggestion · restore:** reopens the URL and explicitly corrects the original label to Keep when retained; otherwise uses the saved decision features for a negative example.

Restore timing is displayed in the comparison panel: under one hour and after 24 hours. These are descriptive categories, not inferred mistakes. An explicit wrong-suggestion signal is required to change the label. Restore timing is not yet used as a delayed training reward; that requires a validated definition of success and a longer observation window.

Repeated same-label choices for the same URL and task within ten minutes are deduplicated. Training labels are capped at 500 globally, archives at 300, outcomes at 500, and tasks at 20. Once archives are full, further archiving is refused rather than discarding saved URLs.

### Cautious, explainable learning

The six logistic-regression features are bias, capped inactivity, lost activation, manually assigned priority, capped selection count, and prior restores. Selecting a tab resets its activation. Low/Normal/High priorities have half-lives of 8.4/18/27.6 hours. Priorities are user choices, not inferred importance scores.

A task starts with the exponential-decay rule. After at least 8 feedback labels, including 2 Needed and 2 Done, its model is used. Scores >=0.70 suggest archive; <=0.30 suggest keep; the middle range says Review — mixed evidence. The score is not shown as a confidence percentage because it is uncalibrated. The displayed reasons describe known metadata and the method; they are not causal feature-attribution claims.

The model learns local archive preferences, not cognitive load or semantic importance. It is supervised online logistic regression, not reinforcement learning. It remains sensitive to sparse and self-selected feedback. Every tab closure requires a separate confirmation.

### Color settings

Open **Make it yours**. Choose Forest, Ocean, Lavender, Sunset, or Midnight. For custom colors, choose Accent and Background, preview them, and click Save custom colors. The chosen colors persist in local extension storage across panel openings and browser restarts. Body text and button text are automatically selected for contrast; cards, borders, and supporting colors adapt to light/dark backgrounds. This is a deliberate palette system rather than a promise that every arbitrary color pairing is aesthetically optimal.

### Comparison panel

Under **How well is it working?**, compare:
- a simple 24-hour inactivity rule;
- the priority-adjusted decay rule;
- the task's learned model, after warm-up, including abstentions.

The labels are replayed chronologically and each learned prediction is made before training on that example. The table shows decision counts, disagreements with feedback, and archive decisions that disagreed with Needed labels. The model has fewer eligible decisions because of warm-up and abstention, so coverage must be considered alongside errors. Label corrections are applied retrospectively; this is not an immutable prospective experiment log. This is a feedback-only diagnostic on self-selected examples, not evidence of better user outcomes, cognitive-load reduction, or production accuracy.

## Privacy and controls

Tracking starts disabled. When enabled, HTTP(S) tab titles, URLs, selections, last-access timestamps, priorities, task assignments, numeric training features, and archive/outcome records are stored in `chrome.storage.local`. No page body, cookie, password, browser-history API, cloud service, or external network request is used. There are no content scripts or host permissions. URLs can themselves contain sensitive information; do not share the local store.

Pause stops collecting tab updates and disables labeling/assignment actions. Saved metadata remains. Reset learning affects the current task only, keeping its URLs and other tasks. Delete local data and pause removes tasks, preferences, labels, outcomes, and archives but leaves current browser tabs open. Removing the extension can erase its local data.

Archives preserve URLs, not unsaved forms, scroll positions, or navigation history. Chrome's non-discardable flag is only one protection and cannot guarantee detection of all unsaved work. A recovery URL is saved before closing. An interrupted close can leave a pending entry, so restoring it may duplicate an already-open tab. A stale URL is checked immediately before an action, but no browser API transaction can lock a page against all concurrent navigation.

## Test and build

No build, server, compiler, or API key is required to load this extension. Node is needed only for tests:

```sh
node --test tests/*.test.js
```

Nine tests cover learning, decay, warm-up, tab protections, stale URLs, close failures, model isolation, deduplication, workspace assignment, explicit correction versus ordinary restoration, elapsed outcomes, migration, paused behavior, state persistence, theme validation and contrast, and feedback-method comparisons. Chrome APIs are mocked for lifecycle tests; this is not equivalent to running every interaction inside Chrome.

Manual acceptance check:
1. Start tracking and confirm existing tabs appear in Inbox.
2. Create Research, enable All tasks, and move an expendable tab into Research.
3. Confirm Inbox tabs are marked Other task while Research is selected.
4. Mark a Research tab Needed soon. Check the task's label count.
5. Switch to another tab so the test tab is no longer selected. Archive the test tab and restore it normally; the Done label should remain.
6. Archive again and choose Wrong suggestion · restore. Check the explicit-mistake count.
7. Apply Midnight, close/reopen the panel, and verify persistence. Try custom accent/background colors and save.
8. Reload the extension and verify tasks, archives, and theme remain.

## Modules

- `background.js`: serialized Chrome events, task management, approvals, archive recovery, and local persistence.
- `state.js`: storage migration, deduplicated feedback, restoration outcomes, explicit correction, and comparison replay.
- `model.js`: feature extraction, per-task logistic regression, decay, protections, and abstention.
- `theme.js`: palettes, color validation, luminance and contrast helpers.
- `panel.html`, `panel.css`, `panel.js`: side-panel interface, workspaces, actions, comparison table, and custom colors.

## Official API documentation

- https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- https://developer.chrome.com/docs/extensions/reference/api/tabs
- https://developer.chrome.com/docs/extensions/reference/api/storage
