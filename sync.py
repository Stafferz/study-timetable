"""Extract the schedule worksheet, preserving multi-period lessons."""
import io
import json
import re
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

URL = "https://docs.google.com/spreadsheets/d/1pmVWxlGv7k9IPcgmd1t8Z-TTpRMy4eYpMHAQLhXxp7c/export?format=xlsx"


def extract(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as book:
        def xml(path):
            return ET.fromstring(book.read(path))

        strings = ["".join(n.itertext()) for n in xml("xl/sharedStrings.xml")]
        sheet = next(s for s in xml("xl/workbook.xml").findall(".//{*}sheet")
                     if s.get("name") == "Расписание")
        rid = next(v for k, v in sheet.attrib.items() if k.endswith("}id"))
        target = next(r.get("Target") for r in xml("xl/_rels/workbook.xml.rels")
                      if r.get("Id") == rid)
        grid = xml(target.strip("/") if target.startswith("/") else "xl/" + target)

    cells = {}
    for c in grid.findall(".//{*}c"):
        value = c.findtext("{*}v")
        if value:
            cells[c.get("r")] = strings[int(value)].strip() if c.get("t") == "s" else value
    ends = {}
    for m in grid.findall(".//{*}mergeCell"):
        first, last = m.get("ref").split(":")
        ends[first] = int(re.search(r"\d+", last)[0])
    weeks = []
    days = {}
    for row in grid.findall(".//{*}row"):
        i = int(row.get("r"))
        entries = [(re.match("[A-Z]+", c.get("r"))[0], cells[c.get("r")])
                   for c in row if c.get("r") in cells]
        dates = [(col, re.fullmatch(r"([А-Яа-яЁё]+)\s+(\d{2}\.\d{2})\s*(.*)", val))
                 for col, val in entries]
        if any(match for _, match in dates):
            days = {col: dict(day=m[1], date=m[2], note=m[3].strip(" ."), lessons=[])
                    for col, m in dates if m}
            weeks.append(dict(title=cells.get(f"B{i-1}", ""), days=list(days.values())))
            continue
        slot = cells.get(f"A{i}", "")
        if not re.fullmatch(r"\d+(?:\.0+)?", slot):
            continue
        for col, value in entries:
            if col in days:
                end = cells.get(f"A{ends.get(col+str(i), i)}", slot)
                for lesson in re.split(r"\s+/\s+", value):
                    days[col]["lessons"].append(dict(start=int(float(slot)), end=int(float(end)),
                                                     text=" ".join(lesson.split())))
    if not weeks or not any(d["lessons"] for w in weeks for d in w["days"]):
        raise ValueError("Не удалось распознать расписание")
    return weeks


if __name__ == "__main__":
    raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL, timeout=60).read()
    weeks = extract(raw)
    result = dict(updated=datetime.now(timezone.utc).isoformat(), weeks=weeks)
    Path("site/data.js").write_text("const schedule = " + json.dumps(result, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(len(weeks), "weeks")
