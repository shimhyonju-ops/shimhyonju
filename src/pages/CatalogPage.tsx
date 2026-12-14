import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookCard } from '../components/BookCard';
import { SkeletonCard } from '../components/SkeletonCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { fetchAuthors, fetchBooks, fetchGenres } from '../services/firestoreStore';
import type { Author, Book, Genre } from '../types';

export function CatalogPage() {
  useDocumentTitle('Каталог книг', 'Полный каталог книг по жанрам, авторам, ценам и рейтингу.');

  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const q = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || '';
  const authorId = searchParams.get('authorId') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const filter = searchParams.get('filter') || '';
  const sort = searchParams.get('sort') || 'popular';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(q);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const [gList, aList] = await Promise.all([fetchGenres(), fetchAuthors()]);
        setGenres(gList);
        setAuthors(aList);
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    };
    void loadFilters();
  }, []);

  useEffect(() => {
    const loadBooks = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchBooks({
          q,
          genre,
          authorId,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          filter,
          sort,
          page,
          limit: 12,
        });

        setBooks(res.items);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить каталог.');
      } finally {
        setLoading(false);
      }
    };
    void loadBooks();
  }, [q, genre, authorId, minPrice, maxPrice, filter, sort, page]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('q', searchInput.trim());
  };

  const resetAll = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(q || genre || authorId || minPrice || maxPrice || filter);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-8">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
          Книжное собрание
        </p>
        <div className="mt-2 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#231B15]">
            Каталог книг
          </h1>
          <p className="text-sm text-[#6B5B4D] tabular-nums">
            Найдено изданий: <span className="font-semibold text-[#231B15]">{total}</span>
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#766658]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Поиск по названию книги или имени автора..."
              className="w-full border border-[#D8CEBE] bg-white pl-10 pr-10 py-2.5 text-sm text-[#231B15] placeholder:text-[#9A8C7E] focus:border-[#785A3C] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateParam('q', '');
                }}
                aria-label="Очистить поиск"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#766658] hover:text-[#231B15]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="bg-[#231B15] px-6 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors whitespace-nowrap shrink-0"
          >
            Найти
          </button>
        </form>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="border border-[#E6DFD3] bg-[#F5F0E7] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#231B15]">
                <SlidersHorizontal className="h-4 w-4 text-[#785A3C]" />
                <span>Фильтры</span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-medium text-[#785A3C] hover:text-[#231B15] underline underline-offset-4"
                >
                  Сбросить
                </button>
              )}
            </div>

            <div>
              <label htmlFor="filter-genre" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Жанр
              </label>
              <select
                id="filter-genre"
                value={genre}
                onChange={(e) => updateParam('genre', e.target.value)}
                className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              >
                <option value="">Все жанры</option>
                {genres.map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.name} ({g.bookCount ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-author" className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Автор
              </label>
              <select
                id="filter-author"
                value={authorId}
                onChange={(e) => updateParam('authorId', e.target.value)}
                className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              >
                <option value="">Все авторы</option>
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Цена (₽)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder="От"
                  value={minPrice}
                  onChange={(e) => updateParam('minPrice', e.target.value)}
                  className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums text-[#231B15] focus:border-[#785A3C] focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="До"
                  value={maxPrice}
                  onChange={(e) => updateParam('maxPrice', e.target.value)}
                  className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums text-[#231B15] focus:border-[#785A3C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium uppercase tracking-wider text-[#6B5B4D] mb-2">
                Подборка
              </span>
              <div className="space-y-1.5 text-sm">
                {[
                  { key: '', label: 'Весь ассортимент' },
                  { key: 'popular', label: 'Популярные' },
                  { key: 'new', label: 'Новинки' },
                  { key: 'bestseller', label: 'Бестселлеры' },
                  { key: 'sale', label: 'Со скидкой' },
                ].map((opt) => (
                  <button
                    key={opt.key || 'all'}
                    type="button"
                    onClick={() => updateParam('filter', opt.key)}
                    className={`w-full text-left px-3 py-1.5 transition-colors ${
                      filter === opt.key
                        ? 'bg-[#231B15] text-[#FAF8F5] font-medium'
                        : 'text-[#4A3B31] hover:bg-[#EAE2D5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
            <div className="text-sm text-[#6B5B4D]">
              {genre && (
                <span>
                  Жанр: <strong className="text-[#231B15]">{genres.find((g) => g.slug === genre)?.name || genre}</strong>
                </span>
              )}
              {q && (
                <span className={genre ? 'ml-3' : ''}>
                  Поиск: <strong className="text-[#231B15]">«{q}»</strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="catalog-sort" className="text-xs text-[#6B5B4D] whitespace-nowrap">
                Сортировка:
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="border border-[#D8CEBE] bg-white px-3 py-1.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              >
                <option value="popular">По популярности</option>
                <option value="newest">Сначала новинки</option>
                <option value="price_asc">Сначала дешевле</option>
                <option value="price_desc">Сначала дороже</option>
                <option value="rating">По рейтингу</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="border border-[#E0C2BE] bg-[#FBF0EE] p-5 text-sm text-[#7F342D]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonCard key={idx} />
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="border border-[#E6DFD3] bg-[#F5F0E7] p-12 text-center">
              <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                Книги по вашему запросу не найдены
              </h2>
              <p className="mt-2 text-sm text-[#6B5B4D]">
                Попробуйте изменить параметры поиска или сбросить выбранные фильтры.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-6 bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors"
              >
                Показать все книги
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="inline-flex items-center gap-1 border border-[#D8CEBE] bg-white px-3.5 py-2 text-sm text-[#231B15] disabled:opacity-40 hover:bg-[#F3EFE8] transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Назад</span>
                  </button>
                  <span className="px-4 text-sm tabular-nums text-[#5A4B3E]">
                    Страница {page} из {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="inline-flex items-center gap-1 border border-[#D8CEBE] bg-white px-3.5 py-2 text-sm text-[#231B15] disabled:opacity-40 hover:bg-[#F3EFE8] transition-colors"
                  >
                    <span>Вперёд</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
