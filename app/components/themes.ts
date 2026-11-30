import type * as THREE from 'three'
import type { Wing } from './dimensions'
import {
  createCeilingTexture, createFloorTexture, createLoungeBackTexture, createLoungeCeilingTexture,
  createLoungeFloorTexture, createPegboardTexture, createRedCarpetTexture, createVelvetTexture,
  createWinnersCeilingTexture, createWoodTexture,
} from './textures'

// how each part of the store looks
export type Theme = {
  floor: { key: string; draw: () => THREE.Texture; tile: number }
  ceiling: { key: string; draw: () => THREE.Texture; tile: number; glow: number }
  wall: string
  post: string
  // the board behind the shelves; `perMetre` is how often its picture repeats along them
  backing: { key: string; draw: () => THREE.Texture }
  // boards, uprights and ends
  frame: { color: string; shine: number; wood: boolean }
  shelfTop: string
  lip: string
  priceTags: boolean
  // a strip of coloured light under the section headers
  neon: string | null
  // the diffuser, frame and shape of the ceiling lights
  lamp: { color: string; frame: string; round: boolean }
}

export const woodGrain = { key: 'wood', draw: createWoodTexture }

export const THEMES: Record<Wing, Theme> = {
  // a rental shop: black steel, pegboard and strip lights
  movies: {
    floor: { key: 'floor-movies', draw: createFloorTexture, tile: 1.2 },
    ceiling: { key: 'ceiling-movies', draw: createCeilingTexture, tile: 0.6, glow: 0.035 },
    wall: '#3a362e',
    post: '#77746a',
    backing: { key: 'back-movies', draw: createPegboardTexture },
    frame: { color: '#121214', shine: 0.2, wood: false },
    shelfTop: '#c9c7bd',
    lip: '#121214',
    priceTags: true,
    neon: null,
    lamp: { color: '#fffdf3', frame: '#b9bcbd', round: false },
  },
  // a late-night lounge for series: oak, deep blue panels, neon and round lamps
  series: {
    floor: { key: 'floor-series', draw: createLoungeFloorTexture, tile: 1.4 },
    ceiling: { key: 'ceiling-series', draw: createLoungeCeilingTexture, tile: 1.2, glow: 0.05 },
    wall: '#1b2140',
    post: '#8a5f3c',
    backing: { key: 'back-series', draw: createLoungeBackTexture },
    frame: { color: '#b98b5c', shine: 0.25, wood: true },
    shelfTop: '#d8b184',
    lip: '#8a5f3c',
    priceTags: false,
    neon: '#b06cff',
    lamp: { color: '#ffd9b0', frame: '#3b2a55', round: true },
  },
  // the winners' gallery: black lacquer, burgundy velvet and gold
  winners: {
    floor: { key: 'floor-winners', draw: createRedCarpetTexture, tile: 1.2 },
    ceiling: { key: 'ceiling-winners', draw: createWinnersCeilingTexture, tile: 1.2, glow: 0.04 },
    wall: '#2a0d10',
    post: '#a8822f',
    backing: { key: 'back-winners', draw: createVelvetTexture },
    frame: { color: '#0c0a08', shine: 0.5, wood: false },
    shelfTop: '#1d1712',
    lip: '#c9a54a',
    priceTags: false,
    neon: '#ffcf6b',
    lamp: { color: '#ffe9b8', frame: '#c9a54a', round: false },
  },
}
