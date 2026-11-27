import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { CASE, getCasePosition } from './dimensions'
import { createPosterTexture } from './posters'

// shelf covers are small on screen, so they use smaller images to save memory
const SHELF_POSTER_SCALE = 0.72

// The cover goes on both wide faces (±x), so one geometry works for both sides of the aisle
function createCaseGeometry() {
  const geometry = new THREE.BoxGeometry(CASE.depth, CASE.height, CASE.width)
  geometry.clearGroups()
  geometry.addGroup(0, 12, 0) // ±x faces: cover
  geometry.addGroup(12, 24, 1) // remaining faces: plastic edge
  return geometry
}

function MovieCase({ movie, index, shelfLength, geometry, edge }: {
  movie: Movie
  index: number
  shelfLength: number
  geometry: THREE.BufferGeometry
  edge: THREE.Material
}) {
  const materials = useMemo(() => {
    const smaller = movie.posterUrl?.replace('/w342/', '/w185/') ?? null
    const map = createPosterTexture({ ...movie, posterUrl: smaller }, index, SHELF_POSTER_SCALE)
    // unlit, so posters keep their true colours
    return [new THREE.MeshBasicMaterial({ map, toneMapped: false }), edge]
  }, [movie, index, edge])

  useEffect(() => () => {
    const cover = materials[0] as THREE.MeshBasicMaterial
    cover.map?.dispose()
    cover.dispose()
  }, [materials])

  const { x, y, z } = getCasePosition(index, shelfLength)

  // movieIndex lets the aiming code tell which movie was hit
  return <mesh geometry={geometry} material={materials} position={[x, y, z]} userData={{ movieIndex: index }} />
}

export default function MovieCases({ movies, shelfLength }: { movies: Movie[]; shelfLength: number }) {
  const geometry = useMemo(() => createCaseGeometry(), [])
  const edge = useMemo(() => new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.4 }), [])

  useEffect(() => () => {
    geometry.dispose()
    edge.dispose()
  }, [geometry, edge])

  return movies.map((movie, i) => (
    <MovieCase key={movie.id} movie={movie} index={i} shelfLength={shelfLength} geometry={geometry} edge={edge} />
  ))
}
