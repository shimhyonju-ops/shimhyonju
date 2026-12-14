import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookCard } from '../components/BookCard';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';

export function WishlistPage() {
  useDocumentTitle('Избранное');
  const { firebaseUser } = useAuth();
  const { wishlistBooks } = useStore();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Личная полка
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#231B15]">
            Избранные книги
          </h1>
        </div>
        {firebaseUser && (
          <span className="text-sm text-[#6B5B4D] tabular-nums">
            Сохранено: {wishlistBooks.length}
          </span>
        )}
      </div>

      {!firebaseUser ? (
        <div className="mt-10 border border-[#E6DFD3] bg-[#F5F0E7] p-12 text-center space-y-4">
          <Heart className="mx-auto h-10 w-10 text-[#8C6239]" />
          <h2 className="font-display text-3xl font-semibold text-[#231B15]">
            Войдите, чтобы сохранять книги
          </h2>
          <p className="text-sm text-[#5A4B3E] max-w-md mx-auto">
            Ваш список избранных изданий хранится в вашей учётной записи и доступен с любого устройства.
          </p>
          <Link
            to="/auth?redirect=/wishlist"
            className="inline-block bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525]"
          >
            Войти в аккаунт
          </Link>
        </div>
      ) : wishlistBooks.length === 0 ? (
        <div className="mt-10 border border-[#E6DFD3] bg-[#F5F0E7] p-12 text-center space-y-4">
          <Heart className="mx-auto h-10 w-10 text-[#B4A38E]" />
          <h2 className="font-display text-3xl font-semibold text-[#231B15]">
            Список избранного пуст
          </h2>
          <p className="text-sm text-[#5A4B3E]">
            Отмечайте сердечком книги в каталоге, чтобы вернуться к ним позже.
          </p>
          <Link
            to="/catalog"
            className="inline-block bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
          >
            Перейти в каталог
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlistBooks.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </div>
  );
}
