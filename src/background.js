(function (global) {
  "use strict";

  var ACTIVE_HOSTS = ["https://linux.do/", "https://connect.linux.do/"];

  function isActiveUrl(url) {
    return ACTIVE_HOSTS.some(function (prefix) {
      return String(url || "").startsWith(prefix);
    });
  }

  function getActionTitle(active) {
    return active ? "LINUX DO TL3 Helper（当前站点可用）" : "LINUX DO TL3 Helper";
  }

  function createIconImageData(size, active) {
    var canvas = new OffscreenCanvas(size, size);
    var context = canvas.getContext("2d");

    var background = active ? "#2563eb" : "#94a3b8";
    var accent = active ? "#bfdbfe" : "#e2e8f0";
    var foreground = "#ffffff";
    var inset = size * 0.1;
    var radius = size * 0.24;

    context.clearRect(0, 0, size, size);

    context.fillStyle = background;
    fillRoundedRect(context, inset, inset, size - inset * 2, size - inset * 2, radius);

    context.fillStyle = accent;
    context.beginPath();
    context.arc(size * 0.72, size * 0.3, size * 0.09, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = foreground;
    context.font = "700 " + Math.round(size * 0.44) + "px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("3", size * 0.5, size * 0.55);

    return context.getImageData(0, 0, size, size);
  }

  function fillRoundedRect(context, x, y, width, height, radius) {
    if (typeof context.roundRect === "function") {
      context.beginPath();
      context.roundRect(x, y, width, height, radius);
      context.fill();
      return;
    }

    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.arcTo(x + width, y, x + width, y + radius, radius);
    context.lineTo(x + width, y + height - radius);
    context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    context.lineTo(x + radius, y + height);
    context.arcTo(x, y + height, x, y + height - radius, radius);
    context.lineTo(x, y + radius);
    context.arcTo(x, y, x + radius, y, radius);
    context.closePath();
    context.fill();
  }

  function buildIconSet(active) {
    return {
      16: createIconImageData(16, active),
      32: createIconImageData(32, active),
      48: createIconImageData(48, active),
      128: createIconImageData(128, active)
    };
  }

  async function updateActionState(tab) {
    var active = isActiveUrl(tab && tab.url);

    await chrome.action.setIcon({ imageData: buildIconSet(active) });
    await chrome.action.setTitle({ title: getActionTitle(active) });
  }

  async function refreshForCurrentTab() {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    await updateActionState(tabs[0]);
  }

  function ignoreAsyncErrors(task) {
    return function () {
      Promise.resolve(task.apply(null, arguments)).catch(function () {
        return undefined;
      });
    };
  }

  function registerListeners() {
    if (!global.chrome || !chrome.tabs || !chrome.action) {
      return;
    }

    if (chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener(function (message) {
        if (message && message.type === "linuxdoTl3.openSyncTab") {
          chrome.tabs.create({ url: String(message.url || "https://connect.linux.do/") });
        }
      });
    }

    chrome.runtime.onInstalled.addListener(ignoreAsyncErrors(refreshForCurrentTab));
    chrome.runtime.onStartup.addListener(ignoreAsyncErrors(refreshForCurrentTab));
    chrome.tabs.onActivated.addListener(ignoreAsyncErrors(refreshForCurrentTab));
    chrome.tabs.onUpdated.addListener(
      ignoreAsyncErrors(function (_tabId, changeInfo, tab) {
        if (tab && tab.active && changeInfo.status === "complete") {
          return updateActionState(tab);
        }
        return undefined;
      })
    );
    chrome.windows.onFocusChanged.addListener(
      ignoreAsyncErrors(function (windowId) {
        if (windowId !== chrome.windows.WINDOW_ID_NONE) {
          return refreshForCurrentTab();
        }
        return undefined;
      })
    );
  }

  var api = {
    isActiveUrl: isActiveUrl,
    getActionTitle: getActionTitle,
    buildIconSet: buildIconSet
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  registerListeners();
})(typeof globalThis !== "undefined" ? globalThis : self);
