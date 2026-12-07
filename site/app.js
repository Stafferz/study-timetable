const get = id => document.getElementById(id);
const weeks = schedule.weeks;
const today = new Date();
const dateKey = today.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit",timeZone:"Europe/Moscow"});
let wi = Math.max(0,weeks.findIndex(w => w.days.some(d => d.date === dateKey)));
let di = Math.max(0,weeks[wi].days.findIndex(d => d.date === dateKey));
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
    b.onclick=()=>{di=i;render();get("days").children[i].focus()};
    return b;
  }));
  get("title").textContent=d.day+", "+d.date;
  const list=get("list");
  list.replaceChildren();
  if(d.note) list.append(node("p",d.note.replace(/(?<![А-ЯЁа-яё])ВУЦ(?![А-ЯЁа-яё])/giu, "Вуцники в вуц"),"note"));
  const lessons=d.lessons.filter(l => group==="Все" || !/\(([АБ])\)/.test(l.text) || l.text.includes("("+group+")"));
  for(const l of lessons) {
    const card=node("article","","card");
    const detail=node("div","");
    const [subject,...rest]=l.text.split(",");
    detail.append(node("h3",subject));
    if(rest.length) detail.append(node("p",rest.join(",").trim(),"detail"));
    card.append(node("div",l.start===l.end?"Пара "+l.start:"Пары "+l.start+"–"+l.end,"slot"),detail);
    list.append(card);
  }
  if(!lessons.length) list.append(node("p","В расписании на этот день занятий не указано.","empty"));
}
get("week").onchange=e=>{wi=Number(e.target.value);di=0;render()};
get("group").onchange=render;
get("stamp").textContent="Данные из Google Таблиц · Обновлено "+new Date(schedule.updated).toLocaleString("ru-RU",{timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"})+" МСК";
render();
