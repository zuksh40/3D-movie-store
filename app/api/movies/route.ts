import { cacheLife } from 'next/cache'
import { connection } from 'next/server'
import {
  MOVIES_PER_CATEGORY, SERIES_PER_CATEGORY, WINNERS_CAPACITY,
  type Movie, type MovieCatalog, type MovieCategory, type SeriesCategory,
} from '../../lib/movies'
import { findAwardedFilms } from '../../lib/oscars'
import { placeholderCatalog } from '../../lib/placeholders'
import { tmdbGet } from '../../lib/tmdb'

type TmdbTitle = {
  id: number
  // films have a title and release date, series a name and first air date
  title?: string
  name?: string
  release_date?: string
  first_air_date?: string
  overview?: string
  vote_average?: number
  vote_count?: number
  poster_path: string | null
}

// TMDB film genres: 12 adventure, 14 fantasy, 16 animation, 18 drama, 27 horror, 28 action, 35 comedy,
// 53 thriller, 80 crime, 878 sci-fi, 9648 mystery, 10749 romance, 10751 family.
// A film that fits several aisles goes to the first one here that takes it.
const MOVIE_SECTIONS: { category: MovieCategory; filter: string }[] = [
  { category: 'animation', filter: 'with_genres=16' },
  { category: 'horror', filter: 'with_genres=27&without_genres=16' },
  { category: 'family', filter: 'with_genres=10751&without_genres=16' },
  { category: 'scifi', filter: 'with_genres=878&without_genres=16,27' },
  { category: 'fantasy', filter: 'with_genres=14&without_genres=16,27,878' },
  { category: 'romance', filter: 'with_genres=10749&without_genres=16,28' },
  { category: 'mystery', filter: 'with_genres=9648&without_genres=16,27' },
  { category: 'crime', filter: 'with_genres=80&without_genres=16,27' },
  { category: 'adventure', filter: 'with_genres=12&without_genres=16,14,878' },
  { category: 'action', filter: 'with_genres=28&without_genres=16,878' },
  { category: 'comedy', filter: 'with_genres=35&without_genres=16,28,10749' },
  { category: 'thriller', filter: 'with_genres=53&without_genres=16,27,28' },
  { category: 'drama', filter: 'with_genres=18&without_genres=16' },
]
// well-known films rated up to R: unfiltered popularity lists include explicit titles
const MOVIE_FILTER =
  'language=en-US&include_adult=false&sort_by=popularity.desc&vote_count.gte=300&certification_country=US&certification.lte=R'

// TMDB series genres: 16 animation, 18 drama, 35 comedy, 80 crime, 99 documentary,
// 9648 mystery, 10759 action and adventure, 10765 sci-fi and fantasy
const SERIES_SECTIONS: { category: SeriesCategory; filter: string }[] = [
  // English only: the popular animation list otherwise includes adult titles
  { category: 'tv_animation', filter: 'with_genres=16&with_original_language=en&vote_count.gte=150' },
  { category: 'tv_documentary', filter: 'with_genres=99&vote_count.gte=30' },
  { category: 'tv_scifi', filter: 'with_genres=10765&without_genres=16&vote_count.gte=200' },
  { category: 'tv_mystery', filter: 'with_genres=9648&without_genres=16&vote_count.gte=100' },
  { category: 'tv_crime', filter: 'with_genres=80&without_genres=16&vote_count.gte=200' },
  { category: 'tv_action', filter: 'with_genres=10759&without_genres=16&vote_count.gte=150' },
  { category: 'tv_comedy', filter: 'with_genres=35&without_genres=16&vote_count.gte=200' },
  { category: 'tv_drama', filter: 'with_genres=18&without_genres=16&vote_count.gte=200' },
]
// news, reality, talk shows and children's programmes are left out
const SERIES_FILTER =
  'language=en-US&include_adult=false&sort_by=popularity.desc&vote_average.gte=6.5&without_keywords=190370'
const SERIES_SKIP = new Set([10762, 10763, 10764, 10766, 10767])

const PAGES_AT_ONCE = 4
// each page holds 20 titles
// the last aisles need to look far down the list, as earlier ones took the most popular films
const MAX_PAGES = 44

function toMovie(item: TmdbTitle, category: Movie['category'], series: boolean): Movie {
  return {
    id: series ? `tv-${item.id}` : String(item.id),
    category,
    title: item.title ?? item.name ?? '',
    year: (item.release_date ?? item.first_air_date)?.slice(0, 4) ?? '',
    overview: item.overview ?? '',
    rating: item.vote_count && item.vote_average !== undefined ? item.vote_average : null,
    posterUrl: `https://image.tmdb.org/t/p/w342${item.poster_path}`,
  }
}

// fills each section in turn; a title appears once, in the first section that takes it
async function fillSections(
  sections: { category: Movie['category']; filter: string }[],
  kind: 'movie' | 'tv', common: string, wanted: number, taken: Set<number>,
) {
  const seenPosters = new Set<string>()
  const movies: Movie[] = []

  for (const { category, filter } of sections) {
    let found = 0
    // a few pages at a time, to stay well within TMDB's rate limit
    for (let first = 1; first <= MAX_PAGES && found < wanted; first += PAGES_AT_ONCE) {
      const batch = await Promise.all(Array.from({ length: PAGES_AT_ONCE }, (_, i) =>
        tmdbGet<{ results: (TmdbTitle & { genre_ids?: number[] })[] }>(
          `/discover/${kind}?${common}&${filter}&page=${first + i}`)))

      for (const item of batch.flatMap((page) => page.results)) {
        if (found >= wanted) break
        if (!item.poster_path || taken.has(item.id) || seenPosters.has(item.poster_path)) continue
        if (kind === 'tv' && item.genre_ids?.some((genre) => SERIES_SKIP.has(genre))) continue
        taken.add(item.id)
        seenPosters.add(item.poster_path)
        found++
        movies.push(toMovie(item, category, kind === 'tv'))
      }
      // the list has run out
      if (batch.at(-1)!.results.length === 0) break
    }
  }
  return movies
}

// Both throw on failure, so that errors are never cached
async function getMovies(skip: number[]) {
  'use cache'
  cacheLife('days')
  return fillSections(MOVIE_SECTIONS, 'movie', MOVIE_FILTER, MOVIES_PER_CATEGORY, new Set(skip))
}

async function getSeries() {
  'use cache'
  cacheLife('days')
  return fillSections(SERIES_SECTIONS, 'tv', SERIES_FILTER, SERIES_PER_CATEGORY, new Set())
}

export async function GET() {
  // read the token when a request arrives, not at build time
  await connection()

  if (!process.env.TMDB_ACCESS_TOKEN) return Response.json(placeholderCatalog)

  try {
    const awarded = await findAwardedFilms()
    // newest first, and no more than one aisle holds
    const winners = awarded.slice(0, WINNERS_CAPACITY).map(({ film, match }) => {
      const movie = toMovie(match, 'oscar', false)
      return { ...movie, awards: film.awards }
    })
    // award winners live only in their own aisle
    const [films, series] = await Promise.all([getMovies(awarded.map(({ match }) => match.id)), getSeries()])
    const movies = [...winners, ...films, ...series]
    if (movies.length === 0) return Response.json(placeholderCatalog)
    return Response.json({ source: 'tmdb', movies } satisfies MovieCatalog)
  } catch (error) {
    console.error(error)
    return Response.json(placeholderCatalog)
  }
}
