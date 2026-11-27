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
const titles = [
  'Midnight Rental', 'The Last Rewind', 'Neon Harbor', 'Paper Moons',
  'Static Summer', 'Iron Orchard', 'Cold Signal', 'The Quiet Heist',
  'Laser Cowboys', 'A Door in the Sea', 'Return Slot', 'Crimson Arcade',
  'Dust and Satellites', 'The Night Clerk', 'Velvet Thunder', 'Parallel Park',
  'Ghost Frequency', 'Sunday Matinee', 'Two Tickets North', 'The Glass Comet',
  'Overdue', 'Electric Pines', 'Secret of Aisle Nine', 'Final Fee',
]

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
