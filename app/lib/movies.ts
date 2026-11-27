export type Movie = {
  id: string
  title: string
  year: string
  overview: string
  // out of 10, null when there is no score
  rating: number | null
  // null means the store draws its own cover
  posterUrl: string | null
}

export type MovieCatalog = {
  source: 'placeholder' | 'tmdb'
  movies: Movie[]
}

// Made-up titles, used when there is no TMDB token or TMDB can't be reached
const adjectives = [
  'Midnight', 'Neon', 'Paper', 'Static', 'Iron', 'Cold',
  'Quiet', 'Laser', 'Crimson', 'Velvet', 'Ghost', 'Electric',
]
const nouns = [
  'Rental', 'Harbor', 'Moons', 'Summer', 'Orchard',
  'Signal', 'Heist', 'Cowboys', 'Arcade', 'Comet',
]
// every pairing once, so no title repeats
const titles = nouns.flatMap((noun) => adjectives.map((adjective) => `${adjective} ${noun}`))

export const placeholderCatalog: MovieCatalog = {
  source: 'placeholder',
  movies: titles.map((title, i) => ({
    id: `placeholder-${i}`,
    title,
    year: String(1984 + ((i * 7) % 19)),
    overview: 'A made-up title that fills the shelf until you add a TMDB token.',
    rating: null,
    posterUrl: null,
  })),
}
