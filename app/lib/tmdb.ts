// Server only: calls TMDB with the token from .env.local

export async function tmdbGet<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.themoviedb.org/3${path}`, {
    // read here, not passed as an argument, to keep the token out of any cache key
    headers: { Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}` },
  })
  if (!res.ok) throw new Error(`TMDB request failed with status ${res.status}`)
  return (await res.json()) as T
}
