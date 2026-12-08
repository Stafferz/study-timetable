"""Build one self-contained page so markup, scripts and schedule update together."""
from pathlib import Path

source = Path("site")
page = (source / "index.html").read_text(encoding="utf-8")
css = (source / "style.css").read_text(encoding="utf-8")
page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
for name in ("data.js", "live.js", "app.js"):
    code = (source / name).read_text(encoding="utf-8")
    if name == "data.js":
        code = code.replace("<", r"\u003c")
    page = page.replace(f'<script src="{name}"></script>', f"<script>{code}</script>")
output = Path("dist")
output.mkdir(exist_ok=True)
(output / "index.html").write_text(page, encoding="utf-8")
