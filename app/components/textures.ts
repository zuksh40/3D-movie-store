import * as THREE from 'three'

// Surface textures drawn in code, so the project needs no image files

// repeatable "random" numbers, so the store looks the same on every visit
function createRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function createTiledTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  draw(canvas.getContext('2d')!, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

// brown wood with the grain running horizontally
export function createWoodTexture() {
  return createTiledTexture(512, (ctx, size) => {
    const random = createRandom(7)
    ctx.fillStyle = '#7a4a25'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 220; i++) {
      const y = random() * size
      const wave = random() * 2
      ctx.strokeStyle = random() > 0.4
        ? `rgba(48, 24, 8, ${0.12 + random() * 0.25})`
        : `rgba(190, 132, 78, ${0.1 + random() * 0.18})`
      ctx.lineWidth = 0.5 + random() * 2.5
      ctx.beginPath()
      // whole sine periods, so the left and right edges meet
      for (let x = 0; x <= size; x += 16) ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 4 + i) * wave)
      ctx.stroke()
    }
  })
}

export function createCarpetTexture() {
  return createTiledTexture(256, (ctx, size) => {
    const random = createRandom(11)
    ctx.fillStyle = '#8e0f18'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(210, 45, 55, 0.35)' : 'rgba(55, 0, 6, 0.35)'
      ctx.fillRect(random() * size, random() * size, 2, 2)
    }
  })
}

// one square of a suspended ceiling, like in a hospital
export function createCeilingTexture() {
  return createTiledTexture(256, (ctx, size) => {
    const random = createRandom(3)
    ctx.fillStyle = '#e9e9e4'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = 'rgba(120, 120, 112, 0.25)'
      ctx.fillRect(random() * size, random() * size, 2, 2)
    }
    ctx.strokeStyle = '#b9bab5'
    ctx.lineWidth = 6
    ctx.strokeRect(0, 0, size, size)
  })
}
