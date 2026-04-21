const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { createDom, runScript, flush } = require("./helpers/browser.js");

test("connect sync reports page state and injects button only on TL3 page", async () => {
  const dom = createDom(
    "<!DOCTYPE html><html><body><h2 class='card-title'>信任级别 3 的要求</h2></body></html>",
    "https://connect.linux.do/"
  );
  const messageListeners = [];

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({}),
        set: async () => undefined
      }
    },
    runtime: {
      onMessage: {
        addListener(listener) {
          messageListeners.push(listener);
        }
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/connect-sync.js");
  await flush();

  assert.ok(dom.window.document.getElementById("linuxdo-tl3-sync-button"));
  assert.equal(messageListeners.length, 1);

  let response;
  messageListeners[0]({ type: "linuxdoTl3.getPageState" }, null, (payload) => {
    response = payload;
  });

  assert.equal(response.ok, true);
  assert.equal(response.isTrustPage, true);
});

test("connect sync removes the floating button after leaving the TL3 page", async () => {
  const dom = createDom(
    "<!DOCTYPE html><html><body><h2 class='card-title'>信任级别 3 的要求</h2></body></html>",
    "https://connect.linux.do/"
  );

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({}),
        set: async () => undefined
      }
    },
    runtime: {
      onMessage: {
        addListener() {}
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/connect-sync.js");
  await flush();

  assert.ok(dom.window.document.getElementById("linuxdo-tl3-sync-button"));

  dom.window.document.querySelector(".card-title").textContent = "别的页面";
  dom.window.document.body.appendChild(dom.window.document.createElement("div"));
  await flush();
  await flush();

  assert.equal(dom.window.document.getElementById("linuxdo-tl3-sync-button"), null);
});

test("connect sync automatically stores a snapshot after the TL3 page loads", async () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "fixtures", "connect-tl3.html"),
    "utf8"
  );
  const dom = createDom(html, "https://connect.linux.do/");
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
    runtime: {
      onMessage: {
        addListener() {}
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/connect-sync.js");
  await flush();
  await flush();

  assert.equal(setCalls.length, 1);
  assert.ok(setCalls[0].linuxdoTl3Snapshot);
  assert.equal(setCalls[0].linuxdoTl3Snapshot.summary.unmet, 2);

  dom.window.document.body.appendChild(dom.window.document.createElement("div"));
  await flush();
  await flush();

  assert.equal(setCalls.length, 1);
});

test("connect sync respects the auto-sync setting", async () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "fixtures", "connect-tl3.html"),
    "utf8"
  );
  const dom = createDom(html, "https://connect.linux.do/");
  const setCalls = [];

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({
          linuxdoTl3AutoSyncEnabled: false
        }),
        set: async (value) => {
          setCalls.push(value);
        }
      },
      onChanged: {
        addListener() {}
      }
    },
    runtime: {
      onMessage: {
        addListener() {}
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/connect-sync.js");
  await flush();
  await flush();

  assert.equal(setCalls.length, 0);
});
