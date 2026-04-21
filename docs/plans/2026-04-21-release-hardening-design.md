# linuxdo-tl3-helper Release Hardening Design

Date: 2026-04-21

## Goal

Upgrade the extension from MVP quality to a safer, more maintainable release candidate without changing its lightweight MV3 architecture.

## Scope

- Harden TL3 page parsing against minor DOM and text variations
- Sanitize legacy and malformed snapshots before rendering
- Replace string-based HTML rendering with DOM-based rendering in popup and widget
- Strengthen popup, widget, and background behavior around unsupported pages and runtime failures
- Expand tests from parser-only coverage to browser-script behavior coverage
- Add release-oriented scripts and documentation

## Options Considered

### A. Harden the existing architecture

Keep the current MV3 content-script approach and make targeted improvements in parsing, rendering, testing, and packaging.

Why chosen:

- Highest value for the least complexity
- Keeps extension startup and maintenance simple
- Fits the current codebase size

### B. Add a larger shared runtime layer

Extract shared modules, add build tooling, and convert browser code into a bundled app.

Why not chosen:

- Too much complexity for a small extension
- Build tooling overhead would exceed the current needs

## Design

### Parser

- Accept small variations in ratio text and full-width digits
- Infer met/unmet state when CSS classes are missing
- Reject pages that look wrong or contain zero parsed metrics
- Stamp snapshots with a schema version and normalized metadata
- Provide snapshot sanitization for old or partially malformed stored data

### UI safety

- Popup and widget build UI via DOM APIs only
- Stored labels and text are rendered as text, not HTML
- Invalid or missing snapshots fall back to empty-state UI instead of throwing

### Testing

- Keep `node:test` plus `jsdom`
- Add parser edge-case tests
- Add popup interaction tests
- Add widget rendering-safety tests
- Add background activation-state tests

### Release prep

- Add `check`, `verify`, and `package` scripts
- Update README with user flow, release notes, and known limits
- Bump version to `0.2.0`

## Success Criteria

- `npm run verify` passes
- `npm run package` builds a loadable zip
- Popup, widget, and action icon logic remain functional under the covered scenarios
