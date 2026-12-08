const sheetUrl = "https://docs.google.com/spreadsheets/d/1pmVWxlGv7k9IPcgmd1t8Z-TTpRMy4eYpMHAQLhXxp7c/htmlview/sheet?headers=true&gid=728211307";
const snapshotKey = "study-timetable.snapshot.v1";
const freshFor = 30 * 60 * 1000;

function parseTimetable(html) {
  const page = new DOMParser().parseFromString(html, "text/html");
  const rows = [...page.querySelectorAll("table.waffle > tbody > tr")];
  const result = [];
  const occupiedUntil = [];
  let days = new Map();
  let lessonCount = 0;
  rows.forEach((row, index) => {
    let col = 0;
    const entries = [];
    for (const cell of row.querySelectorAll(":scope > td")) {
      while (occupiedUntil[col] > index) col++;
      const text = cell.textContent.trim().replace(/\s+/g, " ");
      entries.push({col, text, span: cell.rowSpan});
      for (let offset = 0; offset < cell.colSpan; offset++) occupiedUntil[col + offset] = index + cell.rowSpan;
      col += cell.colSpan;
    }
    const headers = new Map();
    for (const {col, text} of entries) {
      const match = text.match(/^([А-Яа-яЁё]+)\s+(\d{2}\.\d{2})\s*(.*)$/);
      if (match) headers.set(col, {day: match[1], date: match[2], note: match[3].replace(/^[ .]+|[ .]+$/g, ""), lessons: []});
    }
    if (headers.size) {
      days = headers;
      result.push({days: [...days.values()]});
      return;
    }
    const start = Number(entries[0]?.text);
    if (!Number.isInteger(start) || start < 1) return;
    for (const {col, text, span} of entries) {
      if (!text || !days.has(col)) continue;
      const end = Number(rows[index + span - 1]?.querySelector("td")?.textContent);
      if (!Number.isInteger(end) || end < start) throw Error("Invalid merged lesson");
      for (const part of text.split(/\s+\/\s+/)) {
        days.get(col).lessons.push({start, end, text: part});
        lessonCount++;
      }
    }
  });
  if (!result.length || !lessonCount) throw Error("Unrecognized timetable");
  return result;
}

let snapshot = schedule;
try {
  const cache = JSON.parse(localStorage.getItem(snapshotKey));
  if (Date.parse(cache?.updated) > Date.parse(schedule.updated) && Date.parse(cache.updated) <= Date.now()
      && cache.weeks?.length && cache.weeks.every(w => w.days?.length && w.days.every(d =>
        typeof d.day === "string" && typeof d.date === "string" && Array.isArray(d.lessons)))) snapshot = cache;
} catch { /* Start with the published timetable when the cache is unavailable. */ }

function showStamp(message) {
  const time = new Date(snapshot.updated).toLocaleString("ru-RU", {timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"});
  get("stamp").textContent = message + " · Данные на " + time + " МСК";
}

let checking = false;
let retryAfter = 0;
async function refreshSchedule() {
  if (document.hidden || checking || Date.now() < retryAfter || Date.now() - Date.parse(snapshot.updated) < freshFor) return;
  checking = true;
  showStamp("Проверяем Google Таблицы");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(sheetUrl + "&t=" + Date.now(), {credentials:"omit", signal:controller.signal});
    if (!response.ok) throw Error("Sheet unavailable");
    const freshWeeks = parseTimetable(await response.text());
    const next = {weeks:freshWeeks, updated:new Date().toISOString()};
    loadWeeks(freshWeeks);
    snapshot = next;
    try { localStorage.setItem(snapshotKey, JSON.stringify(next)); } catch { /* The in-memory copy is current. */ }
    showStamp("Google Таблицы проверены");
  } catch {
    retryAfter = Date.now() + 60000;
    showStamp("Не удалось обновить");
  } finally {
    clearTimeout(timeout);
    checking = false;
  }
}
