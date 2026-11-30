"""Собрать читательские блоки Бёрчбея из birchbay-editorial.html."""

import argparse
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "_tools" / "birchbay-editorial.html"
EDITIONS = (
    ROOT / "birchbay" / "index.html",
    ROOT / "birchbay-illustrated" / "index.html",
    ROOT / "birchbay" / "BIRCHBAY.html",
)
BLOCK = re.compile(
    r"(<!-- editorial:(?P<name>[a-z0-9-]+) -->\n)"
    r"(?P<content>.*?)\n(<!-- /editorial:(?P=name) -->)",
    re.DOTALL,
)


def editorial_blocks(html):
    blocks = {}
    for match in BLOCK.finditer(html):
        name = match["name"]
        if name in blocks or "<!-- editorial:" in match["content"]:
            raise ValueError(f"Повтор или вложение блока: {name}")
        blocks[name] = match["content"]
    if html.count("<!-- editorial:") != len(blocks) or html.count("<!-- /editorial:") != len(blocks):
        raise ValueError("У редакционного блока нет парного комментария")
    return blocks


def render(html, blocks, *, illustrated=False):
    slots = editorial_blocks(html)
    if not blocks or slots.keys() != blocks.keys():
        missing = ", ".join(sorted(blocks.keys() - slots.keys()))
        extra = ", ".join(sorted(slots.keys() - blocks.keys()))
        raise ValueError(f"Набор редакционных блоков изменился. Пропущены: {missing}. Лишние: {extra}.")

    def fill(match):
        name = match["name"]
        content = blocks[name]
        if illustrated and name in {"organizer-map", "organizer-archive"}:
            content = re.sub(r'href="([a-z]+\.html)"', r'href="../birchbay/\1"', content)
        return match[1] + content + "\n" + match[4]

    return BLOCK.sub(fill, html)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="проверить сборки без записи")
    args = parser.parse_args()

    blocks = editorial_blocks(SOURCE.read_text(encoding="utf-8"))
    changed = {}
    for path in EDITIONS:
        original = path.read_text(encoding="utf-8")
        try:
            updated = render(original, blocks, illustrated=path.parent.name == "birchbay-illustrated")
        except ValueError as error:
            parser.exit(1, f"{path.relative_to(ROOT)}: {error}\n")
        if original != updated:
            changed[path] = updated

    if args.check and changed:
        paths = ", ".join(str(path.relative_to(ROOT)) for path in changed)
        parser.exit(1, f"Соберите устаревшие страницы: {paths}. Запустите python3 _tools/sync_birchbay.py\n")
    for path, html in changed.items():
        path.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
