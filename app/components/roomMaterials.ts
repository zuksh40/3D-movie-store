import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// A soft studio drawn once, for gold and gloss in the winner's room to reflect.
// Without something to mirror, polished metal looks flat and dark.
export function useReflections() {
  const gl = useThree((state) => state.gl)
  const target = useMemo(() => {
    const generator = new THREE.PMREMGenerator(gl)
    const studio = new RoomEnvironment()
    const result = generator.fromScene(studio, 0.04)
    studio.dispose()
    generator.dispose()
    return result
  }, [gl])
  useEffect(() => () => target.dispose(), [target])
  return target.texture
}

// builds a set of materials or shapes once, and frees them all afterwards
export function useDisposableSet<T extends Record<string, { dispose: () => void }>>(create: () => T, key: unknown): T {
  // `create` is a new function on every render, so `key` says when to build again
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const set = useMemo(create, [key])
  useEffect(() => () => Object.values(set).forEach((item) => item.dispose()), [set])
  return set
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}
