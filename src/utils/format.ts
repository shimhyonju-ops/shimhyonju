import type { OrderStatus } from '../types';

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('ru-RU').format(amount) + ' ₽';
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export const ORDER_STATUS_INFO: Record<
  OrderStatus,
  { label: string; toneClass: string }
> = {
  Pending: {
    label: 'Ожидает подтверждения',
    toneClass: 'text-[#8A6D3B] border-[#DFD2BA] bg-[#FBF7EE]',
  },
  Confirmed: {
    label: 'Подтверждён',
    toneClass: 'text-[#5A4636] border-[#D8CBB8] bg-[#F6F1E9]',
  },
  Processing: {
    label: 'Собирается на складе',
    toneClass: 'text-[#6B4423] border-[#D6C3B0] bg-[#F5EDE4]',
  },
  Shipped: {
    label: 'Передан в доставку',
    toneClass: 'text-[#3F5347] border-[#C4D3CA] bg-[#EFF4F1]',
  },
  Delivered: {
    label: 'Доставлен',
    toneClass: 'text-[#2D4A38] border-[#B8CEBF] bg-[#EAF2EC]',
  },
  Cancelled: {
    label: 'Отменён',
    toneClass: 'text-[#7F342D] border-[#E0C2BE] bg-[#FBF0EE]',
  },
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid_cod: 'Оплата при получении',
  awaiting_payment_gateway: 'Ожидает подключения онлайн-оплаты',
  paid: 'Оплачен',
};
