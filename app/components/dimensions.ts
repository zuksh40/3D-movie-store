import type { Category, Movie } from '../lib/movies'

// All the store's measurements, in metres

export const EYE_HEIGHT = 1.7
export const CEILING_HEIGHT = 3

export const CASE = { width: 0.23, height: 0.34, depth: 0.045 }

// height of each row of movies (its centre); the middle row is at eye level
export const ROW_HEIGHTS = [EYE_HEIGHT - 0.5, EYE_HEIGHT, EYE_HEIGHT + 0.5]
// low shelves hold only stacks of spines; these are the heights of their top surfaces
const LOW_BOARDS = [0.14, 0.6]

// the shelves of each wing: the winners' gallery gives up a low shelf for a fourth row of movies
export function shelvesOf(wing: Wing) {
  return wing === 'winners'
    ? { rows: [EYE_HEIGHT - 1, ...ROW_HEIGHTS], low: [LOW_BOARDS[0]] }
    : { rows: ROW_HEIGHTS, low: LOW_BOARDS }
}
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
const COLUMNS = 20
export const RUN_LENGTH = COLUMNS * COLUMN_SPACING
// the aisles form a grid; this is the distance between two crossings
export const PITCH = RUN_LENGTH + OUTER_X * 2
// ceiling panels are this far apart: one over each crossing and three along each aisle
export const LIGHT_SPACING = PITCH / 4

export const FOG = { near: 4.5, far: 15.5 }

// where the entrance hall ends, behind the first crossing
const ENTRANCE_END = 4.6

// the room at the end of the winners' aisle
export const ROOM = {
  halfWidth: 4.6,
  depth: 9.2,
  doorHalfWidth: 0.62,
  // how close the visitor can come to the winning film's stand, in the middle
  showpieceRadius: 1.14,
  // the character stands in the far left corner: how far from the side and far walls
  figureInset: 1.12,
  figureRadius: 0.78,
}

export type Wing = 'movies' | 'series' | 'winners'

// a place in the grid: [across, away from the entrance]
export type Crossing = [number, number]

export const crossingPoint = ([gx, gz]: Crossing): [number, number] => [gx * PITCH, gz ? -gz * PITCH : 0]

// The floor plan, seen from above. Each stretch between two crossings is an aisle.
//
//                                   [ winner's room ]
//                                          |
//                                    ACADEMY AWARDS
//                                          |
//               +------- drama ------------+-------- crime -----+
//               |                          |                    |
//           adventure                  thriller             mystery
//               |                          |                    |
//               +----- animation ----------+------- sci-fi -----+
//               |                          |                    |
//            fantasy                comedy | action          family
//               |                          |                    |
//               +------ romance -----------+------ horror ------+-- documentary | mystery --+
//                                          |                       (series)                |
//                                   comedy | action                                animation | action
//                                          |                                               |
//                                          +-- drama | comedy --+---- crime | sci-fi ------+
//                                          |       (series)             (series)
//                                       entrance
//
// For a vertical aisle the two sections are [left, right]; for a horizontal one [far side, near side].
type Aisle = { from: Crossing; to: Crossing; wing: Wing; sides: [Category, Category] }

const aisle = (from: Crossing, to: Crossing, sides: Category | [Category, Category], wing: Wing = 'movies'): Aisle =>
  ({ from, to, wing, sides: Array.isArray(sides) ? sides : [sides, sides] })

const AISLES: Aisle[] = [
  aisle([0, 0], [0, 1], ['comedy', 'action']),
  aisle([0, 1], [0, 2], ['comedy', 'action']),
  aisle([0, 2], [0, 3], 'thriller'),
  aisle([0, 3], [0, 4], 'oscar', 'winners'),

  aisle([-1, 1], [0, 1], 'romance'),
  aisle([0, 1], [1, 1], 'horror'),
  aisle([-1, 2], [0, 2], 'animation'),
  aisle([0, 2], [1, 2], 'scifi'),
  aisle([-1, 3], [0, 3], 'drama'),
  aisle([0, 3], [1, 3], 'crime'),
  aisle([-1, 1], [-1, 2], 'fantasy'),
  aisle([-1, 2], [-1, 3], 'adventure'),
  aisle([1, 1], [1, 2], 'family'),
  aisle([1, 2], [1, 3], 'mystery'),

  // the series wing: in by the entrance, out again beside the horror aisle
  aisle([0, 0], [1, 0], ['tv_drama', 'tv_comedy'], 'series'),
  aisle([1, 0], [2, 0], ['tv_crime', 'tv_scifi'], 'series'),
  aisle([2, 0], [2, 1], ['tv_animation', 'tv_action'], 'series'),
  aisle([1, 1], [2, 1], ['tv_documentary', 'tv_mystery'], 'series'),
]

export type Edge = Aisle & { key: string; vertical: boolean }

export type Direction = 'north' | 'south' | 'east' | 'west'

export type CrossingInfo = {
  key: string
  at: Crossing
  x: number
  z: number
  wing: Wing
  open: Record<Direction, boolean>
}

// A straight run of shelving. In its own coordinates u runs along it and +z faces the aisle.
export type ShelfRun = {
  key: string
  edge: Edge
  category: Category
  length: number
  columns: number
  position: [number, number, number]
  rotation: number
  // true when the end nearer the entrance is at its far u end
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

const keyOf = ([gx, gz]: Crossing) => `${gx},${gz}`

const edges: Edge[] = AISLES.map((a) => ({
  ...a, key: `${keyOf(a.from)}>${keyOf(a.to)}`, vertical: a.from[0] === a.to[0],
}))

function findCrossings() {
  const found = new Map<string, CrossingInfo>()
  const at = (crossing: Crossing) => {
    const key = keyOf(crossing)
    let info = found.get(key)
    if (!info) {
      const [x, z] = crossingPoint(crossing)
      info = { key, at: crossing, x, z, wing: 'series', open: { north: false, south: false, east: false, west: false } }
      found.set(key, info)
    }
    return info
  }
  for (const edge of edges) {
    const from = at(edge.from)
    const to = at(edge.to)
    from.open[edge.vertical ? 'north' : 'east'] = true
    to.open[edge.vertical ? 'south' : 'west'] = true
    // a crossing that any movie aisle reaches looks like the movie floor
    for (const end of [from, to]) if (edge.wing === 'movies') end.wing = 'movies'
  }
  // the way in, and the door to the winner's room
  at([0, 0]).open.south = true
  at([0, 4]).open.north = true
  at([0, 4]).wing = 'winners'
  return [...found.values()]
}

// the two shelf runs lining one aisle
function runsFor(edge: Edge): ShelfRun[] {
  const [ax, az] = crossingPoint(edge.from)
  const [bx] = crossingPoint(edge.to)
  const make = (side: 0 | 1, x: number, z: number, rotation: number, reverse: boolean): ShelfRun => ({
    key: `${edge.key}:${side}`, edge, category: edge.sides[side],
    length: RUN_LENGTH, columns: COLUMNS, position: [x, 0, z], rotation, reverse,
  })

  if (edge.vertical) {
    const south = az - OUTER_X
    return [
      make(0, ax - CASE_X, south, Math.PI / 2, false),
      make(1, ax + CASE_X, south - RUN_LENGTH, -Math.PI / 2, true),
    ]
  }
  const west = ax + OUTER_X
  // left of the main aisle, the way in is at the aisle's right-hand end
  const fromRight = bx <= 0
  return [
    make(0, west, az - CASE_X, 0, fromRight),
    make(1, west + RUN_LENGTH, az + CASE_X, Math.PI, !fromRight),
  ]
}

// walls that close a crossing, as seen from its middle
const SIDES: Record<Direction, { dx: number; dz: number; rotation: number }> = {
  north: { dx: 0, dz: -1, rotation: 0 },
  south: { dx: 0, dz: 1, rotation: Math.PI },
  west: { dx: -1, dz: 0, rotation: Math.PI / 2 },
  east: { dx: 1, dz: 0, rotation: -Math.PI / 2 },
}

// posters for the best-rated titles: on blank walls near their aisle, with a stand in a free corner
function placePosters(movies: Movie[], sections: Map<Category, number[]>, crossings: CrossingInfo[]) {
  const topRated = (category: Category) =>
    [...(sections.get(category) ?? [])].sort((a, b) => (movies[b].rating ?? 0) - (movies[a].rating ?? 0))

  // every blank wall has room for two posters side by side
  const walls = crossings.flatMap((crossing) => (Object.keys(SIDES) as Direction[])
    .filter((direction) => !crossing.open[direction] && crossing.wing !== 'winners')
    .map((direction) => ({ crossing, direction, taken: [] as number[] })))

  const done = new Set<Category>(['oscar'])
  const entrance: PosterSpot[] = []
  // behind the visitor as they come in
  for (const [category, x] of [['action', 0.58], ['comedy', -0.58]] as const) {
    const [first] = topRated(category)
    if (first !== undefined) {
      entrance.push({ movieIndex: first, kind: 'wall', position: [x, ENTRANCE_END - 0.012], rotation: Math.PI })
      done.add(category)
    }
  }

  // first each section gets a wall beside its own aisle, then any left over take the nearest free one
  const aisleSections = edges.flatMap((edge) => edge.sides.map((category) => ({ edge, category })))
  for (const nearby of [true, false]) {
    for (const { edge, category } of aisleSections) {
      const [first] = topRated(category)
      if (first === undefined || done.has(category)) continue
      const [ax, az] = crossingPoint(edge.from)
      const [bx, bz] = crossingPoint(edge.to)
      const distance = (wall: (typeof walls)[number]) =>
        Math.hypot(wall.crossing.x - (ax + bx) / 2, wall.crossing.z - (az + bz) / 2)
      const ends = [keyOf(edge.to), keyOf(edge.from)]
      const wall = walls
        .filter((w) => w.taken.length < 2 && (!nearby || ends.includes(w.crossing.key)))
        .sort((a, b) => a.taken.length - b.taken.length || distance(a) - distance(b))[0]
      if (!wall) continue
      wall.taken.push(first)
      done.add(category)
    }
  }

  const posters = [...entrance]
  for (const { crossing, direction, taken } of walls) {
    const side = SIDES[direction]
    taken.forEach((movieIndex, i) => {
      // one poster hangs in the middle; two share the wall
      const across = taken.length === 1 ? 0 : i === 0 ? -0.5 : 0.5
      posters.push({
        movieIndex,
        kind: 'wall',
        position: [
          crossing.x + side.dx * (OUTER_X - 0.012) + Math.cos(side.rotation) * across,
          crossing.z + side.dz * (OUTER_X - 0.012) - Math.sin(side.rotation) * across,
        ],
        rotation: side.rotation,
      })
    })
  }

  // a stand fits where two blank walls meet and neither is crowded
  const shown = new Set(posters.map((poster) => poster.movieIndex))
  for (const crossing of crossings) {
    const here = walls.filter((w) => w.crossing === crossing && w.taken.length === 1)
    const across = here.find((w) => SIDES[w.direction].dx !== 0)
    const along = here.find((w) => SIDES[w.direction].dz !== 0)
    if (!across || !along) continue
    const category = movies[along.taken[0]].category
    const second = topRated(category).find((index) => !shown.has(index))
    if (second === undefined) continue
    shown.add(second)
    const dx = SIDES[across.direction].dx
    const dz = SIDES[along.direction].dz
    posters.push({
      movieIndex: second,
      kind: 'standee',
      position: [crossing.x + dx * 0.95, crossing.z + dz * 0.95],
      rotation: Math.atan2(-dx, -dz),
    })
  }
  return posters
}

export function getStoreLayout(movies: Movie[]) {
  const sections = new Map<Category, number[]>()
  movies.forEach((movie, i) => {
    const list = sections.get(movie.category)
    if (list) list.push(i)
    else sections.set(movie.category, [i])
  })

  const crossings = findCrossings()
  const runs = edges.flatMap(runsFor)
  const posters = placePosters(movies, sections, crossings)
  const featured = new Set(posters.map((poster) => poster.movieIndex))

  const placements: Placement[] = []
  // fills each section's runs in order, column by column, one movie per place
  for (const [category, list] of sections) {
    let next = 0
    for (const run of runs.filter((r) => r.category === category)) {
      const { rows } = shelvesOf(run.edge.wing)
      for (let column = 0; column < run.columns && next < list.length; column++) {
        for (let row = 0; row < rows.length && next < list.length; row++) {
          const u = columnCenter(run, column)
          const [x, z] = runPoint(run, u)
          const movieIndex = list[next++]
          placements.push({ movieIndex, run, u, row, x, y: rows[row], z, featured: featured.has(movieIndex) })
        }
      }
    }
  }

  // one ceiling panel over each crossing, and three along each aisle
  const lights: { x: number; z: number; alongX: boolean; wing: Wing }[] = []
  for (const crossing of crossings) {
    lights.push({ x: crossing.x, z: crossing.z, alongX: false, wing: crossing.wing })
  }
  for (const edge of edges) {
    const [x, z] = crossingPoint(edge.from)
    for (let i = 1; i < 4; i++) {
      const along = i * LIGHT_SPACING
      lights.push(edge.vertical
        ? { x, z: z - along, alongX: false, wing: edge.wing }
        : { x: x + along, z, alongX: true, wing: edge.wing })
    }
  }
  lights.push({ x: 0, z: LIGHT_SPACING, alongX: false, wing: 'movies' })

  const [, lastZ] = crossingPoint([0, 4])
  const near = lastZ - OUTER_X
  const room = { near, far: near - ROOM.depth, centerZ: near - ROOM.depth / 2 }

  return {
    edges, crossings, runs, placements, posters, lights, room,
    entranceEnd: ENTRANCE_END,
    startZ: ENTRANCE_END - 1,
  }
}

export type StoreLayout = ReturnType<typeof getStoreLayout>

const within = (value: number, a: number, b: number) => value >= Math.min(a, b) && value <= Math.max(a, b)

// the floor the visitor may stand on
export function isWalkable(layout: StoreLayout, x: number, z: number) {
  // the aisles, each running from the middle of one crossing to the middle of the next
  for (const edge of layout.edges) {
    const [ax, az] = crossingPoint(edge.from)
    const [bx, bz] = crossingPoint(edge.to)
    if (edge.vertical
      ? Math.abs(x - ax) <= WALK && within(z, az + WALK, bz - WALK)
      : Math.abs(z - az) <= WALK && within(x, ax - WALK, bx + WALK)) return true
  }
  // the entrance hall
  if (Math.abs(x) <= WALK && within(z, 0, layout.entranceEnd - 0.55)) return true

  const { near, far, centerZ } = layout.room
  // through the doorway
  const [, lastZ] = crossingPoint([0, 4])
  if (Math.abs(x) <= ROOM.doorHalfWidth - 0.2 && within(z, lastZ, near - 1)) return true
  // inside the room, walking round the stand in the middle and the character in the corner
  return Math.abs(x) <= ROOM.halfWidth - 0.8 && within(z, near - 0.7, far + 1.1)
    && Math.hypot(x, z - centerZ) >= ROOM.showpieceRadius
    && Math.hypot(x + ROOM.halfWidth - ROOM.figureInset, z - far - ROOM.figureInset) >= ROOM.figureRadius
}
