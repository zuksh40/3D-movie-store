import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { CEILING_HEIGHT, type StoreLayout } from './dimensions'
import { StoreSurface, setPanels } from './lighting'

type Part = { y: number; size: [number, number, number]; offsets: number[] }

const FRAME: Part = { y: -0.008, size: [0.66, 0.016, 1.26], offsets: [0] }
const DIFFUSER: Part = { y: -0.018, size: [0.58, 0.006, 1.18], offsets: [0] }
const DIVIDERS: Part = { y: -0.023, size: [0.01, 0.004, 1.18], offsets: [-0.097, 0.097] }

// the same part of every ceiling panel, drawn in one go
function PanelParts({ panels, part, children }: {
  panels: StoreLayout['lights']
  part: Part
  children: React.ReactNode
}) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current!
    const object = new THREE.Object3D()
    let next = 0
    for (const { x, z, alongX } of panels) {
      for (const offset of part.offsets) {
        // dividers sit across the panel's width, which turns with the panel
        object.position.set(x + (alongX ? 0 : offset), CEILING_HEIGHT + part.y, z - (alongX ? offset : 0))
        object.rotation.set(0, alongX ? Math.PI / 2 : 0, 0)
        object.updateMatrix()
        mesh.setMatrixAt(next++, object.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [panels, part])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, panels.length * part.offsets.length]}>
      <boxGeometry args={part.size} />
      {children}
    </instancedMesh>
  )
}

export default function Lights({ layout }: { layout: StoreLayout }) {
  // tells the store materials where the panels are
  useLayoutEffect(() => setPanels(layout), [layout])

  return (
    <>
      {/* metal frames */}
      <PanelParts panels={layout.lights} part={FRAME}>
        <StoreSurface color="#b9bcbd" glow={0.1} shine={0.3} />
      </PanelParts>
      {/* the glowing diffusers */}
      <PanelParts panels={layout.lights} part={DIFFUSER}>
        <meshBasicMaterial color="#fffdf3" toneMapped={false} />
      </PanelParts>
      <PanelParts panels={layout.lights} part={DIVIDERS}>
        <meshBasicMaterial color="#c9cbc4" />
      </PanelParts>
    </>
  )
}
