import * as dotenv from 'dotenv';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin, requireAuth, type AuthRequest } from './src/backend/middleware/auth.ts';
import {
  getTelegramWebhookInfo,
  getUserTelegramLink,
  handleTelegramWebhookUpdate,
  isTelegramConfigured,
  isWebhookSecretFromEnv,
  notifyNewOrder,
  notifyOrderStatusChange,
  registerPendingLinkCode,
  registerTelegramWebhook,
  sendAdminTestMessage,
  syncUserOrdersAndChat,
  verifyTelegramSecret,
} from './src/backend/services/telegram.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Health check for Railway & Cloud Run
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'folio-and-spine-bookstore', timestamp: new Date().toISOString() });
});

// Public runtime feature configuration (no secrets exposed)
app.get('/api/config', (_req, res) => {
  res.json({
    paymentGatewayConfigured: Boolean(process.env.PAYMENT_PROVIDER_KEY),
    telegramConfigured: isTelegramConfigured(),
  });
});

// Telegram Bot Webhook endpoint
app.post('/api/telegram/webhook', async (req, res) => {
  if (!isTelegramConfigured()) {
    return res.status(503).json({ error: 'Telegram bot token is not configured.' });
  }

  const secretHeader = req.header('X-Telegram-Bot-Api-Secret-Token');
  if (!verifyTelegramSecret(secretHeader)) {
    return res.status(401).json({ error: 'Unauthorized webhook request.' });
  }

  res.status(200).json({ ok: true });
  void handleTelegramWebhookUpdate(req.body);
});

// Generate Telegram link code for authenticated customer
app.post('/api/me/telegram-link-code', requireAuth, (req: AuthRequest, res) => {
  const user = req.firebaseUser!;
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  registerPendingLinkCode(code, {
    uid: user.uid,
    email: user.email || `${user.uid}@users.local`,
    displayName: user.name || 'Читатель',
  });
  res.json({ code });
});

// Check whether user's Telegram chat has been linked via /link CODE
app.get('/api/me/telegram-status', requireAuth, (req: AuthRequest, res) => {
  const status = getUserTelegramLink(req.firebaseUser!.uid);
  res.json(status);
});

// Sync Firestore chatId and recent orders to bot state so /orders survives restarts
app.post('/api/me/telegram-sync', requireAuth, (req: AuthRequest, res) => {
  const user = req.firebaseUser!;
  const body = (req.body || {}) as Record<string, unknown>;
  const chatId = typeof body.chatId === 'string' && body.chatId.trim() ? body.chatId.trim().slice(0, 64) : null;
  const rawOrders = Array.isArray(body.orders) ? body.orders : [];
  const orders = rawOrders
    .slice(0, 10)
    .map((o) => {
      const item = (o || {}) as Record<string, unknown>;
      return {
        orderNumber: String(item.orderNumber || '').slice(0, 40),
        totalAmount: Number(item.totalAmount || 0),
        status: String(item.status || 'Pending').slice(0, 40),
      };
    })
    .filter((o) => o.orderNumber.length > 0);

  syncUserOrdersAndChat({
    uid: user.uid,
    email: user.email || `${user.uid}@users.local`,
    displayName: user.name || 'Читатель',
    chatId,
    orders,
  });

  res.json({ ok: true, ...getUserTelegramLink(user.uid) });
});

// Notification hooks triggered after verified Firestore transactions
app.post('/api/notifications/order-created', requireAuth, async (req: AuthRequest, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const orderNumber = String(body.orderNumber || '').slice(0, 40);
  const customerName = String(body.customerName || '').slice(0, 120);
  const customerPhone = String(body.customerPhone || '').slice(0, 40);
  const totalAmount = Number(body.totalAmount || 0);
  const itemsSummary = String(body.itemsSummary || '').slice(0, 1000);
  const userTelegramChatId = typeof body.userTelegramChatId === 'string' ? body.userTelegramChatId : null;

  if (!orderNumber) {
    return res.status(400).json({ error: 'Missing orderNumber' });
  }

  res.status(202).json({ queued: true });
  void notifyNewOrder({
    uid: req.firebaseUser!.uid,
    orderNumber,
    customerName,
    customerPhone,
    totalAmount,
    itemsSummary,
    userTelegramChatId,
  });
});

app.post('/api/notifications/order-status', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const orderNumber = String(body.orderNumber || '').slice(0, 40);
  const status = String(body.status || '').slice(0, 40);
  const userTelegramChatId = typeof body.userTelegramChatId === 'string' ? body.userTelegramChatId : null;

  if (!orderNumber || !status) {
    return res.status(400).json({ error: 'Missing orderNumber or status' });
  }

  res.status(202).json({ queued: true });
  void notifyOrderStatusChange({
    orderNumber,
    status,
    userTelegramChatId,
  });
});

// Admin Telegram configuration endpoints
app.get('/api/admin/telegram/status', requireAuth, requireAdmin, async (_req, res) => {
  const botTokenConfigured = isTelegramConfigured();
  const webhookInfo = botTokenConfigured ? await getTelegramWebhookInfo() : null;
  res.json({
    botTokenConfigured,
    webhookSecretConfigured: true,
    webhookSecretMode: isWebhookSecretFromEnv() ? 'env' : 'auto',
    adminChatConfigured: Boolean(process.env.TELEGRAM_ADMIN_CHAT_ID),
    webhookEndpoint: '/api/telegram/webhook',
    webhookInfo,
  });
});

function getPublicBaseUrl(): string {
  if (process.env.FRONTEND_URL && process.env.FRONTEND_URL.trim()) {
    return process.env.FRONTEND_URL.trim();
  }
  if (process.env.RAILWAY_PUBLIC_DOMAIN && process.env.RAILWAY_PUBLIC_DOMAIN.trim()) {
    const domain = process.env.RAILWAY_PUBLIC_DOMAIN.trim();
    return domain.startsWith('http') ? domain : `https://${domain}`;
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.trim();
  }
  return '';
}

app.post('/api/admin/telegram/set-webhook', requireAuth, requireAdmin, async (req, res) => {
  try {
    const rawBase = typeof req.body?.baseUrl === 'string' ? req.body.baseUrl.trim() : '';
    const base = rawBase || getPublicBaseUrl();
    if (!base) {
      return res.status(400).json({ error: 'Укажите публичный HTTPS URL приложения.' });
    }
    const parsed = new URL(base);
    if (parsed.protocol !== 'https:') {
      return res.status(400).json({ error: 'Telegram Webhook требует HTTPS URL.' });
    }

    const webhookUrl = `${parsed.origin}/api/telegram/webhook`;
    const result = await registerTelegramWebhook(webhookUrl);
    if (!result.ok) {
      return res.status(400).json({ error: result.description || 'Не удалось зарегистрировать webhook.' });
    }
    res.json({ ok: true, webhookUrl });
  } catch (error) {
    console.error('Set webhook error:', error);
    res.status(400).json({ error: 'Некорректный URL для webhook.' });
  }
});

app.post('/api/admin/telegram/test-message', requireAuth, requireAdmin, async (_req, res) => {
  const result = await sendAdminTestMessage();
  if (!result.ok) {
    return res.status(400).json({ error: result.error || 'Не удалось отправить тестовое сообщение.' });
  }
  res.json({ ok: true });
});

async function autoRegisterTelegramWebhookOnBoot() {
  if (!isTelegramConfigured()) {
    return;
  }
  const rawBase = getPublicBaseUrl();
  if (!rawBase) return;

  try {
    const parsed = new URL(rawBase.trim());
    if (parsed.protocol !== 'https:') return;
    const webhookUrl = `${parsed.origin}/api/telegram/webhook`;
    const result = await registerTelegramWebhook(webhookUrl);
    if (result.ok) {
      console.log(`Telegram webhook automatically registered: ${webhookUrl}`);
    } else {
      console.warn('Telegram webhook auto-registration failed:', result.description);
    }
  } catch (err) {
    console.warn('Skipping Telegram webhook auto-registration (invalid public URL):', err);
  }
}

async function startServer() {
  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bookstore server running on http://0.0.0.0:${PORT}`);
    void autoRegisterTelegramWebhookOnBoot();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
