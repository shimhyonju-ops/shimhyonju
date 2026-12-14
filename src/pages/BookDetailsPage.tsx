import { ArrowLeft, Check, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookCard } from '../components/BookCard';
import { BookCover } from '../components/BookCover';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { fetchBookBySlug, submitReviewFirestore } from '../services/firestoreStore';
import type { Book, Review } from '../types';
import { formatDate, formatPrice } from '../utils/format';

export function BookDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { firebaseUser, profile } = useAuth();
  const { addToCart, toggleWishlist, wishlistIds, showToast } = useStore();

  const [book, setBook] = useState<Book | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [similar, setSimilar] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useDocumentTitle(
    book ? `${book.title} — ${book.authorName}` : 'Карточка книги',
    book?.description
  );

  const loadDetails = async () => {
    if (!slug) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchBookBySlug(slug);
      if (!data.book) {
        setError('Книга не найдена.');
        setBook(null);
      } else {
        setBook(data.book);
        setReviews(data.reviews);
        setSimilar(data.similar);
        setQuantity(1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Книга не найдена.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetails();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    if (!firebaseUser) {
      showToast('Войдите в аккаунт, чтобы оставить отзыв', 'info');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Подтвердите email или войдите через Google, чтобы публиковать отзывы', 'info');
      return;
    }
    if (comment.trim().length < 3) {
      showToast('Напишите хотя бы несколько слов в отзыве', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      await submitReviewFirestore({
        uid: firebaseUser.uid,
        authorName: profile?.displayName || firebaseUser.displayName || 'Читатель',
        bookId: book.id,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      showToast('Спасибо! Ваш отзыв опубликован.');
      await loadDetails();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка публикации отзыва', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
        <div className="h-5 w-40 bg-[#E6DFD3]" />
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 aspect-[3/4] bg-[#ECE5D9]" />
          <div className="lg:col-span-7 space-y-4">
            <div className="h-10 w-3/4 bg-[#E6DFD3]" />
            <div className="h-5 w-1/3 bg-[#ECE5D9]" />
            <div className="h-32 w-full bg-[#ECE5D9]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#231B15]">
          {error || 'Книга не найдена'}
        </h1>
        <Link
          to="/catalog"
          className="mt-6 inline-flex items-center gap-2 bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5]"
        >
          Вернуться в каталог
        </Link>
      </div>
    );
  }

  const inWishlist = wishlistIds.has(book.id);
  const outOfStock = book.stockQuantity <= 0;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-2 text-sm text-[#6B5B4D] hover:text-[#231B15] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Назад к каталогу</span>
      </Link>

      {/* Contiguous Purchase Module */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="aspect-[3/4] w-full overflow-hidden border border-[#E2D9CB] bg-[#EFE9DF]">
            <BookCover
              title={book.title}
              authorName={book.authorName}
              genreName={book.genreName}
              coverUrl={book.coverUrl}
              palette={book.coverPalette}
              size="lg"
              className="h-full w-full"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#785A3C]">
              <Link to={`/catalog?genre=${book.genreSlug}`} className="hover:underline">
                {book.genreName}
              </Link>
              <span aria-hidden="true">·</span>
              <span>{book.genreRussianName}</span>
            </div>

            <h1 className="mt-3 font-display text-4xl sm:text-5xl font-semibold text-[#231B15] leading-[1.1]">
              {book.title}
            </h1>
            <p className="mt-2 text-lg text-[#5A4B3E]">{book.authorName}</p>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-[#5A4B3E]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#231B15] tabular-nums">
                <Star className="h-4 w-4 fill-[#C69C4D] text-[#C69C4D]" />
                {Number(book.ratingAvg).toFixed(2)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Отзывов: {book.reviewCount}</span>
              <span aria-hidden="true">·</span>
              <span className={outOfStock ? 'text-[#7F342D] font-medium' : 'text-[#2D4A38] font-medium'}>
                {outOfStock
                  ? 'Нет в наличии'
                  : `В наличии (${book.stockQuantity} экз.)`}
              </span>
            </div>
          </div>

          <div className="border-y border-[#E6DFD3] py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-semibold text-[#231B15]">
                {formatPrice(book.price)}
              </span>
              {book.originalPrice && book.originalPrice > book.price && (
                <span className="text-base text-[#918172] line-through">
                  {formatPrice(book.originalPrice)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!outOfStock && (
                <div className="inline-flex items-center border border-[#D8CEBE] bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Уменьшить количество"
                    className="p-2.5 text-[#4A3B31] hover:bg-[#F3EFE8]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-4 text-sm font-medium tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(book.stockQuantity, q + 1))}
                    aria-label="Увеличить количество"
                    className="p-2.5 text-[#4A3B31] hover:bg-[#F3EFE8]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => void addToCart(book, quantity)}
                className="inline-flex items-center gap-2 bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:bg-[#DDD5C8] disabled:text-[#8E7F72] transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{outOfStock ? 'Нет в наличии' : 'Добавить в корзину'}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(book)}
                aria-label="Добавить в избранное"
                className={`inline-flex items-center gap-2 border px-4 py-3 text-sm font-medium transition-colors ${
                  inWishlist
                    ? 'border-[#231B15] bg-[#231B15] text-[#FAF8F5]'
                    : 'border-[#D8CEBE] bg-white text-[#231B15] hover:bg-[#F3EFE8]'
                }`}
              >
                <Heart className={`h-4 w-4 ${inWishlist ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">{inWishlist ? 'В избранном' : 'Избранное'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#231B15]">
              Аннотация
            </h2>
            <p className="text-base leading-relaxed text-[#4A3B31]">{book.description}</p>
          </div>

          {/* Book Specifications */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 border border-[#E6DFD3] bg-[#F5F0E7] p-5 text-sm">
            <div>
              <dt className="text-xs text-[#766658]">Издательство</dt>
              <dd className="mt-1 font-medium text-[#231B15]">{book.publisher}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#766658]">Год издания</dt>
              <dd className="mt-1 font-medium text-[#231B15] tabular-nums">{book.publishedYear}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#766658]">Объём</dt>
              <dd className="mt-1 font-medium text-[#231B15] tabular-nums">{book.pages} стр.</dd>
            </div>
            <div>
              <dt className="text-xs text-[#766658]">ISBN</dt>
              <dd className="mt-1 font-mono text-xs text-[#231B15]">{book.isbn || '—'}</dd>
            </div>
          </dl>

          {book.authorBio && (
            <div className="border-t border-[#E6DFD3] pt-5">
              <h3 className="text-xs uppercase tracking-[0.14em] text-[#785A3C] font-semibold">
                Об авторе · {book.authorName}
              </h3>
              <p className="mt-2 text-sm text-[#5A4B3E] leading-relaxed">
                {book.authorBio} {book.authorCountry ? `(${book.authorCountry})` : ''}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 pt-12 border-t border-[#E6DFD3] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-3xl font-semibold text-[#231B15]">
            Отзывы читателей
          </h2>
          <p className="mt-2 text-sm text-[#6B5B4D]">
            Поделитесь впечатлениями о книге, качестве издания и переводе.
          </p>

          <form onSubmit={handleReviewSubmit} className="mt-6 border border-[#E6DFD3] bg-[#F5F0E7] p-5 space-y-4">
            <div>
              <span className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Ваша оценка
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
                    aria-label={`Оценка ${star}`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= rating ? 'fill-[#C69C4D] text-[#C69C4D]' : 'text-[#C8B9A6]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Текст отзыва
              </label>
              <textarea
                id="review-comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  firebaseUser
                    ? 'Что вам особенно запомнилось в этой книге?'
                    : 'Войдите в аккаунт, чтобы оставить отзыв...'
                }
                className="w-full border border-[#D8CEBE] bg-white p-3 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            {firebaseUser ? (
              <button
                type="submit"
                disabled={submittingReview}
                className="inline-flex items-center gap-2 bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 transition-colors"
              >
                <Check className="h-4 w-4" />
                <span>{submittingReview ? 'Отправка...' : 'Опубликовать отзыв'}</span>
              </button>
            ) : (
              <Link
                to="/auth"
                className="inline-block bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525]"
              >
                Войти для написания отзыва
              </Link>
            )}
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <div className="border border-[#E6DFD3] bg-[#FAF8F5] p-8 text-center text-sm text-[#6B5B4D]">
              Пока нет читательских отзывов на это издание. Станьте первым!
            </div>
          ) : (
            reviews.map((rev) => (
              <article key={rev.id} className="border border-[#E6DFD3] bg-white p-5">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#231B15]">{rev.authorName}</span>
                  <span className="text-xs text-[#766658]">{formatDate(rev.createdAt)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < rev.rating ? 'fill-[#C69C4D] text-[#C69C4D]' : 'text-[#DFD5C5]'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#4A3B31]">{rev.comment}</p>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Similar Books */}
      {similar.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E6DFD3]">
          <h2 className="font-display text-3xl font-semibold text-[#231B15] mb-8">
            Похожие книги в жанре {book.genreName}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similar.map((item) => (
              <BookCard key={item.id} book={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
