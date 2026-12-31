// RSSのURL → nginx の中継パス。中継できないURL（http・IP直指定・ポート付きなど）は null
// 判定は nginx.conf の /rss/ と揃える（強制しているのは nginx 側）
export function rssPath(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(u.hostname)) return null;
  return `rss/${u.hostname}${u.pathname}${u.search}`;
}
