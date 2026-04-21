# Manual Smoke Checklist

Use this checklist before publishing a build or sharing it with other users.

## Setup

- Load the unpacked extension from the `linuxdo-tl3-helper` folder
- Confirm the action icon is gray on unrelated sites
- Confirm the action icon turns active on `linux.do` and `connect.linux.do`

## Popup

- Open the popup on `linux.do`
- Confirm `前往同步` opens `connect.linux.do` in a new tab
- Confirm the original `linux.do` tab stays on the same page
- Toggle `自动同步` off and on again
- Toggle `显示悬浮窗` off and on again

## connect.linux.do

- Open the TL3 page
- Confirm the floating `同步 TL3 数据` button appears
- Reload the page and confirm automatic sync happens without manual interaction
- Click `从当前页面同步` in the popup and confirm it succeeds
- Navigate away from the TL3 page and confirm the floating sync button disappears

## linux.do widget

- Return to a `linux.do` page
- Confirm the widget appears when enabled
- Confirm it disappears when `显示悬浮窗` is disabled
- Expand and collapse the widget
- Confirm the collapsed state shows separate unmet pills
- Click `前往同步` from the widget and confirm it opens a new tab

## Data freshness

- Change the synced timestamp to an old value or reuse an older snapshot
- Confirm the popup shows a stale-data warning
- Confirm the expanded widget shows a stale-data warning

## Release

- Run `npm run verify`
- Run `npm run package`
- Check that `dist/linuxdo-tl3-helper-v0.3.0.zip` exists
