// ぴよログ データフィードの解釈（純粋関数のみ。DOMに触らない）
// 仕様: https://www.piyolog.com/app/piyolog/data_feed/ja/

const FEED_URL = /^https:\/\/feed\.piyolog\.com\/v1\/feed\/(24h|3d|7d|28d)\/[^/]+\/[^/]+$/;
export const isFeedUrl = (url) => FEED_URL.test(url);

const FEEDING_TYPES = { BreastFeeding: "母乳", Formula: "ミルク", ExpressedBreastMilk: "搾母乳" };

const byTimeDesc = (a, b) => new Date(b.datetime) - new Date(a.datetime);

export function lastFeeding(records) {
  const r = records.filter((r) => r.type in FEEDING_TYPES).sort(byTimeDesc)[0];
  if (!r) return null;
  const parts = [FEEDING_TYPES[r.type]];
  if (r.value?.value) parts.push(`${r.value.value}ml`);
  const secs = (r.leftTime ?? 0) + (r.rightTime ?? 0);
  if (secs) parts.push(`${Math.round(secs / 60)}分`);
  return { at: new Date(r.datetime), label: parts.join(" ") };
}

// 「今日」はブラウザのローカル日付（日本ならJST）で判定
export function todayTemperatures(records, now = new Date()) {
  const today = now.toDateString();
  return records
    .filter((r) => r.type === "Temperature" && r.value?.value)
    .filter((r) => new Date(r.datetime).toDateString() === today)
    .sort(byTimeDesc)
    .map((r) => ({ at: new Date(r.datetime), celsius: r.value.value }));
}
