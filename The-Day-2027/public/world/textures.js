import * as T from '../three.js'

// Deterministic seeded PRNG so textures look crisp & consistent every load
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function configureRepeat(tex, rx = 1, ry = 1, isSRGB = false) {
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(rx, ry)
  if (isSRGB) tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

// Convert grayscale height canvas into a tangent-space normal map via Sobel filter
function heightToNormalTexture(heightCanvas, strength = 2.0, repeat = false) {
  const w = heightCanvas.width
  const h = heightCanvas.height
  const srcCtx = heightCanvas.getContext('2d')
  const src = srcCtx.getImageData(0, 0, w, h).data
  const dstCanvas = makeCanvas(w, h)
  const dstCtx = dstCanvas.getContext('2d')
  const dstImg = dstCtx.createImageData(w, h)
  const dst = dstImg.data

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w
    const wy = ((y % h) + h) % h
    return src[(wy * w + wx) * 4] / 255
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1)
      const t = sample(x, y - 1)
      const tr = sample(x + 1, y - 1)
      const l = sample(x - 1, y)
      const r = sample(x + 1, y)
      const bl = sample(x - 1, y + 1)
      const b = sample(x, y + 1)
      const br = sample(x + 1, y + 1)

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength
      const dz = 1.0
      const len = Math.hypot(dx, dy, dz) || 1
      const i = (y * w + x) * 4
      dst[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255)
      dst[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255)
      dst[i + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255)
      dst[i + 3] = 255
    }
  }
  dstCtx.putImageData(dstImg, 0, 0)
  const tex = new T.CanvasTexture(dstCanvas)
  if (repeat) {
    tex.wrapS = T.RepeatWrapping
    tex.wrapT = T.RepeatWrapping
  }
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function buildMoonTextures() {
  const w = 512
  const h = 256
  const rng = mulberry32(202701)
  const colorC = makeCanvas(w, h)
  const heightC = makeCanvas(w, h)
  const cg = colorC.getContext('2d')
  const hg = heightC.getContext('2d')

  // Bright dusty regolith base
  cg.fillStyle = '#e8e2d0'
  cg.fillRect(0, 0, w, h)
  hg.fillStyle = '#888888'
  hg.fillRect(0, 0, w, h)

  // Subtle regional brightness variation
  for (let i = 0; i < 420; i++) {
    const x = rng() * w
    const y = rng() * h
    const r = 10 + rng() * 34
    const bright = rng() > 0.45
    const g = cg.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, bright ? 'rgba(255,250,236,0.12)' : 'rgba(120,122,130,0.11)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    cg.fillStyle = g
    cg.beginPath(); cg.arc(x, y, r, 0, Math.PI * 2); cg.fill()

    const hGrad = hg.createRadialGradient(x, y, 0, x, y, r)
    hGrad.addColorStop(0, bright ? 'rgba(220,220,220,0.10)' : 'rgba(60,60,60,0.10)')
    hGrad.addColorStop(1, 'rgba(0,0,0,0)')
    hg.fillStyle = hGrad
    hg.beginPath(); hg.arc(x, y, r, 0, Math.PI * 2); hg.fill()
  }

  // Lunar maria (dark basalt seas) positioned visibly on the front hemisphere
  const maria = [
    [w * 0.48, h * 0.36, 42, 30],
    [w * 0.39, h * 0.42, 36, 32],
    [w * 0.56, h * 0.46, 30, 24],
    [w * 0.46, h * 0.54, 28, 20],
    [w * 0.62, h * 0.34, 24, 18],
    [w * 0.31, h * 0.32, 26, 22],
    [w * 0.16, h * 0.46, 34, 28],
    [w * 0.82, h * 0.48, 30, 25],
  ]
  for (const [mx, my, rx, ry] of maria) {
    cg.save()
    cg.translate(mx, my)
    cg.scale(1, ry / rx)
    const g = cg.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    g.addColorStop(0, 'rgba(84,88,100,0.72)')
    g.addColorStop(0.55, 'rgba(104,106,116,0.48)')
    g.addColorStop(1, 'rgba(120,120,128,0)')
    cg.fillStyle = g
    cg.beginPath(); cg.arc(0, 0, rx, 0, Math.PI * 2); cg.fill()
    cg.restore()

    hg.save()
    hg.translate(mx, my)
    hg.scale(1, ry / rx)
    const hGrad = hg.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    hGrad.addColorStop(0, 'rgba(40,40,40,0.42)')
    hGrad.addColorStop(1, 'rgba(128,128,128,0)')
    hg.fillStyle = hGrad
    hg.beginPath(); hg.arc(0, 0, rx, 0, Math.PI * 2); hg.fill()
    hg.restore()
  }

  // Impact craters with bright ejecta rims and shadowed bowls
  for (let i = 0; i < 240; i++) {
    const cx = rng() * w
    const cy = 14 + rng() * (h - 28)
    const cr = 1.6 + Math.pow(rng(), 2.8) * 14
    const g = cg.createRadialGradient(cx, cy, cr * 0.25, cx, cy, cr * 1.35)
    g.addColorStop(0, 'rgba(92,90,94,0.34)')
    g.addColorStop(0.62, 'rgba(115,112,110,0.22)')
    g.addColorStop(0.82, 'rgba(255,250,235,0.42)')
    g.addColorStop(1, 'rgba(255,250,235,0)')
    cg.fillStyle = g
    cg.beginPath(); cg.arc(cx, cy, cr * 1.35, 0, Math.PI * 2); cg.fill()

    const hGrad = hg.createRadialGradient(cx, cy, cr * 0.2, cx, cy, cr * 1.25)
    hGrad.addColorStop(0, 'rgba(30,30,30,0.65)')
    hGrad.addColorStop(0.68, 'rgba(80,80,80,0.35)')
    hGrad.addColorStop(0.85, 'rgba(245,245,245,0.75)')
    hGrad.addColorStop(1, 'rgba(128,128,128,0)')
    hg.fillStyle = hGrad
    hg.beginPath(); hg.arc(cx, cy, cr * 1.25, 0, Math.PI * 2); hg.fill()
  }

  // Bright Tycho-like crater ray bursts
  for (const [rx, ry] of [[w * 0.44, h * 0.68], [w * 0.59, h * 0.31]]) {
    cg.save()
    cg.translate(rx, ry)
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + rng() * 0.2
      const len = 18 + rng() * 34
      cg.strokeStyle = 'rgba(255,250,235,0.12)'
      cg.lineWidth = 1.2 + rng() * 2.2
      cg.beginPath(); cg.moveTo(0, 0); cg.lineTo(Math.cos(a) * len, Math.sin(a) * len); cg.stroke()
    }
    cg.restore()
  }

  const moonMap = new T.CanvasTexture(colorC)
  moonMap.colorSpace = T.SRGBColorSpace
  moonMap.needsUpdate = true
  const moonNormal = heightToNormalTexture(heightC, 2.2, false)
  return { moonMap, moonNormal }
}

function buildBrickTextures() {
  const s = 512
  const rng = mulberry32(4207)
  const colorC = makeCanvas(s, s)
  const heightC = makeCanvas(s, s)
  const roughC = makeCanvas(s, s)
  const cg = colorC.getContext('2d')
  const hg = heightC.getContext('2d')
  const rg = roughC.getContext('2d')

  // Dark aged mortar base
  cg.fillStyle = '#3b2116'
  cg.fillRect(0, 0, s, s)
  hg.fillStyle = '#252525'
  hg.fillRect(0, 0, s, s)
  rg.fillStyle = '#f2f2f2'
  rg.fillRect(0, 0, s, s)

  const rows = 24
  const cols = 8
  const bh = s / rows
  const bw = s / cols
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5)
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset + 1.5
      const y = r * bh + 1.5
      const w = bw - 3
      const h = bh - 3
      const shade = 0.72 + rng() * 0.42
      const red = Math.min(255, Math.round(148 * shade))
      const green = Math.min(255, Math.round((70 + rng() * 20) * shade))
      const blue = Math.min(255, Math.round((44 + rng() * 14) * shade))
      cg.fillStyle = `rgb(${red},${green},${blue})`
      cg.fillRect(x, y, w, h)

      const hv = Math.round(155 + rng() * 80)
      hg.fillStyle = `rgb(${hv},${hv},${hv})`
      hg.fillRect(x, y, w, h)

      const rv = Math.round(195 + rng() * 48)
      rg.fillStyle = `rgb(${rv},${rv},${rv})`
      rg.fillRect(x, y, w, h)
    }
  }

  // Subtle weathered soot & moss streaks
  for (let i = 0; i < 65; i++) {
    const x = rng() * s
    const y = rng() * s
    const w = 8 + rng() * 28
    const h = 36 + rng() * 140
    const g = cg.createLinearGradient(x, y, x, y + h)
    g.addColorStop(0, 'rgba(32,20,14,0)')
    g.addColorStop(0.4, rng() > 0.25 ? 'rgba(32,18,12,0.28)' : 'rgba(42,48,28,0.22)')
    g.addColorStop(1, 'rgba(32,20,14,0)')
    cg.fillStyle = g
    cg.fillRect(x, y, w, h)
  }

  return {
    brickMap: configureRepeat(new T.CanvasTexture(colorC), 2, 2, true),
    brickNormal: configureRepeat(heightToNormalTexture(heightC, 2.8, true), 2, 2, false),
    brickRoughness: configureRepeat(new T.CanvasTexture(roughC), 2, 2, false),
  }
}

function buildGoldTextures() {
  const s = 512
  const rng = mulberry32(9901)
  const colorC = makeCanvas(s, s)
  const heightC = makeCanvas(s, s)
  const roughC = makeCanvas(s, s)
  const cg = colorC.getContext('2d')
  const hg = heightC.getContext('2d')
  const rg = roughC.getContext('2d')

  cg.fillStyle = '#c98e23'
  cg.fillRect(0, 0, s, s)
  hg.fillStyle = '#404040'
  hg.fillRect(0, 0, s, s)
  rg.fillStyle = '#707070'
  rg.fillRect(0, 0, s, s)

  const grid = 16
  const tile = s / grid
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const v = 0.86 + rng() * 0.26
      const red = Math.min(255, Math.round(238 * v))
      const green = Math.min(255, Math.round(186 * v))
      const blue = Math.min(255, Math.round(58 * v))
      const x = c * tile + 1
      const y = r * tile + 1
      cg.fillStyle = `rgb(${red},${green},${blue})`
      cg.fillRect(x, y, tile - 2, tile - 2)

      // Subtle hammered gold leaf sheen
      const hv = Math.round(180 + rng() * 55)
      hg.fillStyle = `rgb(${hv},${hv},${hv})`
      hg.fillRect(x + 1, y + 1, tile - 4, tile - 4)

      const rv = Math.round(42 + rng() * 58)
      rg.fillStyle = `rgb(${rv},${rv},${rv})`
      rg.fillRect(x, y, tile - 2, tile - 2)
    }
  }

  // Fine horizontal embossed relief bands
  for (let y = 0; y < s; y += 64) {
    cg.fillStyle = 'rgba(255,226,130,0.22)'
    cg.fillRect(0, y, s, 4)
    hg.fillStyle = '#f2f2f2'
    hg.fillRect(0, y, s, 4)
  }

  return {
    goldMap: configureRepeat(new T.CanvasTexture(colorC), 3, 2, true),
    goldNormal: configureRepeat(heightToNormalTexture(heightC, 1.9, true), 3, 2, false),
    goldRoughness: configureRepeat(new T.CanvasTexture(roughC), 3, 2, false),
  }
}

function buildBambooAndWoodTextures() {
  const s = 512
  const rng = mulberry32(5512)

  // Woven bamboo walls
  const bamC = makeCanvas(s, s)
  const bamH = makeCanvas(s, s)
  const bcg = bamC.getContext('2d')
  const bhg = bamH.getContext('2d')
  bcg.fillStyle = '#3a2717'
  bcg.fillRect(0, 0, s, s)
  bhg.fillStyle = '#353535'
  bhg.fillRect(0, 0, s, s)

  const strip = 16
  for (let y = 0; y < s; y += strip) {
    for (let x = 0; x < s; x += strip) {
      const horiz = ((x / strip + y / strip) | 0) % 2 === 0
      const shade = 0.78 + rng() * 0.34
      const r = Math.round((horiz ? 112 : 90) * shade)
      const g = Math.round((horiz ? 78 : 62) * shade)
      const b = Math.round((horiz ? 46 : 36) * shade)
      bcg.fillStyle = `rgb(${r},${g},${b})`
      bcg.fillRect(x + 1, y + 1, strip - 2, strip - 2)
      bhg.fillStyle = horiz ? '#d8d8d8' : '#9c9c9c'
      bhg.fillRect(x + 1, y + 1, strip - 2, strip - 2)
    }
  }

  // Thatched roof texture
  const thaC = makeCanvas(s, s)
  const thaH = makeCanvas(s, s)
  const tcg = thaC.getContext('2d')
  const thg = thaH.getContext('2d')
  tcg.fillStyle = '#2d2015'
  tcg.fillRect(0, 0, s, s)
  thg.fillStyle = '#404040'
  thg.fillRect(0, 0, s, s)
  for (let i = 0; i < 4200; i++) {
    const x = rng() * s
    const y = rng() * s
    const len = 14 + rng() * 28
    const shade = 0.65 + rng() * 0.55
    tcg.strokeStyle = `rgb(${Math.round(86 * shade)},${Math.round(62 * shade)},${Math.round(38 * shade)})`
    tcg.lineWidth = 1.5 + rng() * 1.8
    tcg.beginPath(); tcg.moveTo(x, y); tcg.lineTo(x + (rng() - 0.5) * 4, y + len); tcg.stroke()
    const hv = Math.round(120 + rng() * 120)
    thg.strokeStyle = `rgb(${hv},${hv},${hv})`
    thg.lineWidth = 1.5
    thg.beginPath(); thg.moveTo(x, y); thg.lineTo(x + (rng() - 0.5) * 4, y + len); thg.stroke()
  }

  // Dark weathered teak wood planks
  const woodC = makeCanvas(s, s)
  const wcg = woodC.getContext('2d')
  wcg.fillStyle = '#332216'
  wcg.fillRect(0, 0, s, s)
  for (let y = 0; y < s; y += 32) {
    const shade = 0.78 + rng() * 0.34
    wcg.fillStyle = `rgb(${Math.round(78 * shade)},${Math.round(52 * shade)},${Math.round(34 * shade)})`
    wcg.fillRect(0, y + 1, s, 30)
    for (let k = 0; k < 18; k++) {
      wcg.strokeStyle = `rgba(30,18,10,${0.12 + rng() * 0.2})`
      wcg.lineWidth = 1
      const gy = y + 3 + rng() * 25
      wcg.beginPath(); wcg.moveTo(0, gy); wcg.lineTo(s, gy + (rng() - 0.5) * 4); wcg.stroke()
    }
  }

  return {
    bambooMap: configureRepeat(new T.CanvasTexture(bamC), 2, 1, true),
    bambooNormal: configureRepeat(heightToNormalTexture(bamH, 2.2, true), 2, 1, false),
    thatchMap: configureRepeat(new T.CanvasTexture(thaC), 2, 2, true),
    thatchNormal: configureRepeat(heightToNormalTexture(thaH, 2.5, true), 2, 2, false),
    woodMap: configureRepeat(new T.CanvasTexture(woodC), 1, 1, true),
  }
}

function buildTerrainTextures() {
  const s = 512
  const rng = mulberry32(7731)
  const colorC = makeCanvas(s, s)
  const heightC = makeCanvas(s, s)
  const cg = colorC.getContext('2d')
  const hg = heightC.getContext('2d')

  cg.fillStyle = '#b4aba4'
  cg.fillRect(0, 0, s, s)
  hg.fillStyle = '#808080'
  hg.fillRect(0, 0, s, s)

  for (let i = 0; i < 3600; i++) {
    const x = rng() * s
    const y = rng() * s
    const r = 2 + rng() * 14
    const bright = rng() > 0.5
    cg.fillStyle = bright ? 'rgba(230,224,214,0.09)' : 'rgba(60,54,48,0.12)'
    cg.beginPath(); cg.arc(x, y, r, 0, Math.PI * 2); cg.fill()
    hg.fillStyle = bright ? 'rgba(220,220,220,0.10)' : 'rgba(40,40,40,0.10)'
    hg.beginPath(); hg.arc(x, y, r, 0, Math.PI * 2); hg.fill()
  }

  return {
    terrainMap: configureRepeat(new T.CanvasTexture(colorC), 16, 16, true),
    terrainNormal: configureRepeat(heightToNormalTexture(heightC, 2.4, true), 16, 16, false),
  }
}

function buildWaterNormalTexture() {
  const s = 256
  const heightC = makeCanvas(s, s)
  const hg = heightC.getContext('2d')
  const img = hg.createImageData(s, s)
  const d = img.data

  // Seamless periodic multi-wave field (exact integer frequencies for zero tile seams)
  const waves = [
    [2, 1, 0.34, 0.2],
    [-3, 2, 0.25, 1.4],
    [1, -4, 0.22, 2.8],
    [5, 3, 0.14, 0.9],
    [-4, -5, 0.12, 4.1],
    [7, -2, 0.09, 2.1],
    [-2, 8, 0.08, 5.2],
    [6, 7, 0.06, 1.7],
  ]

  for (let y = 0; y < s; y++) {
    const v = (y / s) * Math.PI * 2
    for (let x = 0; x < s; x++) {
      const u = (x / s) * Math.PI * 2
      let h = 0
      for (const [fx, fy, amp, ph] of waves) {
        h += Math.sin(u * fx + v * fy + ph) * amp
      }
      const val = Math.max(0, Math.min(255, Math.round((h * 0.42 + 0.5) * 255)))
      const i = (y * s + x) * 4
      d[i] = d[i + 1] = d[i + 2] = val
      d[i + 3] = 255
    }
  }
  hg.putImageData(img, 0, 0)
  return configureRepeat(heightToNormalTexture(heightC, 2.4, true), 7, 7, false)
}

function buildFoliageTextures() {
  // Feathery arching palm frond (alpha-cutout card)
  const fw = 256
  const fh = 512
  const fc = makeCanvas(fw, fh)
  const fg = fc.getContext('2d')
  fg.clearRect(0, 0, fw, fh)

  // Central stem (rachis)
  const stemG = fg.createLinearGradient(0, fh, 0, 20)
  stemG.addColorStop(0, '#364428')
  stemG.addColorStop(1, '#263a24')
  fg.strokeStyle = stemG
  fg.lineWidth = 7
  fg.lineCap = 'round'
  fg.beginPath()
  fg.moveTo(fw / 2, fh - 6)
  fg.quadraticCurveTo(fw / 2 + 4, fh * 0.48, fw / 2, 18)
  fg.stroke()

  // Narrow curving leaflet pairs
  const pairs = 34
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1) // 0 = base, 1 = tip
    const y = fh - 32 - t * (fh - 58)
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 116 + 10
    const droop = 18 + (1 - t) * 26
    for (const side of [-1, 1]) {
      const green = 42 + Math.round(t * 28 + (i % 3) * 6)
      const red = 24 + Math.round(t * 14)
      fg.fillStyle = `rgba(${red},${green},${28 + Math.round(t * 10)},0.96)`
      fg.beginPath()
      fg.moveTo(fw / 2, y)
      fg.quadraticCurveTo(fw / 2 + side * span * 0.56, y - 10, fw / 2 + side * span, y + droop)
      fg.quadraticCurveTo(fw / 2 + side * span * 0.52, y + 6, fw / 2, y + 6)
      fg.closePath()
      fg.fill()
    }
  }
  const palmFrondMap = new T.CanvasTexture(fc)
  palmFrondMap.colorSpace = T.SRGBColorSpace
  palmFrondMap.needsUpdate = true

  // Dense leafy tropical cluster (alpha-cutout card)
  const ls = 256
  const lc = makeCanvas(ls, ls)
  const lg = lc.getContext('2d')
  lg.clearRect(0, 0, ls, ls)
  const rng = mulberry32(3141)
  for (let i = 0; i < 68; i++) {
    const a = rng() * Math.PI * 2
    const r = Math.sqrt(rng()) * 84
    const lx = ls / 2 + Math.cos(a) * r
    const ly = ls / 2 + Math.sin(a) * r
    const size = 18 + rng() * 24
    const rot = rng() * Math.PI * 2
    const shade = 0.65 + rng() * 0.6
    lg.save()
    lg.translate(lx, ly)
    lg.rotate(rot)
    lg.fillStyle = `rgba(${Math.round(28 * shade)},${Math.round(58 * shade)},${Math.round(38 * shade)},0.95)`
    lg.beginPath()
    lg.ellipse(0, 0, size * 0.45, size, 0, 0, Math.PI * 2)
    lg.fill()
    lg.restore()
  }
  const leafClusterMap = new T.CanvasTexture(lc)
  leafClusterMap.colorSpace = T.SRGBColorSpace
  leafClusterMap.needsUpdate = true

  return { palmFrondMap, leafClusterMap }
}

function buildSprites() {
  const makeGlow = (inner, mid) => {
    const c = makeCanvas(128, 128)
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62)
    grad.addColorStop(0, inner)
    grad.addColorStop(0.28, mid)
    grad.addColorStop(0.64, mid.replace(/[\d.]+\)$/, '0.09)'))
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    const tex = new T.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }

  // 4-point optical sparkle for Shwedagon's diamond orb (seinbu)
  const fc = makeCanvas(128, 128)
  const fg = fc.getContext('2d')
  const coreG = fg.createRadialGradient(64, 64, 1, 64, 64, 34)
  coreG.addColorStop(0, 'rgba(255,255,245,1)')
  coreG.addColorStop(0.35, 'rgba(255,232,140,0.65)')
  coreG.addColorStop(1, 'rgba(255,200,80,0)')
  fg.fillStyle = coreG
  fg.fillRect(0, 0, 128, 128)
  fg.save()
  fg.translate(64, 64)
  for (let i = 0; i < 4; i++) {
    fg.rotate(Math.PI / 2)
    const sg = fg.createLinearGradient(0, 0, 62, 0)
    sg.addColorStop(0, 'rgba(255,252,220,0.95)')
    sg.addColorStop(1, 'rgba(255,220,130,0)')
    fg.fillStyle = sg
    fg.beginPath(); fg.moveTo(0, -3); fg.lineTo(62, 0); fg.lineTo(0, 3); fg.closePath(); fg.fill()
  }
  fg.restore()

  // Mist texture
  const mc = makeCanvas(256, 256)
  const mg = mc.getContext('2d')
  const mGrad = mg.createRadialGradient(128, 128, 12, 128, 128, 124)
  mGrad.addColorStop(0, 'rgba(218,188,176,0.28)')
  mGrad.addColorStop(0.5, 'rgba(130,122,170,0.12)')
  mGrad.addColorStop(1, 'rgba(0,0,0,0)')
  mg.fillStyle = mGrad
  mg.fillRect(0, 0, 256, 256)

  // Translucent wispy night cloud texture
  const cc = makeCanvas(256, 128)
  const cg = cc.getContext('2d')
  const rng = mulberry32(8080)
  for (let i = 0; i < 24; i++) {
    const x = 44 + rng() * 168
    const y = 36 + rng() * 54
    const rx = 24 + rng() * 44
    const g = cg.createRadialGradient(x, y, 2, x, y, rx)
    g.addColorStop(0, 'rgba(195,200,232,0.18)')
    g.addColorStop(0.55, 'rgba(135,132,178,0.09)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    cg.fillStyle = g
    cg.beginPath(); cg.ellipse(x, y, rx, rx * 0.48, 0, 0, Math.PI * 2); cg.fill()
  }

  return {
    glowTex: makeGlow('rgba(255,248,215,1)', 'rgba(255,180,95,0.48)'),
    softLightTex: makeGlow('rgba(255,240,185,0.95)', 'rgba(255,165,65,0.34)'),
    starFlareTex: new T.CanvasTexture(fc),
    mistTex: new T.CanvasTexture(mc),
    cloudTex: new T.CanvasTexture(cc),
  }
}

export function createWorldTextures() {
  return {
    ...buildMoonTextures(),
    ...buildBrickTextures(),
    ...buildGoldTextures(),
    ...buildBambooAndWoodTextures(),
    ...buildTerrainTextures(),
    waterNormal: buildWaterNormalTexture(),
    ...buildFoliageTextures(),
    ...buildSprites(),
  }
}
