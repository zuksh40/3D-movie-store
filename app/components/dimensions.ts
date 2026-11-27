// All the store's measurements, in metres

export const EYE_HEIGHT = 1.7
export const CEILING_HEIGHT = 3

export const CASE = { depth: 0.05, height: 0.34, width: 0.23 }

// height of each row of cases (its centre); the middle row is at eye level
export const ROW_HEIGHTS = [EYE_HEIGHT - 0.5, EYE_HEIGHT, EYE_HEIGHT + 0.5]

// distance from the middle of the aisle to the cases: lower it for a narrower aisle
export const CASE_X = 1.2
export const CABINET_FRONT_X = CASE_X - 0.08
export const CABINET_BACK_X = CASE_X + 0.22
// how far the visitor can step to either side of the middle
export const WALK_X = 0.55

// distance between neighbouring cases along a shelf: raise it for bigger gaps and a longer walk
export const COLUMN_SPACING = 0.45

const END_SPACE = 1.6
const MIN_COLUMNS = 12
const ROWS = ROW_HEIGHTS.length * 2 // both sides of the aisle

export function getStoreSize(movieCount: number) {
  const columns = Math.max(MIN_COLUMNS, Math.ceil(movieCount / ROWS))
  const shelfLength = columns * COLUMN_SPACING
  return { columns, shelfLength, halfLength: shelfLength / 2 + END_SPACE }
}

// Every movie gets exactly one place. They fill column by column, starting at the entrance (+z).
export function getCasePosition(index: number, shelfLength: number) {
  const column = Math.floor(index / ROWS)
  const row = index % ROWS
  const side = row < ROW_HEIGHTS.length ? -1 : 1
  return {
    side,
    x: side * CASE_X,
    y: ROW_HEIGHTS[row % ROW_HEIGHTS.length],
    z: shelfLength / 2 - (column + 0.5) * COLUMN_SPACING,
  }
}
