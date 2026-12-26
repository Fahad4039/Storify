export const DAYS = 24;

export const getCalendarDate = () => {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(), // 0-indexed
    day: now.getDate(),
  };
};

export const YEAR = new Date().getFullYear();

const storageKey = () => {
  const { year, month } = getCalendarDate();
  return `storify-advent-${year}-${month + 1}-opened`;
};

export const LAYOUT_WIDE = [
  [0, 0, 0, 1, 2, 2, 3],
  [4, 5, 6, 7, 8, 9, 10],
  [11, 12, 13, 14, 14, 15, 16],
  [17, 17, 18, 19, 24, 24, 24],
  [20, 21, 22, 23, 24, 24, 24],
];

export const LAYOUT_NARROW = [
  [0, 0, 0, 0, 0],
  [1, 2, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 17, 14],
  [18, 19, 20, 24, 24],
  [21, 22, 23, 24, 24],
];

export const areas = (layout: number[][]) =>
  layout
    .map((row) => `"${row.map((day) => (day ? `d${day}` : "info")).join(" ")}"`)
    .join(" ");

export const weekdayOf = (day: number) => {
  const { year, month } = getCalendarDate();
  return new Date(year, month, day).toLocaleDateString("en-US", {
    weekday: "short",
  });
};

export const monthName = () => {
  const { year, month } = getCalendarDate();
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
  });
};

export const dateLabel = (day: number) => {
  const { year, month } = getCalendarDate();
  return new Date(year, month, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
};

export const nextUnlock = () => {
  const today = currentDay();
  if (today >= DAYS) return null;
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
};

export const spanOf = (layout: number[][], day: number) => {
  let cols = 0;
  let rows = 0;
  layout.forEach((row) => {
    const count = row.filter((value) => value === day).length;
    if (count) rows += 1;
    cols = Math.max(cols, count);
  });
  return { cols, rows };
};

export const currentDay = (): number => {
  const { day } = getCalendarDate();
  return Math.min(DAYS, Math.max(1, day));
};

export const readOpened = (): Set<number> => {
  if (typeof window === "undefined") return new Set();
  try {
    const value = JSON.parse(localStorage.getItem(storageKey()) || "[]");
    return new Set(Array.isArray(value) ? value.filter(Number.isFinite) : []);
  } catch {
    return new Set();
  }
};

export const writeOpened = (opened: Set<number>) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(storageKey(), JSON.stringify([...opened]));
  } catch {
    return;
  }
};
