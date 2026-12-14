# Folio & Spine — Full-Stack Online Bookstore

Полнофункциональный многостраничный книжный интернет-магазин на **React + TypeScript + Tailwind CSS**, **Firebase Firestore**, **Firebase Auth**, **Express.js** и **Telegram Bot API (Webhook)**.

## Структура проекта

- `server.ts` — Express-сервер, health-check (`/api/health`), конфигурация (`/api/config`), Telegram Webhook (`/api/telegram/webhook`), маршруты уведомлений и раздача собранного фронтенда в production.
- `src/lib/firebase.ts` & `src/lib/firebase-admin.ts` — Инициализация Firebase SDK (Firestore + Auth) и проверка Firebase ID-токенов на сервере.
- `firestore.rules` — Правила безопасности Firebase Firestore с проверкой ролей (`customer` / `admin`), схем и владельцев документов.
- `src/services/firestoreSeed.ts` & `src/services/firestoreStore.ts` — Слой работы с Firestore (32 книги, 13 жанров, 16 авторов, 3 промокода, транзакционное оформление заказов, корзина, избранное, отзывы, админ-управление).
- `src/backend/middleware/auth.ts` — Проверка Firebase ID-токенов и прав администратора для серверных маршрутов.
- `src/backend/services/telegram.ts` — Обработчик команд Telegram-бота (`/start`, `/catalog`, `/genres`, `/search`, `/orders`, `/link`, `/help`) через Firestore REST API и отправка уведомлений о заказах.
- `src/pages/` — Главная, Каталог, Карточка книги, Жанры, Корзина, Оформление заказа, Избранное, Авторизация, Личный кабинет, О магазине / Контакты, Панель администратора.

## Переменные окружения

Настройте в панели Railway / `.env` (см. `.env.example`):

- `PORT` — Порт сервера (Railway подставляет автоматически, по умолчанию `3000`).
- `FRONTEND_URL` — Публичный HTTPS-домен приложения (используется в Telegram-боте и при регистрации webhook).
- `TELEGRAM_BOT_TOKEN` — Токен бота от `@BotFather`.
- `TELEGRAM_WEBHOOK_SECRET` — Секретная строка для проверки заголовка `X-Telegram-Bot-Api-Secret-Token`.
- `TELEGRAM_ADMIN_CHAT_ID` — ID чата администратора для мгновенных уведомлений о новых заказах.
- `ADMIN_EMAIL` — Дополнительные email-адреса администраторов (через запятую).
- `PAYMENT_PROVIDER_KEY` — Опциональный ключ платёжного шлюза для онлайн-оплаты картой.

## Запуск и деплой на Railway

1. Подключите репозиторий к новому сервису на [Railway](https://railway.app) и задайте переменные окружения.
2. Railway автоматически использует `railway.json`:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm run start`
   - Healthcheck: `GET /api/health`
3. При первом входе администратора (`shimhyonju@gmail.com`) стартовый каталог из 32 книг, 13 жанров и промокодов автоматически загрузится в Firebase Firestore.
4. После публикации на публичном HTTPS-домене откройте **Админ-панель → Telegram Bot**, введите URL вашего Railway-приложения и нажмите **Зарегистрировать Webhook**.

## Локальная разработка

```bash
npm install
npm run dev
```
