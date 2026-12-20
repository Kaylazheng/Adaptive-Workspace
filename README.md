# Adaptive Workspace

![Adaptive Workspace demo](adaptive-workspace-screens.png)

A learning-based Chrome extension that helps you organize browser tabs into task workspaces and decide what to keep or archive.

Adaptive Workspace combines memory-decay rules with online logistic regression to personalize archive recommendations from your feedback. You stay in control: recommendations require approval before closing tabs.

The project also includes a **separate C++17 simulator** for exploring memory-decay behavior. The extension runs independently in JavaScript.

## Features

- **Task workspaces:** Organize tabs by project or activity, with separate learned preferences for each workspace.
- **Personalized recommendations:** Learn from feedback about which tabs remain useful.
- **Cold-start support:** Use priority-adjusted memory decay before enough feedback is available.
- **Uncertainty handling:** Abstain from confident recommendations when evidence is mixed.
- **Searchable archives:** Save links for later and reopen them when needed.
- **User control:** Approve archive actions, close tabs manually, or delete saved archive links.
- **Protected tabs:** Guard against archiving active, pinned, or audio-playing tabs.
- **Customizable appearance:** Choose theme presets or custom colors with contrast-aware text.
- **Local persistence:** Store workspace settings, feedback, and archived links locally.

## How It Works

### 1. Organize your tabs

Choose a current task workspace and assign relevant tabs to it. New tabs inherit the current workspace.

The current task determines which workspace you are viewing and managing; it does not hide or rearrange your browser tabs.

### 2. Set priorities

Priority expresses how important a tab is to you. Higher-priority tabs decay more slowly, helping important references remain available longer.

### 3. Review recommendations

Initially, the extension uses a memory-decay rule based on inactivity and priority. As you provide feedback, a per-workspace logistic regression model learns your archive preferences.

Model inputs include inactivity, estimated activation, priority, visits, and restore history. Mixed evidence results in a review state rather than a confident recommendation.

### 4. Provide feedback

Indicate whether a tab is still needed or ready to archive. The model updates incrementally from this feedback.

Ordinary restores and explicit mistake corrections are recorded separately: reopening an archived page later does not necessarily mean the original recommendation was wrong.

### 5. Archive or restore

Approve an archive action to save the link and close the eligible tab. You can search saved links and reopen them later.

**Archiving preserves the link, not the page’s full state.** Unsaved form entries and other temporary page content may not be restored.

## Installation

1. Download this repository and extract it, or clone it.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** in the upper-right corner.
4. Click **Load unpacked**.
5. Select the extension folder containing `manifest.json`.
6. Open Adaptive Workspace from Chrome’s Extensions menu.
7. Click **Start tracking**.

If individual files appear greyed out in the folder picker, that is expected. Select the containing folder rather than opening `manifest.json`.

After changing extension files, return to `chrome://extensions` and click **Reload** on the Adaptive Workspace card.

## Architecture

| Component | Responsibility |
| --- | --- |
| Chrome extension | Tab tracking, workspace management, recommendations, archives, and interface |
| Online learning model | Incremental, per-workspace archive-preference prediction |
| Local storage | Workspace settings, feedback, model state, and saved links |
| C++17 simulator | Independent exploration of priority-adjusted memory decay |

The C++ simulator is not connected to Chrome through a native bridge or WebAssembly.

## Technologies

- JavaScript, HTML, and CSS
- Chrome Extensions Manifest V3
- Chrome Tabs, Storage, and Side Panel APIs
- Online logistic regression
- C++17 and CMake

## Run the C++ Simulator

From the simulator directory containing `CMakeLists.txt`:

```bash
cmake -S . -B build
cmake --build build
./build/workspace --demo
```

For interactive use:

```bash
./build/workspace
```

Run the simulator tests:

```bash
ctest --test-dir build --output-on-failure
```

## Run Extension Tests

From the extension directory containing `package.json`:

```bash
npm test
```

The extension tests cover model behavior and selected browser interactions using mocked Chrome APIs. They do not replace manual testing in Chrome.

## Privacy

The extension stores its application data locally using Chrome storage. Its recommendation model runs locally and does not require an external AI API.

Tab URLs, titles, and interaction history can be sensitive. Avoid committing exported browsing data, feedback records, or personal settings to a public repository.

Deleting a saved archive link removes that archive entry; it does not automatically erase associated learning history.

## Evaluation and Limitations

The prototype compares inactivity-based, decay-based, and learned recommendation policies using chronological feedback evaluation.

These comparisons are exploratory. Feedback is user-selected, and the project has not established improvements in productivity or cognitive load through a controlled user study.

Other limitations include:

- New workspaces need feedback before personalized learning becomes useful.
- Preferences may change between tasks or over time.
- Saved links do not preserve complete browser sessions.
- Mocked API tests cannot reproduce every browser condition.

## Future Improvements

- More comprehensive browser integration tests
- Clearer explanations for individual recommendations
- User-controlled export and deletion of learning history
- Evaluation with a larger, consent-based user study
- Better handling of changing preferences and sparse feedback

## Project Background

Adaptive Workspace began as an exploration of how memory-inspired mechanisms could help manage information overload. It developed into a C++ simulation and a working browser extension combining lightweight machine learning with explicit user control.
