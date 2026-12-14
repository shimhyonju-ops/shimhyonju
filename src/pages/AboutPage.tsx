import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useState } from 'react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useStore } from '../hooks/useStore';
import { submitContactMessage } from '../services/firestoreStore';

export function AboutPage() {
  useDocumentTitle('О магазине и контакты', 'История книжного магазина Folio & Spine, адрес салона и форма обратной связи.');
  const { showToast } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, subject, message });
      showToast('Спасибо за обращение! Мы ответим вам на указанный email в ближайшее время.');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка отправки сообщения', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-8">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
          Книжный салон
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#231B15]">
          О магазине Folio &amp; Spine
        </h1>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="aspect-[4/3] overflow-hidden border border-[#E2D9CB]">
            <img
              src="/src/assets/images/about_reading_salon_1796621481995.jpg"
              alt="Читальный зал Folio & Spine"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <p className="text-base leading-relaxed text-[#4A3B31]">
            Folio &amp; Spine — независимый книжный магазин и читальный салон, основанный для тех, кто ценит не только содержание, но и материальную культуру книги: качественную бумагу, выверенную типографику и долговечный переплёт.
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[#E6DFD3] bg-[#F5F0E7] p-6 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-[#785A3C] mt-1 shrink-0" />
              <div>
                <dt className="font-medium text-[#231B15]">Адрес салона</dt>
                <dd className="text-[#5A4B3E]">Москва, Столешников пер., д. 11</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-[#785A3C] mt-1 shrink-0" />
              <div>
                <dt className="font-medium text-[#231B15]">Часы работы</dt>
                <dd className="text-[#5A4B3E]">Ежедневно, 10:00 — 22:00</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 text-[#785A3C] mt-1 shrink-0" />
              <div>
                <dt className="font-medium text-[#231B15]">Телефон</dt>
                <dd className="text-[#5A4B3E] tabular-nums">+7 (495) 842-19-30</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 text-[#785A3C] mt-1 shrink-0" />
              <div>
                <dt className="font-medium text-[#231B15]">Почта</dt>
                <dd className="text-[#5A4B3E]">salon@folioandspine.ru</dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-6 border border-[#E6DFD3] bg-white p-6 sm:p-8">
          <h2 className="font-display text-3xl font-semibold text-[#231B15]">
            Обратная связь
          </h2>
          <p className="mt-2 text-sm text-[#6B5B4D]">
            Задайте вопрос о наличии редких изданий, оптовых заказах или статусе доставки.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Ваше имя *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Email для ответа *
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Тема обращения
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Подбор книги или корпоративный заказ"
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-[#5A4B3E] mb-1">
                Сообщение *
              </label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full border border-[#D8CEBE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231B15] focus:border-[#785A3C] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 bg-[#231B15] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525] disabled:opacity-50 transition-colors"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Отправка...' : 'Отправить сообщение'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
