import { LogOut, MailCheck, MessageSquare, Package, ShieldCheck, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { apiFetch } from '../services/api';
import {
  fetchUserOrdersFirestore,
  saveTelegramChatIdFirestore,
  saveTelegramLinkCodeFirestore,
  updateUserProfileFirestore,
} from '../services/firestoreStore';
import type { Order } from '../types';
import { formatDate, formatPrice, ORDER_STATUS_INFO, PAYMENT_STATUS_LABELS } from '../utils/format';

export function AccountPage() {
  useDocumentTitle('Личный кабинет');
  const navigate = useNavigate();
  const { firebaseUser, profile, loading, logout, refreshProfile, resendVerificationEmail } = useAuth();
  const { showToast } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [checkingLink, setCheckingLink] = useState(false);

  useEffect(() => {
    if (!loading && !firebaseUser) {
      navigate('/auth?redirect=/account', { replace: true });
    }
  }, [firebaseUser, loading, navigate]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setLinkCode(profile.telegramLinkCode || null);
    }
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setOrdersLoading(false);
      return;
    }
    const loadAccountData = async () => {
      setOrdersLoading(true);
      try {
        const [list, tgStatus] = await Promise.all([
          fetchUserOrdersFirestore(firebaseUser.uid),
          apiFetch<{ linked: boolean; chatId: string | null }>('/me/telegram-status').catch(() => ({
            linked: false,
            chatId: null,
          })),
        ]);
        setOrders(list);

        let effectiveChatId = profile?.telegramChatId || null;
        if (tgStatus.linked && tgStatus.chatId && tgStatus.chatId !== effectiveChatId) {
          effectiveChatId = tgStatus.chatId;
          await saveTelegramChatIdFirestore(firebaseUser.uid, tgStatus.chatId);
          setLinkCode(null);
          await refreshProfile();
        }

        void apiFetch('/me/telegram-sync', {
          method: 'POST',
          body: JSON.stringify({
            chatId: effectiveChatId,
            orders: list.slice(0, 10).map((o) => ({
              orderNumber: o.orderNumber,
              totalAmount: o.totalAmount,
              status: o.status,
            })),
          }),
        }).catch(() => null);
      } catch (err) {
        console.error('Failed to load orders:', err);
      } finally {
        setOrdersLoading(false);
      }
    };
    void loadAccountData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, firebaseUser?.emailVerified]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.emailVerified) {
      showToast('Подтвердите email, чтобы обновлять профиль', 'info');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfileFirestore(firebaseUser.uid, { displayName, phone, address });
      await refreshProfile();
      showToast('Профиль сохранён');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка сохранения профиля', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGenerateTelegramCode = async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      showToast('Подтвердите email, чтобы привязать Telegram', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ code: string }>('/me/telegram-link-code', {
        method: 'POST',
      });
      await saveTelegramLinkCodeFirestore(firebaseUser.uid, res.code);
      setLinkCode(res.code);
      showToast('Код привязки Telegram сгенерирован');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка генерации кода', 'error');
    }
  };

  const handleCheckTelegramLink = async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    setCheckingLink(true);
    try {
      const tgStatus = await apiFetch<{ linked: boolean; chatId: string | null }>('/me/telegram-status');
      if (tgStatus.linked && tgStatus.chatId) {
        await saveTelegramChatIdFirestore(firebaseUser.uid, tgStatus.chatId);
        setLinkCode(null);
        await refreshProfile();
        void apiFetch('/me/telegram-sync', {
          method: 'POST',
          body: JSON.stringify({
            chatId: tgStatus.chatId,
            orders: orders.slice(0, 10).map((o) => ({
              orderNumber: o.orderNumber,
              totalAmount: o.totalAmount,
              status: o.status,
            })),
          }),
        }).catch(() => null);
        showToast('Telegram-аккаунт успешно подтверждён и сохранён в профиле');
      } else {
        showToast('Бот ещё не получил команду /link с вашим кодом', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось проверить статус привязки', 'error');
    } finally {
      setCheckingLink(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Вы вышли из аккаунта', 'info');
    navigate('/');
  };

  if (loading || !profile) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 animate-pulse space-y-6">
        <div className="h-10 w-64 bg-[#E6DFD3]" />
        <div className="h-64 bg-[#F3EFE8]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Личный кабинет
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#231B15]">
            {profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#6B5B4D]">{profile.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 bg-[#785A3C] px-4 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#5E452D] transition-colors"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Панель администратора</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 border border-[#CBBBA6] px-4 py-2.5 text-sm font-medium text-[#231B15] hover:bg-[#EFE9DF] transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Выйти</span>
          </button>
        </div>
      </div>

      {firebaseUser && !firebaseUser.emailVerified && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-[#DFD2BA] bg-[#FBF7EE] p-5 text-sm text-[#6A5026]">
          <div className="flex items-center gap-3">
            <MailCheck className="h-5 w-5 shrink-0" />
            <span>
              Подтвердите вашу электронную почту (письмо отправлено на <strong>{firebaseUser.email}</strong>), чтобы сохранять заказы и профиль в базе.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              void resendVerificationEmail().then(() =>
                showToast('Письмо с подтверждением отправлено повторно')
              )
            }
            className="border border-[#8A6D3B] px-3.5 py-1.5 text-xs font-medium text-[#231B15] hover:bg-[#EFE4CE]"
          >
            Отправить снова
          </button>
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Profile & Telegram */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleSaveProfile} className="border border-[#E6DFD3] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-[#785A3C]" />
              <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                Контактные данные
              </h2>
            </div>

            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-[#6B5B4D] mb-1">
                Имя
              </label>
              <input
                id="acc-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-phone" className="block text-xs font-medium text-[#6B5B4D] mb-1">
                Телефон
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+7 (999) 000-00-00"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-address" className="block text-xs font-medium text-[#6B5B4D] mb-1">
                Адрес доставки по умолчанию
              </label>
              <textarea
                id="acc-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 transition-colors"
            >
              {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
            </button>
          </form>

          {/* Telegram Bot Linking */}
          <div className="border border-[#E6DFD3] bg-[#F5F0E7] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#785A3C]" />
              <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                Telegram-уведомления
              </h2>
            </div>

            <p className="text-sm text-[#5A4B3E] leading-relaxed">
              {profile.telegramLinked
                ? 'Ваш аккаунт успешно привязан к Telegram-боту. Вы будете получать уведомления о подтверждении и доставке заказов.'
                : 'Свяжите аккаунт с нашим Telegram-ботом, чтобы проверять каталог и получать уведомления о статусах заказов.'}
            </p>

            {linkCode && (
              <div className="border border-[#D8CBB8] bg-white p-3.5 text-sm">
                <span className="text-xs text-[#6B5B4D] block">Отправьте боту команду:</span>
                <code className="mt-1 block font-mono text-base font-semibold text-[#231B15]">
                  /link {linkCode}
                </code>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleGenerateTelegramCode()}
                className="border border-[#231B15] px-4 py-2 text-xs font-medium text-[#231B15] hover:bg-[#231B15] hover:text-[#FAF8F5] transition-colors"
              >
                {profile.telegramLinked ? 'Перепривязать Telegram' : 'Получить код привязки'}
              </button>
              {!profile.telegramLinked && linkCode && (
                <button
                  type="button"
                  disabled={checkingLink}
                  onClick={() => void handleCheckTelegramLink()}
                  className="bg-[#785A3C] px-4 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#5E452D] disabled:opacity-50 transition-colors"
                >
                  {checkingLink ? 'Проверка...' : 'Проверить привязку'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Orders History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-[#785A3C]" />
            <h2 className="font-display text-3xl font-semibold text-[#231B15]">
              История заказов
            </h2>
          </div>

          {ordersLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-40 border border-[#E6DFD3] bg-[#F3EFE8] animate-pulse" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="border border-[#E6DFD3] bg-[#FAF8F5] p-10 text-center space-y-3">
              <p className="font-display text-2xl font-medium text-[#231B15]">
                У вас пока нет заказов
              </p>
              <p className="text-sm text-[#6B5B4D]">
                После оформления покупки здесь появится статус сборки и доставки.
              </p>
              <Link
                to="/catalog"
                className="inline-block bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5]"
              >
                Выбрать книги
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const statusInfo = ORDER_STATUS_INFO[order.status] || {
                  label: order.status,
                  toneClass: 'text-[#5A4B3E] border-[#E2D9CB] bg-[#FAF8F5]',
                };
                return (
                  <article key={order.id} className="border border-[#E6DFD3] bg-white p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE9DF]">
                      <div>
                        <span className="font-mono text-sm font-semibold text-[#231B15]">
                          {order.orderNumber}
                        </span>
                        <span className="ml-3 text-xs text-[#766658]">
                          {formatDate(order.createdAt)}
                        </span>
                      </div>
                      <div className={`border px-3 py-1 text-xs font-medium ${statusInfo.toneClass}`}>
                        {order.status} · {statusInfo.label}
                      </div>
                    </div>

                    <ul className="space-y-2 text-sm">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex justify-between gap-4 text-[#4A3B31]">
                          <span>
                            {item.bookTitle} × <span className="tabular-nums">{item.quantity}</span>
                          </span>
                          <span className="tabular-nums font-medium text-[#231B15]">
                            {formatPrice(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-3 border-t border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B5B4D]">
                      <span>
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus} ·{' '}
                        {order.shippingAddress}
                      </span>
                      <span className="text-base font-semibold tabular-nums text-[#231B15]">
                        Итого: {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
