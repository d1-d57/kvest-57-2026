"""Reissue the original published station ideas as a browse-only page."""
import argparse
from html import escape
import json
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / "birchbay" / "komanda" / "stations.js"
OUTPUT = ROOT / "birchbay" / "examples" / "index.html"
HEAD = """<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Идеи для станций · Нумервиль</title>
  <link rel="stylesheet" href="../volunteers/style.css">
  <link rel="stylesheet" href="examples.css">
</head>
<body>
  <header class="festival-header">
    <div class="festival-header-inner">
      <a class="festival-brand" href="../"><strong>Нумервиль</strong></a>
    </div>
  </header>
  <main class="examples">
    <h1>Идеи для станций</h1>
    <p>Откройте карточку. В ней задания и список того, что понадобится.</p>
    <p class="proposal"><a class="button" href="../volunteers/">Предложить свою станцию</a>
      <span>Укажите название и коротко опишите идею в комментариях к анкете.</span></p>
    <div class="example-list">"""
TAIL = """    </div>
  </main>
</body>
</html>
"""


def lines(text):
    return [line.strip() for line in text.splitlines() if line.strip()]


def render(station):
    title = escape(station["title"])
    items = lines(station.get("tasks", ""))
    references = []
    for line in lines(station.get("sources", "")):
        label, separator, url = line.partition(" | ")
        link = urlsplit(url)
        if separator and link.scheme in ("https", "http") and link.netloc:
            references.append(f'<a href="{escape(url, quote=True)}">{escape(label)}</a>')
    block = [f'      <details class="example" id="{escape(station["id"], quote=True)}">',
             f'        <summary><strong>{title}</strong></summary>',
             '        <div class="example-body">']
    for label, key in (("Что делают дети", "action"), ("Как провести", "mode")):
        if station.get(key):
            block.append(f'          <p><strong>{label}</strong> {escape(station[key])}</p>')
    if items:
        block.extend(['          <h2>Задания</h2>', '          <ol>'])
        block.extend(f"            <li>{escape(item)}</li>" for item in items)
        block.append("          </ol>")
    for label, key in (("Что подготовить", "taskPrep"), ("Как проверить", "check")):
        if station.get(key):
            block.append(f'          <p><strong>{label}</strong> {escape(station[key])}</p>')
    if references:
        block.append('          <p>' + ' · '.join(references) + '</p>')
    block.extend(['        </div>', '      </details>'])
    return '\n'.join(block)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    raw = SEED.read_text(encoding="utf-8").strip()
    stations = json.loads(raw.removeprefix("globalThis.stationSeed = ").removesuffix(";"))
    body = [HEAD]
    body.extend(render(station) for station in stations if station["status"] != "Резерв")
    body.append(TAIL)
    page = "\n".join(body)
    if args.check:
        if OUTPUT.read_text(encoding="utf-8") != page:
            parser.exit(1, "Пересоберите страницу примеров станций.\n")
    else:
        OUTPUT.write_text(page, encoding="utf-8")


if __name__ == "__main__":
    main()
