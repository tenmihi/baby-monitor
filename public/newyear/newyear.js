// 正月テーマの期間（12/30〜1/15）か
export function isNewYear(date) {
  const m = date.getMonth() + 1, d = date.getDate();
  return (m === 12 && d >= 30) || (m === 1 && d <= 15);
}
