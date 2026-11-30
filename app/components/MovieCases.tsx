import { useFrame } from '@react-three/fiber'
import { memo, useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { Movie } from '../lib/movies'
import { TILE_SCALE, type Atlas } from './atlas'
import { CASE, runPoint, type Placement, type ShelfRun } from './dimensions'
import { createStoreMaterial } from './lighting'
import { loadImage } from './posters'
import { canSee, culling } from './Culled'
import { SECTION_STYLE } from './textures'

export const MOVIE_GROUP = 'movie-covers'

const LEAN = -0.07
// a movie with a poster up leans further back, resting on spare copies of itself
const FEATURED_LEAN = -0.21
const SPARE_COPIES = 3
// width of the coloured plastic showing around the printed cover
const EDGE = 0.007
// the sheets hold small posters, so the covers around the visitor get sharper ones
const SHARP_COUNT = 14
const SHARP_DISTANCE = 2.5
// closer than this, a bigger picture still is worth it
const CLOSE_DISTANCE = 1.1
const NEW_PICTURES_PER_PASS = 2
const FRAMES_BETWEEN_PASSES = 6

// where each case of one movie stands: usually one, or a leaning one with copies behind it
function caseTransforms(placement: Placement) {
  const { run, u, y } = placement
  const lean = placement.featured ? FEATURED_LEAN : LEAN
  const copies = placement.featured ? SPARE_COPIES + 1 : 1

  return Array.from({ length: copies }, (_, copy) => {
    const object = new THREE.Object3D()
    // in the shelf's own coordinates: z is towards the aisle
    const local = new THREE.Vector3(u, y, 0)
    if (placement.featured) {
      // stood on its bottom edge, near the front of the shelf, each copy just behind the last
      local.y = y - CASE.height / 2 * (1 - Math.cos(lean))
      local.z = 0.07 - copy * (CASE.depth + 0.003) + (CASE.height / 2) * Math.sin(lean)
    }
    object.position.copy(local.applyAxisAngle(new THREE.Vector3(0, 1, 0), run.rotation))
      .add(new THREE.Vector3(...run.position))
    // turned to face the aisle, leaning back a little like a case resting on a stand
    object.rotation.set(lean, run.rotation, 0, 'YXZ')
    object.updateMatrix()
    return object
  })
}

function createCases(movies: Movie[], placements: Placement[], atlas: Atlas) {
  const bodyGeometry = new THREE.BoxGeometry(CASE.width, CASE.height, CASE.depth)
  const bodyMaterial = createStoreMaterial({ shine: 0.35, glow: 0.04 })
  // the glow keeps posters readable between two ceiling panels
  const coverMaterials = atlas.sheets.map((map) =>
    createStoreMaterial({ map, atlasScale: TILE_SCALE, glow: 0.3, shine: 0.22 }))
  const geometries: THREE.BufferGeometry[] = []
  const instanced: THREE.InstancedMesh[] = []
  const color = new THREE.Color()


  // each run of shelving is its own group, so far ones can be skipped entirely
  const runs = new Map<ShelfRun, Placement[]>()
  for (const placement of placements) {
    const list = runs.get(placement.run)
    if (list) list.push(placement)
    else runs.set(placement.run, [placement])
  }

  const groups = [...runs].map(([run, list]) => {
    const group = new THREE.Group()
    group.userData.run = run
    // the front cover of each movie, for the sharper close-up pictures
    const fronts: Front[] = []
    const cases = list.flatMap((placement) => caseTransforms(placement).map((object, copy) => {
      const body = object.matrix.clone()
      // the cover lies just in front of its case
      object.translateZ(CASE.depth / 2 + 0.0015)
      object.updateMatrix()
      const cover = object.matrix.clone()
      if (copy === 0) fronts.push({ movieIndex: placement.movieIndex, matrix: cover, position: object.position.clone() })
      return { movieIndex: placement.movieIndex, body, cover }
    }))

    const bodies = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, cases.length)
    cases.forEach((item, i) => {
      bodies.setMatrixAt(i, item.body)
      bodies.setColorAt(i, color.set(SECTION_STYLE[movies[item.movieIndex].category].plastic).multiplyScalar(0.55))
    })
    bodies.computeBoundingSphere()
    instanced.push(bodies)
    group.add(bodies)

    coverMaterials.forEach((material, sheet) => {
      const onSheet = cases.filter((item) => atlas.tiles[item.movieIndex].sheet === sheet)
      if (!onSheet.length) return
      const geometry = new THREE.PlaneGeometry(CASE.width - EDGE * 2, CASE.height - EDGE * 2)
      const offsets = new Float32Array(onSheet.flatMap((item) => [atlas.tiles[item.movieIndex].u, atlas.tiles[item.movieIndex].v]))
      geometry.setAttribute('atlasOffset', new THREE.InstancedBufferAttribute(offsets, 2))
      geometries.push(geometry)

      const covers = new THREE.InstancedMesh(geometry, material, onSheet.length)
      onSheet.forEach((item, i) => covers.setMatrixAt(i, item.cover))
      covers.computeBoundingSphere()
      // lets the aiming code tell which movie was hit
      covers.userData.movieIndexes = onSheet.map((item) => item.movieIndex)
      instanced.push(covers)
      group.add(covers)
    })

    return { run, group, fronts }
  })

  return {
    groups,
    dispose() {
      instanced.forEach((mesh) => mesh.dispose())
      geometries.forEach((geometry) => geometry.dispose())
      coverMaterials.forEach((material) => material.dispose())
      bodyGeometry.dispose()
      bodyMaterial.dispose()
    },
  }
}

type Front = { movieIndex: number; matrix: THREE.Matrix4; position: THREE.Vector3 }

// whether any part of a run's shelves lies within `reach` of the visitor
export function canReach(group: THREE.Object3D, viewer: THREE.Vector3, reach: number) {
  const run = group.userData.run as ShelfRun | undefined
  if (!run) return true
  const [ax, az] = runPoint(run, 0)
  const [bx, bz] = runPoint(run, run.length)
  const dx = bx - ax
  const dz = bz - az
  const t = Math.min(1, Math.max(0, ((viewer.x - ax) * dx + (viewer.z - az) * dz) / (dx * dx + dz * dz)))
  // a little over, as covers sit slightly off the run's own line
  return Math.hypot(viewer.x - ax - dx * t, viewer.z - az - dz * t) < reach + 0.2
}

// A few sharper pictures that are moved onto whichever covers are closest
function createSharpCovers(movies: Movie[]) {
  const geometry = new THREE.PlaneGeometry(CASE.width - EDGE * 2, CASE.height - EDGE * 2)
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  blank.colorSpace = THREE.SRGBColorSpace
  blank.needsUpdate = true

  const slots = Array.from({ length: SHARP_COUNT }, () => {
    const material = createStoreMaterial({ map: blank, glow: 0.3, shine: 0.22 })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.visible = false
    mesh.matrixAutoUpdate = false
    return { mesh, material, movieIndex: -1, request: 0 }
  })

  const clear = (slot: (typeof slots)[number]) => {
    slot.request++
    slot.movieIndex = -1
    slot.mesh.visible = false
    if (slot.material.map !== blank) slot.material.map?.dispose()
    slot.material.map = blank
  }

  return {
    meshes: slots.map((slot) => slot.mesh),
    update(byRun: ReturnType<typeof createCases>['groups'], viewer: THREE.Vector3) {
      const close: { front: Front; distance: number }[] = []
      for (const { group, fronts } of byRun) {
        if (!group.visible || !canReach(group, viewer, SHARP_DISTANCE)) continue
        for (const front of fronts) {
          const squared = front.position.distanceToSquared(viewer)
          if (squared < SHARP_DISTANCE * SHARP_DISTANCE && movies[front.movieIndex].posterUrl) {
            close.push({ front, distance: Math.sqrt(squared) })
          }
        }
      }
      const nearest = close.sort((a, b) => a.distance - b.distance).slice(0, SHARP_COUNT)
      const wanted = new Set(nearest.map(({ front }) => front.movieIndex))
      slots.filter((slot) => slot.movieIndex >= 0 && !wanted.has(slot.movieIndex)).forEach(clear)

      // only a couple of new pictures per pass, so no single frame has much to upload
      let started = 0
      for (const { front, distance } of nearest) {
        if (started === NEW_PICTURES_PER_PASS) break
        if (slots.some((slot) => slot.movieIndex === front.movieIndex)) continue
        const slot = slots.find((candidate) => candidate.movieIndex < 0)
        if (!slot) break
        started++
        start(slot, front, distance)
      }

      function start(slot: (typeof slots)[number], front: Front, distance: number) {
      const { movieIndex, matrix } = front
      const request = ++slot.request
      slot.movieIndex = movieIndex
      const url = movies[movieIndex].posterUrl!
      loadImage(distance < CLOSE_DISTANCE ? url : url.replace('/w342/', '/w185/'), (image) => {
        // the slot may have moved on while this was downloading
        if (slot.request !== request) return
        const texture = new THREE.Texture(image)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        texture.needsUpdate = true
        slot.material.map = texture
        // a hair in front of the ordinary cover it replaces
        slot.mesh.matrix.copy(matrix).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0008))
        slot.mesh.matrixWorldNeedsUpdate = true
        slot.mesh.visible = true
      })
      }
    },
    dispose() {
      slots.forEach((slot) => {
        clear(slot)
        slot.material.dispose()
      })
      geometry.dispose()
      blank.dispose()
    },
  }
}

function MovieCases({ movies, placements, atlas }: {
  movies: Movie[]
  placements: Placement[]
  atlas: Atlas
}) {
  const covers = useRef<THREE.Group>(null)
  const closeUps = useRef<THREE.Group>(null)
  const frame = useRef(0)
  const built = useRef<{ cases: ReturnType<typeof createCases>; sharp: ReturnType<typeof createSharpCovers> } | null>(null)

  useEffect(() => {
    const cases = createCases(movies, placements, atlas)
    const sharp = createSharpCovers(movies)
    built.current = { cases, sharp }
    const coverGroup = covers.current!
    const closeUpGroup = closeUps.current!
    cases.groups.forEach(({ group }) => coverGroup.add(group))
    sharp.meshes.forEach((mesh) => closeUpGroup.add(mesh))
    return () => {
      built.current = null
      coverGroup.clear()
      closeUpGroup.clear()
      cases.dispose()
      sharp.dispose()
    }
  }, [movies, placements, atlas])

  useFrame(({ camera }) => {
    if (!built.current || (frame.current++ % FRAMES_BETWEEN_PASSES !== 0 && !culling.showAll)) return
    showNearbyRuns(built.current.cases.groups, camera.position)
    built.current.sharp.update(built.current.cases.groups, camera.position)
  })

  return (
    <>
      <group ref={covers} name={MOVIE_GROUP} />
      <group ref={closeUps} />
    </>
  )
}

function showNearbyRuns(groups: ReturnType<typeof createCases>['groups'], viewer: THREE.Vector3) {
  for (const { run, group } of groups) group.visible = canSee(run.edge.from, run.edge.to, viewer)
}

export default memo(MovieCases)
