import * as T from '../three.js'

const pi = Math.PI

// ==========================================================
// SHWEDAGON GOLDEN PAGODA, PYATTHAT PAVILIONS & YANGON LIGHTS
// ==========================================================
export function buildShwedagonRealm(space, textures, getTerrainHeight) {
  const goldMat = new T.MeshStandardMaterial({
    map: textures.goldMap,
    normalMap: textures.goldNormal,
    normalScale: new T.Vector2(0.7, 0.7),
    roughnessMap: textures.goldRoughness,
    color: 0xffd260,
    emissive: 0xa6620a,
    emissiveIntensity: 0.42,
    metalness: 0.86,
    roughness: 0.28,
    envMapIntensity: 1.55,
  })
  const darkRoofMat = new T.MeshStandardMaterial({
    color: 0x3b2416,
    emissive: 0x261208,
    emissiveIntensity: 0.35,
    roughness: 0.75,
    metalness: 0.25,
  })
  const marbleMat = new T.MeshStandardMaterial({
    color: 0xd9cdb8,
    emissive: 0x362412,
    emissiveIntensity: 0.28,
    roughness: 0.55,
  })
  const glowWindowMat = new T.MeshBasicMaterial({ color: 0xffca6b })

  const baseX = 24
  const baseZ = -19
  const baseY = getTerrainHeight(baseX, baseZ) - 0.38

  const shwe = new T.Group()
  shwe.position.set(baseX, baseY, baseZ)

  // Stepped octagonal marble & gold terrace platform
  const terrace1 = new T.Mesh(new T.CylinderGeometry(9.2, 10.6, 1.35, 8), marbleMat)
  terrace1.position.y = 0.65
  shwe.add(terrace1)
  const terraceTrim = new T.Mesh(new T.CylinderGeometry(9.35, 9.35, 0.22, 8), goldMat)
  terraceTrim.position.y = 1.38
  shwe.add(terraceTrim)

  const oct1 = new T.Mesh(new T.CylinderGeometry(5.6, 6.7, 1.35, 8), goldMat)
  oct1.position.y = 2.0
  shwe.add(oct1)
  const oct2 = new T.Mesh(new T.CylinderGeometry(4.4, 5.4, 1.15, 8), goldMat)
  oct2.position.y = 3.2
  shwe.add(oct2)

  // Authentic multi-ring Shwedagon bell-and-spire LatheGeometry profile
  const stupaPts = [
    new T.Vector2(4.15, 0.0),
    new T.Vector2(3.95, 0.45),
    new T.Vector2(3.45, 0.85), // lotus base
    new T.Vector2(3.75, 1.15),
    new T.Vector2(3.15, 1.75),
    new T.Vector2(2.75, 2.55), // inverted/upright lotus mouldings
    new T.Vector2(2.90, 2.85),
    new T.Vector2(2.45, 3.65),
    new T.Vector2(2.22, 4.75), // bell dome (khaung-laung-bon)
    new T.Vector2(1.88, 5.65),
    new T.Vector2(1.48, 6.55),
    new T.Vector2(1.56, 6.72), // phaung-yit horizontal ring 1
    new T.Vector2(1.26, 7.25),
    new T.Vector2(1.34, 7.42), // ring 2
    new T.Vector2(1.04, 8.05),
    new T.Vector2(1.10, 8.20), // ring 3
    new T.Vector2(0.82, 8.95),
    new T.Vector2(0.68, 9.85), // lotus petals
    new T.Vector2(0.58, 10.6), // banana bud (hnga-pyaw-bu)
    new T.Vector2(0.32, 11.7),
    new T.Vector2(0.18, 12.6),
    new T.Vector2(0.11, 13.4),
    new T.Vector2(0.03, 14.2),
  ]
  const stupaGeo = new T.LatheGeometry(stupaPts, 32)
  const stupa = new T.Mesh(stupaGeo, goldMat)
  stupa.position.y = 3.65
  shwe.add(stupa)

  // Openwork Hti umbrella crown (tiered gold rings & delicate ribs)
  for (let i = 0; i < 6; i++) {
    const ry = 16.45 + i * 0.25
    const rr = 0.72 - i * 0.1
    const ring = new T.Mesh(new T.TorusGeometry(rr, 0.04, 6, 18), goldMat)
    ring.rotation.x = pi / 2
    ring.position.y = ry
    shwe.add(ring)
  }

  // Sparkling diamond orb (Seinbu) at the apex
  const seinbu = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.starFlareTex,
      color: 0xfff6cf,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  seinbu.position.set(0, 18.25, 0)
  seinbu.scale.set(4.6, 4.6, 1)
  shwe.add(seinbu)

  // 4 Cardinal Pyatthat Shrine Pavilions (multi-tiered Burmese gabled roofs)
  for (let s = 0; s < 4; s++) {
    const a = (s * pi) / 2
    const pav = new T.Group()
    pav.position.set(Math.sin(a) * 6.9, 1.38, Math.cos(a) * 6.9)
    pav.rotation.y = a

    const interior = new T.Mesh(new T.BoxGeometry(2.1, 1.4, 1.45), glowWindowMat)
    interior.position.y = 0.7
    pav.add(interior)

    for (const px of [-1.25, -0.45, 0.45, 1.25]) {
      const col = new T.Mesh(new T.CylinderGeometry(0.08, 0.09, 1.55, 6), goldMat)
      col.position.set(px, 0.76, 0.85)
      pav.add(col)
    }

    // 3 tiered overhanging Pyatthat roofs
    for (let tier = 0; tier < 3; tier++) {
      const rw = 3.2 - tier * 0.72
      const rd = 2.4 - tier * 0.52
      const roof = new T.Mesh(new T.ConeGeometry(Math.max(rw, rd) * 0.68, 0.85, 4), tier === 2 ? goldMat : darkRoofMat)
      roof.rotation.y = pi / 4
      roof.scale.set(rw / Math.max(rw, rd) * 1.1, 1, rd / Math.max(rw, rd) * 1.1)
      roof.position.y = 1.82 + tier * 0.62
      pav.add(roof)
      const trim = new T.Mesh(new T.BoxGeometry(rw * 1.02, 0.09, rd * 1.02), goldMat)
      trim.position.y = 1.44 + tier * 0.62
      pav.add(trim)
    }
    const finial = new T.Mesh(new T.ConeGeometry(0.14, 1.1, 8), goldMat)
    finial.position.y = 3.95
    pav.add(finial)
    shwe.add(pav)
  }

  // 12 Satellite Golden Stupas around platform edge
  const satPts = stupaPts.map((p) => new T.Vector2(p.x * 0.24, p.y * 0.27))
  const satGeo = new T.LatheGeometry(satPts, 14)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * pi * 2 + 0.14
    const r = i % 2 === 0 ? 8.15 : 8.55
    const sat = new T.Mesh(satGeo, goldMat)
    sat.position.set(Math.cos(a) * r, 1.38, Math.sin(a) * r)
    sat.scale.setScalar(i % 2 === 0 ? 1.0 : 0.78)
    shwe.add(sat)
  }

  // Southern illuminated stairway (tazaung) descending Singuttara Hill
  const stairs = new T.Mesh(new T.BoxGeometry(2.6, 0.4, 9.2), marbleMat)
  stairs.position.set(0, -1.0, 12.6)
  stairs.rotation.x = 0.34
  shwe.add(stairs)
  for (const sx of [-1.25, 1.25]) {
    const rail = new T.Mesh(new T.BoxGeometry(0.24, 0.8, 9.2), goldMat)
    rail.position.set(sx, -0.7, 12.6)
    rail.rotation.x = 0.34
    shwe.add(rail)
  }

  // Soft radiant golden aura & warm floodlights
  const shwedagonAura = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.softLightTex,
      color: 0xffb83c,
      transparent: true,
      opacity: 0.48,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  shwedagonAura.position.set(0, 9.0, 0)
  shwedagonAura.scale.set(32, 32, 1)
  shwe.add(shwedagonAura)

  const shweLight1 = new T.PointLight(0xffcb5c, 4.2, 48)
  shweLight1.position.set(-4, 12, 8)
  shwe.add(shweLight1)
  const shweLight2 = new T.PointLight(0xffa438, 2.8, 36)
  shweLight2.position.set(6, 7, -6)
  shwe.add(shweLight2)
  space.add(shwe)

  // Yangon Cityscape silhouettes with warm glowing window rows along eastern waterfront
  const bldgMat = new T.MeshStandardMaterial({ color: 0x0e1830, roughness: 0.88, metalness: 0.15 })
  const cityPts = []
  const cityCols = []
  const cityPhases = []
  const rand = Math.random
  for (let i = 0; i < 28; i++) {
    const bx = 29 + rand() * 24
    const bz = -6 + rand() * 26
    const gy = Math.max(0.2, getTerrainHeight(bx, bz))
    const bw = 1.5 + rand() * 2.4
    const bd = 1.5 + rand() * 2.4
    const bh = 2.0 + Math.pow(rand(), 1.5) * 6.8
    const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), bldgMat)
    b.position.set(bx, gy + bh / 2 - 0.3, bz)
    space.add(b)
    // Add realistic window grid lights on building facades
    const rows = Math.max(2, Math.floor(bh / 0.85))
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < 3; rx++) {
        if (rand() < 0.35) continue
        const wy = gy + 0.4 + ry * 0.8
        const wx = bx + (rx - 1) * (bw * 0.32)
        const wz = bz + bd / 2 + 0.06
        cityPts.push(wx, wy, wz)
        const cp = rand()
        if (cp < 0.65) cityCols.push(1.0, 0.78, 0.38)
        else if (cp < 0.88) cityCols.push(1.0, 0.56, 0.25)
        else cityCols.push(0.55, 0.86, 1.0)
        cityPhases.push(rand() * 6.28)
      }
    }
  }
  // Distant waterfront lights
  for (let i = 0; i < 160; i++) {
    const a = -0.95 + rand() * 1.9
    const r = 30 + rand() * 30
    const lx = Math.cos(a) * r + 4
    const lz = Math.sin(a) * r + 2
    cityPts.push(lx, Math.max(0.5, getTerrainHeight(lx, lz)) + 0.4 + rand() * 1.4, lz)
    if (rand() < 0.76) cityCols.push(1.0, 0.74, 0.34)
    else cityCols.push(0.68, 0.86, 1.0)
    cityPhases.push(rand() * 6.28)
  }

  const cg = new T.BufferGeometry()
  cg.setAttribute('position', new T.Float32BufferAttribute(cityPts, 3))
  cg.setAttribute('aColor', new T.Float32BufferAttribute(cityCols, 3))
  cg.setAttribute('aPhase', new T.Float32BufferAttribute(cityPhases, 1))
  const cityLightMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uRatio: { value: Math.min(devicePixelRatio || 1, 1.75) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aPhase;
      uniform float uTime; uniform float uRatio;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = 0.65 + 0.35 * sin(uTime * 1.7 + aPhase * 2.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (2.4 + fract(aPhase) * 2.0) * uRatio * (70.0 / max(-mv.z, 8.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vColor, smoothstep(0.5, 0.04, d) * vAlpha);
      }
    `,
  })
  space.add(new T.Points(cg, cityLightMat))

  return {
    update(timeSec) {
      cityLightMat.uniforms.uTime.value = timeSec
      shwedagonAura.material.opacity = 0.44 + 0.08 * Math.sin(timeSec * 1.35)
      seinbu.material.opacity = 0.8 + 0.2 * Math.sin(timeSec * 2.8)
    },
    setPixelRatio(ratio) {
      cityLightMat.uniforms.uRatio.value = ratio
    },
  }
}

// ==========================================================
// BAGAN TEMPLES (WEATHEREAD BRICK PBR, ARCHED NICHES & MIST)
// ==========================================================
function buildCruciformTemple(brickMat, goldMat, glowMat) {
  const g = new T.Group()
  // Cruciform stepped main hall
  const core = new T.Mesh(new T.BoxGeometry(2.7, 1.15, 2.7), brickMat)
  core.position.y = 0.56
  g.add(core)

  // 4 projecting entrance porches with recessed glowing arched shrines
  for (let s = 0; s < 4; s++) {
    const a = (s * pi) / 2
    const porch = new T.Group()
    porch.rotation.y = a
    const pBody = new T.Mesh(new T.BoxGeometry(1.3, 0.96, 0.72), brickMat)
    pBody.position.set(0, 0.48, 1.56)
    porch.add(pBody)
    const pRoof = new T.Mesh(new T.ConeGeometry(0.86, 0.65, 4), brickMat)
    pRoof.rotation.y = pi / 4
    pRoof.position.set(0, 1.24, 1.54)
    porch.add(pRoof)
    const glow = new T.Mesh(new T.PlaneGeometry(0.56, 0.68), glowMat)
    glow.position.set(0, 0.44, 1.94)
    porch.add(glow)
    const arch = new T.Mesh(new T.TorusGeometry(0.30, 0.06, 6, 12, pi), brickMat)
    arch.position.set(0, 0.58, 1.95)
    porch.add(arch)
    g.add(porch)
  }

  // 3 stepped terraces with corner stupas
  const t2 = new T.Mesh(new T.BoxGeometry(2.05, 0.68, 2.05), brickMat)
  t2.position.y = 1.44
  g.add(t2)
  const t3 = new T.Mesh(new T.BoxGeometry(1.48, 0.54, 1.48), brickMat)
  t3.position.y = 2.02
  g.add(t3)
  for (const cx of [-0.74, 0.74]) {
    for (const cz of [-0.74, 0.74]) {
      const cs = new T.Mesh(new T.ConeGeometry(0.15, 0.66, 8), brickMat)
      cs.position.set(cx, 2.48, cz)
      g.add(cs)
      const tip = new T.Mesh(new T.ConeGeometry(0.05, 0.24, 6), goldMat)
      tip.position.set(cx, 2.86, cz)
      g.add(tip)
    }
  }

  // Curved fluted Sikhara tower + golden Hti finial
  const sikharaPts = [
    new T.Vector2(0.72, 0),
    new T.Vector2(0.68, 0.65),
    new T.Vector2(0.56, 1.4),
    new T.Vector2(0.38, 2.1),
    new T.Vector2(0.24, 2.55),
    new T.Vector2(0.08, 3.05),
  ]
  const tower = new T.Mesh(new T.LatheGeometry(sikharaPts, 8), brickMat)
  tower.position.y = 2.25
  g.add(tower)
  const spire = new T.Mesh(new T.ConeGeometry(0.24, 1.05, 10), goldMat)
  spire.position.y = 5.45
  g.add(spire)
  return g
}

function buildBellStupa(brickMat, goldMat, isGold) {
  const g = new T.Group()
  const mat = isGold ? goldMat : brickMat
  const b1 = new T.Mesh(new T.BoxGeometry(2.5, 0.65, 2.5), brickMat)
  b1.position.y = 0.32
  g.add(b1)
  const b2 = new T.Mesh(new T.BoxGeometry(1.9, 0.55, 1.9), brickMat)
  b2.position.y = 0.90
  g.add(b2)
  const b3 = new T.Mesh(new T.CylinderGeometry(0.88, 1.02, 0.42, 8), mat)
  b3.position.y = 1.38
  g.add(b3)

  const bellPts = [
    new T.Vector2(0.82, 0),
    new T.Vector2(0.72, 0.45),
    new T.Vector2(0.52, 1.05),
    new T.Vector2(0.36, 1.55),
    new T.Vector2(0.22, 2.15),
    new T.Vector2(0.11, 2.85),
    new T.Vector2(0.02, 3.5),
  ]
  const bell = new T.Mesh(new T.LatheGeometry(bellPts, 18), mat)
  bell.position.y = 1.56
  g.add(bell)
  const hti = new T.Mesh(new T.ConeGeometry(0.14, 0.65, 8), goldMat)
  hti.position.y = 5.02
  g.add(hti)
  return g
}

export function buildBaganRealm(space, textures, getTerrainHeight) {
  const brickMat = new T.MeshStandardMaterial({
    map: textures.brickMap,
    normalMap: textures.brickNormal,
    normalScale: new T.Vector2(1.15, 1.15),
    roughnessMap: textures.brickRoughness,
    color: 0xd08962,
    emissive: 0x451c08,
    emissiveIntensity: 0.38,
    roughness: 0.88,
  })
  const goldMat = new T.MeshStandardMaterial({
    map: textures.goldMap,
    normalMap: textures.goldNormal,
    color: 0xffcf5a,
    emissive: 0x8f520c,
    emissiveIntensity: 0.56,
    metalness: 0.82,
    roughness: 0.3,
  })
  const glowMat = new T.MeshBasicMaterial({ color: 0xffb34e })

  const specs = [
    [-19, -6, 2.35, 'cruciform'],
    [-27, -13, 2.05, 'goldBell'],
    [-23, 2, 1.55, 'cruciform'],
    [-32, -4, 1.65, 'brickBell'],
    [-19, -16, 1.48, 'goldBell'],
    [-36, -15, 1.9, 'cruciform'],
    [-29, -22, 1.58, 'brickBell'],
    [-39, -6, 1.35, 'goldBell'],
    [-22, 10, 1.25, 'brickBell'],
    [-31, 7, 1.42, 'cruciform'],
    [-42, -19, 1.65, 'goldBell'],
    [-16, -23, 1.18, 'brickBell'],
    [-35, -26, 1.38, 'cruciform'],
    [-26, -29, 1.22, 'goldBell'],
    [-44, -10, 1.32, 'brickBell'],
    [-38, 4, 1.2, 'brickBell'],
  ]

  specs.forEach(([x, z, s, kind], idx) => {
    const tp =
      kind === 'cruciform'
        ? buildCruciformTemple(brickMat, goldMat, glowMat)
        : buildBellStupa(brickMat, goldMat, kind === 'goldBell')
    const gy = Math.max(0.2, getTerrainHeight(x, z))
    tp.position.set(x, gy - 0.32, z)
    tp.rotation.y = (idx * 0.72) % pi
    tp.scale.setScalar(s)
    space.add(tp)
  })

  // Warm ground floodlight lighting on hero Bagan temples
  const heroLight = new T.PointLight(0xff9c38, 3.6, 38)
  heroLight.position.set(-18, 6.2, -4)
  space.add(heroLight)
  const midLight = new T.PointLight(0xff7e30, 2.4, 34)
  midLight.position.set(-30, 5.8, -14)
  space.add(midLight)

  const baganGlow = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.softLightTex,
      color: 0xff8b36,
      transparent: true,
      opacity: 0.38,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  baganGlow.position.set(-20, 5.0, -7)
  baganGlow.scale.set(24, 15, 1)
  space.add(baganGlow)

  // 9 drifting translucent valley mist ribbons weaving around temples
  const mistSprites = []
  const rand = Math.random
  for (let i = 0; i < 9; i++) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: textures.mistTex,
        color: 0xdba89a,
        transparent: true,
        opacity: 0.24 + rand() * 0.14,
        depthWrite: false,
      })
    )
    const baseX = -17 - rand() * 25
    const baseZ = -24 + rand() * 32
    m.position.set(baseX, Math.max(1.8, getTerrainHeight(baseX, baseZ) + 1.2), baseZ)
    m.scale.set(22 + rand() * 14, 5.4 + rand() * 2.6, 1)
    mistSprites.push({ sprite: m, baseX, phase: rand() * 6.28, speed: 0.08 + rand() * 0.08 })
    space.add(m)
  }

  return {
    update(timeSec) {
      for (const m of mistSprites) {
        m.sprite.position.x = m.baseX + Math.sin(timeSec * m.speed + m.phase) * 4.2
      }
    },
  }
}

// ==========================================================
// INLE STILT VILLAGE, TRADITIONAL BOATS & LOTUS CLUSTERS
// ==========================================================
export function buildInleRealm(space, textures) {
  const bambooMat = new T.MeshStandardMaterial({
    map: textures.bambooMap,
    normalMap: textures.bambooNormal,
    normalScale: new T.Vector2(0.9, 0.9),
    roughness: 0.9,
  })
  const thatchMat = new T.MeshStandardMaterial({
    map: textures.thatchMap,
    normalMap: textures.thatchNormal,
    normalScale: new T.Vector2(1.0, 1.0),
    roughness: 0.95,
  })
  const woodMat = new T.MeshStandardMaterial({
    map: textures.woodMap,
    color: 0x5d412d,
    roughness: 0.88,
  })
  const winGlowMat = new T.MeshBasicMaterial({ color: 0xffc86b })
  const frameMat = new T.MeshStandardMaterial({ color: 0x26180f, roughness: 0.9 })

  const houses = [
    { x: 10.5, z: 12.2, w: 3.1, d: 2.3, h: 1.55, rot: -0.35 },
    { x: 15.2, z: 13.8, w: 3.9, d: 2.7, h: 1.75, rot: -0.5 },
    { x: 20.2, z: 14.8, w: 3.3, d: 2.4, h: 1.6, rot: -0.22 },
    { x: 13.0, z: 17.6, w: 3.0, d: 2.2, h: 1.48, rot: -0.4 },
    { x: 18.2, z: 19.5, w: 3.5, d: 2.5, h: 1.65, rot: -0.58 },
    { x: 8.6, z: 16.5, w: 2.7, d: 2.1, h: 1.42, rot: -0.15 },
    { x: 23.0, z: 18.2, w: 3.1, d: 2.3, h: 1.52, rot: -0.45 },
  ]

  const village = new T.Group()
  houses.forEach((hs) => {
    const hg = new T.Group()
    hg.position.set(hs.x, 0, hs.z)
    hg.rotation.y = hs.rot

    // Timber stilts + diagonal cross-bracing
    const stiltGeo = new T.CylinderGeometry(0.08, 0.09, 2.35, 6)
    for (const sx of [-hs.w * 0.44, 0, hs.w * 0.44]) {
      for (const sz of [-hs.d * 0.44, hs.d * 0.44]) {
        const stilt = new T.Mesh(stiltGeo, woodMat)
        stilt.position.set(sx, 0.72, sz)
        hg.add(stilt)
      }
    }
    const brace = new T.Mesh(new T.BoxGeometry(hs.w * 0.9, 0.07, 0.08), woodMat)
    brace.position.set(0, 0.85, hs.d * 0.44)
    brace.rotation.z = 0.36
    hg.add(brace)

    // Raised teak deck + veranda railings
    const deckW = hs.w + 1.0
    const deckD = hs.d + 1.1
    const deck = new T.Mesh(new T.BoxGeometry(deckW, 0.16, deckD), woodMat)
    deck.position.y = 1.62
    hg.add(deck)
    for (const side of [-1, 1]) {
      const railTop = new T.Mesh(new T.BoxGeometry(deckW, 0.07, 0.07), woodMat)
      railTop.position.set(0, 2.16, side * (deckD / 2 - 0.06))
      hg.add(railTop)
      for (let rp = -2; rp <= 2; rp++) {
        const post = new T.Mesh(new T.BoxGeometry(0.06, 0.56, 0.06), woodMat)
        post.position.set((rp / 2) * (deckW / 2 - 0.12), 1.9, side * (deckD / 2 - 0.06))
        hg.add(post)
      }
    }

    // Woven bamboo cabin body
    const body = new T.Mesh(new T.BoxGeometry(hs.w, hs.h, hs.d), bambooMat)
    body.position.y = 1.7 + hs.h / 2
    hg.add(body)

    // Overhanging pitched thatched roof
    const roofGeo = new T.ConeGeometry(Math.max(hs.w, hs.d) * 0.88, 1.48, 4)
    roofGeo.rotateY(pi / 4)
    const roof = new T.Mesh(roofGeo, thatchMat)
    roof.scale.set((hs.w / Math.max(hs.w, hs.d)) * 1.24, 1, (hs.d / Math.max(hs.w, hs.d)) * 1.24)
    roof.position.y = 1.7 + hs.h + 0.65
    hg.add(roof)

    // Recessed multi-pane glowing windows with wood muntins
    for (const side of [-1, 1]) {
      for (const wx of [-hs.w * 0.24, hs.w * 0.24]) {
        const wGroup = new T.Group()
        wGroup.position.set(wx, 1.7 + hs.h * 0.55, side * (hs.d / 2 + 0.02))
        if (side < 0) wGroup.rotation.y = pi
        const pane = new T.Mesh(new T.PlaneGeometry(0.64, 0.58), winGlowMat)
        wGroup.add(pane)
        const vBar = new T.Mesh(new T.BoxGeometry(0.05, 0.62, 0.04), frameMat)
        vBar.position.z = 0.02
        wGroup.add(vBar)
        const hBar = new T.Mesh(new T.BoxGeometry(0.68, 0.05, 0.04), frameMat)
        hBar.position.z = 0.02
        wGroup.add(hBar)
        hg.add(wGroup)
      }
    }

    // Hanging porch lantern glow
    const porchLamp = new T.Sprite(
      new T.SpriteMaterial({
        map: textures.softLightTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.78,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
    porchLamp.position.set(0, 2.65, hs.d * 0.68)
    porchLamp.scale.set(2.8, 2.8, 1)
    hg.add(porchLamp)

    village.add(hg)
  })

  // Connecting wooden walkways / piers
  const pier1 = new T.Mesh(new T.BoxGeometry(14.5, 0.14, 0.95), woodMat)
  pier1.position.set(14.6, 1.05, 13.8)
  pier1.rotation.y = -0.28
  village.add(pier1)
  const pier2 = new T.Mesh(new T.BoxGeometry(10.5, 0.14, 0.85), woodMat)
  pier2.position.set(16.2, 1.02, 18.2)
  pier2.rotation.y = -0.45
  village.add(pier2)

  const villLight = new T.PointLight(0xffa94d, 2.6, 26)
  villLight.position.set(15.2, 3.6, 14.5)
  village.add(villLight)
  space.add(village)

  // Traditional Inle longboats with curved hulls, thwarts, conical fishing net (saung) & brass bow lamp
  const boatConfigs = [
    { x: -3.2, z: 10.6, rot: 0.45, phase: 0.2, net: true },
    { x: 5.8, z: 5.8, rot: -0.75, phase: 1.7, net: true },
    { x: -8.6, z: 2.2, rot: 1.1, phase: 3.1, net: false },
    { x: 1.8, z: -6.8, rot: -0.22, phase: 4.5, net: false },
  ]
  const hullMat = new T.MeshStandardMaterial({ color: 0x2d1c12, roughness: 0.85 })
  const netMat = new T.MeshBasicMaterial({ color: 0x8f7450, wireframe: true, transparent: true, opacity: 0.55 })
  const boats = []
  boatConfigs.forEach((bc) => {
    const bg = new T.Group()
    bg.position.set(bc.x, 0.12, bc.z)
    bg.rotation.y = bc.rot

    // Tapered curved hull
    const hullCurve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.24, -2.35),
      new T.Vector3(0, 0.04, -1.2),
      new T.Vector3(0, 0.0, 0),
      new T.Vector3(0, 0.04, 1.2),
      new T.Vector3(0, 0.28, 2.45),
    ])
    const hull = new T.Mesh(new T.TubeGeometry(hullCurve, 18, 0.34, 8, false), hullMat)
    hull.scale.set(1.05, 0.65, 1)
    bg.add(hull)

    // Cross benches (thwarts)
    for (const tz of [-0.9, 0, 0.9]) {
      const bench = new T.Mesh(new T.BoxGeometry(0.62, 0.06, 0.18), woodMat)
      bench.position.set(0, 0.22, tz)
      bg.add(bench)
    }

    // Traditional conical bamboo fish trap / net (saung)
    if (bc.net) {
      const net = new T.Mesh(new T.ConeGeometry(0.46, 1.25, 10, 3, true), netMat)
      net.position.set(0.0, 0.62, -0.55)
      net.rotation.x = 0.72
      bg.add(net)
    }

    // Warm bow oil-lamp
    const lamp = new T.Mesh(new T.SphereGeometry(0.14, 10, 10), new T.MeshBasicMaterial({ color: 0xffe4a0 }))
    lamp.position.set(0, 0.54, 1.32)
    bg.add(lamp)
    const lampGlow = new T.Sprite(
      new T.SpriteMaterial({
        map: textures.softLightTex,
        color: 0xffb34d,
        transparent: true,
        opacity: 0.9,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
    lampGlow.position.set(0, 0.54, 1.32)
    lampGlow.scale.set(2.5, 2.5, 1)
    bg.add(lampGlow)

    boats.push({ group: bg, baseY: 0.12, phase: bc.phase, lampGlow })
    space.add(bg)
  })

  // Detailed floating lotus lily pads & multi-petal lotus blossoms
  const padMat = new T.MeshStandardMaterial({ color: 0x173d2c, roughness: 0.85, side: T.DoubleSide })
  const pinkPetalMat = new T.MeshBasicMaterial({ color: 0xff94b8, side: T.DoubleSide })
  const creamPetalMat = new T.MeshBasicMaterial({ color: 0xffe6d0, side: T.DoubleSide })
  const centerMat = new T.MeshBasicMaterial({ color: 0xffcf40 })
  const rand = Math.random

  for (let i = 0; i < 38; i++) {
    const a = rand() * pi * 2
    const r = 3.5 + rand() * 19.5
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r + 4.5
    if (x < -14 || (x > 20 && z < -4)) continue
    const pad = new T.Mesh(new T.CircleGeometry(0.32 + rand() * 0.28, 12, 0.2, pi * 1.85), padMat)
    pad.rotation.x = -pi / 2
    pad.rotation.z = rand() * pi * 2
    pad.position.set(x, 0.03, z)
    space.add(pad)
    if (rand() < 0.48) {
      const f = new T.Group()
      f.position.set(x + 0.08, 0.06, z + 0.04)
      const pMat = rand() < 0.72 ? pinkPetalMat : creamPetalMat
      for (let p = 0; p < 6; p++) {
        const petal = new T.Mesh(new T.ConeGeometry(0.08, 0.2, 4), pMat)
        petal.rotation.y = (p / 6) * pi * 2
        petal.rotation.z = 0.75
        petal.position.set(Math.cos((p / 6) * pi * 2) * 0.08, 0.08, Math.sin((p / 6) * pi * 2) * 0.08)
        f.add(petal)
      }
      const center = new T.Mesh(new T.SphereGeometry(0.05, 6, 6), centerMat)
      center.position.y = 0.09
      f.add(center)
      space.add(f)
    }
  }

  return {
    update(timeSec) {
      for (const b of boats) {
        b.group.position.y = b.baseY + Math.sin(timeSec * 1.15 + b.phase) * 0.065
        b.group.rotation.z = Math.sin(timeSec * 0.85 + b.phase) * 0.032
        b.group.rotation.x = Math.cos(timeSec * 0.72 + b.phase) * 0.022
        b.lampGlow.material.opacity = 0.82 + 0.14 * Math.sin(timeSec * 5.2 + b.phase * 3)
      }
    },
  }
}

// ==========================================================
// REALISTIC CURVED PALM TREES & SWAYING TROPICAL FOLIAGE
// ==========================================================
export function buildTreesAndFoliage(space, textures, getTerrainHeight) {
  const trunkMat = new T.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.96 })
  const frondMat = new T.MeshStandardMaterial({
    map: textures.palmFrondMap,
    alphaTest: 0.35,
    side: T.DoubleSide,
    roughness: 0.82,
    emissive: 0x0b1610,
    emissiveIntensity: 0.35,
  })
  const leafMat = new T.MeshStandardMaterial({
    map: textures.leafClusterMap,
    alphaTest: 0.32,
    side: T.DoubleSide,
    roughness: 0.88,
    emissive: 0x091410,
    emissiveIntensity: 0.35,
  })

  const frondGeo = new T.PlaneGeometry(1.45, 2.85, 1, 5)
  frondGeo.translate(0, 1.35, 0)
  // Give each palm frond card a realistic downward arch
  const fp = frondGeo.attributes.position
  for (let i = 0; i < fp.count; i++) {
    const y = fp.getY(i)
    const t = y / 2.85
    fp.setZ(i, t * t * 1.45)
    fp.setY(i, y - t * t * 0.88)
  }
  frondGeo.computeVertexNormals()

  const swayingCrowns = []
  const rand = Math.random

  // 28 realistic curved palm trees along Bagan river bend & shores
  for (let i = 0; i < 28; i++) {
    const x = -11.5 - rand() * 19
    const z = -15 + rand() * 29
    const gy = getTerrainHeight(x, z)
    if (gy < 0.08) continue
    const h = 3.5 + rand() * 2.8
    const leanX = (rand() - 0.5) * 1.4
    const leanZ = (rand() - 0.5) * 1.4

    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, -0.25, 0),
      new T.Vector3(leanX * 0.4, h * 0.45, leanZ * 0.4),
      new T.Vector3(leanX, h, leanZ),
    ])
    const trunk = new T.Mesh(new T.TubeGeometry(curve, 10, 0.12, 6, false), trunkMat)
    trunk.position.set(x, gy, z)
    space.add(trunk)

    const crown = new T.Group()
    crown.position.set(x + leanX, gy + h, z + leanZ)
    const count = 8 + Math.floor(rand() * 3)
    for (let f = 0; f < count; f++) {
      const frond = new T.Mesh(frondGeo, frondMat)
      frond.rotation.y = (f / count) * pi * 2 + rand() * 0.25
      frond.rotation.x = 0.65 + (f % 3) * 0.26
      frond.scale.setScalar(0.85 + rand() * 0.35)
      crown.add(frond)
    }
    swayingCrowns.push({ group: crown, phase: rand() * 6.28 })
    space.add(crown)
  }

  // Lush instanced tropical tree canopies ringing Singuttara Hill & Bagan plains
  const clusterGeo = new T.PlaneGeometry(3.2, 3.2)
  const treeCoords = []
  for (let i = 0; i < 46; i++) {
    const a = rand() * pi * 2
    const r = 10.5 + rand() * 11
    const tx = 24 + Math.cos(a) * r
    const tz = -19 + Math.sin(a) * r
    const gy = getTerrainHeight(tx, tz)
    if (gy > 0.4) treeCoords.push([tx, gy, tz, 0.9 + rand() * 0.6])
  }
  for (let i = 0; i < 36; i++) {
    const tx = -15 - rand() * 28
    const tz = -26 + rand() * 38
    const gy = getTerrainHeight(tx, tz)
    if (gy > 0.35) treeCoords.push([tx, gy, tz, 0.78 + rand() * 0.55])
  }

  const cardsPerTree = 3
  const inst = new T.InstancedMesh(clusterGeo, leafMat, treeCoords.length * cardsPerTree)
  const dummy = new T.Object3D()
  let idx = 0
  for (const [tx, ty, tz, s] of treeCoords) {
    const trunk = new T.Mesh(new T.CylinderGeometry(0.14 * s, 0.22 * s, 1.8 * s, 5), trunkMat)
    trunk.position.set(tx, ty + 0.7 * s, tz)
    space.add(trunk)
    for (let c = 0; c < cardsPerTree; c++) {
      dummy.position.set(tx + (rand() - 0.5) * 0.6, ty + (1.6 + rand() * 0.8) * s, tz + (rand() - 0.5) * 0.6)
      dummy.rotation.set((rand() - 0.5) * 0.35, (c / cardsPerTree) * pi + rand() * 0.4, (rand() - 0.5) * 0.2)
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      inst.setMatrixAt(idx++, dummy.matrix)
    }
  }
  inst.instanceMatrix.needsUpdate = true
  space.add(inst)

  return {
    update(timeSec) {
      for (const sc of swayingCrowns) {
        sc.group.rotation.z = Math.sin(timeSec * 0.85 + sc.phase) * 0.055
        sc.group.rotation.x = Math.cos(timeSec * 0.68 + sc.phase) * 0.04
      }
    },
  }
}
