/* eslint-disable @typescript-eslint/no-require-imports */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");

test("main content does not reserve fixed desktop space for the sidebar", () => {
  const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");

  assert.equal(layout.includes("lg:ml-64"), false);
});

test("sidebar hamburger stays available on desktop viewports", () => {
  const sidebar = fs.readFileSync(path.join(root, "src/components/layout/Sidebar.tsx"), "utf8");

  assert.equal(sidebar.includes("lg:hidden"), false);
});
