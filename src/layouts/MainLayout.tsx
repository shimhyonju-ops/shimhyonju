import { Menu, ShoppingBag, User, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { ToastContainer } from '../components/ToastContainer';
import { useAuth } from '../hooks/useAuth';
import { useStore } from '../hooks/useStore';

export function MainLayout({ children }: { children: ReactNode }) {
  const { profile, firebaseUser } = useAuth();
  const { totalItemsCount, setCartOpen } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { to: '/catalog', label: 'Каталог' },
    { to: '/genres', label: 'Жанры' },
    { to: '/wishlist', label: 'Избранное' },
    { to: '/about', label: 'О магазине' },
    ...(profile?.role === 'admin' ? [{ to: '/admin', label: 'Админ' }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#231B15]">
      <header className="sticky top-0 z-40 border-b border-[#E6DFD3] bg-[#FAF8F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#231B15] whitespace-nowrap shrink-0"
          >
            Folio &amp; Spine
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A4B3E]">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 transition-colors border-b ${
                    isActive
                      ? 'text-[#231B15] border-[#C69C4D]'
                      : 'border-transparent hover:text-[#231B15] hover:border-[#D4C5AF]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Account + Primary Bag Action */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to={firebaseUser ? '/account' : '/auth'}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#5A4B3E] hover:text-[#231B15] transition-colors whitespace-nowrap shrink-0"
            >
              <User className="h-4 w-4" />
              <span>{firebaseUser ? profile?.displayName?.split(' ')[0] || 'Кабинет' : 'Войти'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 bg-[#231B15] px-4 py-2 text-xs sm:text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">Корзина ({totalItemsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Меню навигации"
              className="md:hidden p-2 text-[#231B15] border border-[#E2D9CB]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E6DFD3] bg-[#FAF8F5] px-4 py-4 space-y-3">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-medium text-[#231B15] border-b border-[#EFE9DF]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={firebaseUser ? '/account' : '/auth'}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-medium text-[#785A3C]"
            >
              {firebaseUser ? 'Личный кабинет' : 'Войти или зарегистрироваться'}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#E2D9CB] bg-[#F2ECE2] text-[#3A2E25]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
            <div className="md:col-span-1">
              <Link to="/" className="font-display text-2xl font-semibold text-[#231B15]">
                Folio &amp; Spine
              </Link>
              <p className="mt-3 text-sm leading-relaxed text-[#615245]">
                Независимый книжный магазин редких, коллекционных и современных изданий с быстрой доставкой и заботой о переплёте.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#785A3C]">
                Разделы
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link to="/catalog" className="hover:text-[#785A3C] transition-colors">
                    Полный каталог
                  </Link>
                </li>
                <li>
                  <Link to="/genres" className="hover:text-[#785A3C] transition-colors">
                    Все жанры
                  </Link>
                </li>
                <li>
                  <Link to="/wishlist" className="hover:text-[#785A3C] transition-colors">
                    Избранное
                  </Link>
                </li>
                <li>
                  <Link to="/cart" className="hover:text-[#785A3C] transition-colors">
                    Корзина и доставка
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#785A3C]">
                Покупателям
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link to="/account" className="hover:text-[#785A3C] transition-colors">
                    Личный кабинет и заказы
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-[#785A3C] transition-colors">
                    О магазине и контакты
                  </Link>
                </li>
                <li>
                  <Link to="/catalog?filter=sale" className="hover:text-[#785A3C] transition-colors">
                    Специальные предложения
                  </Link>
                </li>
                <li>
                  <Link to="/catalog?filter=new" className="hover:text-[#785A3C] transition-colors">
                    Новинки литературы
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#785A3C]">
                Контакты
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#5A4B3E]">
                <li>Москва, Столешников пер., д. 11</li>
                <li>+7 (495) 842-19-30</li>
                <li>salon@folioandspine.ru</li>
                <li className="pt-1 flex items-center gap-4 text-[#231B15]">
                  <a
                    href="https://t.me"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:text-[#785A3C]"
                  >
                    Telegram
                  </a>
                  <a
                    href="https://vk.com"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:text-[#785A3C]"
                  >
                    VK
                  </a>
                  <Link to="/about" className="underline underline-offset-4 hover:text-[#785A3C]">
                    Написать нам
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#DFD5C5] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5B4D]">
            <p>© {new Date().getFullYear()} Folio &amp; Spine. Все права защищены.</p>
            <p>Ежедневно с 10:00 до 22:00 · Доставка по всей России</p>
          </div>
        </div>
      </footer>

      <CartDrawer />
      <ToastContainer />
    </div>
  );
}
