import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import firebaseConfig from '../../../firebase-applet-config.json';
import { BOOK_SEED, GENRE_SEED } from '../../shared/catalogSeedData.ts';

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: {
      id: number;
      first_name?: string;
      username?: string;
    };
    text?: string;
  };
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
}

interface FirestoreDoc {
  name: string;
  fields?: Record<string, FirestoreFieldValue>;
}

interface PersistedTelegramState {
  pendingLinkCodes: Array<[string, { uid: string; email: string; displayName: string; createdAt: number }]>;
  chatIdToUser: Array<[string, { uid: string; email: string; displayName: string }]>;
  userRecentOrders: Array<[string, Array<{ orderNumber: string; totalAmount: number; status: string }>]>;
  webhookSecret?: string;
}

export interface TelegramWebhookInfo {
  ok: boolean;
  url: string;
  pendingUpdateCount: number;
  lastErrorMessage?: string;
}

const STATE_FILE = process.env.TELEGRAM_STATE_FILE || path.join(os.tmpdir(), 'folio-spine-telegram-state.json');

const processedUpdates = new Map<number, number>();
const UPDATE_DEDUP_TTL_MS = 10 * 60 * 1000;

const pendingLinkCodes = new Map<string, { uid: string; email: string; displayName: string; createdAt: number }>();
const chatIdToUser = new Map<string, { uid: string; email: string; displayName: string }>();
const userRecentOrders = new Map<string, Array<{ orderNumber: string; totalAmount: number; status: string }>>();
let persistedWebhookSecret = '';

function loadStateFromDisk() {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PersistedTelegramState>;
    const now = Date.now();

    if (typeof parsed.webhookSecret === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(parsed.webhookSecret)) {
      persistedWebhookSecret = parsed.webhookSecret;
    }
    if (Array.isArray(parsed.pendingLinkCodes)) {
      for (const [k, v] of parsed.pendingLinkCodes) {
        if (k && v && now - v.createdAt <= 60 * 60 * 1000) {
          pendingLinkCodes.set(k, v);
        }
      }
    }
    if (Array.isArray(parsed.chatIdToUser)) {
      for (const [k, v] of parsed.chatIdToUser) {
        if (k && v && v.uid) {
          chatIdToUser.set(k, v);
        }
      }
    }
    if (Array.isArray(parsed.userRecentOrders)) {
      for (const [k, v] of parsed.userRecentOrders) {
        if (k && Array.isArray(v)) {
          userRecentOrders.set(k, v.slice(0, 10));
        }
      }
    }
  } catch (err) {
    console.warn('Could not load Telegram persisted state:', err);
  }
}

function saveStateToDisk() {
  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload: PersistedTelegramState = {
      pendingLinkCodes: Array.from(pendingLinkCodes.entries()),
      chatIdToUser: Array.from(chatIdToUser.entries()),
      userRecentOrders: Array.from(userRecentOrders.entries()),
      webhookSecret: persistedWebhookSecret || undefined,
    };
    const tmpFile = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload), 'utf8');
    fs.renameSync(tmpFile, STATE_FILE);
  } catch (err) {
    console.warn('Could not persist Telegram state:', err);
  }
}

loadStateFromDisk();

export function registerPendingLinkCode(code: string, user: { uid: string; email: string; displayName: string }) {
  const now = Date.now();
  for (const [k, v] of pendingLinkCodes.entries()) {
    if (now - v.createdAt > 60 * 60 * 1000) pendingLinkCodes.delete(k);
  }
  pendingLinkCodes.set(code.toUpperCase(), { ...user, createdAt: now });
  saveStateToDisk();
}

export function getUserTelegramLink(uid: string): { linked: boolean; chatId: string | null } {
  for (const [cId, u] of chatIdToUser.entries()) {
    if (u.uid === uid) {
      return { linked: true, chatId: cId };
    }
  }
  return { linked: false, chatId: null };
}

export function syncUserOrdersAndChat(params: {
  uid: string;
  email: string;
  displayName: string;
  chatId?: string | null;
  orders: Array<{ orderNumber: string; totalAmount: number; status: string }>;
}) {
  let changed = false;
  if (params.chatId) {
    const existing = chatIdToUser.get(params.chatId);
    if (!existing || existing.uid !== params.uid) {
      chatIdToUser.set(params.chatId, {
        uid: params.uid,
        email: params.email,
        displayName: params.displayName,
      });
      changed = true;
    }
  }

  if (Array.isArray(params.orders) && params.orders.length > 0) {
    userRecentOrders.set(params.uid, params.orders.slice(0, 10));
    changed = true;
  }

  if (changed) {
    saveStateToDisk();
  }
}

export function recordOrderForTelegram(uid: string, order: { orderNumber: string; totalAmount: number; status: string }) {
  const existing = userRecentOrders.get(uid) || [];
  const filtered = existing.filter((o) => o.orderNumber !== order.orderNumber);
  userRecentOrders.set(uid, [order, ...filtered].slice(0, 10));
  saveStateToDisk();
}

export function updateRecordedOrderStatus(orderNumber: string, status: string) {
  let changed = false;
  for (const [uid, list] of userRecentOrders.entries()) {
    const idx = list.findIndex((o) => o.orderNumber === orderNumber);
    if (idx >= 0) {
      const updated = [...list];
      updated[idx] = { ...updated[idx], status };
      userRecentOrders.set(uid, updated);
      changed = true;
    }
  }
  if (changed) {
    saveStateToDisk();
  }
}

function isDuplicateUpdate(updateId: number): boolean {
  const now = Date.now();
  for (const [id, timestamp] of processedUpdates.entries()) {
    if (now - timestamp > UPDATE_DEDUP_TTL_MS) {
      processedUpdates.delete(id);
    }
  }
  if (processedUpdates.has(updateId)) {
    return true;
  }
  processedUpdates.set(updateId, now);
  return false;
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_TOKEN.trim().length > 0);
}

export function isWebhookSecretFromEnv(): boolean {
  return Boolean(process.env.TELEGRAM_WEBHOOK_SECRET && process.env.TELEGRAM_WEBHOOK_SECRET.trim().length > 0);
}

export function getWebhookSecret(): string {
  const envSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (envSecret) return envSecret;

  if (!persistedWebhookSecret) {
    persistedWebhookSecret = crypto.randomBytes(24).toString('hex');
    saveStateToDisk();
  }
  return persistedWebhookSecret;
}

export function verifyTelegramSecret(headerToken: string | undefined): boolean {
  const expected = getWebhookSecret();
  if (!expected || !headerToken) return false;
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(headerToken);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getFieldStr(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const f = fields?.[key];
  if (!f) return '';
  if (typeof f.stringValue === 'string') return f.stringValue;
  return '';
}

function getFieldNum(fields: Record<string, FirestoreFieldValue> | undefined, key: string): number {
  const f = fields?.[key];
  if (!f) return 0;
  if (typeof f.integerValue === 'string') return Number(f.integerValue) || 0;
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  return 0;
}

function getFieldBool(fields: Record<string, FirestoreFieldValue> | undefined, key: string): boolean {
  return Boolean(fields?.[key]?.booleanValue);
}

async function fetchPublicFirestoreCollection(collectionName: 'books' | 'genres', pageSize = 100): Promise<FirestoreDoc[]> {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/${collectionName}?pageSize=${pageSize}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Firestore REST fetch failed (${response.status})`);
  }
  const data = (await response.json()) as { documents?: FirestoreDoc[] };
  return data.documents || [];
}

async function getGenresForBot(): Promise<Array<{ name: string; russianName: string }>> {
  try {
    const docs = await fetchPublicFirestoreCollection('genres', 50);
    if (docs.length > 0) {
      return docs.map((d) => ({
        name: getFieldStr(d.fields, 'name'),
        russianName: getFieldStr(d.fields, 'russianName'),
      }));
    }
  } catch {
    // Fallback to embedded seed data if Firestore is empty or unreachable
  }
  return GENRE_SEED.map((g) => ({ name: g.name, russianName: g.russianName }));
}

async function getBooksForBot(): Promise<
  Array<{
    title: string;
    authorName: string;
    genreName: string;
    price: number;
    stock: number;
    isPopular: boolean;
    rating: number;
  }>
> {
  try {
    const docs = await fetchPublicFirestoreCollection('books', 100);
    if (docs.length > 0) {
      return docs.map((d) => ({
        title: getFieldStr(d.fields, 'title'),
        authorName: getFieldStr(d.fields, 'authorName'),
        genreName: getFieldStr(d.fields, 'genreName'),
        price: getFieldNum(d.fields, 'price'),
        stock: getFieldNum(d.fields, 'stockQuantity'),
        isPopular: getFieldBool(d.fields, 'isPopular'),
        rating: Number(getFieldStr(d.fields, 'ratingAvg') || '4.8'),
      }));
    }
  } catch {
    // Fallback to embedded seed data if Firestore is empty or unreachable
  }

  return BOOK_SEED.map((b) => ({
    title: b.title,
    authorName: b.authorName,
    genreName: b.genreName,
    price: b.price,
    stock: b.stockQuantity,
    isPopular: b.isPopular,
    rating: Number(b.ratingAvg || '4.8'),
  }));
}

export async function sendTelegramMessage(chatId: string | number, text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return false;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Telegram sendMessage failed:', response.status, errText);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Telegram sendMessage error:', error);
    return false;
  }
}

export async function registerTelegramWebhook(webhookUrl: string): Promise<{ ok: boolean; description?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = getWebhookSecret();
  if (!token) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN не задан в переменных окружения.' };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: secret,
      }),
    });
    const data = (await response.json()) as { ok: boolean; description?: string };
    return data;
  } catch (error) {
    console.error('Error registering Telegram webhook:', error);
    return { ok: false, description: 'Не удалось связаться с Telegram Bot API.' };
  }
}

export async function getTelegramWebhookInfo(): Promise<TelegramWebhookInfo | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const data = (await response.json()) as {
      ok: boolean;
      result?: {
        url?: string;
        pending_update_count?: number;
        last_error_message?: string;
      };
    };
    if (!data.ok || !data.result) {
      return { ok: false, url: '', pendingUpdateCount: 0, lastErrorMessage: 'Не удалось получить статус webhook.' };
    }
    return {
      ok: true,
      url: data.result.url || '',
      pendingUpdateCount: Number(data.result.pending_update_count || 0),
      lastErrorMessage: data.result.last_error_message || undefined,
    };
  } catch {
    return { ok: false, url: '', pendingUpdateCount: 0, lastErrorMessage: 'Ошибка соединения с Telegram Bot API.' };
  }
}

export async function sendAdminTestMessage(): Promise<{ ok: boolean; error?: string }> {
  if (!isTelegramConfigured()) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN не задан.' };
  }
  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!adminChatId) {
    return { ok: false, error: 'TELEGRAM_ADMIN_CHAT_ID не задан.' };
  }

  const sent = await sendTelegramMessage(
    adminChatId,
    `<b>Folio &amp; Spine — Тест связи</b>\nTelegram-бот подключён и готов к отправке уведомлений о заказах.`
  );
  if (!sent) {
    return { ok: false, error: 'Telegram Bot API отклонил отправку. Проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_ADMIN_CHAT_ID.' };
  }
  return { ok: true };
}

export async function notifyNewOrder(params: {
  uid: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  itemsSummary: string;
  userTelegramChatId?: string | null;
}) {
  recordOrderForTelegram(params.uid, {
    orderNumber: params.orderNumber,
    totalAmount: params.totalAmount,
    status: 'Pending',
  });

  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (adminChatId) {
    const adminMsg =
      `<b>Новый заказ ${escapeHtml(params.orderNumber)}</b>\n` +
      `Покупатель: ${escapeHtml(params.customerName)}\n` +
      `Телефон: ${escapeHtml(params.customerPhone)}\n` +
      `Состав:\n${escapeHtml(params.itemsSummary)}\n` +
      `<b>Итого: ${params.totalAmount} ₽</b>`;
    await sendTelegramMessage(adminChatId, adminMsg);
  }

  let targetChatId = params.userTelegramChatId;
  if (!targetChatId) {
    const resolved = getUserTelegramLink(params.uid);
    targetChatId = resolved.chatId;
  }

  if (targetChatId) {
    const customerMsg =
      `<b>Ваш заказ ${escapeHtml(params.orderNumber)} принят</b>\n` +
      `Магазин Folio &amp; Spine благодарит вас за покупку.\n` +
      `Сумма заказа: <b>${params.totalAmount} ₽</b>\n` +
      `Статус: <b>Pending (Ожидает подтверждения)</b>`;
    await sendTelegramMessage(targetChatId, customerMsg);
  }
}

export async function notifyOrderStatusChange(params: {
  orderNumber: string;
  status: string;
  userTelegramChatId?: string | null;
}) {
  updateRecordedOrderStatus(params.orderNumber, params.status);
  if (!params.userTelegramChatId) return;

  const statusLabels: Record<string, string> = {
    Pending: 'Ожидает подтверждения',
    Confirmed: 'Подтверждён',
    Processing: 'Собирается на складе',
    Shipped: 'Передан в доставку',
    Delivered: 'Доставлен',
    Cancelled: 'Отменён',
  };

  const label = statusLabels[params.status] || params.status;
  const msg =
    `<b>Обновление статуса заказа ${escapeHtml(params.orderNumber)}</b>\n` +
    `Текущий статус: <b>${escapeHtml(params.status)} (${escapeHtml(label)})</b>`;
  await sendTelegramMessage(params.userTelegramChatId, msg);
}

export async function handleTelegramWebhookUpdate(update: TelegramUpdate): Promise<void> {
  if (!update || typeof update.update_id !== 'number') return;
  if (isDuplicateUpdate(update.update_id)) return;

  const msg = update.message;
  if (!msg || !msg.text) return;

  const chatId = String(msg.chat.id);
  const rawText = msg.text.trim();
  const [commandRaw, ...args] = rawText.split(/\s+/);
  const command = commandRaw.toLowerCase().split('@')[0];
  const argText = args.join(' ').trim();
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  const frontendUrl =
    process.env.FRONTEND_URL?.trim() ||
    (railwayDomain ? (railwayDomain.startsWith('http') ? railwayDomain : `https://${railwayDomain}`) : '') ||
    (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL.trim() : '');

  try {
    if (command === '/start') {
      const greeting =
        `<b>Добро пожаловать в книжный дом Folio &amp; Spine</b>\n\n` +
        `Я помогу просматривать каталог, искать книги по названию и автору, проверять статусы ваших заказов и получать уведомления о доставке.\n\n` +
        `Доступные команды:\n` +
        `/catalog — популярные книги\n` +
        `/genres — список жанров\n` +
        `/search &lt;запрос&gt; — поиск книг\n` +
        `/orders — ваши заказы\n` +
        `/link &lt;код&gt; — привязать аккаунт с сайта\n` +
        `/help — справка` +
        (frontendUrl ? `\n\nСайт магазина: ${escapeHtml(frontendUrl)}` : '');
      await sendTelegramMessage(chatId, greeting);
      return;
    }

    if (command === '/help') {
      await sendTelegramMessage(
        chatId,
        `<b>Справка по боту Folio &amp; Spine</b>\n\n` +
          `/catalog — подборка популярных изданий\n` +
          `/genres — все 13 жанров каталога\n` +
          `/search Архитектура — найти книгу по названию или автору\n` +
          `/orders — список заказов привязанного аккаунта\n` +
          `/link КОД — связать Telegram с профилем на сайте (код генерируется в личном кабинете)`
      );
      return;
    }

    if (command === '/genres') {
      const genres = await getGenresForBot();
      if (genres.length === 0) {
        await sendTelegramMessage(chatId, 'Список жанров пока пуст.');
        return;
      }
      const lines = genres.map((g, i) => `${i + 1}. <b>${escapeHtml(g.name)}</b> — ${escapeHtml(g.russianName)}`);
      await sendTelegramMessage(chatId, `<b>Жанры магазина:</b>\n\n${lines.join('\n')}`);
      return;
    }

    if (command === '/catalog') {
      const allBooks = await getBooksForBot();
      const parsed = [...allBooks]
        .sort((a, b) => (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || b.rating - a.rating)
        .slice(0, 8);

      if (parsed.length === 0) {
        await sendTelegramMessage(chatId, 'Каталог пока пуст.');
        return;
      }

      const lines = parsed.map(
        (b, i) =>
          `${i + 1}. <b>${escapeHtml(b.title)}</b> — ${escapeHtml(b.authorName)}\n    ${b.price} ₽ · ${b.stock > 0 ? 'В наличии' : 'Нет в наличии'}`
      );
      await sendTelegramMessage(chatId, `<b>Популярные книги в наличии:</b>\n\n${lines.join('\n\n')}`);
      return;
    }

    if (command === '/search') {
      if (!argText) {
        await sendTelegramMessage(chatId, 'Укажите запрос после команды. Например: <code>/search Геометрия</code>');
        return;
      }
      const needle = argText.toLowerCase();
      const allBooks = await getBooksForBot();
      const found = allBooks
        .filter((b) => b.title.toLowerCase().includes(needle) || b.authorName.toLowerCase().includes(needle))
        .slice(0, 8);

      if (found.length === 0) {
        await sendTelegramMessage(chatId, `По запросу «${escapeHtml(argText)}» книги не найдены.`);
        return;
      }

      const lines = found.map(
        (b, i) =>
          `${i + 1}. <b>${escapeHtml(b.title)}</b> (${escapeHtml(b.genreName)})\n    ${escapeHtml(b.authorName)} · <b>${b.price} ₽</b>`
      );
      await sendTelegramMessage(chatId, `<b>Результаты поиска:</b>\n\n${lines.join('\n\n')}`);
      return;
    }

    if (command === '/link') {
      if (!argText) {
        await sendTelegramMessage(chatId, 'Введите код привязки из личного кабинета на сайте: <code>/link ВАШ_КОД</code>');
        return;
      }
      const target = pendingLinkCodes.get(argText.toUpperCase());
      if (!target) {
        await sendTelegramMessage(chatId, 'Код привязки не найден или устарел. Сгенерируйте новый код в личном кабинете на сайте.');
        return;
      }
      pendingLinkCodes.delete(argText.toUpperCase());
      chatIdToUser.set(chatId, {
        uid: target.uid,
        email: target.email,
        displayName: target.displayName,
      });
      saveStateToDisk();

      await sendTelegramMessage(
        chatId,
        `Аккаунт <b>${escapeHtml(target.email)}</b> успешно привязан к этому Telegram-чату. Откройте личный кабинет на сайте, чтобы завершить синхронизацию уведомлений.`
      );
      return;
    }

    if (command === '/orders') {
      const linked = chatIdToUser.get(chatId);
      if (!linked) {
        await sendTelegramMessage(
          chatId,
          'Ваш Telegram пока не привязан. Откройте личный кабинет на сайте, получите код и отправьте <code>/link КОД</code>.'
        );
        return;
      }

      const list = userRecentOrders.get(linked.uid) || [];
      if (list.length === 0) {
        await sendTelegramMessage(
          chatId,
          `Аккаунт <b>${escapeHtml(linked.email)}</b> привязан. Заказов пока нет или откройте личный кабинет для синхронизации.` +
            (frontendUrl ? `\nИстория заказов: ${escapeHtml(frontendUrl)}/account` : '')
        );
        return;
      }

      const lines = list.map(
        (o) => `• <b>${escapeHtml(o.orderNumber)}</b> — ${o.totalAmount} ₽ (${escapeHtml(o.status)})`
      );
      await sendTelegramMessage(chatId, `<b>Ваши последние заказы:</b>\n\n${lines.join('\n')}`);
      return;
    }

    await sendTelegramMessage(chatId, 'Неизвестная команда. Отправьте /help для просмотра доступных команд.');
  } catch (error) {
    console.error('Error handling Telegram update:', error);
    await sendTelegramMessage(chatId, 'Произошла временная ошибка при обработке запроса. Попробуйте позже.');
  }
}
