import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../src/components/LabsManagementPage.tsx", import.meta.url), "utf8");
const expected = ["maths","physics","chemistry","biology","environment","geography","business","accounting","computing","agriculture","engineering","languages","hospitality","design"];

test("Monitor offers every Student Lab area for assignments, live work and controls", () => {
  for (const area of expected) assert.ok(page.includes('key:"' + area + '"'), "missing Monitor area " + area);
  assert.match(page, /type Area = .*"environment".*"design"/);
  assert.ok(page.includes("const defaultControls:Control[]=areas.map"));
});

test("Monitor filters and labels all areas through the same shared area registry", () => {
  assert.ok(page.includes('areaFilter==="all"||item.lab_area===areaFilter'));
  assert.ok(page.includes("areas.find(item=>item.key===area)"));
  assert.ok(page.includes("lab_area:assignArea"));
});
