import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./support/loader.mjs", import.meta.url);

const { parseAlertThreshold, alertSettingsChanges } = await import("../src/lib/alertSettingsModel.js");

test("alert threshold accepts 20, 60 and 80", () => {
  assert.equal(parseAlertThreshold("20"), 20);
  assert.equal(parseAlertThreshold("60"), 60);
  assert.equal(parseAlertThreshold("80"), 80);
});

test("alert threshold rejects missing, non-numeric, short and out-of-range values", () => {
  for (const draft of ["", "abc", "5", "19", "81", "100", "5.5", "60 "]) {
    assert.equal(parseAlertThreshold(draft), null, draft);
  }
});

test("alert settings changes only contains fields that differ", () => {
  const settings = { threshold: 60, buzzer: true, tank: true };
  assert.deepEqual(alertSettingsChanges(settings, { draft: "65", buzzer: true, tank: false }), [
    ["threshold", 65],
    ["tank", false],
  ]);
});

test("alert settings defaults are 60, buzzer on and tank on", () => {
  assert.deepEqual(alertSettingsChanges({}, { draft: "60", buzzer: true, tank: true }), []);
  assert.deepEqual(alertSettingsChanges({}, { draft: "55", buzzer: false, tank: false }), [
    ["threshold", 55],
    ["buzzer", false],
    ["tank", false],
  ]);
});

test("alert settings changes stays in threshold, buzzer, tank order", () => {
  assert.deepEqual(
    alertSettingsChanges({ threshold: 60, buzzer: true, tank: true }, { draft: "70", buzzer: false, tank: false }),
    [["threshold", 70], ["buzzer", false], ["tank", false]],
  );
});

test("invalid alert draft returns null instead of a partial commit", () => {
  assert.equal(
    alertSettingsChanges({ threshold: 60, buzzer: true, tank: true }, { draft: "19", buzzer: false, tank: false }),
    null,
  );
});
