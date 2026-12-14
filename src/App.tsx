import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './hooks/useAuth';
import { StoreProvider } from './hooks/useStore';
import { MainLayout } from './layouts/MainLayout';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { BookDetailsPage } from './pages/BookDetailsPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { GenresPage } from './pages/GenresPage';
import { HomePage } from './pages/HomePage';
import { WishlistPage } from './pages/WishlistPage';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">404</p>
      <h1 className="font-display text-4xl font-semibold text-[#231B15]">Страница не найдена</h1>
      <p className="text-sm text-[#5A4B3E]">
        Возможно, ссылка устарела или издание было перенесено в другой раздел.
      </p>
      <Link
        to="/"
        className="inline-block bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
      >
        На главную
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <StoreProvider>
            <MainLayout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/books/:slug" element={<BookDetailsPage />} />
                <Route path="/genres" element={<GenresPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </MainLayout>
          </StoreProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
