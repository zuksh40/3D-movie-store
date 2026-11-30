import { useEffect, useMemo } from 'react'
import type * as THREE from 'three'

// Draws a texture once per set of inputs, and frees it afterwards
export function useDrawnTexture(create: () => THREE.Texture, repeatX = 1, repeatY = 1, key = '') {
  const texture = useMemo(() => {
    const map = create()
    map.repeat.set(repeatX, repeatY)
    return map
    // `create` may be a new function on every render, so `key` says when to redraw
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeatX, repeatY, key])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

// textures that many shelves use are drawn once and kept for as long as the page is open
const shared = new Map<string, THREE.Texture>()

export function useSharedTexture(key: string, create: () => THREE.Texture, repeatX = 1, repeatY = 1) {
  return useMemo(() => {
    let texture = shared.get(key)
    if (!texture) {
      texture = create()
      texture.repeat.set(repeatX, repeatY)
      shared.set(key, texture)
    }
    return texture
    // `key` says which texture this is
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
