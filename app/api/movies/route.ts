import { cacheLife } from 'next/cache'
import { connection } from 'next/server'
import { MOVIES_PER_CATEGORY, placeholderCatalog, type Category, type Movie, type MovieCatalog } from '../../lib/movies'
import { tmdbGet } from '../../lib/tmdb'

type TmdbMovie = {
  id: number
  title: string
  release_date?: string
  overview?: string
  vote_average?: number
  vote_count?: number
  poster_path: string | null
}

// TMDB genre ids: 16 animation, 27 horror, 28 action, 35 comedy, 53 thriller, 878 sci-fi, 10749 romance.
// A film that fits several sections goes to the first one here that takes it.
const SECTIONS: { category: Category; filter: string }[] = [
  { category: 'animation', filter: 'with_genres=16' },
  { category: 'horror', filter: 'with_genres=27&without_genres=16' },
  { category: 'scifi', filter: 'with_genres=878&without_genres=16,27' },
  { category: 'romance', filter: 'with_genres=10749&without_genres=16,28' },
  { category: 'action', filter: 'with_genres=28&without_genres=16,27,878' },
  { category: 'comedy', filter: 'with_genres=35&without_genres=16,27,28,878,10749' },
  { category: 'thriller', filter: 'with_genres=53&without_genres=16,27,28,878' },
]
// well-known films rated up to R: unfiltered popularity lists include explicit titles
const COMMON_FILTER =
  'language=en-US&include_adult=false&sort_by=popularity.desc&vote_count.gte=300&certification_country=US&certification.lte=R'
const PAGES_AT_ONCE = 4
// each page holds 20 movies
const MAX_PAGES = 12

// Throws on failure so that errors are never cached
async function getStoreMovies(): Promise<Movie[]> {
  'use cache'
  cacheLife('days')

  const seenIds = new Set<number>()
  const seenPosters = new Set<string>()
  const movies: Movie[] = []

  for (const { category, filter } of SECTIONS) {
    let found = 0
    // a few pages at a time, to stay well within TMDB's rate limit
    for (let first = 1; first <= MAX_PAGES && found < MOVIES_PER_CATEGORY; first += PAGES_AT_ONCE) {
      const batch = await Promise.all(Array.from({ length: PAGES_AT_ONCE }, (_, i) =>
        tmdbGet<{ results: TmdbMovie[] }>(`/discover/movie?${COMMON_FILTER}&${filter}&page=${first + i}`)))

      for (const m of batch.flatMap((page) => page.results)) {
        if (found >= MOVIES_PER_CATEGORY) break
        // every movie appears once in the whole store
        if (!m.poster_path || seenIds.has(m.id) || seenPosters.has(m.poster_path)) continue
        seenIds.add(m.id)
        seenPosters.add(m.poster_path)
        found++
        movies.push({
          id: String(m.id),
          category,
          title: m.title,
          year: m.release_date?.slice(0, 4) ?? '',
          overview: m.overview ?? '',
          rating: m.vote_count && m.vote_average !== undefined ? m.vote_average : null,
          posterUrl: `https://image.tmdb.org/t/p/w342${m.poster_path}`,
        })
      }
    }
  }

  return movies
}

export async function GET() {
  // read the token when a request arrives, not at build time
  await connection()

  if (!process.env.TMDB_ACCESS_TOKEN) return Response.json(placeholderCatalog)

  try {
    const movies = await getStoreMovies()
    if (movies.length === 0) return Response.json(placeholderCatalog)
    return Response.json({ source: 'tmdb', movies } satisfies MovieCatalog)
  } catch (error) {
    console.error(error)
    return Response.json(placeholderCatalog)
  }
}
