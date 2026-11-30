"""Обновить общие читательские разделы иллюстрированной версии Бёрчбея."""

import argparse
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
PRIMARY = ROOT / "birchbay" / "index.html"
ILLUSTRATED = ROOT / "birchbay-illustrated" / "index.html"


def bounds(html, tag, attributes):
    opening = re.search(rf'<{tag}\b(?=[^>]*\s{attributes})[^>]*>', html)
    if opening is None:
        raise ValueError(f"Отсутствует блок {tag} {attributes}")
    depth = 1
    for end in re.finditer(rf'</?{tag}\b[^>]*>', html[opening.end():]):
        depth += -1 if end[0].startswith("</") else 1
        if not depth:
            return opening.start(), opening.end(), opening.end() + end.start(), opening.end() + end.end()
    raise ValueError(f"Не закрыт блок {tag} {attributes}")


def transplant(source, target, tag, attributes, *, contents=False):
    first, inner, last, end = bounds(source, tag, attributes)
    new = source[inner:last] if contents else source[first:end]
    first, inner, last, end = bounds(target, tag, attributes)
    return target[:inner] + new + target[last:] if contents else target[:first] + new + target[end:]


def synchronize(source, illustrated):
    for tag, ident in (("style", "station-directory-style"), ("script", "festival-tab-state")):
        attribute = f'id="{ident}"'
        if attribute in source:
            if attribute not in illustrated:
                placeholder = f'<{tag} {attribute}></{tag}>'
                illustrated = illustrated.replace('</head>', placeholder + '\n</head>', 1)
            illustrated = transplant(source, illustrated, tag, attribute)

    # The outer panels retain their own navigation labels and layout hooks.
    for name in ("format", "festival-stations", "example"):
        illustrated = transplant(source, illustrated, "section", f'id="{name}"', contents=True)

    # Synchronize the story and floor list inside the wrappers with galleries.
    _, inner, last, _ = bounds(source, "div", 'id="fabula"')
    _, body, stop, _ = bounds(illustrated, "section", 'id="fabula"')
    story = illustrated[body:stop]
    _, inner_story, last_story, _ = bounds(story, "div", 'class="festival-copy"')
    story = story[:inner_story] + source[inner:last] + story[last_story:]
    illustrated = illustrated[:body] + story + illustrated[stop:]
    illustrated = transplant(source, illustrated, "ul", 'class="zone-list"')
    illustrated = transplant(source, illustrated, "ul", 'class="stage-list"')

    for name in ("faq-prize", "faq-island", "faq-order",
                 "program-detail-1", "program-detail-2", "program-detail-4",
                 "program-detail-5", "program-detail-6",
                 *(f"mechanic-example-{number}" for number in range(1, 7))):
        illustrated = transplant(source, illustrated, "div", f'id="{name}"')

    # Print and volunteer materials live under the primary URL.
    _, inner, last, _ = bounds(illustrated, "section", 'id="guide"')
    guide = re.sub(r'href="([a-z]+\.html)"', r'href="../birchbay/\1"', illustrated[inner:last])
    return illustrated[:inner] + guide + illustrated[last:]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="проверить совпадение без записи")
    args = parser.parse_args()
    original = ILLUSTRATED.read_text(encoding="utf-8")
    updated = synchronize(PRIMARY.read_text(encoding="utf-8"), original)
    if args.check:
        if original != updated:
            parser.exit(1, "Версии разошлись. Запустите python3 _tools/sync_birchbay.py\n")
    elif original != updated:
        ILLUSTRATED.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    main()
