export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface Genre {
  id: string;
  name: string;
  slug: string;
  russianName: string;
  description: string;
  accentTone: string;
  bookCount?: number;
}

export interface Author {
  id: string;
  name: string;
  bio: string;
  country: string;
  bookCount?: number;
}

export interface Book {
  id: string;
  title: string;
  slug: string;
  description: string;
  publisher: string;
  publishedYear: number;
  isbn: string;
  pages: number;
  price: number;
  originalPrice: number | null;
  coverUrl: string;
  coverPalette: string;
  stockQuantity: number;
  ratingAvg: string;
  reviewCount: number;
  isPopular: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  authorId: string;
  authorName: string;
  authorBio?: string;
  authorCountry?: string;
  genreId: string;
  genreName: string;
  genreSlug: string;
  genreRussianName: string;
  createdAt?: string;
}

export interface Review {
  id: string;
  bookId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Promotion {
  id: string;
  title: string;
  description: string;
  code: string;
  discountPercent: number;
  active: boolean;
  validUntil: string;
}

export interface CartItem {
  bookId: string;
  title: string;
  slug: string;
  price: number;
  originalPrice: number | null;
  coverUrl: string;
  coverPalette: string;
  stockQuantity: number;
  authorName: string;
  genreName: string;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  bookId: string;
  bookTitle: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail?: string;
  userTelegramChatId?: string | null;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  promoCode: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  address: string;
  role: 'customer' | 'admin';
  telegramChatId?: string | null;
  telegramLinked: boolean;
  telegramLinkCode: string | null;
  createdAt: string;
}

export interface AdminStats {
  totalBooks: number;
  totalUsers: number;
  totalOrders: number;
  totalRevenue: number;
  statusCounts: Array<{ status: string; count: number }>;
  genreBreakdown: Array<{ genreName: string; bookCount: number; stockTotal: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }>;
  telegramConfigured: boolean;
}
