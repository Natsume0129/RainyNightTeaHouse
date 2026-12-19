import { props } from './atlas'
import { project } from './projection'

type Paint = CanvasRenderingContext2D
type Rand = () => number

export function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

export function wash(c: Paint, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function surface(c: Paint, rand: Rand, wood: boolean) {
  const limit = wood ? 690 : 1860
  const width = wood ? 15 : 30
  c.save()
  c.transform(1, .5, -1, .5, 1024, 288)
  c.fillStyle = wood ? '#372720' : '#263039'
  c.fillRect(-650, -650, 2600, 2600)
  for (let y = wood ? 83 : -620; y < limit; y += width) {
    for (let x = (wood ? -80 : -710) - rand() * 90; x < limit;) {
      const length = wood ? 127 + rand() * 98 : 44 + Math.round(rand() * 3) * 13
      const tone = Math.round(rand() * (wood ? 19 : 15))
      c.fillStyle = wood ? 'rgb(' + [84 + tone, 63 + tone, 52 + tone].join(',') + ')'
        : 'rgb(' + [52 + tone, 63 + tone, 74 + tone].join(',') + ')'
      c.fillRect(x, y, length - .8, width - .8)
      c.fillStyle = wood ? '#edc3933b' : '#cce1ed30'
      c.fillRect(x, y, length - 1, .8)
      c.fillRect(x, y, .65, width - 1)
      c.fillStyle = '#180f0f26'
      c.fillRect(x, y + width - 1.7, length, 1)
      for (let i = 0; i < (wood ? 66 : 12); i++) {
        const u = x + rand() * length
        const v = y + rand() * width
        c.fillStyle = rand() > .53 ? '#ffe0b51f' : '#1d162124'
        c.fillRect(u, v, Math.min(x + length - u, (wood ? 54 : 10) * rand()), rand() * (wood ? 1.4 : 2))
      }
      if (wood) {
        c.fillStyle = '#221b1a94'
        c.fillRect(x + 3, y + 2, 1.6, 1.6)
        c.fillRect(x + 3, y + width - 4, 1.6, 1.6)
        const knot = x + length * (.2 + rand() * .5)
        for (let ring = 0; ring < 5; ring++) {
          c.strokeStyle = ring % 2 ? '#edbc8b1a' : '#29171235'
          c.lineWidth = .75
          c.beginPath()
          c.ellipse(knot, y + width / 2, 2 + ring * (2 + rand() * 5), .9 + ring * .95, 0, 0, 2 * Math.PI)
          c.stroke()
        }
        for (let j = 0; j < 8; j++) {
          const v = y + 2 + rand() * 10
          c.beginPath()
          c.moveTo(x, v)
          c.bezierCurveTo(knot, v - 5, knot, v + 5, x + length, v - .5)
          c.stroke()
        }
      }
      x += length
    }
  }
  c.restore()
}

function room(c: Paint) {
  c.beginPath()
  for (const [x,y] of [[3.5,3.5],[15.5,3.5],[15.5,12.5],[28.5,12.5],[28.5,28.5],[3.5,28.5]]) {
    const s = project({ x, y })
    c.lineTo(s.x, s.y)
  }
  c.closePath()
}

function lattice(c: Paint, image: HTMLImageElement, x: number, y: number, cells: number, dir: number, height: number) {
  const base = project({ x, y })
  const sx = cells * 24 / 1802, sy = height / 540
  c.save()
  c.translate(base.x, base.y)
  // Align the two stone feet on the world grid without tilting vertical posts.
  c.transform(dir * sx, sx * .5 - sy * 229 / 1802, 0, sy, 0, 0)
  c.drawImage(image, -125, -540)
  c.restore()
}

function stairs(c: Paint, x: number, y: number, dir: number) {
  const s = project({x, y})
  c.save()
  c.translate(s.x, s.y)
  c.transform(dir, .5, -dir, .5, 0, 0)
  for (let j = 0; j < 5; j++) {
    const dy = 7 * j
    c.fillStyle = j % 2 ? '#776a5e' : '#71675f'
    c.fillRect(0, dy, 72, 7)
    c.fillStyle = '#b5a088'
    c.fillRect(0, dy + 5, 72, .8)
    c.fillStyle = '#322b29'
    c.fillRect(0, dy + 6, 72, 1.4)
    c.fillRect(j % 2 ? 26 : 49, dy, .7, 6)
  }
  c.restore()
}

// Soft pools of light and interrupted shadows follow the planks, never the camera.
function windowLight(c: Paint, x: number, y: number, dir: number, length: number) {
  c.save()
  c.translate(x, y)
  c.transform(dir, .5, -dir, .5, 0, 0)
  const falloff = c.createLinearGradient(0, 0, 0, 116)
  falloff.addColorStop(0, '#ffb06355')
  falloff.addColorStop(.4, '#f7a75320')
  falloff.addColorStop(1, '#ffbd8600')
  c.fillStyle = falloff
  for (let i = 6; i < length - 8; i += 18) c.fillRect(i, 0, 15, 116)
  c.restore()
}

function teaPennant(c: Paint, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.transform(1, .32, 0, 1, 0, 0)
  c.fillStyle = '#2b1d1a'
  c.fillRect(-29, -4, 58, 5)
  c.fillStyle = '#b77e4a'
  c.fillRect(-29, -4, 58, 1)
  const silk = c.createLinearGradient(-20, 0, 20, 0)
  silk.addColorStop(0, '#643228')
  silk.addColorStop(.25, '#a45232')
  silk.addColorStop(.65, '#823527')
  silk.addColorStop(1, '#532522')
  c.fillStyle = silk
  c.beginPath()
  c.moveTo(-21, 0)
  c.lineTo(21, 0)
  c.lineTo(21, 65)
  c.lineTo(0, 76)
  c.lineTo(-21, 65)
  c.fill()
  c.strokeStyle = '#daad66'
  c.lineWidth = .9
  c.strokeRect(-18, 4, 36, 55)
  c.fillStyle = '#edc98d'
  c.font = 'bold 31px KaiTi, STKaiti, serif'
  c.textAlign = 'center'
  c.fillText('茶', 0, 42)
  c.restore()
}

function wetStone(c: Paint, rand: Rand, x: number, y: number, warmth: boolean) {
  wash(c, x, y, 88, 63, warmth ? '#d5854239' : '#82b0c02b')
  for (let i = 0; i < 92; i++) {
    const v = rand() * 80
    const u = rand() * (14 + v * .28)
    c.fillStyle = warmth ? '#f2be7b30' : '#9fc2d42b'
    c.fillRect(x + (rand() - .5) * (v + 9) - u / 2, y + v, u, .35 + rand())
  }
}

function willow(c: Paint, rand: Rand, x: number, y: number) {
  c.save()
  c.translate(x, y)
  const colors = ['#747548', '#445446', '#465439', '#657042', '#879062']
  for (let branch = 0; branch < 44; branch++) {
    const u = rand() * 236, v = rand() * 67 + u*.43
    const length = 45 + rand() * 137
    c.strokeStyle = '#313c31'
    c.lineWidth = .6 + rand()
    c.beginPath()
    c.moveTo(u + 28, v-32)
    c.quadraticCurveTo(u - 12, v, u-18, v + length)
    c.stroke()
    const frequency = 6 + rand() * 4
    for (let i = 0; i < length; i += frequency) {
      const dir = Math.round(i/frequency) % 2 ? 1 : -1
      const lx = u - 18 * Math.sqrt(i/length)
      const ly = v + i - 12
      const reach = dir * (5 + 9 * rand())
      c.fillStyle = colors[Math.floor(rand() * colors.length)]
      c.beginPath()
      c.moveTo(lx,ly)
      c.quadraticCurveTo(lx+reach,ly+4,lx+reach*.8,ly+21)
      c.quadraticCurveTo(lx+reach*.5,ly+8,lx,ly)
      c.fill()
    }
  }
  c.restore()
}

// The narrow alley is framed by the roof of the adjoining building, below the playable street.
function eaves(c: Paint, wall: HTMLImageElement, x: number, y: number, dir: number) {
  c.save()
  // Leave both entrances, the well and the street patrol route clear.
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dir * 360, y - 180)
  c.lineTo(x + dir * 670, y - 25)
  c.lineTo(x + dir * 670, y + 330)
  c.lineTo(x, y + 330)
  c.clip()
  c.translate(x, y)
  c.transform(dir, -.5, 0, 1, 0, 0)
  c.fillStyle = '#101c26'
  c.fillRect(-8, 0, 680, 360)
  c.beginPath()
  c.rect(-5, -8, 675, 360)
  c.clip()
  c.transform(.35, -.05, 0, .35, 0, 0)
  for (let row = 8; row >= 0; row--) c.drawImage(wall, -76, 58 * row)
  c.fillStyle = '#0c20356e'
  c.fillRect(0, 0, 2000, 1300)
  c.restore()
}

// The ground plate is built once. Walkable positions, textures and lighting share one projection.
export function ground(atlas: HTMLImageElement, wall: HTMLImageElement) {
  const c = canvas(3072, 2304)
  c.scale(1.5, 1.5)
  let seed = 42
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  surface(c, rand, false)
  for (let i = 0; i < 1000; i++) {
    wash(c, rand() * 2048, rand() * 1536, 8 + rand() * 55, 1 + rand() * 17, i % 4 ? '#08122335' : '#b8d8e530')
  }
  c.fillStyle = '#09182520'
  c.fillRect(0, 0, 2048, 1536)
  const plant = (key: 'bamboo'|'plum'|'jars', x: number, y: number, width: number, dir = 1) => {
    const f = props[key], h = f[3] / f[2] * width
    c.save()
    c.translate(x, y)
    c.scale(dir, 1)
    wash(c, 0, -3, width * .55, width * .2, '#091414aa')
    c.drawImage(atlas, ...f, -width / 2, -h, width, h)
    c.restore()
  }
  // A second row of dark, distant shops and foliage frames the courtyard.
  c.save()
  c.filter = 'brightness(43%) saturate(48%)'
  for (let i = -2; i < 5; i++) lattice(c, wall, 8 + i * 13, -3.5, 13, 1, 142)
  for (let i = 0; i < 4; i++) lattice(c, wall, -4, -7 + i * 12, 12, -1, 135)
  c.restore()
  for (let i = 0; i < 26; i++) {
    const a = project({x: i * 1.7, y: 1 + rand() * 1.5})
    const b = project({x: 1.5 + rand() * 1.5, y: i * 1.1})
    plant(i % 5 ? 'bamboo' : 'plum', a.x, a.y, 80 + rand() * 100, i % 2 ? 1 : -1)
    plant(i % 6 ? 'bamboo' : 'plum', b.x, b.y, 82 + rand() * 120, i % 2 ? -1 : 1)
  }
  for (let i = 0; i < 7; i++) {
    const a = project({ x: 16 + i * 1.85, y: 10 + rand() })
    plant(i % 3 ? 'bamboo' : 'plum', a.x, a.y, 120 + rand() * 75, i % 2 ? -1 : 1)
  }
  const haze = c.createLinearGradient(0, 478, 0, 759)
  haze.addColorStop(0, '#0e1b29ac')
  haze.addColorStop(1, '#0e1b2900')
  c.fillStyle = haze
  c.fillRect(0, 0, 2048, 759)
  wash(c, 530, 768, 138, 97, '#db7b3a35')
  wash(c, 1560, 879, 150, 93, '#8bb2d630')
  wetStone(c,  rand, 588, 795, true)
  wetStone(c,  rand, 710, 830, true)
  wetStone(c,  rand, 1267, 872, true)
  wetStone(c,  rand, 1440, 865, false)
  wetStone(c,  rand, 421, 744, false)
  wetStone(c,  rand, 798, 942, false)
  eaves(c, wall, 1334, 1087, 1)
  eaves(c, wall, 355, 1060, -1)
  // A side-house sits in the non-walkable strip between backyard and street.
  c.save()
  c.beginPath()
  for (const [x,y] of [[28.5,24.5],[39.5,24.5],[39.5,28.5],[28.5,28.5]]) {
    const pt = project({x,y})
    c.lineTo(pt.x,pt.y)
  }
  c.closePath()
  c.clip()
  eaves(c, wall, 1336, 1032, -1)
  c.restore()
  c.save()
  room(c)
  c.lineWidth = 18
  c.strokeStyle = '#202329'
  c.stroke()
  c.lineWidth = 10
  c.strokeStyle = '#736052'
  c.stroke()
  c.clip()
  surface(c, rand, true)
  c.fillStyle = '#28191847'
  c.fillRect(0, 0, 2048, 1536)
  wash(c, 879, 553, 172, 132, '#1a0f1159')
  wash(c, 1153, 486, 233, 155, '#1e1316b1')
  wash(c, 984, 592, 182, 123, '#ffca8061')
  wash(c, 694, 587, 135, 88, '#ffaf5843')
  wash(c, 1179, 757, 130, 90, '#feb46740')
  wash(c, 931, 715, 125, 89, '#efa26248')
  wash(c, 844, 866, 193, 106, '#161c267a')
  wash(c, 628, 702, 125, 62, '#94a7bd27')
  windowLight(c, 1024, 372, -1, 600)
  windowLight(c, 1096, 624, 1, 312)
  // Broken patches of wear soften long seams without adding a specular highlight.
  for (let i = 0; i < 4200; i++) {
    c.fillStyle = i % 2 ? '#edd4b219' : '#22151626'
    const x = rand() * 980 + 429, y = rand() * 582 + 377
    c.beginPath()
    c.ellipse(x, y, rand() * 6, .3 + rand() * .55, .47, 0, 2 * Math.PI)
    c.fill()
  }
  room(c)
  c.lineWidth = 50
  c.strokeStyle = '#1a0d101f'
  c.stroke()
  c.restore()
  stairs(c, 12.5, 28.5, 1)
  stairs(c, 28.5, 14.5, -1)
  lattice(c, wall, 3.5, 3.5, 12, 1, 138)
  lattice(c, wall, 3.5, 3.5, 12.5, -1, 140)
  lattice(c, wall, 3.5, 16, 12.5, -1, 140)
  lattice(c, wall, 15.5, 12.5, 13, 1, 140)
  plant('jars', 1100, 442, 146)
  plant('jars', 929, 453, 133, -1)
  plant('bamboo', 1264, 509, 75, -1)
  plant('bamboo', 778, 508, 63)
  plant('bamboo', 469, 669, 108)
  plant('bamboo', 1360, 763, 81, -1)
  teaPennant(c, 1188, 350)
  plant('plum', 1435, 667, 189)
  plant('bamboo', 1513, 716, 111)
  plant('bamboo', 1470, 898, 127, -1)
  plant('plum', 1405, 931, 179, -1)
  plant('bamboo', 1353, 940, 82)
  plant('bamboo', 385, 844, 113, -1)
  plant('plum', 1701, 945, 222, -1)
  willow(c, rand, 1373, 348)
  wash(c, 1095, 399, 251, 181, '#21131557')
  wash(c, 721, 544, 194, 152, '#ffb96119')
  wash(c, 1014, 573, 223, 140, '#fbc78220')
  c.fillStyle = '#15131c1c'
  c.fillRect(0, 0, 2048, 1536)
  return c.canvas
}

export function railing(dir: number) {
  const c = canvas(166, 178)
  c.scale(2, 2)
  c.translate(dir === 1 ? 5 : 77, 44)
  c.transform(dir, .5, 0, 1, 0, 0)
  c.fillStyle = '#31211f'
  c.fillRect(0, -6, 72, 7)
  c.fillRect(0, -30, 72, 5)
  c.fillStyle = '#996549'
  c.fillRect(0, -31, 72, 1.8)
  c.fillRect(0, -7, 72, 1.5)
  for (let u = 1; u < 72; u += 18) {
    c.fillStyle = '#4b3026'
    c.fillRect(u, -26, 3, 20)
    c.fillRect(u, -18, 18, 2)
    c.fillRect(u + 8, -25, 2, 8)
    c.fillStyle = '#83543d'
    c.fillRect(u, -26, 1, 20)
  }
  for (const u of [0,72]) {
    c.fillStyle = '#392220'
    c.fillRect(u-4, -39, 8, 39)
    c.fillStyle = '#714633'
    c.fillRect(u-4, -39, 5, 39)
    c.fillStyle = '#b7845d'
    c.fillRect(u-5, -40, 10, 2)
    c.fillStyle = '#342625'
    c.fillRect(u-5, -34, 10, 2)
  }
  return c.canvas
}

export function gatepost() {
  const c = canvas(58, 184)
  c.scale(2, 2)
  c.fillStyle = '#281b19'
  c.fillRect(11, 4, 10, 84)
  c.fillStyle = '#73402b'
  c.fillRect(12, 5, 6, 81)
  c.fillStyle = '#b16c41'
  c.fillRect(12, 5, 1.2, 81)
  c.fillStyle = '#392320'
  c.fillRect(0, 8, 27, 6)
  c.fillStyle = '#976643'
  c.fillRect(0, 7, 27, 2)
  c.fillRect(10, 3, 12, 2)
  c.fillStyle = '#362829'
  c.fillRect(9, 81, 14, 9)
  c.fillStyle = '#9a846d'
  c.fillRect(9, 80, 14, 2)
  return c.canvas
}

export function tablePiece(flower: boolean) {
  const c = canvas(108, 128)
  c.scale(4, 4)
  c.translate(13, 28)
  if (flower) {
    c.strokeStyle = '#4f3125'
    c.lineWidth = .9
    for (const [x,y] of [[-9,-19], [4,-25], [10,-16], [-4,-23]]) {
      c.beginPath()
      c.moveTo(0,-7)
      c.quadraticCurveTo(x*.2, -17, x, y)
      c.stroke()
      for (let j = 0; j < 6; j++) {
        c.fillStyle = j % 2 ? '#f9d7ad' : '#f3bfa4'
        c.beginPath()
        c.arc(x + Math.cos(j * 2.3) * 2, y + Math.sin(j * 2.3) * 2, .9, 0, Math.PI*2)
        c.fill()
      }
    }
    c.fillStyle = '#75847b'
    c.fillRect(-2, -11, 4, 5)
    const glaze = c.createLinearGradient(-5,0,5,0)
    glaze.addColorStop(0, '#d6d5b7')
    glaze.addColorStop(.38, '#8a9984')
    glaze.addColorStop(1, '#3c4c43')
    c.fillStyle = glaze
    c.beginPath()
    c.ellipse(0, -4, 5, 5, 0, 0, Math.PI * 2)
    c.fill()
  } else {
    c.fillStyle = '#3b2418'
    c.fillRect(-1.7, -12, 3.4, 12)
    for (const [y,r] of [[0,6],[-9,7],[-12,5]]) {
      c.fillStyle = '#97603a'
      c.beginPath()
      c.ellipse(0,y,r,2,0,0,Math.PI*2)
      c.fill()
      c.strokeStyle = '#543621'
      c.stroke()
    }
    c.fillStyle = '#ffce69'
    c.beginPath()
    c.moveTo(0,-23)
    c.bezierCurveTo(10,-10,-9,-9,0,-23)
    c.fill()
    c.fillStyle = '#fffabd'
    c.fillRect(-.8, -17, 1.6, 4)
  }
  return c.canvas
}
