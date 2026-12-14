import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import {
  AUTHOR_SEED,
  BOOK_SEED,
  GENRE_SEED,
  getFallbackCatalogData,
  PROMO_SEED,
} from '../shared/catalogSeedData';

export { AUTHOR_SEED, BOOK_SEED, GENRE_SEED, getFallbackCatalogData, PROMO_SEED };

export async function isCatalogSeeded(): Promise<boolean> {
  const path = 'meta/seed_status';
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed_status'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedFirestoreCatalog(force = false): Promise<number> {
  try {
    if (!force) {
      const already = await isCatalogSeeded();
      if (already) return 0;
    }

    const genreByName = new Map(GENRE_SEED.map((g) => [g.name, g]));
    const authorByName = new Map(AUTHOR_SEED.map((a) => [a.name, a]));

    const refBatch = writeBatch(db);

    for (const g of GENRE_SEED) {
      refBatch.set(doc(db, 'genres', g.id), {
        name: g.name,
        slug: g.slug,
        russianName: g.russianName,
        description: g.description,
        accentTone: g.accentTone,
        createdAt: serverTimestamp(),
      });
    }

    for (const a of AUTHOR_SEED) {
      refBatch.set(doc(db, 'authors', a.id), {
        name: a.name,
        bio: a.bio,
        country: a.country,
        createdAt: serverTimestamp(),
      });
    }

    for (const p of PROMO_SEED) {
      refBatch.set(doc(db, 'promotions', p.id), {
        title: p.title,
        description: p.description,
        code: p.code,
        discountPercent: p.discountPercent,
        active: p.active,
        validUntil: p.validUntil,
        createdAt: serverTimestamp(),
      });
    }

    await refBatch.commit();

    const booksBatch = writeBatch(db);

    for (const b of BOOK_SEED) {
      const genre = genreByName.get(b.genreName);
      const author = authorByName.get(b.authorName);
      if (!genre || !author) continue;

      booksBatch.set(doc(db, 'books', b.slug), {
        title: b.title,
        slug: b.slug,
        authorId: author.id,
        authorName: author.name,
        authorBio: author.bio,
        authorCountry: author.country,
        genreId: genre.id,
        genreName: genre.name,
        genreSlug: genre.slug,
        genreRussianName: genre.russianName,
        description: b.description,
        publisher: b.publisher,
        publishedYear: b.publishedYear,
        isbn: b.isbn,
        pages: b.pages,
        price: b.price,
        originalPrice: b.originalPrice ?? null,
        coverUrl: b.coverUrl,
        coverPalette: b.coverPalette,
        stockQuantity: b.stockQuantity,
        ratingAvg: b.ratingAvg,
        reviewCount: b.reviewCount,
        isPopular: b.isPopular,
        isNewArrival: b.isNewArrival,
        isBestseller: b.isBestseller,
        isFeatured: b.isFeatured,
        createdAt: serverTimestamp(),
      });
    }

    booksBatch.set(doc(db, 'meta', 'seed_status'), {
      seeded: true,
      version: 1,
      createdAt: serverTimestamp(),
    });

    await booksBatch.commit();
    return BOOK_SEED.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'books');
  }
}
