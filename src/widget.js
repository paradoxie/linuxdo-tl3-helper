(function (global) {
  "use strict";

  var STORAGE_KEY = "linuxdoTl3Snapshot";
  var COLLAPSE_KEY = "linuxdoTl3WidgetCollapsed";
  var WIDGET_ENABLED_KEY = "linuxdoTl3WidgetEnabled";
  var ROOT_ID = "linuxdo-tl3-widget";
  var CONNECT_TL3_URL = "https://connect.linux.do/";
  var STALE_AFTER_MS = 24 * 60 * 60 * 1000;
  var HEADER_POLL_INTERVAL = 500;
  var HEADER_POLL_TIMEOUT = 10000;

  function getParserApi() {
    return global.TL3SyncParser || {};
  }

  function sanitizeSnapshot(snapshot) {
    var api = getParserApi();
    return typeof api.sanitizeSnapshot === "function"
      ? api.sanitizeSnapshot(snapshot)
      : snapshot || null;
  }

  function setText(node, text) {
    node.textContent = text;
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
    var container = documentRef.createElement("div");
    container.className = "ld-item";

    var title = documentRef.createElement("div");
    title.className = "ld-item-label";
    setText(title, item.label);

    var meta = documentRef.createElement("div");
    meta.className = "ld-item-meta";
    setText(meta, formatMetricText(item));

    container.appendChild(title);
    container.appendChild(meta);
    return container;
  }

  function createEmptyNode(documentRef, text) {
    var empty = documentRef.createElement("div");
    empty.className = "ld-empty";
    setText(empty, text);
    return empty;
  }

  function createStaleWarning(documentRef, snapshot) {
    var message = getStaleMessage(snapshot);
    if (!message) {
      return null;
    }

    var warning = documentRef.createElement("div");
    warning.className = "ld-warning";
    setText(warning, message);
    return warning;
  }

  function createSyncAction(documentRef) {
    var action = documentRef.createElement("button");
    action.className = "ld-sync-link";
    action.type = "button";
    setText(action, "前往同步");
    action.addEventListener("click", function () {
      if (chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
        chrome.runtime.sendMessage({
          type: "linuxdoTl3.openSyncTab",
          url: CONNECT_TL3_URL
        });
        return;
      }

      global.open(CONNECT_TL3_URL, "_blank", "noopener,noreferrer");
    });
    return action;
  }

  function getTriggerInfo(snapshot) {
    if (!snapshot) {
      return { text: "TL3", className: "empty" };
    }

    var unmet = (snapshot.summary && snapshot.summary.unmetItems) || [];
    if (!unmet.length) {
      return { text: "TL3 ✓", className: "ok" };
    }

    return { text: "TL3 ✗" + unmet.length, className: "warn" };
  }

  function buildTrigger(documentRef, snapshot, open) {
    var info = getTriggerInfo(snapshot);

    var trigger = documentRef.createElement("button");
    trigger.className = "ld-trigger " + info.className;
    trigger.type = "button";

    var label = documentRef.createElement("span");
    setText(label, info.text);
    trigger.appendChild(label);

    var arrow = documentRef.createElement("span");
    arrow.className = "ld-trigger-arrow";
    setText(arrow, "▾");
    trigger.appendChild(arrow);

    trigger.addEventListener("click", function () {
      chrome.storage.local.set({ [COLLAPSE_KEY]: open });
    });

    return trigger;
  }

  function buildDropdownCard(documentRef, snapshot) {
    var card = documentRef.createElement("div");
    card.className = "ld-card";

    var header = documentRef.createElement("div");
    header.className = "ld-header";

    var headingWrap = documentRef.createElement("div");
    var title = documentRef.createElement("div");
    title.className = "ld-title";
    setText(title, "TL3 助手");

    var subtitle = documentRef.createElement("div");
    subtitle.className = "ld-subtitle";
    setText(
      subtitle,
      snapshot
        ? (snapshot.subtitle || "来自最近一次同步")
        : "还没有同步数据"
    );

    headingWrap.appendChild(title);
    headingWrap.appendChild(subtitle);
    header.appendChild(headingWrap);
    card.appendChild(header);

    var body = documentRef.createElement("div");
    body.className = "ld-body";

    if (!snapshot) {
      body.appendChild(
        createEmptyNode(
          documentRef,
          "打开 connect.linux.do 的\u201c信任级别 3 的要求\u201d页面，然后点击插件弹窗里的\u201c从当前页面同步\u201d。"
        )
      );
      card.appendChild(body);
      return card;
    }

    var unmet = (snapshot.summary && snapshot.summary.unmetItems) || [];
    var statusRow = documentRef.createElement("div");
    statusRow.className = "ld-status-row";

    var status = documentRef.createElement("div");
    status.className = "ld-status " + (unmet.length ? "warn" : "ok");
    setText(status, unmet.length ? "还差 " + unmet.length + " 项" : "已满足 TL3 要求");
    statusRow.appendChild(status);
    statusRow.appendChild(createSyncAction(documentRef));
    body.appendChild(statusRow);

    var staleWarning = createStaleWarning(documentRef, snapshot);
    if (staleWarning) {
      body.appendChild(staleWarning);
    }

    var list = documentRef.createElement("div");
    list.className = "ld-list";

    if (unmet.length) {
      unmet.forEach(function (item) {
        list.appendChild(createMetricItem(documentRef, item));
      });
    } else {
      list.appendChild(
        createEmptyNode(documentRef, "恭喜，当前同步数据里已经满足 TL3 的所有硬性要求。")
      );
    }

    body.appendChild(list);

    var footer = documentRef.createElement("div");
    footer.className = "ld-footer";
    var footerLeft = documentRef.createElement("span");
    setText(footerLeft, "最近同步：" + formatTimestamp(snapshot.syncedAt));
    var footerRight = documentRef.createElement("span");
    setText(footerRight, "记得提肛");
    footer.appendChild(footerLeft);
    footer.appendChild(footerRight);
    body.appendChild(footer);

    card.appendChild(body);
    return card;
  }

  function findHeaderAnchor(documentRef) {
    var panel = documentRef.querySelector(".d-header .panel");
    if (!panel) {
      return null;
    }
    var icons = panel.querySelector(".d-header-icons");
    return { parent: panel, before: icons || null };
  }

  function render(snapshot, open) {
    var documentRef = global.document;
    var root = documentRef.getElementById(ROOT_ID);
    var sanitized = sanitizeSnapshot(snapshot);

    if (!root) {
      root = documentRef.createElement("div");
      root.id = ROOT_ID;

      var anchor = findHeaderAnchor(documentRef);
      if (anchor) {
        anchor.parent.insertBefore(root, anchor.before);
      } else {
        documentRef.documentElement.appendChild(root);
      }
    }

    root.className = open ? "ld-open" : "";

    var trigger = buildTrigger(documentRef, sanitized, open);
    var dropdown = documentRef.createElement("div");
    dropdown.className = "ld-dropdown";
    dropdown.appendChild(buildDropdownCard(documentRef, sanitized));

    root.replaceChildren(trigger, dropdown);

    if (open) {
      var closeOnOutsideClick = function (event) {
        if (!root.contains(event.target)) {
          documentRef.removeEventListener("mousedown", closeOnOutsideClick, true);
          chrome.storage.local.set({ [COLLAPSE_KEY]: true });
        }
      };
      documentRef.addEventListener("mousedown", closeOnOutsideClick, true);
    }
  }

  function removeRoot() {
    var existing = global.document.getElementById(ROOT_ID);
    if (existing) {
      existing.remove();
    }
  }

  function readState() {
    return chrome.storage.local.get([STORAGE_KEY, COLLAPSE_KEY, WIDGET_ENABLED_KEY]);
  }

  function refresh() {
    readState()
      .then(function (result) {
        if (result[WIDGET_ENABLED_KEY] === false) {
          removeRoot();
          return;
        }
        // COLLAPSE_KEY now means "dropdown is closed" (true = closed, false = open)
        // We invert for the `open` parameter: open = !collapsed
        render(result[STORAGE_KEY], !result[COLLAPSE_KEY]);
      })
      .catch(function () {
        render(null, false);
      });
  }

  function migrateToHeaderIfNeeded() {
    var root = global.document.getElementById(ROOT_ID);
    if (!root || root.parentElement !== global.document.documentElement) {
      return;
    }

    var anchor = findHeaderAnchor(global.document);
    if (anchor) {
      root.remove();
      anchor.parent.insertBefore(root, anchor.before);
    }
  }

  function scheduleHeaderMigration() {
    var elapsed = 0;
    var timer = setInterval(function () {
      elapsed += HEADER_POLL_INTERVAL;
      migrateToHeaderIfNeeded();

      var root = global.document.getElementById(ROOT_ID);
      var migrated = root && root.parentElement !== global.document.documentElement;

      if (migrated || elapsed >= HEADER_POLL_TIMEOUT) {
        clearInterval(timer);
      }
    }, HEADER_POLL_INTERVAL);
  }

  chrome.storage.onChanged.addListener(function (changes, areaName) {
    if (
      areaName === "local" &&
      (changes[STORAGE_KEY] || changes[COLLAPSE_KEY] || changes[WIDGET_ENABLED_KEY])
    ) {
      refresh();
    }
  });

  refresh();

  if (!findHeaderAnchor(global.document)) {
    scheduleHeaderMigration();
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
