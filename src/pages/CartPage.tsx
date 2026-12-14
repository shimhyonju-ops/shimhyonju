import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookCover } from '../components/BookCover';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { formatPrice } from '../utils/format';

export function CartPage() {
  useDocumentTitle('Корзина покупок');
  const { cart, cartLoading, updateCartQuantity, removeFromCart, subtotalAmount, totalItemsCount } =
    useStore();

  const freeDeliveryThreshold = 3500;
  const deliveryCost = subtotalAmount >= freeDeliveryThreshold || subtotalAmount === 0 ? 0 : 350;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Ваши покупки
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#231B15]">
            Корзина ({totalItemsCount})
          </h1>
        </div>
        <Link
          to="/catalog"
          className="text-sm font-medium text-[#785A3C] hover:text-[#231B15] underline underline-offset-4"
        >
          Продолжить выбор книг
        </Link>
      </div>

      {cartLoading ? (
        <div className="mt-8 space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-28 border border-[#E6DFD3] bg-[#F3EFE8] animate-pulse" />
          ))}
        </div>
      ) : cart.length === 0 ? (
        <div className="mt-10 border border-[#E6DFD3] bg-[#F5F0E7] p-14 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#B4A38E]" />
          <h2 className="mt-4 font-display text-3xl font-semibold text-[#231B15]">
            Корзина пока пуста
          </h2>
          <p className="mt-2 text-sm text-[#6B5B4D] max-w-md mx-auto">
            Откройте каталог и добавьте понравившиеся издания — мы бережно упакуем и доставим ваш заказ.
          </p>
          <Link
            to="/catalog"
            className="mt-6 inline-flex items-center gap-2 bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
          >
            Перейти в каталог
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 divide-y divide-[#E6DFD3] border-y border-[#E6DFD3]">
            {cart.map((item) => (
              <div key={item.bookId} className="py-6 flex flex-col sm:flex-row gap-5">
                <Link
                  to={`/books/${item.slug}`}
                  className="h-36 w-28 shrink-0 overflow-hidden border border-[#E2D9CB]"
                >
                  <BookCover
                    title={item.title}
                    authorName={item.authorName}
                    genreName={item.genreName}
                    coverUrl={item.coverUrl}
                    palette={item.coverPalette}
                    size="sm"
                    className="h-full w-full"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#785A3C]">{item.genreName}</p>
                      <Link
                        to={`/books/${item.slug}`}
                        className="mt-1 block font-display text-2xl font-semibold text-[#231B15] hover:text-[#785A3C]"
                      >
                        {item.title}
                      </Link>
                      <p className="text-sm text-[#6B5B4D]">{item.authorName}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeFromCart(item.bookId)}
                      aria-label={`Удалить ${item.title}`}
                      className="inline-flex items-center gap-1 text-xs text-[#8E7F72] hover:text-[#7F342D] transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Удалить</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="inline-flex items-center border border-[#D8CEBE] bg-white">
                      <button
                        type="button"
                        onClick={() => void updateCartQuantity(item.bookId, item.quantity - 1)}
                        aria-label="Уменьшить количество"
                        className="p-2 text-[#4A3B31] hover:bg-[#F3EFE8]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="px-4 text-sm font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.stockQuantity}
                        onClick={() => void updateCartQuantity(item.bookId, item.quantity + 1)}
                        aria-label="Увеличить количество"
                        className="p-2 text-[#4A3B31] hover:bg-[#F3EFE8] disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="text-right tabular-nums">
                      <span className="text-lg font-semibold text-[#231B15]">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                      <p className="text-xs text-[#766658]">
                        {formatPrice(item.price)} за шт.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 border border-[#E6DFD3] bg-[#F5F0E7] p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#231B15]">
              Итог заказа
            </h2>

            <dl className="space-y-3 text-sm border-y border-[#DFD5C5] py-4">
              <div className="flex justify-between text-[#5A4B3E]">
                <dt>Книги ({totalItemsCount})</dt>
                <dd className="tabular-nums font-medium text-[#231B15]">
                  {formatPrice(subtotalAmount)}
                </dd>
              </div>
              <div className="flex justify-between text-[#5A4B3E]">
                <dt>Ориентировочная доставка</dt>
                <dd className="tabular-nums font-medium text-[#231B15]">
                  {deliveryCost === 0 ? 'Бесплатно' : formatPrice(deliveryCost)}
                </dd>
              </div>
            </dl>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-[#231B15]">К оплате</span>
              <span className="text-2xl font-semibold tabular-nums text-[#231B15]">
                {formatPrice(subtotalAmount)}
              </span>
            </div>

            {subtotalAmount < freeDeliveryThreshold && (
              <p className="text-xs text-[#6B5B4D]">
                Добавьте книги ещё на {formatPrice(freeDeliveryThreshold - subtotalAmount)} для бесплатной курьерской доставки.
              </p>
            )}

            <Link
              to="/checkout"
              className="flex w-full items-center justify-center gap-2 bg-[#231B15] px-6 py-3.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
            >
              <span>Перейти к оформлению</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
