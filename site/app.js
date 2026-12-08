const get = id => document.getElementById(id);
const themeControl = get("theme");
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
}
themeControl.value = document.documentElement.dataset.theme || "green";
applyTheme(themeControl.value);
themeControl.onchange = () => {
  applyTheme(themeControl.value);
  try { localStorage.setItem(themeKey, themeControl.value); } catch { /* Keep the theme in this tab. */ }
};

let weeks, daysByDate, wi, di;
const periods = [
  ["8:30", "10:05"], ["10:15", "11:50"], ["12:20", "13:55"],
  ["14:05", "15:40"], ["15:50", "17:25"], ["18:00", "19:30"],
  ["19:40", "21:10"]
];
function moscowDate() {
  return new Date(new Date().toLocaleDateString("sv-SE", {timeZone: "Europe/Moscow"}) + "T00:00:00Z");
}

const weekdays = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

function calendarDate(day, today) {
  const year = today.getUTCFullYear();
  const [date, month] = day.date.split(".").map(Number);
  // The sheet omits the year. Its weekday distinguishes adjacent academic years.
  const candidates = [year - 1, year, year + 1].map(y => new Date(Date.UTC(y, month - 1, date)));
  const byDistance = candidates.sort((a, b) => Math.abs(a - today) - Math.abs(b - today));
  return byDistance.find(d => weekdays[d.getUTCDay()] === day.day.toLowerCase()) ?? byDistance[0];
}

function loadWeeks(nextWeeks) {
  const today = moscowDate();
  weeks = nextWeeks;
  daysByDate = weeks.flatMap(w => w.days).map(day => ({day, when: calendarDate(day, today)}))
    .sort((a, b) => a.when - b.when);
  const requestedDate = new URLSearchParams(location.search).get("day");
  const initial = daysByDate.find(entry => entry.day.date === requestedDate)
    ?? daysByDate.find(entry => entry.when >= today)
    ?? daysByDate.at(-1);
  const selectedDate = initial.day.date;
  wi = Math.max(0,weeks.findIndex(w => w.days.some(d => d.date === selectedDate)));
  di = Math.max(0,weeks[wi].days.findIndex(d => d.date === selectedDate));
  get("week").replaceChildren();
  weeks.forEach((w,i) => get("week").add(new Option(w.days[0].date+" — "+w.days.at(-1).date,i)));
  updateTodayButton();
  render();
}

function selectDay(weekIndex, dayIndex) {
  wi = weekIndex;
  di = dayIndex;
  const url = new URL(location.href);
  url.searchParams.set("day", weeks[wi].days[di].date);
  history.replaceState(null, "", url);
  render();
}

function node(tag,text,cls) {
  const el=document.createElement(tag);
  el.textContent=text;
  if(cls) el.className=cls;
  return el;
}


function render() {
  get("week").value=wi;
  const w=weeks[wi], d=w.days[di], group=get("group").value;
  get("days").replaceChildren(...w.days.map((item,i) => {
    const b=node("button","");
    b.append(node("strong",item.day),node("small",item.date));
    b.setAttribute("aria-label",item.day+" "+item.date);
    b.setAttribute("aria-pressed",i===di);
    b.onclick=()=>{selectDay(wi,i);get("days").children[i].focus()};
    return b;
  }));
  get("title").textContent=d.day+", "+d.date;
  const list=get("list");
  list.replaceChildren();
  if(d.note) list.append(node("p",d.note,"note"));
  const lessons=d.lessons.filter(l => group==="Все" || !/\(([АБ])\)/.test(l.text) || l.text.includes("("+group+")"));
  for(const l of lessons) {
    const card=node("article","","card");
    const detail=node("div","");
    const explicit = l.text.match(/,\s*(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/);
    const description = explicit ? l.text.replace(explicit[0], "") : l.text;
    const [subject,...rest]=description.split(",");
    detail.append(node("h3",subject));
    if(rest.length) detail.append(node("p",rest.join(",").trim(),"detail"));
    const slot = node("div", l.start===l.end ? "Пара "+l.start : "Пары "+l.start+"–"+l.end, "slot");
    const start = explicit ? explicit[1] : periods[l.start-1]?.[0];
    const end = explicit ? explicit[2] : periods[l.end-1]?.[1];
    if(start && end) slot.append(node("small", start+"–"+end, "period-time"));
    card.append(slot, detail);
    list.append(card);
  }
  if(!lessons.length) list.append(node("p","В расписании на этот день занятий не указано.","empty"));
}
get("week").onchange=e=>selectDay(Number(e.target.value),0);
const groupControl = get("group");
const groupKey = "study-timetable.subgroup";
try {
  const saved = localStorage.getItem(groupKey);
  if ([...groupControl.options].some(option => option.value === saved)) groupControl.value = saved;
} catch { /* Storage can be disabled in the browser. */ }
groupControl.onchange = () => {
  try { localStorage.setItem(groupKey, groupControl.value); } catch { /* Keep filtering in this tab. */ }
  render();
};

function updateTodayButton() {
  const now = moscowDate().getTime();
  const entry = daysByDate.find(item => item.when.getTime() === now);
  get("today").disabled = !entry;
  get("today").title = entry ? "" : "На сегодня расписания нет";
  return entry;
}
get("today").onclick = () => {
  const entry = updateTodayButton();
  if (!entry) return;
  const index = weeks.findIndex(week => week.days.includes(entry.day));
  selectDay(index, weeks[index].days.indexOf(entry.day));
};
window.addEventListener("focus", updateTodayButton);
setInterval(updateTodayButton, 60000);
loadWeeks(snapshot.weeks);
showStamp("Google Таблицы");
refreshSchedule();
setInterval(refreshSchedule, 30000);
window.addEventListener("focus", refreshSchedule);
window.addEventListener("online", refreshSchedule);
document.addEventListener("visibilitychange", refreshSchedule);
