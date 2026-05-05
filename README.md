# Telegram Firefly Expense Bot

Telegram-бот для записи расходов из одного Telegram topic/thread в Firefly III.

## Возможности

- фильтр по `TELEGRAM_ALLOWED_CHAT_ID`;
- фильтр по `TELEGRAM_ALLOWED_THREAD_ID`;
- whitelist категорий в `bot-config.json`;
- привязка Telegram ID к псевдониму потратившего;
- тег Firefly III вида `spender:ivan` для фильтрации трат по человеку;
- парсинг форматов `#еда 1250 обед`, `1250 #еда обед`, `#еда 1 250 обед`, `#еда 1250,50`;
- отказ от неоднозначных сумм `1,250` и `1.250`;
- создание Firefly III `withdrawal` через `/api/v1/transactions`;
- дедупликация по `chat_id + message_id` в SQLite;
- команды `/help`, `/categories`, `/status`, `/undo`, `/debug`.

## Настройка

1. Установите зависимости:

```bash
npm install
```

2. Скопируйте `.env.example` в `.env` и заполните значения.

3. Скопируйте `bot-config.example.json` в `data/bot-config.json` или другой путь из `BOT_CONFIG_PATH`.

4. В Firefly III создайте Personal Access Token: `Options -> Profile -> OAuth -> Personal Access Tokens`. Бот передает его как `Authorization: Bearer <token>`.

5. Найдите asset account для списания и укажите его ID в `FIREFLY_SOURCE_ACCOUNT_ID`.

6. Создайте категории в Firefly III и обновите ID в `bot-config.json`.

7. В BotFather отключите privacy mode, иначе бот в группе может видеть только команды, упоминания и ответы:

```text
/mybots -> выбрать бота -> Bot Settings -> Group Privacy -> Turn off
```

8. Чтобы узнать `chat_id` и `message_thread_id`, временно включите:

```env
ENABLE_DEBUG_COMMAND=true
```

Затем отправьте `/debug` в нужный топик.

## Конфиг пользователей и категорий

Пример `bot-config.json`:

```json
{
  "spenders": {
    "123456789": { "alias": "ivan" },
    "987654321": { "alias": "masha" }
  },
  "categories": {
    "#еда": { "fireflyCategoryId": "12", "displayName": "Еда" },
    "#транспорт": { "fireflyCategoryId": "15", "displayName": "Транспорт" }
  }
}
```

Когда пользователь с Telegram ID `123456789` пишет расход, бот добавляет в Firefly III тег `spender:ivan`. Если Telegram ID не найден в конфиге, бот использует fallback `spender:telegram-<id>`.

Чтобы добавить категорию, добавьте ее в Firefly III, затем добавьте hashtag и `fireflyCategoryId` в `bot-config.json` и перезапустите бота.

## Локальный запуск

```bash
npm test
npm run build
npm run dev
```

## Docker

```bash
docker compose up -d --build
```

SQLite хранится в `./data/bot.sqlite`.

## Формат сообщений

Основной формат:

```text
#категория сумма описание
```

Примеры:

```text
#еда 1250 обед
1250 #еда обед
#еда -1250 обед
#еда 1 250 обед
#еда 1250,50 обед
#транспорт 89
```

Если описание не указано, бот использует название категории.

## Команды

- `/help` — краткая справка;
- `/categories` — whitelist категорий;
- `/spenders` — список Telegram ID и псевдонимов;
- `/status` — проверка бота, SQLite и Firefly III;
- `/undo` — удалить последнюю успешную транзакцию этого Telegram-пользователя в текущем чате/треде;
- `/debug` — вывести `chat_id`, `message_thread_id`, `message_id`, только если `ENABLE_DEBUG_COMMAND=true`.

## Firefly III

Бот использует `POST /api/v1/transactions` с `type: withdrawal`, `source_id`, `destination_name`, `category_id`, `currency_code`, `notes`, `external_id` и `tags`.

Для фильтрации по человеку бот добавляет тег `spender:<alias>`, например `spender:ivan`. В `notes` также сохраняются Telegram metadata и `spender_alias`.

Для `/undo` используется `DELETE /api/v1/transactions/{id}`. Бот удаляет только транзакции, ID которых были сохранены в локальной таблице `processed_messages`.

## Полезные ссылки

- [Firefly III API](https://docs.firefly-iii.org/how-to/firefly-iii/features/api/)
- [Firefly III Swagger](https://api-docs.firefly-iii.org/)
- [Firefly III Docker](https://docs.firefly-iii.org/how-to/firefly-iii/installation/docker/)
- [Telegram Bot API](https://core.telegram.org/bots/api)
