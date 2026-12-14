import { ArrowRight, Sparkles, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookCard } from '../components/BookCard';
import { SkeletonCard } from '../components/SkeletonCard';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { isCatalogSeeded, seedFirestoreCatalog } from '../services/firestoreSeed';
import { fetchBooks, fetchGenres, fetchPromotions, invalidateCatalogCache } from '../services/firestoreStore';
import type { Book, Genre, Promotion } from '../types';

type ShowcaseTab = 'popular' | 'new' | 'bestseller' | 'sale';

export function HomePage() {
  useDocumentTitle(
    'Независимый книжный магазин',
    'Коллекционные издания, современная проза, научная литература и подарочные книги с доставкой.'
  );

  const { profile } = useAuth();
  const { showToast } = useStore();
  const [tab, setTab] = useState<ShowcaseTab>('popular');
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [catalogSeeded, setCatalogSeeded] = useState(true);

  const loadMetadata = async () => {
    try {
      const [gList, pList] = await Promise.all([fetchGenres(), fetchPromotions()]);
      setGenres(gList);
      setPromotions(pList);
    } catch (error) {
      console.error('Home metadata load failed:', error);
    }
  };

  const loadTabBooks = async (activeTab: ShowcaseTab) => {
    setLoadingBooks(true);
    try {
      const res = await fetchBooks({ filter: activeTab, limit: 6 });
      setBooks(res.items);
    } catch (error) {
      console.error('Failed to load showcase books:', error);
    } finally {
      setLoadingBooks(false);
    }
  };

  useEffect(() => {
    void loadMetadata();
  }, []);

  useEffect(() => {
    if (profile?.role === 'admin') {
      void isCatalogSeeded()
        .then((seeded) => setCatalogSeeded(seeded))
        .catch(() => null);
    }
  }, [profile?.role]);

  useEffect(() => {
    void loadTabBooks(tab);
  }, [tab]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const count = await seedFirestoreCatalog(true);
      invalidateCatalogCache();
      setCatalogSeeded(true);
      await Promise.all([loadMetadata(), loadTabBooks(tab)]);
      showToast(`Каталог успешно наполнен (${count} книг)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось наполнить каталог', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const tabs: Array<{ key: ShowcaseTab; label: string }> = [
    { key: 'popular', label: 'Популярные книги' },
    { key: 'new', label: 'Новинки' },
    { key: 'bestseller', label: 'Бестселлеры' },
    { key: 'sale', label: 'Рекомендации и скидки' },
  ];

  const activePromo = promotions[0];

  const copyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Промокод ${code} скопирован`);
    } catch {
      showToast(`Используйте промокод ${code} при оформлении`, 'info');
    }
  };

  return (
    <div>
      {/* 1. Editorial Hero Split */}
      <section className="border-b border-[#E6DFD3] bg-[#F5F0E7]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#785A3C]">
                Независимый книжный дом · Москва
              </p>
              <h1
                className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#231B15]"
                style={{ textWrap: 'balance' }}
              >
                Книги, к которым хочется возвращаться
              </h1>
              <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#5A4B3E] max-w-xl">
                Folio &amp; Spine собирает художественную прозу, научную фантастику, исследования по архитектуре и коллекционные издания в твёрдом переплёте.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/catalog"
                  className="inline-flex items-center gap-2 bg-[#231B15] px-6 py-3.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Перейти в каталог</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/genres"
                  className="inline-flex items-center gap-2 border border-[#CBBBA6] bg-[#FAF8F5] px-6 py-3.5 text-sm font-medium text-[#231B15] hover:bg-[#EFE9DF] transition-colors whitespace-nowrap shrink-0"
                >
                  Выбрать жанр
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[380px] overflow-hidden border border-[#DFD5C5] bg-[#E8E0D2]">
                <img
                  src="/src/assets/images/hero_bookstore_editorial_1796621481453.jpg"
                  alt="Интерьер книжного магазина Folio & Spine"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A130E]/85 via-[#1A130E]/40 to-transparent p-6 text-[#FAF8F5]">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#E6C78B]">
                    Подборка сезона
                  </p>
                  <p className="mt-1 font-display text-2xl font-medium">
                    Коллекционные издания 2026 года уже на полках
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Curated Showcase with Tabbed Switcher */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E6DFD3]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
              Витрина магазина
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#231B15]">
              Выбор редакции и читателей
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Подборки книг"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE9DF] border border-[#E2D9CB]"
          >
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.key
                    ? 'bg-[#FAF8F5] text-[#231B15] shadow-xs'
                    : 'text-[#615245] hover:text-[#231B15]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {profile?.role === 'admin' && !catalogSeeded && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-[#DFD2BA] bg-[#FBF7EE] px-5 py-4 text-sm text-[#5A4B3E]">
            <span>
              Сейчас отображается стартовая витрина. Наполните коллекцию Firestore, чтобы включить учёт остатков и оформление заказов в базе.
            </span>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCatalog()}
              className="bg-[#231B15] px-4 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {seeding ? 'Наполнение...' : 'Наполнить Firestore (32 книги)'}
            </button>
          </div>
        )}

        {loadingBooks ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="mt-8 border border-[#E6DFD3] bg-[#F5F0E7] p-10 text-center space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#231B15]">
              В этой подборке пока нет книг
            </h3>
            <p className="text-sm text-[#5A4B3E] max-w-lg mx-auto">
              Попробуйте выбрать другую вкладку или откройте полный каталог магазина.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <Link
            to="/catalog"
            className="inline-flex items-center gap-2 border border-[#231B15] px-7 py-3 text-sm font-medium text-[#231B15] hover:bg-[#231B15] hover:text-[#FAF8F5] transition-colors"
          >
            <span>Смотреть весь каталог</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 3. Genres & Special Offers */}
      <section className="border-y border-[#E6DFD3] bg-[#F4EFE6]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-8">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
                    Навигация по интересам
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-semibold text-[#231B15]">
                    Популярные жанры
                  </h2>
                </div>
                <Link
                  to="/genres"
                  className="text-sm font-medium text-[#785A3C] hover:text-[#231B15] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Все 13 жанров
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {genres.slice(0, 9).map((genre) => (
                  <Link
                    key={genre.id}
                    to={`/catalog?genre=${genre.slug}`}
                    className="group border border-[#E0D6C6] bg-[#FAF8F5] p-5 transition-colors hover:border-[#8C6239]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xl font-semibold text-[#231B15] group-hover:text-[#785A3C] transition-colors">
                        {genre.name}
                      </span>
                      <span className="text-xs text-[#766658] tabular-nums">
                        {genre.bookCount ?? 0}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B5B4D] line-clamp-1">{genre.russianName}</p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between border border-[#D8CBB8] bg-[#231B15] p-7 text-[#FAF8F5]">
              <div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#D8B16D]">
                  <Tag className="h-4 w-4" />
                  <span>Специальное предложение</span>
                </div>
                <h3 className="mt-4 font-display text-3xl font-semibold leading-snug">
                  {activePromo ? activePromo.title : 'Привилегии для читателей'}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#D8CFC2]">
                  {activePromo
                    ? activePromo.description
                    : 'Скидка 15% на издания в твёрдом переплёте и бесплатная доставка заказов от 3 500 ₽.'}
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-[#3E3229]">
                {activePromo && (
                  <div className="flex items-center justify-between gap-3 bg-[#2F251E] border border-[#4D3E33] px-4 py-3">
                    <div>
                      <span className="block text-[11px] uppercase tracking-[0.12em] text-[#C8B9A6]">
                        Промокод на {activePromo.discountPercent}%
                      </span>
                      <span className="font-mono text-base font-medium text-[#E5C483]">
                        {activePromo.code}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyPromo(activePromo.code)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#C69C4D] text-[#1D150F] hover:bg-[#D8B16D] transition-colors whitespace-nowrap shrink-0"
                    >
                      Скопировать
                    </button>
                  </div>
                )}

                <Link
                  to="/catalog?filter=sale"
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 border border-[#5C4B3E] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#32271F] transition-colors"
                >
                  <Sparkles className="h-4 w-4 text-[#D8B16D]" />
                  <span>Книги со скидками</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Craftsmanship & Salon Story */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] overflow-hidden border border-[#E2D9CB] bg-[#EFE9DF]">
              <img
                src="/src/assets/images/about_reading_salon_1796621481995.jpg"
                alt="Читальный зал книжного магазина Folio & Spine"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
              О нашем книжном доме
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold text-[#231B15]"
              style={{ textWrap: 'balance' }}
            >
              Тщательно отобранные издания, живые рецензии и уведомления в Telegram
            </h2>
            <p className="text-base leading-relaxed text-[#5A4B3E]">
              Мы работаем напрямую с независимыми издательствами, проверяем качество бумаги и переплёта каждого тиража и бережно упаковываем заказы в крафтовую бумагу с защитой уголков. Свяжите аккаунт с нашим Telegram-ботом, чтобы мгновенно узнавать о статусе доставки и новинках каталога.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 border border-[#231B15] px-5 py-2.5 text-sm font-medium text-[#231B15] hover:bg-[#231B15] hover:text-[#FAF8F5] transition-colors"
              >
                Узнать больше о нас
              </Link>
              <Link
                to="/account"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#785A3C] hover:text-[#231B15] px-2 py-2.5 underline underline-offset-4"
              >
                Подключить Telegram-уведомления
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
