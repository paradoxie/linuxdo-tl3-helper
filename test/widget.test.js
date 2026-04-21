const test = require("node:test");
const assert = require("node:assert/strict");

const { createDom, runScript, flush } = require("./helpers/browser.js");

/** Helper: create a DOM with Discourse header structure */
function createDomWithHeader(url) {
  return createDom(
    '<!DOCTYPE html><html><body>' +
    '<header class="d-header" id="site-header">' +
    '<div class="wrap"><div class="contents">' +
    '<div class="panel"><span class="d-header-icons">icons</span></div>' +
    '</div></div></header>' +
    '</body></html>',
    url || "https://linux.do/"
  );
}

test("widget renders trigger in header when no snapshot is available", async () => {
  const dom = createDomWithHeader();
  let changeListener;

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({})
      },
      onChanged: {
        addListener(listener) {
          changeListener = listener;
        }
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  const root = dom.window.document.getElementById("linuxdo-tl3-widget");
  assert.ok(root);
  assert.ok(root.querySelector(".ld-trigger.empty"));
  assert.match(root.querySelector(".ld-trigger").textContent, /TL3/);
  // Dropdown should contain empty state text
  assert.match(root.textContent, /还没有同步数据/);
  assert.equal(typeof changeListener, "function");

  // Should be inside the header panel, before d-header-icons
  const panel = dom.window.document.querySelector(".d-header .panel");
  assert.equal(root.parentElement, panel);
});

test("widget falls back to documentElement when no header exists", async () => {
  const dom = createDom('<!DOCTYPE html><html><body></body></html>', "https://linux.do/");

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({})
      },
      onChanged: {
        addListener() {}
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  const root = dom.window.document.getElementById("linuxdo-tl3-widget");
  assert.ok(root);
  assert.equal(root.parentElement, dom.window.document.documentElement);
});

test("widget hides itself when the widget setting is disabled", async () => {
  const dom = createDomWithHeader();

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({
          linuxdoTl3WidgetEnabled: false
        })
      },
      onChanged: {
        addListener() {}
      }
    }
  };

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  assert.equal(dom.window.document.getElementById("linuxdo-tl3-widget"), null);
});

test("widget renders sanitized content without injecting HTML", async () => {
  const dom = createDomWithHeader();
  let storageState = {
    linuxdoTl3Snapshot: {
      sourceUrl: "https://connect.linux.do/",
      syncedAt: "2026-04-18T12:00:00.000Z",
      subtitle: "<script>alert(1)</script>",
      metrics: [
        {
          label: "<img src=x onerror=alert(1)>",
          current: 7,
          required: 5,
          kind: "maximum",
          met: false
        }
      ]
    },
    linuxdoTl3WidgetCollapsed: true // collapsed = dropdown closed
  };
  let changeListener;
  const setCalls = [];
  const runtimeMessages = [];

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => storageState,
        set: async (value) => {
          setCalls.push(value);
          storageState = Object.assign({}, storageState, value);
        }
      },
      onChanged: {
        addListener(listener) {
          changeListener = listener;
        }
      }
    },
    runtime: {
      sendMessage: async (message) => {
        runtimeMessages.push(message);
      }
    }
  };
  dom.window.open = () => ({});

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  const root = dom.window.document.getElementById("linuxdo-tl3-widget");
  // XSS: label appears as text, not as an element
  assert.match(root.textContent, /<img src=x onerror=alert\(1\)>/);
  assert.equal(root.querySelector("img"), null);
  assert.equal(root.querySelector(".ld-sync-link").textContent, "前往同步");
  assert.match(root.querySelector(".ld-warning").textContent, /已超过/);

  // Trigger should show warn state
  assert.ok(root.querySelector(".ld-trigger.warn"));

  // Click trigger should toggle open/close
  root.querySelector(".ld-trigger").click();
  await flush();
  assert.equal(setCalls.length, 1);
  // Was collapsed (closed), open=false, clicking sets collapsed=open=false → opens panel
  assert.equal(setCalls[0].linuxdoTl3WidgetCollapsed, false);

  // Sync link
  root.querySelector(".ld-sync-link").click();
  assert.equal(runtimeMessages.length, 1);
  assert.equal(runtimeMessages[0].type, "linuxdoTl3.openSyncTab");
  assert.equal(runtimeMessages[0].url, "https://connect.linux.do/");

  // Storage change triggers re-render
  changeListener({ linuxdoTl3Snapshot: { newValue: storageState.linuxdoTl3Snapshot } }, "local");
  await flush();
  assert.match(root.textContent, /已超出 2/);
});

test("trigger shows ok status when all metrics are met", async () => {
  const dom = createDomWithHeader();

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({
          linuxdoTl3Snapshot: {
            sourceUrl: "https://connect.linux.do/",
            syncedAt: "2026-04-21T12:00:00.000Z",
            subtitle: "@user · 过去 100 天内的数据",
            metrics: [
              { label: "点赞", current: 50, required: 30, kind: "minimum", met: true },
              { label: "浏览帖子", current: 25000, required: 20000, kind: "minimum", met: true }
            ]
          },
          linuxdoTl3WidgetCollapsed: true
        })
      },
      onChanged: {
        addListener() {}
      }
    },
    runtime: {
      sendMessage: async () => undefined
    }
  };
  dom.window.open = () => ({});

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  const root = dom.window.document.getElementById("linuxdo-tl3-widget");
  const trigger = root.querySelector(".ld-trigger");
  assert.ok(trigger.classList.contains("ok"));
  assert.match(trigger.textContent, /TL3 ✓/);
});

test("trigger shows unmet count when metrics are not met", async () => {
  const dom = createDomWithHeader();

  dom.window.chrome = {
    storage: {
      local: {
        get: async () => ({
          linuxdoTl3Snapshot: {
            sourceUrl: "https://connect.linux.do/",
            syncedAt: "2026-04-21T12:00:00.000Z",
            subtitle: "@user · 过去 100 天内的数据",
            metrics: [
              { label: "点赞", current: 13, required: 30, kind: "minimum", met: false },
              { label: "浏览帖子", current: 10527, required: 20000, kind: "minimum", met: false }
            ]
          },
          linuxdoTl3WidgetCollapsed: true
        })
      },
      onChanged: {
        addListener() {}
      }
    },
    runtime: {
      sendMessage: async () => undefined
    }
  };
  dom.window.open = () => ({});

  runScript(dom, "src/parser.js");
  runScript(dom, "src/widget.js");
  await flush();

  const root = dom.window.document.getElementById("linuxdo-tl3-widget");
  const trigger = root.querySelector(".ld-trigger");
  assert.ok(trigger.classList.contains("warn"));
  assert.match(trigger.textContent, /TL3 ✗2/);
});
