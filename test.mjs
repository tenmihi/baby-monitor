// node test.mjs
import assert from "node:assert/strict";
import { isFeedUrl, lastFeeding, todayTemperatures } from "./public/piyolog.js";
import { rssPath } from "./public/rss.js";
import { newYearGreeting } from "./public/newyear/newyear.js";

const now = new Date("2026-11-14T12:00:00");
const iso = (s) => new Date(s).toISOString();
const records = [
  { type: "Formula", datetime: iso("2026-11-14T08:00:00"), value: { value: 120, unit: "ml" } },
  { type: "BreastFeeding", datetime: iso("2026-11-14T10:30:00"), leftTime: 300, rightTime: 420 },
  { type: "Pee", datetime: iso("2026-11-14T11:00:00") },
  { type: "Temperature", datetime: iso("2026-11-13T22:00:00"), value: { value: 37.5, unit: "celsius" } },
  { type: "Temperature", datetime: iso("2026-11-14T07:00:00"), value: { value: 36.8, unit: "celsius" } },
  { type: "Temperature", datetime: iso("2026-11-14T09:00:00"), value: { value: 37.0, unit: "celsius" } },
];

const f = lastFeeding(records);
assert.equal(f.at.toISOString(), iso("2026-11-14T10:30:00"));
assert.equal(f.label, "母乳 12分");
assert.equal(lastFeeding([]), null);

assert.deepEqual(todayTemperatures(records, now).map((t) => t.celsius), [37.0, 36.8]);

assert.ok(isFeedUrl("https://feed.piyolog.com/v1/feed/24h/abc/def"));
assert.ok(!isFeedUrl("https://evil.example/v1/feed/24h/abc/def"));

assert.equal(rssPath("https://example.com/a/rss.xml?x=1&y=%2F"), "rss/example.com/a/rss.xml?x=1&y=%2F");
assert.equal(rssPath("https://example.com"), "rss/example.com/");
for (const bad of ["", "abc", "http://example.com/rss", "https://192.168.1.1/", "https://0x7f.1/", "https://[::1]/", "https://localhost/", "https://example.com:8443/", "https://u:p@example.com/"]) {
  assert.equal(rssPath(bad), null, bad);
}
for (const [day, want] of [["2026-12-29T23:59", ""], ["2026-12-30T00:00", "よいお年を"], ["2026-12-31T23:59", "よいお年を"], ["2027-01-01T00:00", "謹賀新年"], ["2027-01-15T23:59", "謹賀新年"], ["2027-01-16T00:00", ""], ["2027-07-01T12:00", ""]]) {
  assert.equal(newYearGreeting(new Date(day)), want, day);
}
console.log("ok");
