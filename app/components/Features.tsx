import { memo } from 'react'
import type { Movie } from '../lib/movies'
import Culled from './Culled'
import {
  CASE, PITCH, SHELF_FRONT, runPoint, type Crossing, type Placement, type PosterSpot, type StoreLayout,
} from './dimensions'
import { StoreSurface } from './lighting'
import { createShowcaseTexture } from './posters'
import { useDrawnTexture } from './useTexture'

const ASPECT = 960 / 600
const WALL_WIDTH = 0.82
const STANDEE_WIDTH = 0.52

function Showcase({ movie, spot }: { movie: Movie; spot: PosterSpot }) {
  const map = useDrawnTexture(() => createShowcaseTexture(movie, spot.movieIndex), 1, 1, movie.id)
  const standing = spot.kind === 'standee'
  const width = standing ? STANDEE_WIDTH : WALL_WIDTH
  const height = width * ASPECT

  return (
    <group position={[spot.position[0], 0, spot.position[1]]} rotation={[0, spot.rotation, 0]}>
      {standing ? (
        <>
          {/* the wooden foot */}
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[width + 0.08, 0.05, 0.26]} />
            <StoreSurface color="#191512" shine={0.2} />
          </mesh>
          {/* a cardboard stand, leaning back a little on its prop */}
          <group position={[0, 0.05, 0.03]} rotation={[-0.09, 0, 0]}>
            {/* short legs lift the poster towards eye level */}
            {[-width * 0.32, width * 0.32].map((x) => (
              <mesh key={x} position={[x, 0.2, -0.012]}>
                <boxGeometry args={[0.05, 0.4, 0.016]} />
                <StoreSurface color="#6b5334" />
              </mesh>
            ))}
            <group position={[0, 0.38 + height / 2, 0]}>
              <mesh>
                <boxGeometry args={[width + 0.03, height + 0.03, 0.022]} />
                <StoreSurface color="#6b5334" />
              </mesh>
              <mesh position={[0, 0, 0.013]}>
                <planeGeometry args={[width, height]} />
                <StoreSurface map={map} glow={0.42} shine={0.2} />
              </mesh>
            </group>
          </group>
        </>
      ) : (
        <group position={[0, 1.62, 0]}>
          {/* a framed light box */}
          <mesh>
            <boxGeometry args={[width + 0.07, height + 0.07, 0.02]} />
            <StoreSurface color="#111114" shine={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[width, height]} />
            <StoreSurface map={map} glow={0.62} shine={0.15} />
          </mesh>
        </group>
      )}
    </group>
  )
}

// a gold label on the shelf edge under a movie that has a poster up
function StarTag({ placement }: { placement: Placement }) {
  const [x, z] = runPoint(placement.run, placement.u)
  const out = SHELF_FRONT + 0.015
  const { rotation } = placement.run
  return (
    <mesh
      position={[x + Math.sin(rotation) * out, placement.y - CASE.height / 2 - 0.018, z + Math.cos(rotation) * out]}
      rotation={[0, rotation, 0]}
    >
      <planeGeometry args={[0.2, 0.034]} />
      <meshBasicMaterial color="#ffc22e" />
    </mesh>
  )
}

// the crossing a poster stands at
const crossingOf = ([x, z]: [number, number]): Crossing => [Math.round(x / PITCH), Math.max(0, Math.round(-z / PITCH))]

function Features({ movies, layout }: { movies: Movie[]; layout: StoreLayout }) {
  return (
    <>
      {layout.posters.map((spot) => (
        <Culled key={`${spot.kind}-${spot.movieIndex}`} from={crossingOf(spot.position)}>
          <Showcase movie={movies[spot.movieIndex]} spot={spot} />
        </Culled>
      ))}
      {layout.placements.filter((p) => p.featured).map((placement) => (
        <Culled key={placement.movieIndex} from={placement.run.edge.from} to={placement.run.edge.to}>
          <StarTag placement={placement} />
        </Culled>
      ))}
    </>
  )
}

export default memo(Features)
