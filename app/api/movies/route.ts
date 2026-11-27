import { cacheLife } from 'next/cache'
import { connection } from 'next/server'
import { placeholderCatalog, type Movie, type MovieCatalog } from '../../lib/movies'

type TmdbMovie = {
  id: number
  title: string
  release_date?: string
  overview?: string
  vote_average?: number
  vote_count?: number
  poster_path: string | null
}

// each page holds 20 movies; more pages means a longer aisle
const PAGE_COUNT = 20
const PAGES_AT_ONCE = 5

// Throws on failure so that errors are never cached
async function getPopularMovies(): Promise<Movie[]> {
  'use cache'
  cacheLife('days')

  const fetchPage = async (page: number) => {
    const res = await fetch(`https://api.themoviedb.org/3/movie/popular?language=en-US&page=${page}`, {
      // read here, not passed as an argument, to keep the token out of the cache key
      headers: { Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}` },
    })
    if (!res.ok) throw new Error(`TMDB request failed with status ${res.status}`)
    return ((await res.json()) as { results: TmdbMovie[] }).results
  }

  // a few pages at a time, to stay well within TMDB's rate limit
  const results: TmdbMovie[] = []
  for (let first = 1; first <= PAGE_COUNT; first += PAGES_AT_ONCE) {
    const count = Math.min(PAGES_AT_ONCE, PAGE_COUNT - first + 1)
    const pages = await Promise.all(Array.from({ length: count }, (_, i) => fetchPage(first + i)))
    results.push(...pages.flat())
  }

  // the popularity list can shift between pages, so drop repeats by id and by poster
  const byId = new Map(results.filter((m) => m.poster_path).map((m) => [m.id, m]))
  const unique = new Map([...byId.values()].map((m) => [m.poster_path, m]))
  return [...unique.values()]
    .map((m) => ({
      id: String(m.id),
      title: m.title,
      year: m.release_date?.slice(0, 4) ?? '',
      overview: m.overview ?? '',
      rating: m.vote_count && m.vote_average !== undefined ? m.vote_average : null,
      posterUrl: `https://image.tmdb.org/t/p/w342${m.poster_path}`,
    }))
}

export async function GET() {
  // read the token when a request arrives, not at build time
  await connection()

  if (!process.env.TMDB_ACCESS_TOKEN) return Response.json(placeholderCatalog)

  try {
    const movies = await getPopularMovies()
    if (movies.length === 0) return Response.json(placeholderCatalog)
    return Response.json({ source: 'tmdb', movies } satisfies MovieCatalog)
  } catch (error) {
    console.error(error)
    return Response.json(placeholderCatalog)
  }
}
