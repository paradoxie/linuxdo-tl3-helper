(function (global) {
  "use strict";

  var SNAPSHOT_SCHEMA_VERSION = 2;

  function normalizeLabel(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function toHalfWidth(text) {
    return String(text || "")
      .replace(/[０-９]/g, function (char) {
        return String.fromCharCode(char.charCodeAt(0) - 65248);
      })
      .replace(/／/g, "/")
      .replace(/，/g, ",");
  }

  function parseIntegerText(text) {
    var match = toHalfWidth(text).match(/-?[\d,\s]+/);
    var normalized = (match ? match[0] : "")
      .replace(/,/g, "")
      .replace(/\s+/g, "")
      .trim();

    if (!normalized) {
      return 0;
    }

    var value = Number(normalized);
    return Number.isFinite(value) ? value : 0;
  }

  function parseRatio(text) {
    var match = toHalfWidth(text).match(/(-?[\d,\s]+)\s*\/\s*(-?[\d,\s]+)/);
    if (!match) {
      return { current: 0, required: 0 };
    }

    return {
      current: parseIntegerText(match[1]),
      required: parseIntegerText(match[2])
    };
  }

  function detectMetState(node, metClassNode) {
    var candidates = [metClassNode, node];

    for (var index = 0; index < candidates.length; index += 1) {
      var candidate = candidates[index];
      if (!candidate || !candidate.classList) {
        continue;
      }
      if (candidate.classList.contains("met")) {
        return true;
      }
      if (candidate.classList.contains("unmet")) {
        return false;
      }
    }

    return null;
  }

  function inferMet(current, required, kind, explicitMet) {
    if (typeof explicitMet === "boolean") {
      return explicitMet;
    }

    if (kind === "maximum") {
      return current <= required;
    }

    return current >= required;
  }

  function buildMetric(label, current, required, kind, met) {
    var normalizedLabel = normalizeLabel(label);
    var safeCurrent = Number.isFinite(current) ? current : 0;
    var safeRequired = Number.isFinite(required) ? required : 0;
    var safeKind = kind === "maximum" ? "maximum" : "minimum";
    var remaining;

    if (!normalizedLabel) {
      return null;
    }

    if (safeKind === "maximum") {
      remaining = Math.max(safeCurrent - safeRequired, 0);
    } else {
      remaining = Math.max(safeRequired - safeCurrent, 0);
    }

    return {
      label: normalizedLabel,
      current: safeCurrent,
      required: safeRequired,
      kind: safeKind,
      met: inferMet(safeCurrent, safeRequired, safeKind, met),
      remaining: remaining
    };
  }

  function parseRings(doc) {
    return Array.from(doc.querySelectorAll(".tl3-ring"))
      .map(function (node) {
      var current = parseIntegerText(
        node.querySelector(".tl3-ring-current") &&
          node.querySelector(".tl3-ring-current").textContent
      );
      var required = parseIntegerText(
        ((node.querySelector(".tl3-ring-target") || {}).textContent || "").replace("/", "")
      );
      var label = normalizeLabel(
        (node.querySelector(".tl3-ring-label") || {}).textContent
      );
      var met = detectMetState(node, node.querySelector(".tl3-ring-circle"));

      return buildMetric(label, current, required, "minimum", met);
      })
      .filter(Boolean);
  }

  function parseBars(doc) {
    return Array.from(doc.querySelectorAll(".tl3-bar-item"))
      .map(function (node) {
      var label = normalizeLabel(
        (node.querySelector(".tl3-bar-label") || {}).textContent
      );
      var ratio = parseRatio((node.querySelector(".tl3-bar-nums") || {}).textContent);
      var met = detectMetState(node, node.querySelector(".tl3-bar-nums"));

      return buildMetric(label, ratio.current, ratio.required, "minimum", met);
      })
      .filter(Boolean);
  }

  function parseQuotaCards(doc) {
    return Array.from(doc.querySelectorAll(".tl3-quota-card"))
      .map(function (node) {
      var label = normalizeLabel(
        (node.querySelector(".tl3-quota-label") || {}).textContent
      );
      var ratio = parseRatio((node.querySelector(".tl3-quota-nums") || {}).textContent);
      var met = detectMetState(node, node);

      return buildMetric(label, ratio.current, ratio.required, "maximum", met);
      })
      .filter(Boolean);
  }

  function parseVetoItems(doc) {
    return Array.from(doc.querySelectorAll(".tl3-veto-item"))
      .map(function (node) {
      var front = node.querySelector(".tl3-veto-front") || node;
      var label = normalizeLabel(
        (front.querySelector(".tl3-veto-label") || {}).textContent
      );
      var value = parseIntegerText(
        (front.querySelector(".tl3-veto-value") || {}).textContent || 0
      );
      var met = detectMetState(node, node);

      return buildMetric(label, value, 0, "maximum", met);
      })
      .filter(Boolean);
  }

  function summarize(data) {
    var allMetrics = data.metrics.slice();
    var unmet = allMetrics.filter(function (item) {
      return !item.met;
    });

    return {
      total: allMetrics.length,
      met: allMetrics.length - unmet.length,
      unmet: unmet.length,
      unmetItems: unmet
    };
  }

  function isTrustLevelPage(doc) {
    var titleNode = doc.querySelector(".card-title");
    return Boolean(titleNode && /信任级别\s*3/.test(titleNode.textContent || ""));
  }

  function getSourceHost(sourceUrl) {
    if (!sourceUrl) {
      return "";
    }

    try {
      return new URL(sourceUrl).host;
    } catch (_error) {
      return "";
    }
  }

  function sanitizeMetric(metric) {
    if (!metric || typeof metric !== "object") {
      return null;
    }

    return buildMetric(
      metric.label,
      parseIntegerText(metric.current),
      parseIntegerText(metric.required),
      metric.kind,
      typeof metric.met === "boolean" ? metric.met : null
    );
  }

  function sanitizeSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      return null;
    }

    var metrics = Array.isArray(snapshot.metrics)
      ? snapshot.metrics.map(sanitizeMetric).filter(Boolean)
      : [];

    var syncedDate = new Date(snapshot.syncedAt || "");
    var syncedAt;
    if (Number.isNaN(syncedDate.getTime())) {
      syncedAt = new Date(0).toISOString();
    } else {
      syncedAt = syncedDate.toISOString();
    }

    var sanitized = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      sourceUrl: String(snapshot.sourceUrl || ""),
      sourceHost: String(snapshot.sourceHost || ""),
      syncedAt: syncedAt,
      title: normalizeLabel(snapshot.title),
      subtitle: normalizeLabel(snapshot.subtitle),
      statusBadge: normalizeLabel(snapshot.statusBadge),
      statusText: normalizeLabel(snapshot.statusText),
      metrics: metrics
    };

    if (!sanitized.sourceHost && sanitized.sourceUrl) {
      sanitized.sourceHost = getSourceHost(sanitized.sourceUrl);
    }

    if (!sanitized.metrics.length) {
      return null;
    }

    sanitized.summary = summarize(sanitized);
    return sanitized;
  }

  function parseTrustLevelPage(doc, sourceUrl) {
    var titleNode = doc.querySelector(".card-title");
    var subtitleNode = doc.querySelector(".card-subtitle");
    var badgeNode = doc.querySelector(".badge");
    var statusNode = doc.querySelector(".status-unmet, .status-met");

    if (!isTrustLevelPage(doc)) {
      throw new Error("Current page does not look like the TL3 progress page.");
    }

    var metrics = []
      .concat(parseRings(doc))
      .concat(parseBars(doc))
      .concat(parseQuotaCards(doc))
      .concat(parseVetoItems(doc));

    if (!metrics.length) {
      throw new Error("TL3 progress page was found, but no metrics could be parsed.");
    }

    var data = sanitizeSnapshot({
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      sourceUrl: sourceUrl || "",
      sourceHost: getSourceHost(sourceUrl),
      syncedAt: new Date().toISOString(),
      title: normalizeLabel(titleNode.textContent),
      subtitle: normalizeLabel((subtitleNode || {}).textContent),
      statusBadge: normalizeLabel((badgeNode || {}).textContent),
      statusText: normalizeLabel((statusNode || {}).textContent),
      metrics: metrics
    });
    return data;
  }

  var api = {
    SNAPSHOT_SCHEMA_VERSION: SNAPSHOT_SCHEMA_VERSION,
    isTrustLevelPage: isTrustLevelPage,
    sanitizeSnapshot: sanitizeSnapshot,
    parseTrustLevelPage: parseTrustLevelPage
  };

  global.TL3SyncParser = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
