// Server only: finds the films of the awards list on TMDB
import { cacheLife } from 'next/cache'
import { awardedFilms, type AwardedFilm } from './awards'
import { tmdbGet } from './tmdb'

export type FoundFilm = {
  id: number
  title: string
  release_date?: string
  overview?: string
  vote_average?: number
  vote_count?: number
  poster_path: string | null
  backdrop_path: string | null
}

const plain = (title: string) => title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')

// TMDB's search returns remakes and namesakes too, so the release year decides
async function findFilm(film: AwardedFilm): Promise<FoundFilm | null> {
  const { results } = await tmdbGet<{ results: FoundFilm[] }>(
    `/search/movie?language=en-US&include_adult=false&query=${encodeURIComponent(film.title)}`)
  const sameYear = results.filter((r) =>
    r.poster_path && Math.abs(Number(r.release_date?.slice(0, 4)) - film.releaseYear) <= 1)
  const sameTitle = sameYear.filter((r) => plain(r.title) === plain(film.title))
  const candidates = sameTitle.length ? sameTitle : sameYear
  return candidates.sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))[0] ?? null
}

const AT_ONCE = 8

// Throws if TMDB fails, so that a partial list is never cached
export async function findAwardedFilms() {
  'use cache'
  cacheLife('days')

  const found: { film: AwardedFilm; match: FoundFilm }[] = []
  for (let i = 0; i < awardedFilms.length; i += AT_ONCE) {
    const batch = awardedFilms.slice(i, i + AT_ONCE)
    const matches = await Promise.all(batch.map(findFilm))
    batch.forEach((film, j) => {
      const match = matches[j]
      if (match) found.push({ film, match })
      else console.warn(`Not found on TMDB: ${film.title} (${film.releaseYear})`)
    })
  }
  return found
}
