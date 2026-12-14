import {
  BarChart3,
  BookOpen,
  Database,
  Edit3,
  FolderKanban,
  MessageSquare,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { apiFetch } from '../services/api';
import { seedFirestoreCatalog } from '../services/firestoreSeed';
import {
  createGenreFirestore,
  createOrUpdateBookFirestore,
  deleteBookFirestore,
  deleteGenreFirestore,
  deleteOrderFirestore,
  fetchAdminAllOrdersFirestore,
  fetchAdminStatsFirestore,
  fetchAdminUsersFirestore,
  fetchBooks,
  fetchGenres,
  invalidateCatalogCache,
  updateOrderStatusFirestore,
  updateUserRoleFirestore,
} from '../services/firestoreStore';
import type { AdminStats, Book, Genre, Order, OrderStatus } from '../types';
import { formatDate, formatPrice, ORDER_STATUS_INFO } from '../utils/format';

type AdminTab = 'overview' | 'books' | 'orders' | 'users' | 'genres' | 'telegram';

interface AdminUserRow {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  role: 'customer' | 'admin';
  telegramLinked: boolean;
  orderCount: number;
  createdAt: string;
}

interface TelegramStatus {
  botTokenConfigured: boolean;
  webhookSecretConfigured: boolean;
  webhookSecretMode?: 'env' | 'auto';
  adminChatConfigured: boolean;
  webhookEndpoint: string;
  webhookInfo?: {
    ok: boolean;
    url: string;
    pendingUpdateCount: number;
    lastErrorMessage?: string;
  } | null;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminPage() {
  useDocumentTitle('Панель администратора');
  const { profile, loading: authLoading } = useAuth();
  const { showToast } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [telegramStatus, setTelegramStatus] = useState<TelegramStatus | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Book modal / form
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [showBookForm, setShowBookForm] = useState(false);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookGenreId, setBookGenreId] = useState('');
  const [bookPublisher, setBookPublisher] = useState('Folio & Press');
  const [bookYear, setBookYear] = useState('2026');
  const [bookPrice, setBookPrice] = useState('1490');
  const [bookOriginalPrice, setBookOriginalPrice] = useState('');
  const [bookStock, setBookStock] = useState('15');
  const [bookCoverUrl, setBookCoverUrl] = useState('');
  const [bookDescription, setBookDescription] = useState('');

  // Genre form
  const [genreName, setGenreName] = useState('');
  const [genreRussianName, setGenreRussianName] = useState('');
  const [genreDescription, setGenreDescription] = useState('');

  // Webhook URL registration
  const [webhookBaseUrl, setWebhookBaseUrl] = useState(() =>
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? window.location.origin : ''
  );
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'book' | 'order' | 'genre';
    id: string;
    label: string;
  } | null>(null);

  const loadAll = async () => {
    setLoadingData(true);
    try {
      const tgRes = await apiFetch<TelegramStatus>('/admin/telegram/status').catch(() => ({
        botTokenConfigured: false,
        webhookSecretConfigured: false,
        adminChatConfigured: false,
        webhookEndpoint: '/api/telegram/webhook',
        webhookInfo: null,
      }));

      const [statsRes, booksRes, ordersRes, usersRes, genresRes] = await Promise.all([
        fetchAdminStatsFirestore(tgRes.botTokenConfigured),
        fetchBooks({ limit: 48 }),
        fetchAdminAllOrdersFirestore(),
        fetchAdminUsersFirestore(),
        fetchGenres(),
      ]);

      setStats(statsRes);
      setBooks(booksRes.items);
      setOrders(ordersRes);
      setUsers(usersRes);
      setGenres(genresRes);
      setTelegramStatus(tgRes);
      if (genresRes.length > 0 && !bookGenreId) {
        setBookGenreId(genresRes[0].id);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка загрузки админ-данных', 'error');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-14 text-sm text-[#6B5B4D]">Проверка прав доступа...</div>;
  }

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="border border-[#E0C2BE] bg-[#FBF0EE] p-10 space-y-4">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#7F342D]" />
          <h1 className="font-display text-3xl font-semibold text-[#231B15]">
            Доступ ограничен
          </h1>
          <p className="text-sm text-[#5A4B3E]">
            Административная панель доступна только пользователям с ролью <strong>admin</strong>.
          </p>
          <Link
            to="/"
            className="inline-block bg-[#231B15] px-6 py-2.5 text-sm font-medium text-[#FAF8F5]"
          >
            На главную
          </Link>
        </div>
      </div>
    );
  }

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const count = await seedFirestoreCatalog(true);
      invalidateCatalogCache();
      showToast(`База Firestore обновлена (${count} книг, 13 жанров)`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка наполнения каталога', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const openCreateBook = () => {
    setEditingBook(null);
    setBookTitle('');
    setBookAuthor('');
    setBookGenreId(genres[0] ? genres[0].id : '');
    setBookPublisher('Folio & Press');
    setBookYear('2026');
    setBookPrice('1490');
    setBookOriginalPrice('');
    setBookStock('15');
    setBookCoverUrl('');
    setBookDescription('');
    setShowBookForm(true);
  };

  const openEditBook = (b: Book) => {
    setEditingBook(b);
    setBookTitle(b.title);
    setBookAuthor(b.authorName);
    setBookGenreId(b.genreId);
    setBookPublisher(b.publisher);
    setBookYear(String(b.publishedYear));
    setBookPrice(String(b.price));
    setBookOriginalPrice(b.originalPrice ? String(b.originalPrice) : '');
    setBookStock(String(b.stockQuantity));
    setBookCoverUrl(b.coverUrl);
    setBookDescription(b.description);
    setShowBookForm(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createOrUpdateBookFirestore({
        id: editingBook?.id,
        title: bookTitle,
        authorName: bookAuthor,
        genreId: bookGenreId,
        publisher: bookPublisher,
        publishedYear: Number(bookYear),
        price: Number(bookPrice),
        originalPrice: bookOriginalPrice ? Number(bookOriginalPrice) : null,
        stockQuantity: Number(bookStock),
        coverUrl: bookCoverUrl,
        description: bookDescription,
      });

      showToast(editingBook ? 'Книга обновлена' : 'Новая книга добавлена в каталог');
      setShowBookForm(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка сохранения книги', 'error');
    }
  };

  const handleOrderStatusChange = async (order: Order, status: OrderStatus) => {
    try {
      await updateOrderStatusFirestore(order, status);
      showToast(`Статус заказа обновлён на ${status}`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось изменить статус', 'error');
    }
  };

  const handleRoleToggle = async (u: AdminUserRow) => {
    const nextRole = u.role === 'admin' ? 'customer' : 'admin';
    try {
      await updateUserRoleFirestore(u.id, u.email, nextRole);
      showToast(`Роль пользователя ${u.email} изменена на ${nextRole}`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка изменения роли', 'error');
    }
  };

  const handleAddGenre = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createGenreFirestore({
        name: genreName,
        russianName: genreRussianName,
        description: genreDescription,
      });
      setGenreName('');
      setGenreRussianName('');
      setGenreDescription('');
      showToast('Жанр добавлен');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка создания жанра', 'error');
    }
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === 'book') {
        await deleteBookFirestore(confirmDelete.id);
      } else if (confirmDelete.type === 'order') {
        const order = orders.find((o) => o.id === confirmDelete.id);
        if (order) {
          await deleteOrderFirestore(order);
        }
      } else {
        await deleteGenreFirestore(confirmDelete.id);
      }
      showToast('Запись удалена');
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка удаления', 'error');
    }
  };

  const handleRegisterWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ webhookUrl: string }>('/admin/telegram/set-webhook', {
        method: 'POST',
        body: JSON.stringify({ baseUrl: webhookBaseUrl.trim() }),
      });
      showToast(`Webhook зарегистрирован: ${res.webhookUrl}`);
      const updatedTg = await apiFetch<TelegramStatus>('/admin/telegram/status').catch(() => null);
      if (updatedTg) {
        setTelegramStatus(updatedTg);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка регистрации webhook', 'error');
    }
  };

  const handleSendTestMessage = async () => {
    setTestingTelegram(true);
    try {
      await apiFetch<{ ok: boolean }>('/admin/telegram/test-message', { method: 'POST' });
      showToast('Тестовое сообщение отправлено в админ-чат Telegram');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось отправить тестовое сообщение', 'error');
    } finally {
      setTestingTelegram(false);
    }
  };

  const navItems: Array<{ key: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { key: 'overview', label: 'Обзор', icon: BarChart3 },
    { key: 'books', label: 'Книги', icon: BookOpen },
    { key: 'orders', label: 'Заказы', icon: Package },
    { key: 'users', label: 'Пользователи', icon: Users },
    { key: 'genres', label: 'Жанры', icon: FolderKanban },
    { key: 'telegram', label: 'Telegram Bot', icon: MessageSquare },
  ];

  const maxGenreBooks = Math.max(1, ...(stats?.genreBreakdown.map((g) => g.bookCount) || [1]));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="border-b border-[#E6DFD3] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
            Управление магазином
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#231B15]">
            Административная панель
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#EFE9DF] p-1 border border-[#E2D9CB]">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.key
                    ? 'bg-[#FAF8F5] text-[#231B15] shadow-xs'
                    : 'text-[#5A4B3E] hover:text-[#231B15]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loadingData ? (
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-[#F3EFE8] border border-[#E6DFD3] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          {/* Overview */}
          {tab === 'overview' && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="border border-[#E6DFD3] bg-white p-5">
                  <p className="text-xs uppercase tracking-wider text-[#766658]">Книг в каталоге</p>
                  <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#231B15]">
                    {stats.totalBooks}
                  </p>
                </div>
                <div className="border border-[#E6DFD3] bg-white p-5">
                  <p className="text-xs uppercase tracking-wider text-[#766658]">Пользователей</p>
                  <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#231B15]">
                    {stats.totalUsers}
                  </p>
                </div>
                <div className="border border-[#E6DFD3] bg-white p-5">
                  <p className="text-xs uppercase tracking-wider text-[#766658]">Всего заказов</p>
                  <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#231B15]">
                    {stats.totalOrders}
                  </p>
                </div>
                <div className="border border-[#E6DFD3] bg-[#231B15] p-5 text-[#FAF8F5]">
                  <p className="text-xs uppercase tracking-wider text-[#C8B9A6]">Общая выручка</p>
                  <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#E5C483]">
                    {formatPrice(stats.totalRevenue)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Genre Distribution Bar Chart */}
                <div className="lg:col-span-7 border border-[#E6DFD3] bg-white p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                    Ассортимент и остатки по жанрам
                  </h2>
                  <div className="mt-5 space-y-3">
                    {stats.genreBreakdown.map((g) => (
                      <div key={g.genreName} className="space-y-1">
                        <div className="flex justify-between text-xs text-[#4A3B31]">
                          <span className="font-medium">{g.genreName}</span>
                          <span className="tabular-nums text-[#766658]">
                            {g.bookCount} изд. · {g.stockTotal} экз. на складе
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-[#EFE9DF] overflow-hidden">
                          <div
                            className="h-full bg-[#785A3C]"
                            style={{ width: `${(g.bookCount / maxGenreBooks) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Order Status Breakdown & Catalog Seed */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="border border-[#E6DFD3] bg-[#F5F0E7] p-6 space-y-5">
                    <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                      Статусы заказов
                    </h2>
                    {stats.statusCounts.length === 0 ? (
                      <p className="text-sm text-[#6B5B4D]">Заказов пока нет.</p>
                    ) : (
                      <ul className="space-y-2.5 text-sm">
                        {stats.statusCounts.map((s) => (
                          <li
                            key={s.status}
                            className="flex items-center justify-between border-b border-[#DFD5C5] pb-2"
                          >
                            <span className="text-[#231B15] font-medium">{s.status}</span>
                            <span className="tabular-nums font-semibold text-[#785A3C]">
                              {s.count}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border border-[#E6DFD3] bg-white p-6 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#231B15]">
                      <Database className="h-4 w-4 text-[#785A3C]" />
                      <span>Стартовый каталог Firestore</span>
                    </div>
                    <p className="text-xs text-[#6B5B4D] leading-relaxed">
                      При первом входе администратора база наполняется автоматически. Вы также можете восстановить 32 книги, 13 жанров и промокоды вручную.
                    </p>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void handleSeedCatalog()}
                      className="border border-[#231B15] px-4 py-2 text-xs font-medium text-[#231B15] hover:bg-[#231B15] hover:text-[#FAF8F5] disabled:opacity-50 transition-colors"
                    >
                      {seeding ? 'Наполнение...' : 'Наполнить / обновить каталог (32 книги)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Books Management */}
          {tab === 'books' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                  Управление каталогом ({books.length})
                </h2>
                <button
                  type="button"
                  onClick={openCreateBook}
                  className="inline-flex items-center gap-2 bg-[#231B15] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#4A3525]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Добавить книгу</span>
                </button>
              </div>

              {showBookForm && (
                <form
                  onSubmit={handleSaveBook}
                  className="border border-[#C9B99F] bg-[#F5F0E7] p-6 space-y-4"
                >
                  <h3 className="font-display text-2xl font-semibold text-[#231B15]">
                    {editingBook ? `Редактирование: ${editingBook.title}` : 'Новая книга'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Название *</label>
                      <input
                        type="text"
                        required
                        value={bookTitle}
                        onChange={(e) => setBookTitle(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Автор *</label>
                      <input
                        type="text"
                        required
                        value={bookAuthor}
                        onChange={(e) => setBookAuthor(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Жанр *</label>
                      <select
                        value={bookGenreId}
                        onChange={(e) => setBookGenreId(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                      >
                        {genres.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Цена (₽) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={bookPrice}
                        onChange={(e) => setBookPrice(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Старая цена (₽)</label>
                      <input
                        type="number"
                        min={0}
                        value={bookOriginalPrice}
                        onChange={(e) => setBookOriginalPrice(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Остаток на складе *</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={bookStock}
                        onChange={(e) => setBookStock(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Издательство</label>
                      <input
                        type="text"
                        value={bookPublisher}
                        onChange={(e) => setBookPublisher(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Год издания</label>
                      <input
                        type="number"
                        value={bookYear}
                        onChange={(e) => setBookYear(e.target.value)}
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A4B3E] mb-1">URL обложки</label>
                      <input
                        type="text"
                        value={bookCoverUrl}
                        onChange={(e) => setBookCoverUrl(e.target.value)}
                        placeholder="https://... или оставить пустым"
                        className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Описание</label>
                    <textarea
                      rows={3}
                      value={bookDescription}
                      onChange={(e) => setBookDescription(e.target.value)}
                      className="w-full border border-[#D8CEBE] bg-white p-3 text-sm"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="bg-[#231B15] px-5 py-2 text-xs font-medium text-[#FAF8F5]"
                    >
                      Сохранить
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBookForm(false)}
                      className="border border-[#CBBBA6] px-5 py-2 text-xs font-medium text-[#231B15]"
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto border border-[#E6DFD3] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E6DFD3] bg-[#F5F0E7] text-xs uppercase text-[#6B5B4D]">
                    <tr>
                      <th className="px-4 py-3">Книга</th>
                      <th className="px-4 py-3">Жанр</th>
                      <th className="px-4 py-3">Цена</th>
                      <th className="px-4 py-3">Склад</th>
                      <th className="px-4 py-3 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF]">
                    {books.map((b) => (
                      <tr key={b.id} className="hover:bg-[#FAF8F5]">
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#231B15]">{b.title}</div>
                          <div className="text-xs text-[#6B5B4D]">{b.authorName}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5A4B3E]">{b.genreName}</td>
                        <td className="px-4 py-3 tabular-nums font-medium">{formatPrice(b.price)}</td>
                        <td className="px-4 py-3 tabular-nums">
                          <span className={b.stockQuantity === 0 ? 'text-[#7F342D] font-semibold' : ''}>
                            {b.stockQuantity} экз.
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditBook(b)}
                            aria-label={`Редактировать ${b.title}`}
                            className="inline-flex items-center gap-1 border border-[#D8CEBE] px-2.5 py-1 text-xs hover:bg-[#EFE9DF]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Изменить</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ type: 'book', id: b.id, label: b.title })
                            }
                            aria-label={`Удалить ${b.title}`}
                            className="inline-flex items-center gap-1 border border-[#E0C2BE] px-2.5 py-1 text-xs text-[#7F342D] hover:bg-[#FBF0EE]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Orders Management */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                Все заказы ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <div className="border border-[#E6DFD3] bg-white p-10 text-center text-sm text-[#6B5B4D]">
                  Заказов пока нет.
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const st = ORDER_STATUS_INFO[order.status];
                    return (
                      <div key={order.id} className="border border-[#E6DFD3] bg-white p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <span className="font-mono text-sm font-semibold text-[#231B15]">
                              {order.orderNumber}
                            </span>
                            <span className="ml-3 text-xs text-[#6B5B4D]">
                              {formatDate(order.createdAt)} · {order.customerName} ({order.customerPhone})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Статус заказа ${order.orderNumber}`}
                              value={order.status}
                              onChange={(e) =>
                                void handleOrderStatusChange(order, e.target.value as OrderStatus)
                              }
                              className={`border px-2.5 py-1 text-xs font-medium ${st?.toneClass || ''}`}
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {(order.status === 'Cancelled' || order.status === 'Pending') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    type: 'order',
                                    id: order.id,
                                    label: order.orderNumber,
                                  })
                                }
                                className="border border-[#E0C2BE] p-1.5 text-[#7F342D] hover:bg-[#FBF0EE]"
                                aria-label="Удалить заказ"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="text-xs text-[#5A4B3E]">
                          Адрес: {order.shippingAddress} · Email: {order.userEmail}
                        </div>

                        <div className="flex flex-wrap justify-between gap-3 pt-2 border-t border-[#EFE9DF] text-sm">
                          <span className="text-[#4A3B31]">
                            {order.items.map((it) => `${it.bookTitle} ×${it.quantity}`).join(', ')}
                          </span>
                          <span className="font-semibold tabular-nums text-[#231B15]">
                            {formatPrice(order.totalAmount)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Users Management */}
          {tab === 'users' && (
            <div className="overflow-x-auto border border-[#E6DFD3] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E6DFD3] bg-[#F5F0E7] text-xs uppercase text-[#6B5B4D]">
                  <tr>
                    <th className="px-4 py-3">Пользователь</th>
                    <th className="px-4 py-3">Заказы</th>
                    <th className="px-4 py-3">Telegram</th>
                    <th className="px-4 py-3">Роль</th>
                    <th className="px-4 py-3 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#231B15]">{u.displayName}</div>
                        <div className="text-xs text-[#6B5B4D]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{u.orderCount}</td>
                      <td className="px-4 py-3 text-xs">
                        {u.telegramLinked ? 'Привязан' : 'Не привязан'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{u.role}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={u.id === profile.id}
                          onClick={() => void handleRoleToggle(u)}
                          className="border border-[#D8CEBE] px-3 py-1 text-xs hover:bg-[#EFE9DF] disabled:opacity-40"
                        >
                          {u.role === 'admin' ? 'Сделать customer' : 'Назначить admin'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Genres Management */}
          {tab === 'genres' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleAddGenre}
                className="lg:col-span-4 border border-[#E6DFD3] bg-[#F5F0E7] p-5 space-y-4"
              >
                <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                  Добавить жанр
                </h2>
                <div>
                  <label className="block text-xs font-medium text-[#5A4B3E] mb-1">
                    Название (EN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={genreName}
                    onChange={(e) => setGenreName(e.target.value)}
                    placeholder="Philosophy"
                    className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4B3E] mb-1">
                    Название (RU) *
                  </label>
                  <input
                    type="text"
                    required
                    value={genreRussianName}
                    onChange={(e) => setGenreRussianName(e.target.value)}
                    placeholder="Философия"
                    className="w-full border border-[#D8CEBE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4B3E] mb-1">Описание</label>
                  <textarea
                    rows={3}
                    value={genreDescription}
                    onChange={(e) => setGenreDescription(e.target.value)}
                    className="w-full border border-[#D8CEBE] bg-white p-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#231B15] px-5 py-2 text-xs font-medium text-[#FAF8F5]"
                >
                  Создать жанр
                </button>
              </form>

              <div className="lg:col-span-8 border border-[#E6DFD3] bg-white divide-y divide-[#EFE9DF]">
                {genres.map((g) => (
                  <div key={g.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-[#231B15]">
                        {g.name} · <span className="text-[#785A3C]">{g.russianName}</span>
                      </div>
                      <div className="text-xs text-[#6B5B4D]">
                        Книг в разделе: <span className="tabular-nums">{g.bookCount ?? 0}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={(g.bookCount ?? 0) > 0}
                      onClick={() =>
                        setConfirmDelete({ type: 'genre', id: g.id, label: g.name })
                      }
                      className="border border-[#E0C2BE] px-3 py-1.5 text-xs text-[#7F342D] disabled:opacity-35"
                    >
                      Удалить
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Telegram Bot Webhook */}
          {tab === 'telegram' && telegramStatus && (
            <div className="max-w-2xl border border-[#E6DFD3] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold text-[#231B15]">
                  Интеграция Telegram-бота (Webhook)
                </h2>
                {telegramStatus.botTokenConfigured && telegramStatus.adminChatConfigured && (
                  <button
                    type="button"
                    disabled={testingTelegram}
                    onClick={() => void handleSendTestMessage()}
                    className="border border-[#785A3C] px-3.5 py-1.5 text-xs font-medium text-[#785A3C] hover:bg-[#785A3C] hover:text-[#FAF8F5] disabled:opacity-50 transition-colors"
                  >
                    {testingTelegram ? 'Отправка...' : 'Отправить тест админу'}
                  </button>
                )}
              </div>

              <dl className="space-y-2.5 text-sm border-y border-[#EFE9DF] py-4">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5A4B3E]">TELEGRAM_BOT_TOKEN</dt>
                  <dd className={telegramStatus.botTokenConfigured ? 'text-[#2D4A38] font-medium' : 'text-[#7F342D]'}>
                    {telegramStatus.botTokenConfigured ? 'Настроен' : 'Не задан в .env'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5A4B3E]">TELEGRAM_WEBHOOK_SECRET</dt>
                  <dd className={telegramStatus.webhookSecretConfigured ? 'text-[#2D4A38] font-medium' : 'text-[#7F342D]'}>
                    {telegramStatus.webhookSecretMode === 'env'
                      ? 'Настроен в переменных'
                      : 'Сгенерирован автоматически'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5A4B3E]">TELEGRAM_ADMIN_CHAT_ID</dt>
                  <dd className={telegramStatus.adminChatConfigured ? 'text-[#2D4A38] font-medium' : 'text-[#8A6D3B]'}>
                    {telegramStatus.adminChatConfigured ? 'Настроен' : 'Опционально'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5A4B3E]">Endpoint</dt>
                  <dd className="font-mono text-xs">{telegramStatus.webhookEndpoint}</dd>
                </div>
                {telegramStatus.webhookInfo && (
                  <>
                    <div className="flex justify-between gap-4 pt-2 border-t border-[#F4EFE6]">
                      <dt className="text-[#5A4B3E]">Текущий Webhook URL (Telegram)</dt>
                      <dd className="font-mono text-xs text-right break-all">
                        {telegramStatus.webhookInfo.url || 'Не зарегистрирован'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5A4B3E]">Ожидающих обновлений</dt>
                      <dd className="tabular-nums font-medium">{telegramStatus.webhookInfo.pendingUpdateCount}</dd>
                    </div>
                    {telegramStatus.webhookInfo.lastErrorMessage && (
                      <div className="text-xs text-[#7F342D] bg-[#FBF0EE] border border-[#E0C2BE] p-2.5">
                        Последняя ошибка Telegram: {telegramStatus.webhookInfo.lastErrorMessage}
                      </div>
                    )}
                  </>
                )}
              </dl>

              <form onSubmit={handleRegisterWebhook} className="space-y-3">
                <label htmlFor="tg-webhook-url" className="block text-xs font-medium text-[#5A4B3E]">
                  Публичный HTTPS домен (например, адрес Railway)
                </label>
                <div className="flex gap-2">
                  <input
                    id="tg-webhook-url"
                    type="url"
                    required
                    value={webhookBaseUrl}
                    onChange={(e) => setWebhookBaseUrl(e.target.value)}
                    placeholder="https://your-app.up.railway.app"
                    className="flex-1 border border-[#D8CEBE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!telegramStatus.botTokenConfigured}
                    className="bg-[#231B15] px-4 py-2 text-xs font-medium text-[#FAF8F5] disabled:opacity-40 whitespace-nowrap"
                  >
                    Зарегистрировать Webhook
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231B15]/45 p-4">
          <div className="w-full max-w-md border border-[#D8CEBE] bg-[#FAF8F5] p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-2xl font-semibold text-[#231B15]">
              Подтвердите удаление
            </h3>
            <p className="text-sm text-[#5A4B3E]">
              Вы действительно хотите удалить <strong>{confirmDelete.label}</strong>? Это действие нельзя отменить.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="border border-[#CBBBA6] px-4 py-2 text-xs font-medium text-[#231B15]"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedDelete()}
                className="bg-[#7F342D] px-4 py-2 text-xs font-medium text-white hover:bg-[#662721]"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
