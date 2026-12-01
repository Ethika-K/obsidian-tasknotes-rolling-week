const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

// Obsidian 없이 순수 계산 함수만 불러온 뒤 모듈 로더를 복원한다.
const originalLoad = Module._load;
let helpers;
try {
  Module._load = function (request, parent, isMain) {
    if (request === "obsidian") return { Plugin: class {} };
    return originalLoad.call(this, request, parent, isMain);
  };
  helpers = require("../main.js").helpers;
} finally {
  Module._load = originalLoad;
}
const { centerOf, anchorForToday, stepAnchor, bandStops } = helpers;

test("centerOf", () => { assert.equal(centerOf(21), 7); assert.equal(centerOf(14), 3); });
test("anchorForToday: 2026-11-28 14:30, n=21 → 2026-11-18 00:00", () => {
  const a = anchorForToday(new Date(2026, 10, 28, 14, 30), 21);
  assert.deepEqual([a.getFullYear(), a.getMonth(), a.getDate(), a.getHours()], [2026, 10, 18, 0]);
});
test("stepAnchor: 월말 넘김", () => { assert.equal(stepAnchor(new Date(2026, 10, 28), 7).getDate(), 5); });
test("bandStops: 주말 1칸 + 오늘 1칸", () => {
  const s = bandStops([{ left: 110, right: 210, today: false }, { left: 210, right: 310, today: true }], 10);
  assert.equal(s, "transparent 100px, var(--tn-weekend-bg) 100px, var(--tn-weekend-bg) 200px, transparent 200px,"
    + "transparent 200px, var(--tn-today-bg) 200px, var(--tn-today-bg) 300px, transparent 300px");
});
test("bandStops: 빈 배열", () => { assert.equal(bandStops([], 0), ""); });
