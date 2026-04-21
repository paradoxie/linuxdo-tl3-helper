const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { JSDOM } = require("jsdom");

function createDom(html, url = "https://linux.do/") {
  return new JSDOM(html, {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
}

function runScript(dom, relativeFile, overrides = {}) {
  const filePath = path.join(__dirname, "..", "..", relativeFile);
  const source = fs.readFileSync(filePath, "utf8");
  const context = dom.getInternalVMContext();

  Object.assign(context, overrides);
  context.window = dom.window;
  context.document = dom.window.document;
  context.globalThis = dom.window;
  context.console = console;
  context.setTimeout = context.setTimeout || setTimeout;
  context.clearTimeout = context.clearTimeout || clearTimeout;

  return vm.runInContext(source, context, { filename: filePath });
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

module.exports = {
  createDom,
  runScript,
  flush
};
