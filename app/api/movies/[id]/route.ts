import { cacheLife } from 'next/cache'
import { connection } from 'next/server'
import { emptyDetails, type MovieDetails } from '../../../lib/movies'
import { tmdbGet } from '../../../lib/tmdb'

type TmdbDetails = {
  tagline?: string
  runtime?: number
  number_of_seasons?: number
  created_by?: { name: string }[]
  backdrop_path: string | null
  genres?: { name: string }[]
  credits?: { cast?: { name: string }[]; crew?: { name: string; job: string }[] }
  images?: { backdrops?: { file_path: string }[] }
}

const PHOTO_COUNT = 3

async function getDetails(kind: 'movie' | 'tv', number: string): Promise<MovieDetails> {
  'use cache'
  cacheLife('days')

  const data = await tmdbGet<TmdbDetails>(
    `/${kind}/${number}?language=en-US&append_to_response=credits,images&include_image_language=null`)

  // the main backdrop is skipped when there are enough others, as it often repeats the poster art
  const stills = (data.images?.backdrops ?? []).map((b) => b.file_path).filter((p) => p !== data.backdrop_path)
  const paths = [...stills, ...(data.backdrop_path ? [data.backdrop_path] : [])].slice(0, PHOTO_COUNT)

  return {
    tagline: data.tagline ?? '',
    runtime: data.runtime || null,
    seasons: data.number_of_seasons || null,
    genres: (data.genres ?? []).map((g) => g.name),
    directors: kind === 'tv'
      ? (data.created_by ?? []).map((c) => c.name)
      : (data.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name),
    cast: (data.credits?.cast ?? []).slice(0, 4).map((c) => c.name),
    photos: paths.map((p) => `https://image.tmdb.org/t/p/w500${p}`),
  }
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await context.params

  // only plain numbers reach the TMDB address
  const match = /^(tv-)?(\d{1,10})$/.exec(id)
  if (!match || !process.env.TMDB_ACCESS_TOKEN) return Response.json(emptyDetails)

  try {
    return Response.json(await getDetails(match[1] ? 'tv' : 'movie', match[2]))
  } catch (error) {
    console.error(error)
    return Response.json(emptyDetails)
  }
}
