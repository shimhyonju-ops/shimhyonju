import { Heart, ShoppingBag, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../hooks/useStore';
import type { Book } from '../types';
import { formatPrice } from '../utils/format';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
}

export function BookCard({ book }: BookCardProps) {
  const { addToCart, toggleWishlist, wishlistIds } = useStore();
  const inWishlist = wishlistIds.has(book.id);
  const outOfStock = book.stockQuantity <= 0;

  return (
    <article className="group flex flex-col bg-[#FAF8F5] border border-[#E6DFD3] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9B99F]">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F1ECE3]">
        <Link to={`/books/${book.slug}`} className="block h-full w-full">
          <BookCover
            title={book.title}
            authorName={book.authorName}
            genreName={book.genreName}
            coverUrl={book.coverUrl}
            palette={book.coverPalette}
            className="h-full w-full"
          />
        </Link>

        <button
          type="button"
          onClick={() => void toggleWishlist(book)}
          aria-label={inWishlist ? 'Убрать из избранного' : 'Добавить в избранное'}
          className={`absolute top-3 right-3 flex h-9 w-9 items-center justify-center border transition-colors ${
            inWishlist
              ? 'bg-[#231B15] border-[#231B15] text-[#FAF8F5]'
              : 'bg-[#FAF8F5]/90 border-[#E2D9CB] text-[#4A3B31] hover:bg-[#FAF8F5] hover:text-[#231B15]'
          }`}
        >
          <Heart className={`h-4 w-4 ${inWishlist ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#766658]">
            <span className="truncate">{book.genreName}</span>
            <span className="flex items-center gap-1 tabular-nums shrink-0 text-[#4A3B31]">
              <Star className="h-3.5 w-3.5 fill-[#C69C4D] text-[#C69C4D]" />
              {Number(book.ratingAvg).toFixed(1)}
            </span>
          </div>

          <Link to={`/books/${book.slug}`} className="mt-1.5 block">
            <h3 className="font-display text-xl font-semibold text-[#231B15] leading-snug line-clamp-2 group-hover:text-[#785A3C] transition-colors">
              {book.title}
            </h3>
          </Link>

          <p className="mt-1 text-sm text-[#6B5B4D] truncate">{book.authorName}</p>
        </div>

        <div className="mt-4 pt-3 border-t border-[#ECE5D9] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-semibold text-[#231B15]">
              {formatPrice(book.price)}
            </span>
            {book.originalPrice && book.originalPrice > book.price && (
              <span className="text-xs text-[#918172] line-through">
                {formatPrice(book.originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => void addToCart(book, 1)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              outOfStock
                ? 'bg-[#EAE4DA] text-[#8E7F72] cursor-not-allowed'
                : 'bg-[#231B15] text-[#FAF8F5] hover:bg-[#4A3525]'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{outOfStock ? 'Нет в наличии' : 'В корзину'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
