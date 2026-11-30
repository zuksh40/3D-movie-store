export type Category = 'action' | 'comedy' | 'romance' | 'horror' | 'animation' | 'scifi' | 'thriller'

// each section of the store holds this many movies
export const MOVIES_PER_CATEGORY = 120

export type Movie = {
  id: string
  category: Category
  title: string
  year: string
  overview: string
  // out of 10, null when there is no score
  rating: number | null
  // null means the store draws its own cover
  posterUrl: string | null
}

// extra facts for the inspect view, fetched only when a case is picked up
export type MovieDetails = {
  tagline: string
  runtime: number | null
  genres: string[]
  directors: string[]
  cast: string[]
  // still photos for the back of the case
  photos: string[]
}

export const emptyDetails: MovieDetails = {
  tagline: '', runtime: null, genres: [], directors: [], cast: [], photos: [],
}

export type MovieCatalog = {
  source: 'placeholder' | 'tmdb'
  movies: Movie[]
}

// Made-up titles, used when there is no TMDB token or TMDB can't be reached
const placeholderWords: Record<Category, [string, string]> = {
  action: ['Iron Laser Crimson Turbo Steel Rogue Savage Atomic Midnight Final', 'Strike Pursuit Protocol Vengeance Impact Frontier Hunter Outlaw Assault Legacy Squad Fury'],
  comedy: ['Awkward Double Lucky Totally Accidental Runaway Neighborly Weekend Office Family', 'Trouble Vacation Roommates Wedding Mix-Up Reunion Plan Party Bosses Diet Holiday Scheme'],
  romance: ['Paper Summer Velvet Autumn Silver Quiet Golden Second Endless Moonlit', 'Letters Promise Kiss Harbor Waltz Chance Garden Vows Embrace Serenade Memory Season'],
  horror: ['Hollow Silent Rotten Midnight Whispering Buried Pale Forgotten Crooked Hungry', 'House Cellar Doll Woods Grave Mirror Attic Shadow Ritual Lake Nursery Scream'],
  animation: ['Little Brave Sparkly Curious Tiny Magic Bouncy Happy Wandering Sleepy', 'Dragon Robot Panda Rocket Kingdom Penguin Wizard Island Fox Whale Cloud Garden'],
  scifi: ['Orbital Quantum Neon Lunar Synthetic Stellar Chrome Distant Parallel Zero', 'Signal Colony Horizon Paradox Station Genesis Drift Machine Eclipse Voyager Matrix Dawn'],
  thriller: ['Last Cold Hidden Broken Double Blind Deep Second Perfect False', 'Witness Alibi Motive Deception Verdict Secret Suspect Confession Trap Silence Identity Evidence'],
}

export const placeholderCatalog: MovieCatalog = {
  source: 'placeholder',
  movies: (Object.keys(placeholderWords) as Category[]).flatMap((category) => {
    const [first, second] = placeholderWords[category].map((words) => words.split(' '))
    // every pairing once, so no title repeats
    return second.flatMap((noun) => first.map((adjective) => `${adjective} ${noun}`))
      .slice(0, MOVIES_PER_CATEGORY)
      .map((title, i) => ({
        id: `placeholder-${category}-${i}`,
        category,
        title,
        year: String(1984 + ((i * 7) % 19)),
        overview: 'A made-up title that fills the shelf until you add a TMDB token.',
        rating: null,
        posterUrl: null,
      }))
  }),
}
