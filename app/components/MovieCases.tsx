import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { createPosterTexture } from './posters'

export const SHELF_LEVELS = [0.55, 1.05, 1.55]

const SIZE = { depth: 0.05, height: 0.34, width: 0.23 }
const SPACING = 0.26
const PER_ROW = 72

type Slot = [x: number, y: number, z: number]

// Deals the movies out over every shelf position, offset so rows don't line up
function layoutSlots(movieCount: number) {
  const slots: Slot[][] = Array.from({ length: movieCount }, () => [])
  const rows = [-1, 1].flatMap((side) => SHELF_LEVELS.map((level) => ({ side, level })))
  rows.forEach(({ side, level }, row) => {
    for (let i = 0; i < PER_ROW; i++) {
      const z = (i - (PER_ROW - 1) / 2) * SPACING
      // the shelf board's top surface is 0.1 below its level
      slots[(i + row * 7) % movieCount].push([side * 2.95, level - 0.1 + SIZE.height / 2, z])
    }
  })
  return slots
}

// The cover goes on both wide faces (±x), so one mesh works for both sides of the aisle
function createCaseGeometry() {
  const geometry = new THREE.BoxGeometry(SIZE.depth, SIZE.height, SIZE.width)
  geometry.clearGroups()
  geometry.addGroup(0, 12, 0) // ±x faces: cover
  geometry.addGroup(12, 24, 1) // remaining faces: plastic edge
  return geometry
}

// All copies of one movie are drawn together as a single instanced mesh
function Copies({ movie, index, slots, geometry, edge }: {
  movie: Movie
  index: number
  slots: Slot[]
  geometry: THREE.BufferGeometry
  edge: THREE.Material
}) {
  const ref = useRef<THREE.InstancedMesh>(null)

  const materials = useMemo(() => {
    const map = createPosterTexture(movie, index)
    const cover = new THREE.MeshStandardMaterial({
      map,
      // a little self-light keeps covers readable in the dim aisle
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.4,
      roughness: 0.6,
    })
    return [cover, edge]
  }, [movie, index, edge])

  useEffect(() => () => {
    const cover = materials[0] as THREE.MeshStandardMaterial
    cover.map?.dispose()
    cover.dispose()
  }, [materials])

  useLayoutEffect(() => {
    const mesh = ref.current!
    const matrix = new THREE.Matrix4()
    slots.forEach((slot, i) => mesh.setMatrixAt(i, matrix.setPosition(...slot)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [slots, materials])

  // movieIndex lets the aiming code tell which movie was hit
  return <instancedMesh ref={ref} args={[geometry, materials, slots.length]} userData={{ movieIndex: index }} />
}

export default function MovieCases({ movies }: { movies: Movie[] }) {
  const slots = useMemo(() => layoutSlots(movies.length), [movies.length])
  const geometry = useMemo(() => createCaseGeometry(), [])
  const edge = useMemo(() => new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.4 }), [])

  useEffect(() => () => {
    geometry.dispose()
    edge.dispose()
  }, [geometry, edge])

  return movies.map((movie, i) => (
    <Copies key={movie.id} movie={movie} index={i} slots={slots[i]} geometry={geometry} edge={edge} />
  ))
}
