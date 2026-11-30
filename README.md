# matigra-57-26-27

Public page of the New Year math quest game. The page is not edited here: the kitchen builds it.
Source: private repo `matigra-57-26-27-kuhnya`; page at https://d1-d57.github.io/matigra-57-26-27/

## Две версии Бёрчбея

Общие тексты редактируются в `birchbay/index.html`. После правки запустите
`python3 _tools/sync_birchbay.py` из корня репозитория и публикуйте обе версии
одним коммитом. Команда переносит раздел «Станции» целиком, а также формат,
пример маршрута, тексты районов и механик. Иллюстрации и галереи живут в
`birchbay-illustrated/index.html`. Для проверки перед выпуском запустите
`python3 _tools/sync_birchbay.py --check`.
