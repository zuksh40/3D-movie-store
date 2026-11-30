import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { culling } from './Culled'
import { pendingImages } from './posters'

// The first time anything is drawn, its pictures are sent to the graphics card and its shader is
// built, which can freeze the screen for seconds. So before the doors open, every part of the store
// is drawn once behind the loading screen: no walking into a new aisle and stalling.

// opens anyway if a picture never arrives
const LONGEST_WAIT = 20000
const FRAMES_TO_SHOW_ALL = 8

// Nearly everything in the store stays where it is put, yet each frame its place would be worked
// out afresh. This settles it once. Anything that moves is marked with userData.moves.
function freeze(scene: THREE.Scene) {
  scene.updateMatrixWorld(true)
  scene.traverse((object) => {
    if (!object.userData.moves) object.matrixAutoUpdate = false
  })
}

export default function WarmUp({ isReady, onDone }: { isReady: () => boolean; onDone: () => void }) {
  const state = useRef({ step: 'waiting' as 'waiting' | 'showing' | 'drawing' | 'done', frames: 0, started: 0 })
  const skipped = useRef<THREE.Object3D[]>([])

  useFrame(({ gl, scene }) => {
    const warm = state.current
    if (warm.step === 'waiting') {
      warm.started ||= performance.now()
      const waited = performance.now() - warm.started
      if (waited > LONGEST_WAIT || (isReady() && pendingImages() === 0)) {
        culling.showAll = true
        warm.step = 'showing'
        warm.frames = 0
      }
    } else if (warm.step === 'showing') {
      // give every part of the store time to make itself visible
      if (++warm.frames < FRAMES_TO_SHOW_ALL) return
      scene.traverse((object) => {
        // what is behind the visitor must be drawn too
        if (object.frustumCulled) {
          object.frustumCulled = false
          skipped.current.push(object)
        }
        const material = (object as THREE.Mesh).material
        for (const one of Array.isArray(material) ? material : material ? [material] : []) {
          const map = (one as THREE.MeshBasicMaterial).map
          if (map?.image) gl.initTexture(map)
        }
      })
      warm.step = 'drawing'
      warm.frames = 0
    } else if (warm.step === 'drawing') {
      if (++warm.frames < 2) return
      skipped.current.forEach((object) => {
        object.frustumCulled = true
      })
      skipped.current = []
      freeze(scene)
      culling.showAll = false
      warm.step = 'done'
      onDone()
    }
  })

  return null
}
