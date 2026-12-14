import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { fetchGenres } from '../services/firestoreStore';
import type { Genre } from '../types';

export function GenresPage() {
  useDocumentTitle('Жанры книг', 'Все 13 литературных категорий и жанров книжного магазина Folio & Spine.');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadGenres = async () => {
      try {
        const items = await fetchGenres();
        setGenres(items);
      } catch (error) {
        console.error('Genres load failed:', error);
      } finally {
        setLoading(false);
      }
    };
    void loadGenres();
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD3] pb-8">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#785A3C]">
          Рубрикатор
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#231B15]">
          Жанры и направления
        </h1>
        <p className="mt-3 text-base text-[#5A4B3E] max-w-2xl">
          Откройте любой раздел каталога, чтобы познакомиться с тщательно отобранными книгами.
        </p>
      </div>

      {loading ? (
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-44 border border-[#E6DFD3] bg-[#F3EFE8] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {genres.map((genre, idx) => (
            <Link
              key={genre.id}
              to={`/catalog?genre=${genre.slug}`}
              className="group flex flex-col justify-between border border-[#E6DFD3] bg-[#FAF8F5] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8C6239]"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#766658]">
                  <span className="tabular-nums font-medium">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="tabular-nums">
                    Изданий: {genre.bookCount ?? 0}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-2xl font-semibold text-[#231B15] group-hover:text-[#785A3C] transition-colors">
                  {genre.name}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#785A3C]">{genre.russianName}</p>
                <p className="mt-3 text-sm leading-relaxed text-[#5A4B3E]">
                  {genre.description}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#ECE5D9] flex items-center justify-between text-xs font-medium text-[#231B15]">
                <span>Открыть подборку</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
