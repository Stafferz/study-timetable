const get = id => document.getElementById(id);
const weeks = schedule.weeks;
const periods = [
  ["8:30", "10:05"], ["10:15", "11:50"], ["12:20", "13:55"],
  ["14:05", "15:40"], ["15:50", "17:25"], ["18:00", "19:30"],
  ["19:40", "21:10"]
];
const today = new Date();
const dateKey = today.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit",timeZone:"Europe/Moscow"});
const requestedDate = new URLSearchParams(location.search).get("day");
const hasDate = date => weeks.some(w => w.days.some(d => d.date === date));
const selectedDate = requestedDate && hasDate(requestedDate) ? requestedDate : dateKey;
let wi = Math.max(0,weeks.findIndex(w => w.days.some(d => d.date === selectedDate)));
let di = Math.max(0,weeks[wi].days.findIndex(d => d.date === selectedDate));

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
weeks.forEach((w,i) => get("week").add(new Option(w.days[0].date+" — "+w.days.at(-1).date,i)));
get("week").value=wi;
function render() {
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
get("group").onchange=render;
get("stamp").textContent="Данные из Google Таблиц · Обновлено "+new Date(schedule.updated).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"})+" МСК";
render();
