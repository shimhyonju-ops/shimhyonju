import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  addFavoriteFirestore,
  addToCartFirestore,
  fetchCartFirestore,
  fetchWishlistFirestore,
  removeCartItemFirestore,
  removeFavoriteFirestore,
  updateCartQtyFirestore,
} from '../services/firestoreStore';
import type { Book, CartItem } from '../types';
import { useAuth } from './useAuth';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  cart: CartItem[];
  cartLoading: boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wishlistIds: Set<string>;
  wishlistBooks: Book[];
  toasts: ToastItem[];
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
  addToCart: (
    book: Pick<
      Book,
      'id' | 'title' | 'slug' | 'price' | 'originalPrice' | 'coverUrl' | 'coverPalette' | 'stockQuantity' | 'authorName' | 'genreName'
    >,
    quantity?: number
  ) => Promise<void>;
  updateCartQuantity: (bookId: string, quantity: number) => Promise<void>;
  removeFromCart: (bookId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  toggleWishlist: (book: Book) => Promise<void>;
  refreshWishlist: () => Promise<void>;
  totalItemsCount: number;
  subtotalAmount: number;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { firebaseUser } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistBooks, setWishlistBooks] = useState<Book[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const isVerifiedUser = Boolean(firebaseUser && firebaseUser.emailVerified);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const refreshCart = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    setCartLoading(true);
    try {
      const items = await fetchCartFirestore(firebaseUser.uid);
      setCart(items);
    } catch (error) {
      console.error('Cart load error:', error);
    } finally {
      setCartLoading(false);
    }
  }, [firebaseUser]);

  const refreshWishlist = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setWishlistBooks([]);
      return;
    }
    try {
      const items = await fetchWishlistFirestore(firebaseUser.uid);
      setWishlistBooks(items);
    } catch (error) {
      console.error('Wishlist load error:', error);
    }
  }, [firebaseUser]);

  // Sync in-memory guest cart to Firestore upon verified sign-in
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setWishlistBooks([]);
      return;
    }

    const syncGuestCartAndLoad = async () => {
      if (cart.length > 0) {
        const guestItems = [...cart];
        for (const item of guestItems) {
          await addToCartFirestore(
            firebaseUser.uid,
            {
              id: item.bookId,
              title: item.title,
              slug: item.slug,
              price: item.price,
              originalPrice: item.originalPrice,
              coverUrl: item.coverUrl,
              coverPalette: item.coverPalette,
              stockQuantity: item.stockQuantity,
              authorName: item.authorName,
              genreName: item.genreName,
            },
            item.quantity
          ).catch(() => null);
        }
      }
      await Promise.all([refreshCart(), refreshWishlist()]);
    };

    void syncGuestCartAndLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, firebaseUser?.emailVerified]);

  const addToCart = async (
    book: Pick<
      Book,
      'id' | 'title' | 'slug' | 'price' | 'originalPrice' | 'coverUrl' | 'coverPalette' | 'stockQuantity' | 'authorName' | 'genreName'
    >,
    quantity = 1
  ) => {
    if (book.stockQuantity <= 0) {
      showToast('Книга временно отсутствует на складе.', 'error');
      return;
    }

    const addLocally = () => {
      setCart((prev) => {
        const existing = prev.find((i) => i.bookId === book.id);
        if (existing) {
          const nextQty = Math.min(book.stockQuantity, existing.quantity + quantity);
          return prev.map((i) => (i.bookId === book.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            bookId: book.id,
            title: book.title,
            slug: book.slug,
            price: book.price,
            originalPrice: book.originalPrice,
            coverUrl: book.coverUrl,
            coverPalette: book.coverPalette,
            stockQuantity: book.stockQuantity,
            authorName: book.authorName,
            genreName: book.genreName,
            quantity: Math.min(book.stockQuantity, quantity),
          },
        ];
      });
      showToast(`«${book.title}» добавлена в корзину`);
      setCartOpen(true);
    };

    if (isVerifiedUser && firebaseUser) {
      try {
        await addToCartFirestore(firebaseUser.uid, book, quantity);
        await refreshCart();
        showToast(`«${book.title}» добавлена в корзину`);
        setCartOpen(true);
      } catch {
        addLocally();
      }
    } else {
      addLocally();
    }
  };

  const updateCartQuantity = async (bookId: string, quantity: number) => {
    const updateLocally = () => {
      setCart((prev) =>
        quantity <= 0
          ? prev.filter((i) => i.bookId !== bookId)
          : prev.map((i) =>
              i.bookId === bookId ? { ...i, quantity: Math.min(i.stockQuantity, quantity) } : i
            )
      );
    };

    if (isVerifiedUser && firebaseUser) {
      try {
        const target = cart.find((i) => i.bookId === bookId);
        await updateCartQtyFirestore(firebaseUser.uid, bookId, quantity, target?.stockQuantity || 50);
        await refreshCart();
      } catch {
        updateLocally();
      }
    } else {
      updateLocally();
    }
  };

  const removeFromCart = async (bookId: string) => {
    if (isVerifiedUser && firebaseUser) {
      try {
        await removeCartItemFirestore(firebaseUser.uid, bookId);
        await refreshCart();
        showToast('Книга удалена из корзины', 'info');
      } catch {
        setCart((prev) => prev.filter((i) => i.bookId !== bookId));
        showToast('Книга удалена из корзины', 'info');
      }
    } else {
      setCart((prev) => prev.filter((i) => i.bookId !== bookId));
      showToast('Книга удалена из корзины', 'info');
    }
  };

  const wishlistIds = useMemo(() => new Set(wishlistBooks.map((b) => b.id)), [wishlistBooks]);

  const toggleWishlist = async (book: Book) => {
    if (!firebaseUser) {
      showToast('Войдите в аккаунт, чтобы сохранять книги в избранное', 'info');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('Подтвердите email или войдите через Google, чтобы сохранять избранное', 'info');
      return;
    }

    const exists = wishlistIds.has(book.id);
    try {
      if (exists) {
        await removeFavoriteFirestore(firebaseUser.uid, book.id);
      } else {
        await addFavoriteFirestore(firebaseUser.uid, book.id);
      }
      await refreshWishlist();
      showToast(
        exists ? `«${book.title}» удалена из избранного` : `«${book.title}» сохранена в избранное`,
        exists ? 'info' : 'success'
      );
    } catch {
      setWishlistBooks((prev) =>
        exists ? prev.filter((b) => b.id !== book.id) : [...prev, book]
      );
      showToast(
        exists ? `«${book.title}» удалена из избранного` : `«${book.title}» сохранена в избранное`,
        exists ? 'info' : 'success'
      );
    }
  };

  const totalItemsCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const subtotalAmount = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartLoading,
        cartOpen,
        setCartOpen,
        wishlistIds,
        wishlistBooks,
        toasts,
        showToast,
        dismissToast,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        refreshCart,
        toggleWishlist,
        refreshWishlist,
        totalItemsCount,
        subtotalAmount,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
