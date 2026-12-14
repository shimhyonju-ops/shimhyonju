import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../hooks/useStore';
import { formatPrice } from '../utils/format';
import { BookCover } from './BookCover';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    subtotalAmount,
    totalItemsCount,
  } = useStore();

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#231B15]/40 backdrop-blur-[1px]"
        onClick={() => setCartOpen(false)}
      />

      <aside
        aria-label="Корзина покупок"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FAF8F5] border-l border-[#E0D6C6] shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E6DFD3]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#785A3C]" />
            <h2 className="font-display text-2xl font-semibold text-[#231B15]">
              Корзина ({totalItemsCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Закрыть корзину"
            className="p-2 text-[#6B5B4D] hover:text-[#231B15] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-[#C4B5A2]" />
              <p className="mt-4 font-display text-2xl font-medium text-[#231B15]">
                Ваша корзина пуста
              </p>
              <p className="mt-2 text-sm text-[#6B5B4D] max-w-xs">
                Выберите интересующие издания в каталоге, чтобы оформить доставку.
              </p>
              <Link
                to="/catalog"
                onClick={() => setCartOpen(false)}
                className="mt-6 inline-flex items-center gap-2 bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
              >
                Перейти в каталог
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECE5D9]">
              {cart.map((item) => (
                <li key={item.bookId} className="py-4 flex gap-4">
                  <Link
                    to={`/books/${item.slug}`}
                    onClick={() => setCartOpen(false)}
                    className="h-24 w-18 shrink-0 overflow-hidden border border-[#E6DFD3]"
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

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <Link
                        to={`/books/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="font-display text-lg font-semibold text-[#231B15] hover:text-[#785A3C] line-clamp-1"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-[#6B5B4D] truncate">{item.authorName}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#DDD3C3] bg-white">
                        <button
                          type="button"
                          onClick={() => void updateCartQuantity(item.bookId, item.quantity - 1)}
                          aria-label="Уменьшить количество"
                          className="p-1.5 text-[#4A3B31] hover:bg-[#F3EFE8] transition-colors"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-medium tabular-nums text-[#231B15]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.stockQuantity}
                          onClick={() => void updateCartQuantity(item.bookId, item.quantity + 1)}
                          aria-label="Увеличить количество"
                          className="p-1.5 text-[#4A3B31] hover:bg-[#F3EFE8] disabled:opacity-40 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold tabular-nums text-[#231B15]">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeFromCart(item.bookId)}
                          aria-label="Удалить книгу"
                          className="text-[#8E7F72] hover:text-[#7F342D] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E6DFD3] bg-[#F5F0E7] px-6 py-5 space-y-4">
            <div className="flex items-center justify-between text-sm text-[#4A3B31]">
              <span>Предварительная сумма</span>
              <span className="text-lg font-semibold tabular-nums text-[#231B15]">
                {formatPrice(subtotalAmount)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center border border-[#CBBBA6] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#231B15] hover:bg-[#EFE9DF] transition-colors"
              >
                Открыть корзину
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="flex items-center justify-center gap-1.5 bg-[#231B15] px-4 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
              >
                <span>Оформить</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
