const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { createDom, runScript, flush } = require("./helpers/browser.js");

function loadPopupDom(url) {
  const html = fs.readFileSync(path.join(__dirname, "..", "src", "popup.html"), "utf8");
  return createDom(html, url);
}

test("popup shows go-to-sync state outside connect.linux.do and redirects on click", async () => {
  const dom = loadPopupDom("https://linux.do/");
  const creates = [];
  const setCalls = [];

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({}),
        set: async (value) => {
          setCalls.push(value);
        }
      }
    },
    tabs: {
      query: async () => [{ id: 42, url: "https://linux.do/t/topic/123" }],
      create: async (createProperties) => {
        creates.push(createProperties);
      },
      sendMessage: async () => {
        throw new Error("No receiver");
      }
    }
  };
  dom.window.close = () => {
    dom.window.__closed = true;
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/popup.js");
  await flush();

  const button = dom.window.document.getElementById("syncButton");
  const hint = dom.window.document.getElementById("pageHint");

  assert.equal(button.textContent, "前往同步");
  assert.equal(button.disabled, false);
  assert.match(hint.textContent, /直接前往同步入口/);
  assert.equal(dom.window.document.getElementById("autoSyncEnabled").checked, true);
  assert.equal(dom.window.document.getElementById("widgetEnabled").checked, true);

  dom.window.document.getElementById("widgetEnabled").click();
  await flush();
  assert.equal(setCalls.length, 1);
  assert.equal(setCalls[0].linuxdoTl3WidgetEnabled, false);

  button.click();
  await flush();

  assert.equal(creates.length, 1);
  assert.equal(creates[0].url, "https://connect.linux.do/");
  assert.equal(dom.window.__closed, true);
});

test("popup disables syncing on connect pages that are not the TL3 page", async () => {
  const dom = loadPopupDom("https://connect.linux.do/");

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({}),
        set: async () => undefined
      }
    },
    tabs: {
      query: async () => [{ id: 7, url: "https://connect.linux.do/" }],
      sendMessage: async (_tabId, message) => {
        if (message.type === "linuxdoTl3.getPageState") {
          return { ok: true, isTrustPage: false };
        }
        throw new Error("Unexpected message");
      }
    }
  };
  dom.window.close = () => undefined;

  runScript(dom, "src/parser.js");
  runScript(dom, "src/popup.js");
  await flush();

  const button = dom.window.document.getElementById("syncButton");
  const hint = dom.window.document.getElementById("pageHint");

  assert.equal(button.disabled, true);
  assert.equal(button.textContent, "等待打开 TL3 页面");
  assert.match(hint.textContent, /还不是 TL3 页面/);
});

test("popup renders synced snapshot safely, shows stale warning, and handles sync success/failure", async () => {
  const dom = loadPopupDom("https://connect.linux.do/");
  let sendMode = "success";
  const setCalls = [];

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({
          linuxdoTl3Snapshot: {
            sourceUrl: "https://connect.linux.do/",
            syncedAt: "2026-04-18T12:00:00.000Z",
            metrics: [
              {
                label: "<img src=x onerror=alert(1)>",
                current: 10,
                required: 30,
                kind: "minimum",
                met: false
              }
            ]
          },
          linuxdoTl3AutoSyncEnabled: false,
          linuxdoTl3WidgetEnabled: true
        }),
        set: async (value) => {
          setCalls.push(value);
        }
      }
    },
    tabs: {
      query: async () => [{ id: 7, url: "https://connect.linux.do/u/me" }],
      update: async () => undefined,
      sendMessage: async (_tabId, message) => {
        if (message.type === "linuxdoTl3.getPageState") {
          if (sendMode === "unavailable") {
            throw new Error("No receiver");
          }
          return { ok: true, isTrustPage: true };
        }

        if (sendMode === "throw") {
          throw new Error("No receiver");
        }

        return {
          ok: true,
          snapshot: {
            sourceUrl: "https://connect.linux.do/",
            syncedAt: "2026-04-21T12:00:00.000Z",
            metrics: [
              { label: "点赞", current: 10, required: 30, kind: "minimum", met: false }
            ]
          }
        };
      }
    }
  };
  dom.window.close = () => undefined;

  runScript(dom, "src/parser.js");
  runScript(dom, "src/popup.js");
  await flush();

  const bodyText = dom.window.document.getElementById("snapshotBody").textContent;
  assert.match(bodyText, /<img src=x onerror=alert\(1\)>/);
  assert.equal(dom.window.document.querySelector("#snapshotBody img"), null);
  assert.match(dom.window.document.getElementById("snapshotAlert").textContent, /已超过/);
  assert.equal(dom.window.document.getElementById("autoSyncEnabled").checked, false);

  dom.window.document.getElementById("syncButton").click();
  await flush();
  assert.match(dom.window.document.getElementById("pageHint").textContent, /同步成功/);

  dom.window.document.getElementById("autoSyncEnabled").click();
  await flush();
  assert.equal(setCalls[0].linuxdoTl3AutoSyncEnabled, true);

  sendMode = "throw";
  dom.window.document.getElementById("syncButton").click();
  await flush();
  assert.match(
    dom.window.document.getElementById("pageHint").textContent,
    /同步失败，请确认当前页已经加载完成/
  );
});
