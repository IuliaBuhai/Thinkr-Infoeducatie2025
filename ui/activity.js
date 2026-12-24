export function localDay(date = new Date(), offset = 0) {
  const d = new Date(date);
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}

export function nextStreak(previous, date = new Date()) {
  const lastDate = localDay(date);
  if (previous?.lastDate === lastDate) return null;
  const currentStreak =
    previous?.lastDate === localDay(date, -1) ? previous.currentStreak + 1 : 1;
  return {
    lastDate,
    currentStreak,
    longestStreak: Math.max(previous?.longestStreak || 0, currentStreak),
  };
}
