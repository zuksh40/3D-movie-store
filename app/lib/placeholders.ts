import {
  MOVIES_PER_CATEGORY, SERIES_PER_CATEGORY,
  type Category, type MovieCatalog, type MovieCategory, type SeriesCategory,
} from './movies'

// Made-up titles, used when there is no TMDB token or TMDB can't be reached

const firstWords =
  'Midnight Crimson Paper Silver Hidden Golden Broken Electric Quiet Savage Distant Lucky'.split(' ')

const secondWords: Record<MovieCategory | SeriesCategory | 'oscar', string> = {
  action: 'Strike Pursuit Protocol Vengeance Impact Frontier Hunter Outlaw Assault Squad',
  comedy: 'Trouble Vacation Roommates Wedding Mix-Up Reunion Party Bosses Holiday Scheme',
  thriller: 'Witness Alibi Motive Deception Verdict Suspect Confession Trap Silence Identity',
  romance: 'Letters Promise Kiss Harbor Waltz Chance Vows Embrace Serenade Season',
  horror: 'Cellar Doll Woods Grave Mirror Attic Shadow Ritual Nursery Scream',
  animation: 'Dragon Robot Panda Rocket Kingdom Penguin Wizard Island Whale Garden',
  scifi: 'Signal Colony Horizon Paradox Station Genesis Drift Machine Eclipse Voyager',
  drama: 'River Winter Inheritance Homecoming Portrait Harvest Reckoning Farewell Crossing Dawn',
  crime: 'Racket Syndicate Ledger Getaway Informant Heist Precinct Cartel Alley Contract',
  fantasy: 'Throne Grimoire Phoenix Realm Amulet Oracle Citadel Prophecy Grove Crown',
  adventure: 'Expedition Compass Summit Treasure Jungle Voyage Canyon Relic Trail Atlas',
  mystery: 'Cipher Manor Clue Vanishing Enigma Riddle Archive Key Stranger Lantern',
  family: 'Treehouse Puppy Campout Lemonade Recital Backyard Sleepover Parade Picnic Kite',
  tv_drama: 'Dynasty Ward Chambers Legacy Estate',
  tv_comedy: 'Office Neighbors Diner Flatmates Faculty',
  tv_crime: 'Division Files Beat Evidence Squadroom',
  tv_scifi: 'Orbit Anomaly Nexus Outpost Continuum',
  tv_animation: 'Critters Academy Squad Galaxy Pals',
  tv_action: 'Unit Rangers Taskforce Raiders Command',
  tv_documentary: 'Planet History Oceans Cities Machines',
  tv_mystery: 'Hollow Disappearance Secrets Lighthouse Town',
  oscar: 'Ovation Premiere Spotlight Encore Triumph Curtain Laurel Gala Marquee Finale',
}

export const placeholderCatalog: MovieCatalog = {
  source: 'placeholder',
  movies: (Object.keys(secondWords) as Category[]).flatMap((category) => {
    const series = category.startsWith('tv_')
    const count = series ? SERIES_PER_CATEGORY : MOVIES_PER_CATEGORY
    // every pairing once, so no title repeats within an aisle
    return secondWords[category].split(' ')
      .flatMap((second) => firstWords.map((first) => `${first} ${second}`))
      .slice(0, count)
      .map((title, i) => ({
        id: `${series ? 'tv-' : ''}placeholder-${category}-${i}`,
        category,
        title,
        year: String(1994 + ((i * 7) % 29)),
        overview: 'A made-up title that fills the shelf until you add a TMDB token.',
        rating: null,
        posterUrl: null,
      }))
  }),
}
