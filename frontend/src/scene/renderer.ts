import { Application, Rectangle, Sprite, Texture } from 'pixi.js'
import { loadImage, people, props, type Frame } from './atlas'
import { canvas, ground, gatepost, railing, tablePiece, wash } from './ground'
import type { Position } from '../types'

export interface Camera extends Position { scale: number }
export interface Placement extends Position {
  texture: Texture
  width: number
  height: number
  depth: number
  opacity?: number
  tint?: number
  flip?: boolean
  tilt?: number
}

function slice(image: Texture, frame: Frame) {
  return new Texture({ source: image.source, frame: new Rectangle(...frame) })
}

function cut<T extends Record<string, Frame>>(source: Texture, frames: T) {
  return Object.fromEntries(Object.entries(frames).map(([name, frame]) => [name, slice(source, frame)])) as Record<keyof T, Texture>
}

export async function artwork() {
  const [actors, objects, lattice] = await Promise.all(['actors', 'props', 'lattice'].map(loadImage))
  const glow = canvas(192, 192)
  wash(glow, 96, 96, 96, 96, '#fe912f9c')
  const shadow = canvas(128, 64)
  wash(shadow, 64, 32, 64, 32, '#0a0505e6')
  const ring = (dashed: boolean) => {
    const c = canvas(144, 60)
    c.lineWidth = 3
    if (dashed) c.setLineDash([21, 11])
    c.strokeStyle = dashed ? '#f2cb81dd' : '#fbd896'
    c.beginPath()
    c.ellipse(72, 30, 68, 27, 0, 0, Math.PI * 2)
    c.stroke()
    return Texture.from(c.canvas)
  }
  const beam = canvas(352, 54)
  beam.fillStyle = '#1d1112'
  beam.fillRect(0, 1, 352, 52)
  beam.fillStyle = '#6a402b'
  beam.fillRect(0, 4, 352, 42)
  beam.fillStyle = '#9b6949'
  beam.fillRect(0, 4, 352, 12)
  beam.fillStyle = '#392322'
  for (const u of [19, 29, 312, 322]) beam.fillRect(u, 3, 6, 46)
  const a = Texture.from(actors), b = Texture.from(objects)
  // Fine brushwork and alpha edges otherwise shimmer at game scale.
  a.source.autoGenerateMipmaps = true
  b.source.autoGenerateMipmaps = true
  const items = cut(b, props)
  const frames = cut(a, people)
  const floor = Texture.from(ground(objects, lattice))
  const materials = [a, b, floor, Texture.from(shadow.canvas), Texture.from(glow.canvas),
    Texture.from(railing(1)), Texture.from(railing(-1)), Texture.from(gatepost()),
    ring(true), ring(false), Texture.from(beam.canvas), Texture.from(tablePiece(false)), Texture.from(tablePiece(true))]
  // The slices meet on exact texel boundaries and have independent depth keys.
  const counter = Array.from({ length: 5 }, (_, i) => {
    const [x,y,w,h] = props.counter
    const start = Math.round(i * w / 5)
    return slice(b, [x + start, y, Math.round((i+1) * w / 5) - start, h])
  })
  return { items, frames, floor, counter, shadow: materials[3], glow: materials[4],
    railR: materials[5], railL: materials[6], post: materials[7], dashed: materials[8], selected: materials[9],
    beam: materials[10], candle: materials[11], vase: materials[12], dispose: () => materials.forEach(t => t.destroy(true)) }
}
export type Art = Awaited<ReturnType<typeof artwork>>

// The same sorted display list also works on machines where WebGL is disabled.
export async function makeRenderer() {
  const app = new Application()
  const pool: Sprite[] = []
  let fallback: CanvasRenderingContext2D | null = null
  try {
    await app.init({ autoStart: false, background: '#121c25', antialias: true, autoDensity: true })
  } catch {
    fallback = canvas(1, 1)
  }
  const element = fallback?.canvas ?? app.canvas
  element.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  return {
    element,
    resize(w: number, h: number, dpr: number) {
      if (fallback) {
        element.width = Math.round(w * dpr)
        element.height = Math.round(h * dpr)
      } else app.renderer.resize(w, h, dpr)
    },
    paint(list: Placement[], camera: Camera, ratio: number) {
      list.sort((a, b) => a.depth - b.depth)
      if (fallback) {
        const c = fallback
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.fillStyle = '#121c25'
        c.fillRect(0, 0, element.width, element.height)
        c.setTransform(camera.scale * ratio, 0, 0, camera.scale * ratio, camera.x * ratio, camera.y * ratio)
        for (const p of list) {
          const f = p.texture.frame
          c.save()
          c.translate(p.x, p.y)
          if (p.flip) c.scale(-1, 1)
          if (p.tilt) c.rotate(p.tilt)
          if (p.tint === 0x170d0b) c.filter = 'brightness(0)'
          c.globalAlpha = p.opacity ?? 1
          c.drawImage(p.texture.source.resource, f.x, f.y, f.width, f.height,
            -p.width / 2, -p.height, p.width, p.height)
          c.restore()
        }
        return
      }
      app.stage.position.set(camera.x, camera.y)
      app.stage.scale.set(camera.scale)
      for (let i = 0; i < list.length; i++) {
        const p = list[i]
        let sprite = pool[i]
        if (!sprite) {
          sprite = new Sprite()
          sprite.anchor.set(.5, 1)
          app.stage.addChild(sprite)
          pool.push(sprite)
        }
        sprite.visible = true
        sprite.texture = p.texture
        sprite.tint = p.tint ?? 0xffffff
        sprite.position.set(p.x, p.y)
        sprite.scale.set(p.width / p.texture.width * (p.flip ? -1 : 1), p.height / p.texture.height)
        sprite.rotation = p.tilt ?? 0
        sprite.alpha = p.opacity ?? 1
      }
      for (let i = list.length; i < pool.length; i++) pool[i].visible = false
      app.render()
    },
    dispose() {
      element.remove()
      if (!fallback) app.destroy(false, { children: true })
    },
  }
}
