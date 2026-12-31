import { isFeedUrl, lastFeeding, todayTemperatures } from "./piyolog.js";
import { rssPath } from "./rss.js";
import { newYearGreeting } from "./newyear/newyear.js";

const $ = (id) => document.getElementById(id);
const KEYS = { feed: "piyologFeedUrl", camera: "cameraUrl", cameraType: "cameraType", news: "newsRssUrl" };

// localStorage はプライベートモード等で例外を投げることがある
const load = (k) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const save = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };

const fmtTime = (d) => d.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
const fmtAgo = (d) => {
  const m = Math.floor((Date.now() - d) / 60000);
  return m < 60 ? `${m}分前` : `${Math.floor(m / 60)}時間${m % 60}分前`;
};

// ---- ぴよログ ----
let feeding; // undefined = 未取得, null = 記録なし
let timer;

async function refresh() {
  const url = load(KEYS.feed);
  if (!url) { $("status").textContent = "設定からデータフィードURLを登録してください"; return; }
  try {
    const res = await fetch(url, { cache: "no-store", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(res.status === 404 ? "フィードURLが無効です (404)" : `HTTP ${res.status}`);
    const { records } = await res.json();
    feeding = lastFeeding(records);
    renderFeeding();
    const temps = todayTemperatures(records);
    $("temp").textContent = temps.length ? `${temps[0].celsius.toFixed(1)}℃` : "記録なし";
    $("temp-list").replaceChildren(...temps.map((t) => {
      const li = document.createElement("li");
      li.textContent = `${fmtTime(t.at)}  ${t.celsius.toFixed(1)}℃`;
      return li;
    }));
    $("status").textContent = `更新: ${fmtTime(new Date())}`;
  } catch (e) {
    // エラー時は前回の表示を残す（「記録0件」と誤表示しない）
    $("status").textContent = `取得失敗: ${e.message}`;
  }
}

function renderFeeding() {
  if (feeding === undefined) return;
  $("feed").textContent = feeding ? fmtTime(feeding.at) : "記録なし";
  $("feed-detail").textContent = feeding ? `${fmtAgo(feeding.at)} ・ ${feeding.label}` : "";
}

// ---- カメラ ----
async function showCamera() {
  const url = load(KEYS.camera);
  const type = load(KEYS.cameraType) || "img";
  const box = $("camera");
  box.replaceChildren();
  if (!url) { box.textContent = "設定からカメラURLを登録してください"; return; }

  if (type === "img") {
    const img = new Image();
    img.src = url;
    img.alt = "カメラ映像";
    img.onerror = () => { box.textContent = "映像を読み込めません（URL・HTTPS・同一ネットワークか確認）"; };
    box.append(img);
  } else if (type === "iframe") {
    const f = document.createElement("iframe");
    f.src = url;
    f.allow = "autoplay; fullscreen";
    box.append(f);
  } else {
    const v = document.createElement("video");
    Object.assign(v, { muted: true, autoplay: true, playsInline: true, controls: true });
    box.append(v);
    if (url.includes(".m3u8") && !v.canPlayType("application/vnd.apple.mpegurl")) {
      const { default: Hls } = await import("https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.mjs");
      const hls = new Hls();
      hls.loadSource(url);
      hls.attachMedia(v);
    } else {
      v.src = url;
    }
  }
}

// ---- 時計 ----
function tick() {
  const now = new Date();
  $("clock").textContent = fmtTime(now);
  $("date").textContent = now.toLocaleDateString("ja-JP", { month: "long", day: "numeric", weekday: "short" });
  const greeting = newYearGreeting(now);
  document.documentElement.classList.toggle("newyear", !!greeting);
  $("greet").textContent = greeting;
}
tick();
setInterval(tick, 1000);

// ---- ニュース（CORS を許可しないサイトが多いので nginx が中継） ----
const NEWS_MAX = 10;
let news = [];
let newsIndex = 0;

// 要約やタイトルに含まれるHTMLを文字だけにする（DOMParser の文書ではスクリプトは動かない）
const plain = (s) => new DOMParser().parseFromString(s, "text/html").body.textContent.replace(/\s+/g, " ").trim();

// RSS 2.0 / RSS 1.0 (RDF) / Atom に対応
async function loadFeed(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), "application/xml");
  // 先に書いたタグを優先し、最初に見つかった空でない中身を返す
  const text = (el, ...tags) => tags.map((t) => el.querySelector(t)?.textContent.trim()).find(Boolean) ?? "";
  const category = plain(text(doc, "channel > title", "feed > title")) || "ニュース";
  return [...doc.querySelectorAll("item, entry")]
    .map((item) => ({
      category,
      title: plain(text(item, "title")),
      desc: plain(text(item, "description", "summary", "content")),
      link: text(item, "link") || (item.querySelector("link[rel=alternate]") ?? item.querySelector("link"))?.getAttribute("href") || "",
      at: new Date(text(item, "pubDate", "date", "published", "updated")).getTime() || 0,
    }))
    .filter((n) => n.title)
    .sort((a, b) => b.at - a.at)
    .slice(0, NEWS_MAX);
}

// Fisher–Yates シャッフル
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function loadNews() {
  const url = load(KEYS.news);
  if (!url) { newsMessage("設定からニュースのRSSを登録してください"); return; }
  const items = await loadFeed(rssPath(url)).catch(() => []);
  if (url !== load(KEYS.news)) return; // 取得中に設定が変わった
  if (items.length) { news = shuffle(items); newsIndex = 0; showNews(); }
  else if (!news.length) newsMessage("ニュースを取得できません", "設定のRSSのURLを確認してください");
}

function newsMessage(title, desc = "") {
  $("news-label").textContent = "ニュース";
  $("news-title").textContent = title;
  $("news-title").removeAttribute("href");
  $("news-desc").textContent = desc;
  markCut();
}

function showNews() {
  if (!news.length) return;
  const n = news[newsIndex % news.length];
  newsIndex++;
  $("news-title").textContent = n.title;
  // RSS由来のURLなので http(s) 以外（javascript: 等）はリンクにしない
  if (/^https?:\/\//.test(n.link)) $("news-title").href = n.link;
  else $("news-title").removeAttribute("href");
  $("news-desc").textContent = n.desc;
  markCut();
  $("news-label").textContent = `${n.category} ${(newsIndex - 1) % news.length + 1}/${news.length}`;
  const body = $("news-body"); // フェードを再生し直す
  body.style.animation = "none";
  body.offsetWidth;
  body.style.animation = "";
}

// 要約が入りきらないときだけ末尾をフェードさせる（欄の高さが変わったときも判定し直す）
function markCut() {
  const d = $("news-desc");
  d.classList.toggle("cut", d.scrollHeight > d.clientHeight);
  // 要約の下の空きが梅の枝（正月テーマ、高さ約6.4rem）より狭ければ枝を隠す
  const text = document.createRange();
  text.selectNodeContents(d);
  const room = $("news").getBoundingClientRect().bottom - text.getBoundingClientRect().bottom;
  $("news").classList.toggle("tight", room < 6.6 * parseFloat(getComputedStyle(document.documentElement).fontSize));
}
new ResizeObserver(markCut).observe($("news-desc"));

loadNews();
setInterval(showNews, 15_000);
setInterval(loadNews, 10 * 60_000);

// ---- 設定 ----
const dialog = $("settings");
$("open-settings").onclick = () => {
  $("feed-url").value = load(KEYS.feed);
  $("camera-url").value = load(KEYS.camera);
  $("camera-type").value = load(KEYS.cameraType) || "img";
  $("news-url").value = load(KEYS.news);
  dialog.showModal();
};
$("settings-form").onsubmit = (e) => {
  if (e.submitter?.value !== "save") return;
  const feed = $("feed-url").value.trim();
  if (feed && !isFeedUrl(feed)) {
    e.preventDefault();
    $("feed-url").setCustomValidity("https://feed.piyolog.com/v1/feed/... の形式で入力してください");
    $("feed-url").reportValidity();
    return;
  }
  const newsUrl = $("news-url").value.trim();
  if (newsUrl && !rssPath(newsUrl)) {
    e.preventDefault();
    $("news-url").setCustomValidity("https:// で始まるRSSのURLを入力してください（IPアドレスやポート番号は使えません）");
    $("news-url").reportValidity();
    return;
  }
  save(KEYS.feed, feed);
  save(KEYS.camera, $("camera-url").value.trim());
  save(KEYS.cameraType, $("camera-type").value);
  if (newsUrl !== load(KEYS.news)) {
    save(KEYS.news, newsUrl);
    news = [];
    loadNews();
  }
  start();
};
$("feed-url").oninput = $("news-url").oninput = (e) => e.target.setCustomValidity("");
$("clear").onclick = () => {
  Object.values(KEYS).forEach((k) => save(k, ""));
  dialog.close();
  location.reload();
};

function start() {
  clearInterval(timer);
  refresh();
  showCamera();
  // フィードは1分程度キャッシュされる。公式推奨も1分に1回まで
  timer = setInterval(() => (document.hidden ? null : refresh()), 60_000);
}
setInterval(renderFeeding, 30_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
start();
