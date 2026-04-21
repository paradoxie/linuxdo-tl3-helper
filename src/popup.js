(function (global) {
  "use strict";

  var STORAGE_KEY = "linuxdoTl3Snapshot";
  var AUTO_SYNC_KEY = "linuxdoTl3AutoSyncEnabled";
  var WIDGET_ENABLED_KEY = "linuxdoTl3WidgetEnabled";
  var CONNECT_TL3_URL = "https://connect.linux.do/";
  var STALE_AFTER_MS = 24 * 60 * 60 * 1000;

  function getParserApi() {
    return global.TL3SyncParser || {};
  }

  function sanitizeSnapshot(snapshot) {
    var api = getParserApi();
    return typeof api.sanitizeSnapshot === "function"
      ? api.sanitizeSnapshot(snapshot)
      : snapshot || null;
  }

  function isConnectHost(url) {
    return /^https:\/\/connect\.linux\.do\//.test(String(url || ""));
  }

  function queryActiveTab() {
    return chrome.tabs.query({ active: true, currentWindow: true }).then(function (tabs) {
      return tabs[0];
    });
  }

  function setText(node, text) {
    node.textContent = text;
  }

  function readBooleanSetting(value, fallbackValue) {
    return typeof value === "boolean" ? value : fallbackValue;
  }

  function formatTimestamp(value) {
    var date = new Date(value || "");
    if (Number.isNaN(date.getTime())) {
      return "未知";
    }
    return date.toLocaleString();
  }

  function getAgeMs(value) {
    var date = new Date(value || "");
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return Math.max(Date.now() - date.getTime(), 0);
  }

  function formatAge(value) {
    var diff = getAgeMs(value);
    if (diff === null) {
      return "";
    }

    var hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) {
      return "刚刚同步";
    }
    if (hours < 24) {
      return hours + " 小时前同步";
    }

    return Math.floor(hours / 24) + " 天前同步";
  }

  function getStaleMessage(snapshot) {
    var diff = getAgeMs(snapshot && snapshot.syncedAt);
    if (diff === null || diff < STALE_AFTER_MS) {
      return "";
    }

    var days = Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
    return "同步数据已超过 " + days + " 天，建议重新同步。";
  }

  function formatMetricText(item) {
    if (item.kind === "maximum") {
      if (item.met) {
        return "当前 " + item.current + " / 上限 " + item.required;
      }
      return "已超出 " + item.remaining + "，当前 " + item.current + " / 上限 " + item.required;
    }

    if (item.met) {
      return "当前 " + item.current + " / " + item.required;
    }
    return "还差 " + item.remaining + "，当前 " + item.current + " / " + item.required;
  }

  function createMetricItem(documentRef, item) {
    var itemNode = documentRef.createElement("div");
    itemNode.className = "item";

    var title = documentRef.createElement("strong");
    setText(title, item.label);

    var meta = documentRef.createElement("span");
    meta.className = "muted";
    setText(meta, formatMetricText(item));

    itemNode.appendChild(title);
    itemNode.appendChild(meta);
    return itemNode;
  }

  function renderStaleAlert(snapshot) {
    var documentRef = global.document;
    var alertNode = documentRef.getElementById("snapshotAlert");
    var message = getStaleMessage(snapshot);

    alertNode.replaceChildren();
    alertNode.className = "";

    if (!message) {
      return;
    }

    alertNode.className = "alert warn";
    setText(alertNode, message);
  }

  function renderSnapshot(snapshot) {
    var documentRef = global.document;
    var state = documentRef.getElementById("snapshotState");
    var body = documentRef.getElementById("snapshotBody");
    var sanitized = sanitizeSnapshot(snapshot);

    body.replaceChildren();
    renderStaleAlert(sanitized);

    if (!sanitized) {
      setText(state, "还没有有效的同步数据。");
      return;
    }

    setText(
      state,
      "来源：" + (sanitized.sourceUrl || "未知") +
        "\n时间：" + formatTimestamp(sanitized.syncedAt) +
        (formatAge(sanitized.syncedAt) ? "\n状态：" + formatAge(sanitized.syncedAt) : "")
    );
    state.style.whiteSpace = "pre-line";

    var unmet = (sanitized.summary && sanitized.summary.unmetItems) || [];
    var status = documentRef.createElement("div");
    status.className = "status " + (unmet.length ? "warn" : "ok");
    setText(status, unmet.length ? "还差 " + unmet.length + " 项" : "当前已满足 TL3");
    body.appendChild(status);

    var list = documentRef.createElement("div");
    list.className = "list";

    if (unmet.length) {
      unmet.slice(0, 6).forEach(function (item) {
        list.appendChild(createMetricItem(documentRef, item));
      });
    } else {
      var empty = documentRef.createElement("div");
      empty.className = "muted";
      empty.style.marginTop = "10px";
      setText(empty, "所有硬性要求都已经满足。");
      list.appendChild(empty);
    }

    body.appendChild(list);
  }

  async function getTabSyncState(tab) {
    if (!tab || !tab.id) {
      return { type: "missing" };
    }

    if (!isConnectHost(tab.url)) {
      return { type: "external" };
    }

    try {
      var response = await chrome.tabs.sendMessage(tab.id, { type: "linuxdoTl3.getPageState" });
      if (response && response.ok && response.isTrustPage) {
        return { type: "trust" };
      }
      return { type: "connect-non-trust" };
    } catch (_error) {
      return { type: "connect-unavailable" };
    }
  }

  function setSyncButtonState(state) {
    var hint = global.document.getElementById("pageHint");
    var syncButton = global.document.getElementById("syncButton");

    if (state.type === "trust") {
      setText(hint, "当前就在 TL3 页面，可以直接同步。");
      syncButton.disabled = false;
      setText(syncButton, "从当前页面同步");
      return;
    }

    if (state.type === "connect-non-trust") {
      setText(hint, "当前在 connect.linux.do，但还不是 TL3 页面。请先打开“信任级别 3 的要求”后再同步。");
      syncButton.disabled = true;
      setText(syncButton, "等待打开 TL3 页面");
      return;
    }

    if (state.type === "connect-unavailable") {
      setText(hint, "当前标签页还没准备好，请稍等页面加载完成后重新打开插件。");
      syncButton.disabled = true;
      setText(syncButton, "等待页面加载");
      return;
    }

    if (state.type === "missing") {
      setText(hint, "没有找到当前标签页。");
      syncButton.disabled = true;
      setText(syncButton, "无法同步");
      return;
    }

    setText(hint, "当前不在 connect.linux.do，点击按钮会直接前往同步入口。");
    syncButton.disabled = false;
    setText(syncButton, "前往同步");
  }

  function applySettings(settings) {
    global.document.getElementById("autoSyncEnabled").checked = readBooleanSetting(
      settings[AUTO_SYNC_KEY],
      true
    );
    global.document.getElementById("widgetEnabled").checked = readBooleanSetting(
      settings[WIDGET_ENABLED_KEY],
      true
    );
  }

  async function refreshPopup() {
    var tab = await queryActiveTab();
    var stored = await chrome.storage.local.get([
      STORAGE_KEY,
      AUTO_SYNC_KEY,
      WIDGET_ENABLED_KEY
    ]);
    var state = await getTabSyncState(tab);

    setSyncButtonState(state);
    applySettings(stored);
    renderSnapshot(stored[STORAGE_KEY]);
  }

  async function handleSyncClick() {
    var tab = await queryActiveTab();
    var hint = global.document.getElementById("pageHint");
    var state = await getTabSyncState(tab);

    if (state.type === "missing") {
      setText(hint, "没有找到当前标签页。");
      return;
    }

    if (state.type === "external") {
      await chrome.tabs.create({ url: CONNECT_TL3_URL });
      global.close();
      return;
    }

    if (state.type !== "trust") {
      setSyncButtonState(state);
      return;
    }

    try {
      var response = await chrome.tabs.sendMessage(tab.id, { type: "linuxdoTl3.syncFromPage" });
      if (!response || !response.ok) {
        setText(hint, (response && response.error) || "同步失败，请确认当前页面正确。");
        return;
      }

      setText(hint, "同步成功，linux.do 内的浮动面板已更新。");
      renderSnapshot(response.snapshot);
    } catch (_error) {
      setText(
        hint,
        "同步失败，请确认当前页已经加载完成，并且是 connect.linux.do 中的 TL3 页面。"
      );
    }
  }

  function bindSettings() {
    global.document.getElementById("autoSyncEnabled").addEventListener("change", function (event) {
      chrome.storage.local.set({ [AUTO_SYNC_KEY]: Boolean(event.target.checked) });
    });

    global.document.getElementById("widgetEnabled").addEventListener("change", function (event) {
      chrome.storage.local.set({ [WIDGET_ENABLED_KEY]: Boolean(event.target.checked) });
    });
  }

  global.document.getElementById("syncButton").addEventListener("click", function () {
    handleSyncClick();
  });

  bindSettings();
  refreshPopup();
})(typeof globalThis !== "undefined" ? globalThis : window);
