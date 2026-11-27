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

// Throws on failure so that errors are never cached
async function getPopularMovies(): Promise<Movie[]> {
  'use cache'
  cacheLife('days')

  const pages = await Promise.all(
    [1, 2].map(async (page) => {
      const res = await fetch(`https://api.themoviedb.org/3/movie/popular?language=en-US&page=${page}`, {
        // read here, not passed as an argument, to keep the token out of the cache key
        headers: { Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}` },
      })
      if (!res.ok) throw new Error(`TMDB request failed with status ${res.status}`)
      return ((await res.json()) as { results: TmdbMovie[] }).results
    }),
  )

  const unique = new Map(pages.flat().map((m) => [m.id, m]))
  return [...unique.values()]
    .filter((m) => m.poster_path)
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
