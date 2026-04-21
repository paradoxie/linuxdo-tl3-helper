const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const {
  SNAPSHOT_SCHEMA_VERSION,
  sanitizeSnapshot,
  parseTrustLevelPage
} = require("../src/parser.js");

function loadFixture(name) {
  return fs.readFileSync(path.join(__dirname, "..", "fixtures", name), "utf8");
}

test("parseTrustLevelPage extracts metrics and unmet summary", () => {
  const dom = new JSDOM(loadFixture("connect-tl3.html"));
  const snapshot = parseTrustLevelPage(dom.window.document, "https://connect.linux.do/");

  assert.equal(snapshot.schemaVersion, SNAPSHOT_SCHEMA_VERSION);
  assert.equal(snapshot.title, "信任级别 3 的要求");
  assert.equal(snapshot.sourceHost, "connect.linux.do");
  assert.equal(snapshot.summary.total, 6);
  assert.equal(snapshot.summary.unmet, 2);
  assert.deepEqual(
    snapshot.summary.unmetItems.map((item) => item.label),
    ["浏览帖子", "点赞"]
  );
  assert.equal(snapshot.summary.unmetItems[0].remaining, 9473);
  assert.equal(snapshot.summary.unmetItems[1].remaining, 20);
});

test("parseTrustLevelPage infers met state without explicit CSS classes", () => {
  const dom = new JSDOM(`
    <div class="card">
      <h2 class="card-title">信任级别 3 的要求</h2>
      <div class="tl3-rings">
        <div class="tl3-ring">
          <span class="tl3-ring-current">５０</span>
          <span class="tl3-ring-target">／ 50</span>
          <div class="tl3-ring-label">访问天数</div>
        </div>
      </div>
      <div class="tl3-bars">
        <div class="tl3-bar-item">
          <span class="tl3-bar-label">点赞</span>
          <span class="tl3-bar-nums">１２ / ３０</span>
        </div>
      </div>
      <div class="tl3-quota">
        <div class="tl3-quota-card">
          <span class="tl3-quota-label">被举报帖子</span>
          <span class="tl3-quota-nums">1 / 5</span>
        </div>
      </div>
      <div class="tl3-veto">
        <div class="tl3-veto-item">
          <div class="tl3-veto-front">
            <div class="tl3-veto-label">被禁言</div>
            <span class="tl3-veto-value">2</span>
          </div>
        </div>
      </div>
    </div>
  `);

  const snapshot = parseTrustLevelPage(dom.window.document, "https://connect.linux.do/");

  assert.equal(snapshot.summary.total, 4);
  assert.deepEqual(
    snapshot.summary.unmetItems.map((item) => item.label),
    ["点赞", "被禁言"]
  );
  assert.equal(snapshot.summary.unmetItems[1].remaining, 2);
});

test("parseTrustLevelPage rejects non-TL3 pages", () => {
  const dom = new JSDOM("<div class='card-title'>别的页面</div>");
  assert.throws(
    () => parseTrustLevelPage(dom.window.document, "https://connect.linux.do/"),
    /does not look like the TL3 progress page/
  );
});

test("sanitizeSnapshot upgrades legacy snapshots and drops invalid metrics", () => {
  const snapshot = sanitizeSnapshot({
    sourceUrl: "https://connect.linux.do/",
    syncedAt: "not-a-date",
    title: "  信任级别 3 的要求 ",
    metrics: [
      { label: " 点赞 ", current: "10", required: "30", kind: "minimum" },
      { label: "", current: "1", required: "1", kind: "minimum" }
    ]
  });

  assert.equal(snapshot.schemaVersion, SNAPSHOT_SCHEMA_VERSION);
  assert.equal(snapshot.metrics.length, 1);
  assert.equal(snapshot.metrics[0].remaining, 20);
  assert.equal(snapshot.syncedAt, new Date(0).toISOString());
  assert.equal(snapshot.summary.unmet, 1);
});

test("sanitizeSnapshot rejects snapshots without any valid metrics", () => {
  const snapshot = sanitizeSnapshot({
    sourceUrl: "https://connect.linux.do/",
    syncedAt: "2026-04-21T00:00:00.000Z",
    metrics: [{ label: "", current: "1", required: "2", kind: "minimum" }]
  });

  assert.equal(snapshot, null);
});
