"""Собрать две версии Нумервиля из общего текста и основной страницы."""

import argparse
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "_tools" / "birchbay-editorial.html"
MAIN = ROOT / "birchbay" / "index.html"
OFFLINE = ROOT / "birchbay" / "BIRCHBAY.html"
ILLUSTRATED = ROOT / "birchbay-illustrated" / "index.html"
def edition_link(*, illustrated=False):
    if illustrated:
        target = "../birchbay/"
        label = "Открыть стандартную версию"
        icon = '<path d="M5 8h14M5 12h14M5 16h10"/>'
    else:
        target = "../birchbay-illustrated/"
        label = "Открыть версию с иллюстрациями"
        icon = '<circle cx="8.5" cy="8.5" r="1.25"/><path d="m3.5 17 5-5 3.5 3 3.5-4 5 6"/>'
    return (
        f'<a class="festival-edition" data-edition-switch href="{target}" aria-label="{label}" title="{label}">'
        '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        f'<rect x="3" y="4" width="18" height="16" rx="2"/>{icon}</svg></a>'
    )


ILLUSTRATIONS = {
    "quay": "Причал Нумервиля",
    "caravan": "Караван-сарай Нумервиля",
    "port": "Ладьи у Причала",
    "fair": "Ярмарка Нумервиля",
    "workshops": "Мастерские во Дворце",
}
LOCAL_URL = re.compile(r'((?:href|src)=")(?![.#/?]|[a-z][a-z0-9+.-]*:)([^"]+)(")', re.I)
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


def render(html, blocks, *, offline=False):
    slots = editorial_blocks(html)
    if not blocks or slots.keys() != blocks.keys():
        missing = ", ".join(sorted(blocks.keys() - slots.keys()))
        extra = ", ".join(sorted(slots.keys() - blocks.keys()))
        raise ValueError(f"Набор редакционных блоков изменился. Пропущены: {missing}. Лишние: {extra}.")

    def fill(match):
        name = match["name"]
        content = blocks[name]
        if offline:
            content = content.replace(
                'href="#festival-atlas"',
                'href="https://d1-d57.github.io/kvest-57-2026/birchbay/#festival-atlas"',
            )
        return match[1] + content + "\n" + match[4]

    return BLOCK.sub(fill, html)


def illustrated_edition(main):
    if main.count(edition_link()) != 1 or main.count('<html lang="ru">') != 1:
        raise ValueError("В основном шаблоне нужен один переключатель редакций.")
    html = LOCAL_URL.sub(r"\1../birchbay/\2\3", main)
    html = html.replace('<html lang="ru">', '<html lang="ru" data-edition="illustrated">', 1)
    html = html.replace(edition_link(), edition_link(illustrated=True))
    for name, alt in ILLUSTRATIONS.items():
        marker = f"<!-- edition:art-{name} -->"
        if html.count(marker) != 1:
            raise ValueError(f"В основном шаблоне нужен один маркер {marker}")
        html = html.replace(marker, f'<img class="floor-art" src="../numervil/posters/art/{name}.webp" '
                            f'alt="{alt}" loading="lazy" decoding="async" width="1491" height="1055">')
    return '<!-- Собрано _tools/sync_birchbay.py из основной страницы. -->\n' + html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="проверить сборки без записи")
    args = parser.parse_args()

    blocks = editorial_blocks(SOURCE.read_text(encoding="utf-8"))
    try:
        main_page = render(MAIN.read_text(encoding="utf-8"), blocks)
        offline_page = render(OFFLINE.read_text(encoding="utf-8"), blocks, offline=True)
        outputs = {MAIN: main_page, OFFLINE: offline_page, ILLUSTRATED: illustrated_edition(main_page)}
    except ValueError as error:
        parser.exit(1, f"{error}\n")
    changed = {
        path: html for path, html in outputs.items()
        if not path.is_file() or path.read_text(encoding="utf-8") != html
    }

    if args.check and changed:
        paths = ", ".join(str(path.relative_to(ROOT)) for path in changed)
        parser.exit(1, f"Соберите устаревшие страницы: {paths}. Запустите python3 _tools/sync_birchbay.py\n")
    for path, html in changed.items():
        path.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
