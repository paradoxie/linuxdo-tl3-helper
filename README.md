# LINUX DO TL3 Helper

Chrome extension for `linux.do` and `connect.linux.do`.

[![CI](https://github.com/paradoxie/linuxdo-tl3-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/paradoxie/linuxdo-tl3-helper/actions/workflows/ci.yml)

## Features

- Syncs your Trust Level 3 progress snapshot from `https://connect.linux.do/`
- Can auto-sync after the TL3 page finishes loading
- Stores data locally in `chrome.storage.local`
- Shows a TL3 status indicator embedded in the site header on `https://linux.do/*`
- Click the indicator to expand a dropdown panel with detailed progress
- Highlights missing requirements based on the latest synced snapshot
- Warns when the latest synced snapshot is stale
- Lets you toggle auto-sync and widget visibility from the popup
- Switches the extension icon into an active state on supported sites

## User Flow

1. Visit any `linux.do` page and open the extension popup
2. Click `前往同步` to open `connect.linux.do` in a new tab
3. Open the TL3 page on `connect.linux.do`
4. Wait for automatic sync or click `从当前页面同步`
5. Go back to `linux.do` — the header shows a compact TL3 status indicator
6. Click the indicator to see detailed progress; click outside to dismiss

## Privacy

- All data stays in the browser
- No account data is uploaded to external services
- The extension only requests `storage` and `tabs` permissions plus access to `linux.do` and `connect.linux.do`

## Release Notes

### v0.4.0

- Moved widget from floating bottom-right panel into the site header
- Widget now appears as a compact status indicator (trigger button) next to header icons
- Click the trigger to expand/collapse a dropdown detail panel
- Click outside the dropdown to dismiss
- Gracefully falls back to fixed positioning if header is not found

### v0.3.0

- Added popup settings for automatic sync and widget visibility
- Added stale-data reminders in the popup and expanded widget
- Added automatic TL3 sync after the target page finishes loading
- Added CI automation and a manual smoke-test checklist

### v0.2.0

- Hardened TL3 page parsing with fallback inference and legacy snapshot sanitization
- Replaced popup and widget `innerHTML` rendering with safer DOM-based rendering
- Added active/inactive action icon switching for supported hosts
- Expanded automated coverage for parser, popup, widget, and background behavior
- Added verification and packaging scripts for release prep

## Development

```bash
npm install
npm run verify
```

### Available scripts

- `npm test`: run the automated test suite
- `npm run check`: syntax-check shipped source files
- `npm run verify`: run both syntax checks and tests
- `npm run package`: build `dist/linuxdo-tl3-helper-v0.4.0.zip`

## CI

GitHub Actions runs `npm run verify` on every push and PR against `main`, testing on Node 20 and 22. On push to `main`, it also builds the extension zip and uploads it as an artifact.

## Release Workflow

1. Bump version in `manifest.json` and `package.json`
2. Run `npm run verify`
3. Run `npm run package`
4. Follow [docs/manual-smoke-checklist.md](docs/manual-smoke-checklist.md)
5. Review [CHANGELOG.md](CHANGELOG.md)
6. Create a GitHub release with the zip from `dist/`

## Load Unpacked

1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Choose the `linuxdo-tl3-helper` folder
5. Reload the extension after local changes

## Known Limits

- The extension reflects the latest synced snapshot, not live server state
- If `connect.linux.do` changes its TL3 DOM structure significantly, the parser may need updates
