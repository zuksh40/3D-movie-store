import type { Category, Movie } from '../lib/movies'

// All the store's measurements, in metres

export const EYE_HEIGHT = 1.7
export const CEILING_HEIGHT = 3

export const CASE = { width: 0.23, height: 0.34, depth: 0.045 }

// height of each row of movies (its centre); the middle row is at eye level
export const ROW_HEIGHTS = [EYE_HEIGHT - 0.5, EYE_HEIGHT, EYE_HEIGHT + 0.5]
// low shelves hold only stacks of spines; these are the heights of their top surfaces
export const LOW_BOARDS = [0.14, 0.6]
export const CABINET_TOP = 2.47

// distance from the middle of an aisle to the movies: lower it for a narrower aisle
export const CASE_X = 1.2
export const SHELF_FRONT = 0.12 // how far a shelf sticks out past the movies
export const SHELF_BACK = 0.2 // and how deep it goes behind them
export const OUTER_X = CASE_X + SHELF_BACK
// how far the visitor can step to either side of the middle
export const WALK = 0.55

// distance between neighbouring movies on a shelf: raise it for bigger gaps and longer aisles
export const COLUMN_SPACING = 0.46

export const FOG = { near: 4.5, far: 15.5 }

const ROWS = ROW_HEIGHTS.length
const END_SPACE = 1.6
const LIGHT_SPACING = 3.4
const MIN_COLUMNS = 8

// The floor plan, seen from above (the entrance is at the bottom):
//
//                          thriller | thriller
//            animation  ----------- + -----------  sci-fi
//                            comedy | action
//              romance  ----------- + -----------  horror
//                            comedy | action
//                               entrance
//
// `side` is -1 for an aisle turning left and 1 for one turning right.
const TURNS: { junction: 0 | 1; side: -1 | 1; category: Category }[] = [
  { junction: 0, side: -1, category: 'romance' },
  { junction: 0, side: 1, category: 'horror' },
  { junction: 1, side: -1, category: 'animation' },
  { junction: 1, side: 1, category: 'scifi' },
]

// A straight run of shelving. In its own coordinates u runs along it and +z faces the aisle.
export type ShelfRun = {
  key: string
  category: Category
  length: number
  columns: number
  position: [number, number, number]
  rotation: number
  // true when the entrance end of this run is at its far u end
  reverse: boolean
}

export type Placement = {
  movieIndex: number
  run: ShelfRun
  u: number
  row: number
  // shown leaning against spare copies of itself, because it has a poster up
  featured: boolean
  // world position
  x: number
  y: number
  z: number
}

// a big poster for one of the best-rated movies
export type PosterSpot = {
  movieIndex: number
  kind: 'wall' | 'standee'
  position: [number, number]
  rotation: number
}

export function columnCenter(run: ShelfRun, column: number) {
  const u = (column + 0.5) * COLUMN_SPACING
  return run.reverse ? run.length - u : u
}

export function runPoint(run: ShelfRun, u: number): [number, number] {
  return [run.position[0] + Math.cos(run.rotation) * u, run.position[2] - Math.sin(run.rotation) * u]
}

export function getStoreLayout(movies: Movie[]) {
  const sections = {} as Record<Category, number[]>
  movies.forEach((movie, i) => (sections[movie.category] ??= []).push(i))

  // every run is the same length: long enough for the largest section, split over two runs
  const largest = Math.max(...Object.values(sections).map((list) => list.length))
  const columns = Math.max(Math.ceil(largest / (ROWS * 2)), MIN_COLUMNS)
  const length = columns * COLUMN_SPACING

  const opening = OUTER_X * 2
  const half = (length * 3 + opening * 2) / 2
  // the three stretches of the main aisle, each as [entrance end, far end]
  const stretches = [0, 1, 2].map((i) => {
    const start = half - i * (length + opening)
    return [start, start - length]
  })
  const junctions = [stretches[0][1] - OUTER_X, stretches[1][1] - OUTER_X]

  const runs: ShelfRun[] = []
  const createRun = (
    key: string, category: Category, x: number, z: number, rotation: number, reverse: boolean,
  ) => {
    const run: ShelfRun = { key, category, length, columns, rotation, reverse, position: [x, 0, z] }
    runs.push(run)
    return run
  }
  // one side of the main aisle; side is -1 for left, 1 for right
  const mainRun = (category: Category, stretch: number, side: -1 | 1) => {
    const [start, end] = stretches[stretch]
    return side === 1
      ? createRun(`main-r-${stretch}`, category, CASE_X, end, -Math.PI / 2, true)
      : createRun(`main-l-${stretch}`, category, -CASE_X, start, Math.PI / 2, false)
  }

  const shelves: Partial<Record<Category, ShelfRun[]>> = {
    action: [mainRun('action', 0, 1), mainRun('action', 1, 1)],
    comedy: [mainRun('comedy', 0, -1), mainRun('comedy', 1, -1)],
    thriller: [mainRun('thriller', 2, 1), mainRun('thriller', 2, -1)],
  }
  for (const { junction, side, category } of TURNS) {
    const z = junctions[junction]
    const near = OUTER_X * side
    const far = (OUTER_X + length) * side
    shelves[category] = [
      // the shelves on the entrance side face away from it, the others face it
      createRun(`${category}-a`, category, side === 1 ? far : near, z + CASE_X, Math.PI, side === 1),
      createRun(`${category}-b`, category, side === 1 ? near : far, z - CASE_X, 0, side === -1),
    ]
  }

  // the two best-rated movies of each section get big posters
  const topRated = (category: Category) =>
    [...(sections[category] ?? [])].sort((a, b) => (movies[b].rating ?? 0) - (movies[a].rating ?? 0)).slice(0, 2)

  const mainEnd = half + END_SPACE
  const turnEnd = OUTER_X + length + END_SPACE
  const turns = TURNS.map((turn) => ({ ...turn, z: junctions[turn.junction], endX: turn.side * turnEnd }))

  const posters: PosterSpot[] = []
  // a poster on the wall closing an aisle, with a standing one beside it
  const closeAisle = (category: Category, wallX: number, wallZ: number, rotation: number) => {
    const [first, second] = topRated(category)
    // `across` runs along the wall, `out` comes away from it
    const at = (across: number, out: number): [number, number] => [
      wallX + Math.cos(rotation) * across + Math.sin(rotation) * out,
      wallZ - Math.sin(rotation) * across + Math.cos(rotation) * out,
    ]
    if (first !== undefined) posters.push({ movieIndex: first, kind: 'wall', position: at(-0.42, 0.012), rotation })
    if (second !== undefined) posters.push({ movieIndex: second, kind: 'standee', position: at(0.64, 0.3), rotation })
  }
  closeAisle('thriller', 0, -mainEnd, 0)
  for (const turn of turns) closeAisle(turn.category, turn.endX, turn.z, (-turn.side * Math.PI) / 2)
  // behind the visitor at the entrance
  for (const [category, x] of [['action', 0.55], ['comedy', -0.55]] as const) {
    const [first] = topRated(category)
    if (first !== undefined) posters.push({ movieIndex: first, kind: 'wall', position: [x, mainEnd - 0.012], rotation: Math.PI })
  }
  const featured = new Set(posters.map((poster) => poster.movieIndex))

  const placements: Placement[] = []
  // fills each section's runs in order, column by column, one movie per place
  for (const [category, list] of Object.entries(sections) as [Category, number[]][]) {
    let next = 0
    for (const run of shelves[category] ?? []) {
      for (let column = 0; column < run.columns && next < list.length; column++) {
        for (let row = 0; row < ROWS && next < list.length; row++) {
          const u = columnCenter(run, column)
          const [x, z] = runPoint(run, u)
          const movieIndex = list[next++]
          placements.push({ movieIndex, run, u, row, x, y: ROW_HEIGHTS[row], z, featured: featured.has(movieIndex) })
        }
      }
    }
  }

  // ceiling panels: one row along the main aisle and one along each turn, listed from high to low
  const lights: { x: number; z: number; alongX: boolean }[] = []
  for (let z = half + 0.9; z > -mainEnd + 0.8; z -= LIGHT_SPACING) lights.push({ x: 0, z, alongX: false })
  const mainRow = { first: half + 0.9, spacing: LIGHT_SPACING, count: lights.length, z: 0 }
  const turnRows = turns.map((turn) => {
    const along: number[] = []
    for (let d = 3.2; d < turnEnd - 0.8; d += LIGHT_SPACING) along.push(d * turn.side)
    along.sort((a, b) => b - a)
    along.forEach((x) => lights.push({ x, z: turn.z, alongX: true }))
    return { first: along[0], spacing: LIGHT_SPACING, count: along.length, z: turn.z }
  })

  return {
    runs, placements, posters, lights, mainRow, turnRows, turns, junctions, stretches, half, mainEnd, length,
    startZ: half + 0.35,
  }
}

export type StoreLayout = ReturnType<typeof getStoreLayout>

// the floor the visitor may stand on: the main aisle plus the turns off it
export function isWalkable(layout: StoreLayout, x: number, z: number) {
  if (Math.abs(x) <= WALK && Math.abs(z) <= layout.mainEnd - 0.55) return true
  return layout.turns.some((turn) =>
    Math.abs(z - turn.z) <= WALK && x * turn.side >= -WALK && x * turn.side <= Math.abs(turn.endX) - 0.6)
}
