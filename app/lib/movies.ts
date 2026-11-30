export type MovieCategory =
  | 'action' | 'comedy' | 'thriller' | 'romance' | 'horror' | 'animation' | 'scifi'
  | 'drama' | 'crime' | 'fantasy' | 'adventure' | 'mystery' | 'family'

export type SeriesCategory =
  | 'tv_drama' | 'tv_comedy' | 'tv_crime' | 'tv_scifi'
  | 'tv_animation' | 'tv_action' | 'tv_documentary' | 'tv_mystery'

// 'oscar' is the aisle of Academy Award winners
export type Category = MovieCategory | SeriesCategory | 'oscar'

// how many titles each aisle of movies, and each aisle of series, holds
export const MOVIES_PER_CATEGORY = 120
export const SERIES_PER_CATEGORY = 60
// the winners' aisle has a fourth row, so it holds more
export const WINNERS_CAPACITY = 160

export type Award = {
  // for example "Best Actor"
  label: string
  // who received it; for songs, the song and its writers
  winner: string
  // the year of the ceremony
  year: number
}

export type Movie = {
  // TMDB's number; series start with "tv-"
  id: string
  category: Category
  title: string
  year: string
  overview: string
  // out of 10, null when there is no score
  rating: number | null
  // null means the store draws its own cover
  posterUrl: string | null
  // Academy Awards won, only for the titles in the winners' aisle
  awards?: Award[]
}

export const isSeries = (movie: Movie) => movie.id.startsWith('tv-') || movie.category.startsWith('tv_')

// extra facts for the inspect view, fetched only when a case is picked up
export type MovieDetails = {
  tagline: string
  runtime: number | null
  // series only
  seasons: number | null
  genres: string[]
  // for series, the people who created it
  directors: string[]
  cast: string[]
  // still photos for the back of the case
  photos: string[]
}

export const emptyDetails: MovieDetails = {
  tagline: '', runtime: null, seasons: null, genres: [], directors: [], cast: [], photos: [],
}

// the latest Best Picture, shown in the room at the end of the winners' aisle
export type Winner = {
  title: string
  tagline: string
  year: string
  awards: Award[]
  posterUrl: string | null
  // wide scenes from the film, for the walls
  scenes: string[]
  lead: { name: string; character: string; photoUrl: string | null } | null
}

export type MovieCatalog = {
  source: 'placeholder' | 'tmdb'
  movies: Movie[]
}
