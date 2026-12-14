import { AlertCircle, CheckCircle2, CreditCard, Lock, MailCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { placeOrderFirestore, validatePromoCode } from '../services/firestoreStore';
import type { Order, Promotion } from '../types';
import { formatPrice } from '../utils/format';

export function CheckoutPage() {
  useDocumentTitle('Оформление заказа');
  const { firebaseUser, profile, paymentGatewayConfigured, resendVerificationEmail } = useAuth();
  const { cart, subtotalAmount, refreshCart, showToast } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash_on_delivery' | 'online_card'>('cash_on_delivery');
  const [confirmDeferredPayment, setConfirmDeferredPayment] = useState(false);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((v) => v || profile.displayName || '');
      setCustomerPhone((v) => v || profile.phone || '');
      setShippingAddress((v) => v || profile.address || '');
    }
  }, [profile]);

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    try {
      const promo = await validatePromoCode(promoInput);
      if (!promo) {
        setAppliedPromo(null);
        showToast('Промокод не найден или срок его действия истёк', 'error');
        return;
      }
      setAppliedPromo(promo);
      showToast(`Промокод ${promo.code} применён (−${promo.discountPercent}%)`);
    } catch (err) {
      setAppliedPromo(null);
      showToast(err instanceof Error ? err.message : 'Промокод не найден', 'error');
    }
  };

  const discountAmount = appliedPromo
    ? Math.round((subtotalAmount * appliedPromo.discountPercent) / 100)
    : 0;
  const finalTotal = Math.max(0, subtotalAmount - discountAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firebaseUser || !firebaseUser.emailVerified) {
      setError('Для оформления заказа требуется подтверждённый email или вход через Google.');
      return;
    }

    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      setError('Пожалуйста, заполните имя, телефон и адрес доставки.');
      return;
    }

    if (paymentMethod === 'online_card' && !paymentGatewayConfigured && !confirmDeferredPayment) {
      setError(
        'Онлайн-оплата картой сейчас не подключена к платёжному провайдеру. Выберите оплату при получении либо отметьте подтверждение отложенной оплаты.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrderFirestore({
        uid: firebaseUser.uid,
        email: profile?.email || firebaseUser.email || '',
        telegramChatId: profile?.telegramChatId || null,
        cartItems: cart,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        paymentGatewayConfigured,
        promoCode: appliedPromo?.code || '',
        discountPercent: appliedPromo?.discountPercent || 0,
        notes: notes.trim(),
      });
      setCreatedOrder(order);
      await refreshCart();
      showToast(`Заказ ${order.orderNumber} успешно оформлен`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось оформить заказ. Попробуйте снова.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16">
        <div className="border border-[#B8CEBF] bg-[#FAF8F5] p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#2D4A38]" />
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Заказ подтверждён системой
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#231B15]">
            Спасибо за заказ
          </h1>
          <p className="text-base text-[#5A4B3E]">
            Уникальный номер вашего заказа:{' '}
            <span className="font-mono font-semibold text-[#231B15]">
              {createdOrder.orderNumber}
            </span>
          </p>

          <div className="border-y border-[#E6DFD3] py-5 text-sm text-left space-y-2 max-w-md mx-auto">
            <div className="flex justify-between">
              <span className="text-[#6B5B4D]">Получатель</span>
              <span className="font-medium text-[#231B15]">{createdOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B5B4D]">Адрес доставки</span>
              <span className="font-medium text-[#231B15] text-right">{createdOrder.shippingAddress}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B5B4D]">Статус заказа</span>
              <span className="font-medium text-[#231B15]">{createdOrder.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B5B4D]">Итоговая сумма</span>
              <span className="font-semibold tabular-nums text-[#231B15]">
                {formatPrice(createdOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <Link
              to="/account"
              className="bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
            >
              Отслеживать в личном кабинете
            </Link>
            <Link
              to="/catalog"
              className="border border-[#CBBBA6] px-6 py-3 text-sm font-medium text-[#231B15] hover:bg-[#EFE9DF] transition-colors"
            >
              Вернуться в каталог
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="border border-[#E6DFD3] bg-[#F5F0E7] p-10 space-y-4">
          <Lock className="mx-auto h-9 w-9 text-[#785A3C]" />
          <h1 className="font-display text-3xl font-semibold text-[#231B15]">
            Авторизация для оформления заказа
          </h1>
          <p className="text-sm text-[#5A4B3E]">
            Войдите в аккаунт, чтобы сохранить заказ в вашей истории и отслеживать его статус. Книги из корзины автоматически сохранятся.
          </p>
          <Link
            to="/auth?redirect=/checkout"
            className="inline-block bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525]"
          >
            Войти или зарегистрироваться
          </Link>
        </div>
      </div>
    );
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="border border-[#DFD2BA] bg-[#FBF7EE] p-10 space-y-4">
          <MailCheck className="mx-auto h-9 w-9 text-[#8A6D3B]" />
          <h1 className="font-display text-3xl font-semibold text-[#231B15]">
            Подтвердите адрес электронной почты
          </h1>
          <p className="text-sm text-[#5A4B3E]">
            Для защиты ваших заказов и данных перейдите по ссылке из письма, отправленного на{' '}
            <strong>{firebaseUser.email}</strong>, или войдите через Google.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                void resendVerificationEmail().then(() =>
                  showToast('Письмо с подтверждением отправлено повторно')
                )
              }
              className="bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5]"
            >
              Отправить письмо повторно
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="border border-[#CBBBA6] px-5 py-2.5 text-sm font-medium text-[#231B15]"
            >
              Я подтвердил почту
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#231B15]">
          Корзина пуста
        </h1>
        <p className="mt-2 text-sm text-[#5A4B3E]">
          Добавьте книги в корзину перед оформлением заказа.
        </p>
        <Link
          to="/catalog"
          className="mt-6 inline-block bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
        >
          Открыть каталог
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
          Шаг оформления
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#231B15]">
          Оформление заказа
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="flex items-start gap-3 border border-[#E0C2BE] bg-[#FBF0EE] p-4 text-sm text-[#7F342D]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="border border-[#E6DFD3] bg-white p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#231B15]">
              Данные получателя и доставка
            </h2>

            <div>
              <label htmlFor="checkout-name" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-1.5">
                Имя и фамилия покупателя *
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Иван Соколов"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="checkout-phone" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-1.5">
                Номер телефона *
              </label>
              <input
                id="checkout-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+7 (999) 123-45-67"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="checkout-address" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-1.5">
                Адрес доставки *
              </label>
              <textarea
                id="checkout-address"
                required
                rows={2}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="г. Москва, ул. Покровка, д. 18, кв. 42"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="checkout-notes" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-1.5">
                Комментарий к доставке
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Домофон, удобное время или пожелание к упаковке"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>
          </div>

          <div className="border border-[#E6DFD3] bg-white p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#231B15]">
              Способ оплаты
            </h2>

            <label className="flex items-start gap-3 border border-[#DDD3C3] p-4 cursor-pointer hover:bg-[#FAF8F5]">
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'cash_on_delivery'}
                onChange={() => setPaymentMethod('cash_on_delivery')}
                className="mt-1 accent-[#231B15]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 font-medium text-sm text-[#231B15]">
                  <Truck className="h-4 w-4 text-[#785A3C]" />
                  <span>Оплата при получении (наличными или картой курьеру)</span>
                </div>
                <p className="mt-1 text-xs text-[#6B5B4D]">
                  Проверка комплектности и состояния переплёта перед оплатой.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 border border-[#DDD3C3] p-4 cursor-pointer hover:bg-[#FAF8F5]">
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'online_card'}
                onChange={() => setPaymentMethod('online_card')}
                className="mt-1 accent-[#231B15]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 font-medium text-sm text-[#231B15]">
                  <CreditCard className="h-4 w-4 text-[#785A3C]" />
                  <span>Банковская карта онлайн</span>
                </div>
                {paymentGatewayConfigured ? (
                  <p className="mt-1 text-xs text-[#2D4A38]">
                    Платёжный шлюз подключён.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2 text-xs text-[#8A6D3B] bg-[#FBF7EE] border border-[#DFD2BA] p-3">
                    <p>
                      Внимание: внешний платёжный провайдер (<code>PAYMENT_PROVIDER_KEY</code>) ещё не подключён в окружении сервера. Мы не имитируем списание с карты.
                    </p>
                    {paymentMethod === 'online_card' && (
                      <label className="flex items-center gap-2 text-[#231B15] font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={confirmDeferredPayment}
                          onChange={(e) => setConfirmDeferredPayment(e.target.checked)}
                          className="accent-[#231B15]"
                        />
                        <span>Оформить заказ в статусе «Ожидает оплаты» (счёт выставит менеджер)</span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            </label>
          </div>
        </div>

        <aside className="lg:col-span-5 border border-[#E6DFD3] bg-[#F5F0E7] p-6 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#231B15]">
            Состав заказа
          </h2>

          <ul className="divide-y divide-[#DFD5C5] text-sm">
            {cart.map((item) => (
              <li key={item.bookId} className="py-3 flex justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-[#231B15] truncate">{item.title}</p>
                  <p className="text-xs text-[#6B5B4D] tabular-nums">
                    {item.quantity} × {formatPrice(item.price)}
                  </p>
                </div>
                <span className="font-medium tabular-nums text-[#231B15] shrink-0">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <label htmlFor="promo-code" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-1.5">
              Промокод
            </label>
            <div className="flex gap-2">
              <input
                id="promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Например: FOLIO15"
                className="flex-1 border border-[#D8CEBE] bg-white px-3 py-2 text-sm uppercase font-mono text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleApplyPromo()}
                className="border border-[#231B15] px-4 py-2 text-xs font-medium text-[#231B15] hover:bg-[#231B15] hover:text-[#FAF8F5] transition-colors whitespace-nowrap"
              >
                Применить
              </button>
            </div>
          </div>

          <dl className="space-y-2 border-t border-[#DFD5C5] pt-4 text-sm">
            <div className="flex justify-between text-[#5A4B3E]">
              <dt>Сумма товаров</dt>
              <dd className="tabular-nums">{formatPrice(subtotalAmount)}</dd>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#2D4A38]">
                <dt>Скидка ({appliedPromo?.code})</dt>
                <dd className="tabular-nums">−{formatPrice(discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#DFD5C5] text-base font-semibold text-[#231B15]">
              <dt>Итого</dt>
              <dd className="text-xl tabular-nums">{formatPrice(finalTotal)}</dd>
            </div>
          </dl>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#231B15] py-3.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Сохранение заказа...' : 'Подтвердить заказ'}
          </button>
        </aside>
      </form>
    </div>
  );
}
