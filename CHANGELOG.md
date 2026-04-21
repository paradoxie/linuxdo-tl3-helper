# Changelog

## 0.4.0

- Moved widget from floating bottom-right panel into the Discourse site header
- Widget now appears as a compact status indicator next to header icons
- Click the trigger to expand/collapse a dropdown detail panel
- Click outside the dropdown to dismiss
- Falls back to fixed positioning if header is not found
- Added GitHub Actions CI workflow

## 0.3.0

- Added popup settings for auto-sync and widget visibility
- Added stale-data warnings in popup and expanded widget view
- Added automatic sync controls in the `connect.linux.do` content script
- Added CI workflow and a manual smoke-test checklist
- Improved packaging to include release notes

## 0.2.0

- Hardened TL3 page parsing with fallback inference and legacy snapshot sanitization
- Replaced popup and widget `innerHTML` rendering with safer DOM-based rendering
- Added active/inactive action icon switching for supported hosts
- Expanded automated coverage for parser, popup, widget, and background behavior
- Added verification and packaging scripts for release prep
