(function () {
  "use strict";

  var STORAGE_KEY = "linuxdoTl3Snapshot";
  var AUTO_SYNC_KEY = "linuxdoTl3AutoSyncEnabled";
  var BUTTON_ID = "linuxdo-tl3-sync-button";
  var refreshScheduled = false;
  var lastKnownUrl = window.location.href;
  var autoSyncEnabled = true;
  var autoSyncState = {
    inFlight: false,
    lastAttemptedUrl: "",
    lastAttemptedAt: 0,
    lastSuccessfulUrl: ""
  };

  function getParserApi() {
    return window.TL3SyncParser || {};
  }

  function isTrustPage() {
    var api = getParserApi();
    if (typeof api.isTrustLevelPage === "function") {
      return api.isTrustLevelPage(document);
    }
    var title = document.querySelector(".card-title");
    return Boolean(title && /信任级别\s*3/.test(title.textContent || ""));
  }

  function saveSnapshot() {
    var api = getParserApi();
    if (typeof api.parseTrustLevelPage !== "function") {
      throw new Error("TL3 parser is unavailable.");
    }

    var snapshot = api.parseTrustLevelPage(window.document, window.location.href);
    return chrome.storage.local.set({ [STORAGE_KEY]: snapshot }).then(function () {
      return snapshot;
    });
  }

  function saveSnapshotAsync() {
    return Promise.resolve().then(function () {
      return saveSnapshot();
    });
  }

  function hydrateSettings() {
    return chrome.storage.local.get(AUTO_SYNC_KEY).then(function (result) {
      autoSyncEnabled = typeof result[AUTO_SYNC_KEY] === "boolean" ? result[AUTO_SYNC_KEY] : true;
    });
  }

  function noteSuccessfulSync(url) {
    autoSyncState.lastSuccessfulUrl = String(url || "");
  }

  function shouldAutoSync(url) {
    var normalizedUrl = String(url || "");

    if (!normalizedUrl || autoSyncState.inFlight) {
      return false;
    }

    if (autoSyncState.lastSuccessfulUrl === normalizedUrl) {
      return false;
    }

    if (
      autoSyncState.lastAttemptedUrl === normalizedUrl &&
      Date.now() - autoSyncState.lastAttemptedAt < 1000
    ) {
      return false;
    }

    return true;
  }

  function autoSyncIfNeeded() {
    var currentUrl = window.location.href;

    if (!autoSyncEnabled || !isTrustPage() || !shouldAutoSync(currentUrl)) {
      return;
    }

    autoSyncState.inFlight = true;
    autoSyncState.lastAttemptedUrl = currentUrl;
    autoSyncState.lastAttemptedAt = Date.now();

    saveSnapshotAsync()
      .then(function () {
        noteSuccessfulSync(currentUrl);
      })
      .catch(function () {
        return undefined;
      })
      .finally(function () {
        autoSyncState.inFlight = false;
      });
  }

  function showToast(message, isError) {
    var toast = document.createElement("div");
    toast.textContent = message;
    toast.style.cssText = [
      "position:fixed",
      "right:20px",
      "bottom:20px",
      "z-index:2147483647",
      "padding:10px 14px",
      "border-radius:12px",
      "font-size:14px",
      "font-weight:600",
      "color:#fff",
      "box-shadow:0 10px 30px rgba(0,0,0,.18)",
      "background:" + (isError ? "#ef4444" : "#22c55e")
    ].join(";");
    document.body.appendChild(toast);
    setTimeout(function () {
      toast.remove();
    }, 2400);
  }

  function removeButton() {
    var existing = document.getElementById(BUTTON_ID);
    if (existing) {
      existing.remove();
    }
  }

  function ensureButton() {
    if (!document.body) {
      return;
    }

    if (!isTrustPage()) {
      removeButton();
      return;
    }

    if (document.getElementById(BUTTON_ID)) {
      autoSyncIfNeeded();
      return;
    }

    var button = document.createElement("button");
    button.id = BUTTON_ID;
    button.textContent = "同步 TL3 数据";
    button.style.cssText = [
      "position:fixed",
      "right:20px",
      "bottom:20px",
      "z-index:2147483647",
      "border:none",
      "border-radius:999px",
      "padding:12px 16px",
      "font-size:14px",
      "font-weight:700",
      "cursor:pointer",
      "color:#fff",
      "background:linear-gradient(135deg,#2563eb,#1d4ed8)",
      "box-shadow:0 12px 30px rgba(37,99,235,.35)"
    ].join(";");

    button.addEventListener("click", function () {
      saveSnapshotAsync()
        .then(function () {
          noteSuccessfulSync(window.location.href);
          showToast("TL3 数据已同步到插件");
        })
        .catch(function (error) {
          showToast("同步失败: " + error.message, true);
        });
    });

    document.body.appendChild(button);
    autoSyncIfNeeded();
  }

  function scheduleRefresh() {
    if (refreshScheduled) {
      return;
    }

    refreshScheduled = true;
    window.setTimeout(function () {
      refreshScheduled = false;
      ensureButton();
    }, 0);
  }

  function observePageChanges() {
    if (!document.documentElement) {
      return;
    }

    var observer = new MutationObserver(function () {
      if (lastKnownUrl !== window.location.href) {
        lastKnownUrl = window.location.href;
        autoSyncState.lastSuccessfulUrl = "";
      }
      scheduleRefresh();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.addEventListener("popstate", scheduleRefresh);
    window.addEventListener("hashchange", scheduleRefresh);
  }

  chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
    if (message && message.type === "linuxdoTl3.getPageState") {
      sendResponse({ ok: true, isTrustPage: isTrustPage() });
      return false;
    }

    if (message && message.type === "linuxdoTl3.syncFromPage") {
      saveSnapshotAsync()
        .then(function (snapshot) {
          noteSuccessfulSync(window.location.href);
          sendResponse({ ok: true, snapshot: snapshot });
        })
        .catch(function (error) {
          sendResponse({ ok: false, error: error.message });
        });
      return true;
    }

    return false;
  });

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName === "local" && changes[AUTO_SYNC_KEY]) {
        autoSyncEnabled =
          typeof changes[AUTO_SYNC_KEY].newValue === "boolean"
            ? changes[AUTO_SYNC_KEY].newValue
            : true;
        if (autoSyncEnabled) {
          scheduleRefresh();
        }
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      hydrateSettings().finally(function () {
        ensureButton();
        observePageChanges();
      });
    }, { once: true });
  } else {
    hydrateSettings().finally(function () {
      ensureButton();
      observePageChanges();
    });
  }
})();
