// 正月テーマの期間（12/30〜1/15）ならあいさつ、期間外なら空文字
export function newYearGreeting(date) {
  const m = date.getMonth() + 1, d = date.getDate();
  if (m === 12 && d >= 30) return "よいお年を";
  if (m === 1 && d <= 15) return "謹賀新年";
  return "";
}
