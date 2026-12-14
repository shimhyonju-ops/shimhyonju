import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import type {
  AdminStats,
  Author,
  Book,
  CartItem,
  Genre,
  Order,
  OrderItem,
  OrderStatus,
  Promotion,
  Review,
  UserProfile,
} from '../types';
import { apiFetch } from './api';
import { getFallbackCatalogData, seedFirestoreCatalog } from './firestoreSeed';

const BOOTSTRAPPED_ADMIN_EMAIL = 'shimhyonju@gmail.com';

const CYRILLIC_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function toAsciiSlug(input: string): string {
  const translit = input
    .toLowerCase()
    .split('')
    .map((ch) => (CYRILLIC_MAP[ch] !== undefined ? CYRILLIC_MAP[ch] : ch))
    .join('');
  const cleaned = translit
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${cleaned || 'item'}-${suffix}`;
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sanitizeCoverUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

// Short-lived in-memory catalog cache to minimize Firestore read units during client-side filtering
let catalogCache: { books: Book[]; genres: Genre[]; authors: Author[]; fetchedAt: number } | null =
  null;
const CACHE_TTL_MS = 20_000;

export function invalidateCatalogCache() {
  catalogCache = null;
}

async function loadRawCatalog(): Promise<{ books: Book[]; genres: Genre[]; authors: Author[] }> {
  if (catalogCache && Date.now() - catalogCache.fetchedAt < CACHE_TTL_MS) {
    return catalogCache;
  }

  let bookDocs;
  try {
    bookDocs = await getDocs(query(collection(db, 'books'), limit(120)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'books');
  }

  let genreDocs;
  try {
    genreDocs = await getDocs(query(collection(db, 'genres'), limit(50)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'genres');
  }

  let authorDocs;
  try {
    authorDocs = await getDocs(query(collection(db, 'authors'), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'authors');
  }

  const booksList: Book[] = bookDocs.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      title: String(data.title || ''),
      slug: String(data.slug || d.id),
      description: String(data.description || ''),
      publisher: String(data.publisher || ''),
      publishedYear: Number(data.publishedYear || 2026),
      isbn: String(data.isbn || ''),
      pages: Number(data.pages || 300),
      price: Number(data.price || 0),
      originalPrice: data.originalPrice ? Number(data.originalPrice) : null,
      coverUrl: String(data.coverUrl || ''),
      coverPalette: String(data.coverPalette || 'espresso'),
      stockQuantity: Number(data.stockQuantity ?? 0),
      ratingAvg: String(data.ratingAvg || '4.80'),
      reviewCount: Number(data.reviewCount || 0),
      isPopular: Boolean(data.isPopular),
      isNewArrival: Boolean(data.isNewArrival),
      isBestseller: Boolean(data.isBestseller),
      isFeatured: Boolean(data.isFeatured),
      authorId: String(data.authorId || ''),
      authorName: String(data.authorName || ''),
      authorBio: String(data.authorBio || ''),
      authorCountry: String(data.authorCountry || ''),
      genreId: String(data.genreId || ''),
      genreName: String(data.genreName || ''),
      genreSlug: String(data.genreSlug || ''),
      genreRussianName: String(data.genreRussianName || ''),
      createdAt: tsToIso(data.createdAt),
    };
  });

  const countByGenre = new Map<string, number>();
  const countByAuthor = new Map<string, number>();
  for (const b of booksList) {
    countByGenre.set(b.genreId, (countByGenre.get(b.genreId) || 0) + 1);
    countByAuthor.set(b.authorId, (countByAuthor.get(b.authorId) || 0) + 1);
  }

  const genresList: Genre[] = genreDocs.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name || ''),
      slug: String(data.slug || d.id),
      russianName: String(data.russianName || ''),
      description: String(data.description || ''),
      accentTone: String(data.accentTone || '#785A3C'),
      bookCount: countByGenre.get(d.id) || 0,
    };
  });

  const authorsList: Author[] = authorDocs.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        bio: String(data.bio || ''),
        country: String(data.country || ''),
        bookCount: countByAuthor.get(d.id) || 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  if (booksList.length === 0 && genresList.length === 0) {
    const fallback = getFallbackCatalogData();
    return {
      books: fallback.books,
      genres: fallback.genres,
      authors: fallback.authors,
    };
  }

  catalogCache = {
    books: booksList,
    genres: genresList,
    authors: authorsList,
    fetchedAt: Date.now(),
  };
  return catalogCache;
}

export async function fetchBooks(params: {
  q?: string;
  genre?: string;
  authorId?: string;
  minPrice?: number;
  maxPrice?: number;
  filter?: string;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const { books } = await loadRawCatalog();
  const q = (params.q || '').trim().toLowerCase();
  const genre = (params.genre || '').trim().toLowerCase();
  const authorId = (params.authorId || '').trim();
  const minPrice = params.minPrice;
  const maxPrice = params.maxPrice;
  const filter = params.filter || '';
  const sort = params.sort || 'popular';
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(48, Math.max(1, params.limit || 12));

  let filtered = books.filter((b) => {
    if (
      q &&
      !b.title.toLowerCase().includes(q) &&
      !b.authorName.toLowerCase().includes(q) &&
      !b.description.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (genre && b.genreSlug.toLowerCase() !== genre && b.genreName.toLowerCase() !== genre) {
      return false;
    }
    if (authorId && b.authorId !== authorId) {
      return false;
    }
    if (typeof minPrice === 'number' && !Number.isNaN(minPrice) && b.price < minPrice) {
      return false;
    }
    if (typeof maxPrice === 'number' && !Number.isNaN(maxPrice) && maxPrice > 0 && b.price > maxPrice) {
      return false;
    }
    if (filter === 'popular' && !b.isPopular) return false;
    if (filter === 'new' && !b.isNewArrival) return false;
    if (filter === 'bestseller' && !b.isBestseller) return false;
    if (filter === 'sale' && !(b.originalPrice && b.originalPrice > b.price)) return false;
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    if (sort === 'price_asc') return a.price - b.price;
    if (sort === 'price_desc') return b.price - a.price;
    if (sort === 'newest') return b.publishedYear - a.publishedYear || (b.isNewArrival ? 1 : -1);
    if (sort === 'rating') return Number(b.ratingAvg) - Number(a.ratingAvg) || b.reviewCount - a.reviewCount;
    return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || Number(b.ratingAvg) - Number(a.ratingAvg);
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const offset = (page - 1) * pageSize;

  return {
    items: filtered.slice(offset, offset + pageSize),
    pagination: { page, limit: pageSize, total, totalPages },
  };
}

export async function fetchGenres(): Promise<Genre[]> {
  const { genres } = await loadRawCatalog();
  return genres;
}

export async function fetchAuthors(): Promise<Author[]> {
  const { authors } = await loadRawCatalog();
  return authors;
}

export async function fetchBookBySlug(slug: string): Promise<{
  book: Book | null;
  reviews: Review[];
  similar: Book[];
}> {
  const { books } = await loadRawCatalog();
  const book = books.find((b) => b.slug === slug || b.id === slug) || null;
  if (!book) {
    return { book: null, reviews: [], similar: [] };
  }

  let reviewDocs;
  const reviewsPath = `books/${book.id}/reviews`;
  try {
    reviewDocs = await getDocs(
      query(collection(db, 'books', book.id, 'reviews'), orderBy('createdAt', 'desc'), limit(50))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, reviewsPath);
  }

  const reviews: Review[] = reviewDocs.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      bookId: book.id,
      userId: String(data.userId || ''),
      authorName: String(data.authorName || ''),
      rating: Number(data.rating || 5),
      comment: String(data.comment || ''),
      createdAt: tsToIso(data.createdAt),
    };
  });

  const similar = books.filter((b) => b.genreId === book.genreId && b.id !== book.id).slice(0, 4);

  return { book, reviews, similar };
}

export async function fetchPromotions(): Promise<Promotion[]> {
  try {
    const snap = await getDocs(query(collection(db, 'promotions'), where('active', '==', true), limit(20)));
    if (snap.empty) {
      return getFallbackCatalogData().promotions;
    }
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        description: String(data.description || ''),
        code: String(data.code || ''),
        discountPercent: Number(data.discountPercent || 0),
        active: Boolean(data.active),
        validUntil: String(data.validUntil || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'promotions');
  }
}

export async function validatePromoCode(codeInput: string): Promise<Promotion | null> {
  const code = codeInput.trim().toUpperCase();
  if (!code) return null;
  const promos = await fetchPromotions();
  return promos.find((p) => p.code.toUpperCase() === code) || null;
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  const id = `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `contactMessages/${id}`;
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      name: payload.name.trim().slice(0, 120),
      email: payload.email.trim().slice(0, 160),
      subject: (payload.subject.trim() || 'Обращение с сайта').slice(0, 200),
      message: payload.message.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Users & Auth Sync
export async function syncUserProfile(firebaseUser: User): Promise<UserProfile> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  if (!firebaseUser.emailVerified) {
    const email = (firebaseUser.email || `${uid}@users.local`).slice(0, 200);
    return {
      id: uid,
      uid,
      email,
      displayName: (firebaseUser.displayName || email.split('@')[0] || 'Читатель').slice(0, 120),
      phone: '',
      address: '',
      role: 'customer',
      telegramChatId: null,
      telegramLinked: false,
      telegramLinkCode: null,
      createdAt: new Date().toISOString(),
    };
  }

  let isAdminUser =
    firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified;

  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (adminSnap.exists()) {
        isAdminUser = true;
      }
    } catch {
      // Ignore if not admin
    }
  }

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    const email = (firebaseUser.email || `${uid}@users.local`).slice(0, 200);
    const displayName = (firebaseUser.displayName || email.split('@')[0] || 'Читатель').slice(0, 120);
    const role: 'customer' | 'admin' = isAdminUser ? 'admin' : 'customer';

    try {
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        phone: '',
        address: '',
        role,
        telegramChatId: null,
        telegramLinkCode: null,
        createdAt: serverTimestamp(),
      });
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const data = snap.data() || {};
  const resolvedRole: 'customer' | 'admin' =
    isAdminUser || data.role === 'admin' ? 'admin' : 'customer';

  // Auto-seed Firestore catalog once when an admin signs in
  if (resolvedRole === 'admin') {
    try {
      const seeded = await seedFirestoreCatalog(false);
      if (seeded > 0) {
        invalidateCatalogCache();
      }
    } catch (err) {
      console.error('Auto-seed skipped or failed:', err);
    }
  }

  return {
    id: uid,
    uid,
    email: String(data.email || firebaseUser.email || ''),
    displayName: String(data.displayName || firebaseUser.displayName || 'Читатель'),
    phone: String(data.phone || ''),
    address: String(data.address || ''),
    role: resolvedRole,
    telegramChatId: data.telegramChatId ? String(data.telegramChatId) : null,
    telegramLinked: Boolean(data.telegramChatId),
    telegramLinkCode: data.telegramLinkCode ? String(data.telegramLinkCode) : null,
    createdAt: tsToIso(data.createdAt),
  };
}

export async function updateUserProfileFirestore(
  uid: string,
  payload: { displayName: string; phone: string; address: string }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: payload.displayName.trim().slice(0, 120) || 'Читатель',
      phone: payload.phone.trim().slice(0, 40),
      address: payload.address.trim().slice(0, 300),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTelegramLinkCodeFirestore(uid: string, code: string) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      telegramLinkCode: code.slice(0, 32),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTelegramChatIdFirestore(uid: string, chatId: string | null) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      telegramChatId: chatId ? chatId.slice(0, 64) : null,
      telegramLinkCode: null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Cart (users/{uid}/cartItems/{bookId})
export async function fetchCartFirestore(uid: string): Promise<CartItem[]> {
  const path = `users/${uid}/cartItems`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'cartItems'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        bookId: d.id,
        title: String(data.title || ''),
        slug: String(data.slug || d.id),
        price: Number(data.price || 0),
        originalPrice: data.originalPrice ? Number(data.originalPrice) : null,
        coverUrl: String(data.coverUrl || ''),
        coverPalette: String(data.coverPalette || 'espresso'),
        stockQuantity: Number(data.stockQuantity ?? 0),
        authorName: String(data.authorName || ''),
        genreName: String(data.genreName || ''),
        quantity: Number(data.quantity || 1),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addToCartFirestore(
  uid: string,
  book: Pick<
    Book,
    'id' | 'title' | 'slug' | 'price' | 'originalPrice' | 'coverUrl' | 'coverPalette' | 'stockQuantity' | 'authorName' | 'genreName'
  >,
  quantity: number
): Promise<number> {
  const itemRef = doc(db, 'users', uid, 'cartItems', book.id);
  const path = `users/${uid}/cartItems/${book.id}`;

  try {
    const existing = await getDoc(itemRef);
    const nextQty = Math.min(
      Math.max(1, book.stockQuantity),
      50,
      (existing.exists() ? Number(existing.data().quantity || 0) : 0) + quantity
    );

    if (existing.exists()) {
      await updateDoc(itemRef, {
        quantity: nextQty,
        price: book.price,
        stockQuantity: book.stockQuantity,
      });
    } else {
      await setDoc(itemRef, {
        userId: uid,
        bookId: book.id,
        title: book.title.slice(0, 200),
        slug: book.slug.slice(0, 160),
        price: book.price,
        originalPrice: book.originalPrice ?? null,
        coverUrl: book.coverUrl.slice(0, 500),
        coverPalette: book.coverPalette.slice(0, 40),
        stockQuantity: book.stockQuantity,
        authorName: book.authorName.slice(0, 120),
        genreName: book.genreName.slice(0, 80),
        quantity: nextQty,
        createdAt: serverTimestamp(),
      });
    }
    return nextQty;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCartQtyFirestore(uid: string, bookId: string, quantity: number, stockQuantity: number) {
  const itemRef = doc(db, 'users', uid, 'cartItems', bookId);
  const path = `users/${uid}/cartItems/${bookId}`;

  try {
    if (quantity <= 0) {
      await deleteDoc(itemRef);
      return;
    }
    const capped = Math.min(50, Math.max(1, stockQuantity), quantity);
    await updateDoc(itemRef, { quantity: capped });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCartItemFirestore(uid: string, bookId: string) {
  const path = `users/${uid}/cartItems/${bookId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Wishlist (users/{uid}/favorites/{bookId})
export async function fetchWishlistFirestore(uid: string): Promise<Book[]> {
  const path = `users/${uid}/favorites`;
  let favSnap;
  try {
    favSnap = await getDocs(query(collection(db, 'users', uid, 'favorites'), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  if (favSnap.empty) return [];
  const ids = new Set(favSnap.docs.map((d) => d.id));
  const { books } = await loadRawCatalog();
  return books.filter((b) => ids.has(b.id));
}

export async function addFavoriteFirestore(uid: string, bookId: string) {
  const path = `users/${uid}/favorites/${bookId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'favorites', bookId), {
      userId: uid,
      bookId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFavoriteFirestore(uid: string, bookId: string) {
  const path = `users/${uid}/favorites/${bookId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'favorites', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Orders
export async function placeOrderFirestore(params: {
  uid: string;
  email: string;
  telegramChatId?: string | null;
  cartItems: CartItem[];
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: 'cash_on_delivery' | 'online_card';
  paymentGatewayConfigured: boolean;
  promoCode: string;
  discountPercent: number;
  notes: string;
}): Promise<Order> {
  if (params.cartItems.length === 0) {
    throw new Error('Ваша корзина пуста.');
  }

  const orderId = `ord-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const orderNumber = `FS-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
  const orderRef = doc(db, 'orders', orderId);

  const paymentStatus =
    params.paymentMethod === 'cash_on_delivery'
      ? 'unpaid_cod'
      : params.paymentGatewayConfigured
        ? 'paid'
        : 'awaiting_payment_gateway';

  let computedSubtotal = 0;
  let computedDiscount = 0;
  let computedTotal = 0;
  const resolvedItems: OrderItem[] = [];

  try {
    await runTransaction(db, async (tx) => {
      const bookSnaps = [];
      for (const item of params.cartItems) {
        const bRef = doc(db, 'books', item.bookId);
        const bSnap = await tx.get(bRef);
        if (!bSnap.exists()) {
          throw new Error(`Книга «${item.title}» больше не найдена в каталоге.`);
        }
        const bData = bSnap.data();
        const currentStock = Number(bData.stockQuantity ?? 0);
        const unitPrice = Number(bData.price || item.price);
        if (currentStock < item.quantity) {
          throw new Error(`Недостаточно экземпляров на складе для книги «${bData.title || item.title}».`);
        }
        bookSnaps.push({ bRef, currentStock, unitPrice, title: String(bData.title || item.title), item });
      }

      computedSubtotal = bookSnaps.reduce((acc, entry) => acc + entry.unitPrice * entry.item.quantity, 0);
      computedDiscount =
        params.discountPercent > 0 ? Math.round((computedSubtotal * params.discountPercent) / 100) : 0;
      computedTotal = Math.max(0, computedSubtotal - computedDiscount);

      tx.set(orderRef, {
        orderNumber,
        userId: params.uid,
        userEmail: params.email.slice(0, 200),
        userTelegramChatId: params.telegramChatId || null,
        customerName: params.customerName.trim().slice(0, 120),
        customerPhone: params.customerPhone.trim().slice(0, 40),
        shippingAddress: params.shippingAddress.trim().slice(0, 300),
        paymentMethod: params.paymentMethod,
        paymentStatus,
        status: 'Pending',
        subtotal: computedSubtotal,
        discountAmount: computedDiscount,
        totalAmount: computedTotal,
        promoCode: params.promoCode.slice(0, 40),
        notes: params.notes.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      bookSnaps.forEach((entry, idx) => {
        const itemId = `item-${idx + 1}-${entry.item.bookId.slice(0, 40)}`;
        const lineTotal = entry.unitPrice * entry.item.quantity;
        tx.set(doc(db, 'orders', orderId, 'items', itemId), {
          orderId,
          userId: params.uid,
          bookId: entry.item.bookId,
          bookTitle: entry.title.slice(0, 200),
          unitPrice: entry.unitPrice,
          quantity: entry.item.quantity,
          lineTotal,
        });
        resolvedItems.push({
          id: itemId,
          orderId,
          bookId: entry.item.bookId,
          bookTitle: entry.title,
          unitPrice: entry.unitPrice,
          quantity: entry.item.quantity,
          lineTotal,
        });

        tx.update(entry.bRef, {
          stockQuantity: entry.currentStock - entry.item.quantity,
        });

        tx.delete(doc(db, 'users', params.uid, 'cartItems', entry.item.bookId));
      });

      tx.update(doc(db, 'users', params.uid), {
        displayName: params.customerName.trim().slice(0, 120),
        phone: params.customerPhone.trim().slice(0, 40),
        address: params.shippingAddress.trim().slice(0, 300),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Недостаточно') || error.message.includes('не найдена'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  invalidateCatalogCache();

  // Trigger Telegram notification on Express backend (non-blocking)
  const itemsSummary = resolvedItems.map((i) => `• ${i.bookTitle} × ${i.quantity} (${i.lineTotal} ₽)`).join('\n');
  void apiFetch('/notifications/order-created', {
    method: 'POST',
    body: JSON.stringify({
      orderNumber,
      customerName: params.customerName.trim(),
      customerPhone: params.customerPhone.trim(),
      totalAmount: computedTotal,
      itemsSummary,
      userTelegramChatId: params.telegramChatId || null,
    }),
  }).catch(() => null);

  const nowIso = new Date().toISOString();
  return {
    id: orderId,
    orderNumber,
    userId: params.uid,
    userEmail: params.email,
    customerName: params.customerName.trim(),
    customerPhone: params.customerPhone.trim(),
    shippingAddress: params.shippingAddress.trim(),
    paymentMethod: params.paymentMethod,
    paymentStatus,
    status: 'Pending',
    subtotal: computedSubtotal,
    discountAmount: computedDiscount,
    totalAmount: computedTotal,
    promoCode: params.promoCode,
    notes: params.notes.trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
    items: resolvedItems,
  };
}

export async function fetchUserOrdersFirestore(uid: string): Promise<Order[]> {
  const path = 'orders';
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', uid), limit(50)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const ordersList: Order[] = [];
  for (const d of snap.docs) {
    const data = d.data();
    let items: OrderItem[] = [];
    try {
      const itemsSnap = await getDocs(query(collection(db, 'orders', d.id, 'items'), limit(50)));
      items = itemsSnap.docs.map((it) => {
        const iData = it.data();
        return {
          id: it.id,
          orderId: d.id,
          bookId: String(iData.bookId || ''),
          bookTitle: String(iData.bookTitle || ''),
          unitPrice: Number(iData.unitPrice || 0),
          quantity: Number(iData.quantity || 1),
          lineTotal: Number(iData.lineTotal || 0),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `orders/${d.id}/items`);
    }

    ordersList.push({
      id: d.id,
      orderNumber: String(data.orderNumber || d.id),
      userId: String(data.userId || ''),
      userEmail: String(data.userEmail || ''),
      userTelegramChatId: data.userTelegramChatId ? String(data.userTelegramChatId) : null,
      customerName: String(data.customerName || ''),
      customerPhone: String(data.customerPhone || ''),
      shippingAddress: String(data.shippingAddress || ''),
      paymentMethod: String(data.paymentMethod || ''),
      paymentStatus: String(data.paymentStatus || ''),
      status: (data.status || 'Pending') as OrderStatus,
      subtotal: Number(data.subtotal || 0),
      discountAmount: Number(data.discountAmount || 0),
      totalAmount: Number(data.totalAmount || 0),
      promoCode: String(data.promoCode || ''),
      notes: String(data.notes || ''),
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
      items,
    });
  }

  return ordersList.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Reviews
export async function submitReviewFirestore(params: {
  uid: string;
  authorName: string;
  bookId: string;
  rating: number;
  comment: string;
}) {
  const reviewId = `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const bookRef = doc(db, 'books', params.bookId);
  const reviewRef = doc(db, 'books', params.bookId, 'reviews', reviewId);

  try {
    await runTransaction(db, async (tx) => {
      const bSnap = await tx.get(bookRef);
      if (!bSnap.exists()) throw new Error('Книга не найдена.');
      const bData = bSnap.data();
      const prevCount = Number(bData.reviewCount || 0);
      const prevAvg = Number(bData.ratingAvg || 5);
      const nextCount = prevCount + 1;
      const nextAvg = ((prevAvg * prevCount + params.rating) / nextCount).toFixed(2);

      tx.set(reviewRef, {
        bookId: params.bookId,
        userId: params.uid,
        authorName: params.authorName.trim().slice(0, 120) || 'Читатель',
        rating: Math.max(1, Math.min(5, Math.round(params.rating))),
        comment: params.comment.trim().slice(0, 1500),
        createdAt: serverTimestamp(),
      });

      tx.update(bookRef, {
        ratingAvg: nextAvg,
        reviewCount: nextCount,
      });
    });
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `books/${params.bookId}/reviews/${reviewId}`);
  }
}

// Admin operations
export async function fetchAdminAllOrdersFirestore(): Promise<Order[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'orders'), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }

  const list: Order[] = [];
  for (const d of snap.docs) {
    const data = d.data();
    let items: OrderItem[] = [];
    try {
      const itemsSnap = await getDocs(query(collection(db, 'orders', d.id, 'items'), limit(50)));
      items = itemsSnap.docs.map((it) => {
        const iData = it.data();
        return {
          id: it.id,
          orderId: d.id,
          bookId: String(iData.bookId || ''),
          bookTitle: String(iData.bookTitle || ''),
          unitPrice: Number(iData.unitPrice || 0),
          quantity: Number(iData.quantity || 1),
          lineTotal: Number(iData.lineTotal || 0),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `orders/${d.id}/items`);
    }

    list.push({
      id: d.id,
      orderNumber: String(data.orderNumber || d.id),
      userId: String(data.userId || ''),
      userEmail: String(data.userEmail || ''),
      userTelegramChatId: data.userTelegramChatId ? String(data.userTelegramChatId) : null,
      customerName: String(data.customerName || ''),
      customerPhone: String(data.customerPhone || ''),
      shippingAddress: String(data.shippingAddress || ''),
      paymentMethod: String(data.paymentMethod || ''),
      paymentStatus: String(data.paymentStatus || ''),
      status: (data.status || 'Pending') as OrderStatus,
      subtotal: Number(data.subtotal || 0),
      discountAmount: Number(data.discountAmount || 0),
      totalAmount: Number(data.totalAmount || 0),
      promoCode: String(data.promoCode || ''),
      notes: String(data.notes || ''),
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
      items,
    });
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchAdminUsersFirestore() {
  let usersSnap;
  let ordersSnap;
  try {
    usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
  try {
    ordersSnap = await getDocs(query(collection(db, 'orders'), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }

  const orderCountByUser = new Map<string, number>();
  for (const o of ordersSnap.docs) {
    const uid = String(o.data().userId || '');
    orderCountByUser.set(uid, (orderCountByUser.get(uid) || 0) + 1);
  }

  return usersSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      uid: String(data.uid || d.id),
      email: String(data.email || ''),
      displayName: String(data.displayName || ''),
      phone: String(data.phone || ''),
      role: (data.role === 'admin' ? 'admin' : 'customer') as 'customer' | 'admin',
      telegramLinked: Boolean(data.telegramChatId),
      orderCount: orderCountByUser.get(d.id) || 0,
      createdAt: tsToIso(data.createdAt),
    };
  });
}

export async function fetchAdminStatsFirestore(telegramConfigured: boolean): Promise<AdminStats> {
  const [{ books, genres }, allOrders, allUsers] = await Promise.all([
    loadRawCatalog(),
    fetchAdminAllOrdersFirestore(),
    fetchAdminUsersFirestore(),
  ]);

  const totalRevenue = allOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((acc, o) => acc + o.totalAmount, 0);

  const statusMap = new Map<string, number>();
  for (const o of allOrders) {
    statusMap.set(o.status, (statusMap.get(o.status) || 0) + 1);
  }

  const genreBreakdown = genres.map((g) => {
    const matching = books.filter((b) => b.genreId === g.id);
    return {
      genreName: g.name,
      bookCount: matching.length,
      stockTotal: matching.reduce((acc, b) => acc + b.stockQuantity, 0),
    };
  });

  return {
    totalBooks: books.length,
    totalUsers: allUsers.length,
    totalOrders: allOrders.length,
    totalRevenue,
    statusCounts: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    genreBreakdown: genreBreakdown.sort((a, b) => b.bookCount - a.bookCount),
    recentOrders: allOrders.slice(0, 6).map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      totalAmount: o.totalAmount,
      status: o.status,
      createdAt: o.createdAt,
    })),
    telegramConfigured,
  };
}

export async function createOrUpdateBookFirestore(params: {
  id?: string;
  title: string;
  authorName: string;
  genreId: string;
  publisher: string;
  publishedYear: number;
  price: number;
  originalPrice: number | null;
  stockQuantity: number;
  coverUrl: string;
  description: string;
}) {
  const { genres, authors } = await loadRawCatalog();
  const genre = genres.find((g) => g.id === params.genreId) || genres[0];
  if (!genre) throw new Error('Сначала создайте хотя бы один жанр.');

  const trimmedAuthor = params.authorName.trim().slice(0, 120);
  let author = authors.find((a) => a.name.toLowerCase() === trimmedAuthor.toLowerCase());
  if (!author) {
    const newAuthorId = `author-${toAsciiSlug(trimmedAuthor)}`;
    try {
      await setDoc(doc(db, 'authors', newAuthorId), {
        name: trimmedAuthor,
        bio: '',
        country: '',
        createdAt: serverTimestamp(),
      });
      author = { id: newAuthorId, name: trimmedAuthor, bio: '', country: '' };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `authors/${newAuthorId}`);
    }
  }

  const sanitizedUrl = sanitizeCoverUrl(params.coverUrl);

  if (params.id) {
    const path = `books/${params.id}`;
    try {
      await updateDoc(doc(db, 'books', params.id), {
        title: params.title.trim().slice(0, 200),
        authorId: author.id,
        authorName: author.name,
        genreId: genre.id,
        genreName: genre.name,
        genreSlug: genre.slug,
        genreRussianName: genre.russianName,
        publisher: (params.publisher.trim() || 'Folio & Press').slice(0, 120),
        publishedYear: Math.max(1800, Math.min(2100, Math.round(params.publishedYear || 2026))),
        price: Math.max(1, Math.round(params.price)),
        originalPrice:
          params.originalPrice && params.originalPrice > params.price
            ? Math.round(params.originalPrice)
            : null,
        stockQuantity: Math.max(0, Math.round(params.stockQuantity)),
        coverUrl: sanitizedUrl,
        description: (params.description.trim() || 'Издание каталога Folio & Spine.').slice(0, 3000),
      });
      invalidateCatalogCache();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const slug = toAsciiSlug(params.title);
    const path = `books/${slug}`;
    try {
      await setDoc(doc(db, 'books', slug), {
        title: params.title.trim().slice(0, 200),
        slug,
        authorId: author.id,
        authorName: author.name,
        authorBio: author.bio,
        authorCountry: author.country,
        genreId: genre.id,
        genreName: genre.name,
        genreSlug: genre.slug,
        genreRussianName: genre.russianName,
        description: (params.description.trim() || 'Коллекционное издание магазина Folio & Spine.').slice(0, 3000),
        publisher: (params.publisher.trim() || 'Folio & Press').slice(0, 120),
        publishedYear: Math.max(1800, Math.min(2100, Math.round(params.publishedYear || 2026))),
        isbn: '',
        pages: 320,
        price: Math.max(1, Math.round(params.price)),
        originalPrice:
          params.originalPrice && params.originalPrice > params.price
            ? Math.round(params.originalPrice)
            : null,
        coverUrl: sanitizedUrl,
        coverPalette: 'espresso',
        stockQuantity: Math.max(0, Math.round(params.stockQuantity)),
        ratingAvg: '5.00',
        reviewCount: 0,
        isPopular: false,
        isNewArrival: true,
        isBestseller: false,
        isFeatured: false,
        createdAt: serverTimestamp(),
      });
      invalidateCatalogCache();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function deleteBookFirestore(bookId: string) {
  const path = `books/${bookId}`;
  try {
    await deleteDoc(doc(db, 'books', bookId));
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateOrderStatusFirestore(order: Order, nextStatus: OrderStatus) {
  const orderRef = doc(db, 'orders', order.id);
  const path = `orders/${order.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(orderRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    if (nextStatus === 'Cancelled' && order.status !== 'Cancelled') {
      for (const item of order.items) {
        const bSnap = await getDoc(doc(db, 'books', item.bookId));
        if (bSnap.exists()) {
          const cur = Number(bSnap.data().stockQuantity ?? 0);
          batch.update(doc(db, 'books', item.bookId), {
            stockQuantity: cur + item.quantity,
          });
        }
      }
    }
    await batch.commit();
    invalidateCatalogCache();

    void apiFetch('/notifications/order-status', {
      method: 'POST',
      body: JSON.stringify({
        orderNumber: order.orderNumber,
        status: nextStatus,
        userTelegramChatId: order.userTelegramChatId || null,
      }),
    }).catch(() => null);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderFirestore(order: Order) {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    if (order.status === 'Pending') {
      for (const item of order.items) {
        const bSnap = await getDoc(doc(db, 'books', item.bookId));
        if (bSnap.exists()) {
          const cur = Number(bSnap.data().stockQuantity ?? 0);
          batch.update(doc(db, 'books', item.bookId), {
            stockQuantity: cur + item.quantity,
          });
        }
      }
    }
    for (const item of order.items) {
      batch.delete(doc(db, 'orders', order.id, 'items', item.id));
    }
    batch.delete(doc(db, 'orders', order.id));
    await batch.commit();
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserRoleFirestore(targetUid: string, targetEmail: string, nextRole: 'customer' | 'admin') {
  const path = `users/${targetUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUid), { role: nextRole });
    if (nextRole === 'admin') {
      batch.set(doc(db, 'admins', targetUid), {
        uid: targetUid,
        email: targetEmail.slice(0, 200),
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'admins', targetUid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createGenreFirestore(params: { name: string; russianName: string; description: string }) {
  const slug = toAsciiSlug(params.name);
  const id = `genre-${slug}`;
  const path = `genres/${id}`;
  try {
    await setDoc(doc(db, 'genres', id), {
      name: params.name.trim().slice(0, 80),
      slug,
      russianName: params.russianName.trim().slice(0, 120),
      description: (params.description.trim() || params.russianName.trim()).slice(0, 500),
      accentTone: '#785A3C',
      createdAt: serverTimestamp(),
    });
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGenreFirestore(genreId: string) {
  const path = `genres/${genreId}`;
  try {
    await deleteDoc(doc(db, 'genres', genreId));
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
