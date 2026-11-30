import { cacheLife } from 'next/cache'
import { connection } from 'next/server'
import { latestBestPicture } from '../../lib/awards'
import type { Winner } from '../../lib/movies'
import { findAwardedFilms } from '../../lib/oscars'
import { tmdbGet } from '../../lib/tmdb'

type TmdbFilm = {
  tagline?: string
  backdrop_path: string | null
  images?: { backdrops?: { file_path: string }[] }
  credits?: { cast?: { name: string; character: string; profile_path: string | null }[] }
}

const SCENE_COUNT = 7
const image = (size: string, path: string) => `https://image.tmdb.org/t/p/${size}${path}`

// what is known without TMDB
const basics: Winner = {
  title: latestBestPicture.title,
  tagline: '',
  year: String(latestBestPicture.releaseYear),
  awards: latestBestPicture.awards,
  posterUrl: null,
  scenes: [],
  lead: null,
}

async function getWinner(id: number, posterPath: string | null): Promise<Winner> {
  'use cache'
  cacheLife('days')

  const data = await tmdbGet<TmdbFilm>(
    `/movie/${id}?language=en-US&append_to_response=credits,images&include_image_language=null`)
  const paths = [data.backdrop_path, ...(data.images?.backdrops ?? []).map((b) => b.file_path)]
  const scenes = [...new Set(paths.filter((p): p is string => p !== null))].slice(0, SCENE_COUNT)
  const lead = data.credits?.cast?.[0]

  return {
    ...basics,
    tagline: data.tagline ?? '',
    posterUrl: posterPath ? image('w500', posterPath) : null,
    scenes: scenes.map((p) => image('w1280', p)),
    lead: lead
      ? { name: lead.name, character: lead.character, photoUrl: lead.profile_path ? image('h632', lead.profile_path) : null }
      : null,
  }
}

export async function GET() {
  await connection()
  if (!process.env.TMDB_ACCESS_TOKEN) return Response.json(basics)

  try {
    const found = (await findAwardedFilms()).find(({ film }) => film.title === latestBestPicture.title)
    if (!found) return Response.json(basics)
    return Response.json(await getWinner(found.match.id, found.match.poster_path))
  } catch (error) {
    console.error(error)
    return Response.json(basics)
  }
}
