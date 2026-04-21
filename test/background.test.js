const test = require("node:test");
const assert = require("node:assert/strict");

global.self = global;
global.chrome = {
  tabs: {
    query: async () => []
  },
  action: {
    setIcon: async () => undefined,
    setTitle: async () => undefined
  },
  runtime: {
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} }
  },
  windows: {
    WINDOW_ID_NONE: -1,
    onFocusChanged: { addListener() {} }
  }
};
global.chrome.tabs.onActivated = { addListener() {} };
global.chrome.tabs.onUpdated = { addListener() {} };

const { isActiveUrl, getActionTitle } = require("../src/background.js");

test("background marks linux.do and connect.linux.do as active", () => {
  assert.equal(isActiveUrl("https://linux.do/t/topic"), true);
  assert.equal(isActiveUrl("https://connect.linux.do/u/me"), true);
  assert.equal(isActiveUrl("https://example.com/"), false);
});

test("background title reflects action state", () => {
  assert.match(getActionTitle(true), /当前站点可用/);
  assert.equal(getActionTitle(false), "LINUX DO TL3 Helper");
});
