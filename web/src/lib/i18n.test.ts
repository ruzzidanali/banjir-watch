import { test } from "node:test";
import assert from "node:assert/strict";
import { dict, parseLang, t } from "./i18n.ts";

test("BM and EN have exactly the same keys", () => {
  assert.deepEqual(Object.keys(dict.bm).sort(), Object.keys(dict.en).sort());
});

test("t fills {vars} and falls back to the key", () => {
  assert.equal(t("bm", "minAgo", { n: 5 }), "5 min lalu");
  assert.equal(t("en", "no-such-key"), "no-such-key");
});

test("BM is the default language", () => {
  assert.equal(parseLang(undefined), "bm");
  assert.equal(parseLang("en"), "en");
  assert.equal(parseLang("xx"), "bm");
});
