import * as T from './three.js'
import { createWorldTextures } from './world/textures.js'
import {
  getTerrainHeight,
  buildEnvironmentMap,
  buildSkyAndMoon,
  buildTerrainAndMountains,
  buildReflectiveWater,
} from './world/landscape.js'
import {
  buildShwedagonRealm,
  buildBaganRealm,
  buildInleRealm,
  buildTreesAndFoliage,
} from './world/landmarks.js'

const AMBIENT_COUNT = 540
const WISH_SLOTS = 40
const EMBER_COUNT = 360

const VIEW_PRESETS = {
  side: {
    target: [0, 12.2, -4],
    elevation: 0.11,
    distance: 44,
    fov: 52,
  },
  ground: {
    target: [0, 15, -3],
    elevation: -0.34,
    distance: 25,
    fov: 58,
  },
  top: {
    target: [0, 2.5, -5],
    elevation: 1.24,
    distance: 64,
    fov: 54,
  },
}

const SKY_PALETTE = [
  '#ffab3d', // golden amber
  '#ff8a5b', // warm coral
  '#ff8db2', // rose pink
  '#82d89c', // pastel mint / sage green
  '#ffebc4', // warm ivory
  '#ff7a55', // peach vermilion
  '#ffd06b', // honey gold
  '#ff9eb8', // soft blush
  '#94dfb0', // soft seafoam
  '#74b4ff', // gentle sky blue
]

function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt))
}

function hexToRgbArray(hex) {
  const c = new T.Color(hex)
  return [c.r, c.g, c.b]
}

export function scene(canvas, now, mid, colors, boom, hooks = {}) {
  const rand = Math.random
  const pi = Math.PI
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches
  const onSelectWish = typeof hooks.onSelectWish === 'function' ? hooks.onSelectWish : () => {}
  const onProjectWishes = typeof hooks.onProjectWishes === 'function' ? hooks.onProjectWishes : () => {}
  const onDragChange = typeof hooks.onDragChange === 'function' ? hooks.onDragChange : () => {}
  const onFirstInteract = typeof hooks.onFirstInteract === 'function' ? hooks.onFirstInteract : () => {}

  let w = innerWidth
  let h = innerHeight
  let renderer = null
  let glCanvas = null
  let fallbackMode = false
  let fallbackCtx = null
  let active = false
  let lit = false
  let flight = 0
  let heroColor = 0
  let showLabels = false
  let currentView = 'side'
  let lastMs = 0
  let nextBurst = 2.6
  let interacted = false
  let lastInteractTime = -10
  let isDragging = false

  // Orbit camera state
  const camTarget = new T.Vector3(...VIEW_PRESETS.side.target)
  const camTargetGoal = new T.Vector3(...VIEW_PRESETS.side.target)
  let azimuth = 0.0
  let azimuthGoal = 0.0
  let elevation = VIEW_PRESETS.side.elevation
  let elevationGoal = VIEW_PRESETS.side.elevation
  let distance = VIEW_PRESETS.side.distance
  let distanceGoal = VIEW_PRESETS.side.distance
  let fov = VIEW_PRESETS.side.fov
  let fovGoal = VIEW_PRESETS.side.fov

  // Wish state
  let wishList = []
  let wishMap = new Map()
  const wishNodes = []

  // Three.js core
  const space = new T.Scene()
  space.fog = new T.FogExp2(0x07122b, 0.0052)
  const camera = new T.PerspectiveCamera(fov, Math.max(1, w) / Math.max(1, h), 0.25, 440)

  // Hero close-up lantern
  let heroGroup = null
  let heroMat = null
  let heroFlame = null
  let heroWick = null
  let heroGlow = null
  let heroLoaded = false
  let heroReleasePos = new T.Vector3()
  let heroReleaseDir = new T.Vector3()

  // Reusable temps
  const dummy = new T.Object3D()
  const tmpVec = new T.Vector3()
  const tmpForward = new T.Vector3()
  const tmpRight = new T.Vector3()
  const tmpUp = new T.Vector3()
  const raycaster = new T.Raycaster()
  const pointerNdc = new T.Vector2()

  // Check WebGL2 availability
  glCanvas = document.createElement('canvas')
  glCanvas.id = 'world3d'
  let gl = null
  try {
    gl = glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    })
  } catch {
    gl = null
  }

  if (gl) {
    try {
      renderer = new T.WebGLRenderer({ canvas: glCanvas, context: gl, antialias: true, alpha: false })
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.18
      renderer.outputColorSpace = T.SRGBColorSpace
      canvas.after(glCanvas)
      canvas.style.display = 'none'
    } catch (err) {
      console.warn('WebGL2 renderer init failed, falling back to 2D:', err)
      renderer = null
    }
  }

  if (!renderer) {
    fallbackMode = true
    fallbackCtx = canvas.getContext('2d')
    canvas.style.display = 'block'
    canvas.style.pointerEvents = 'auto'
    canvas.style.touchAction = 'none'
  }

  const interactiveEl = renderer ? glCanvas : canvas

  // Build world modules & procedural PBR textures
  let textures = null
  let skySystem = null
  let waterSystem = null
  let shweSystem = null
  let baganSystem = null
  let inleSystem = null
  let treeSystem = null

  if (renderer) {
    textures = createWorldTextures()
    try {
      space.environment = buildEnvironmentMap(renderer)
    } catch (e) {
      console.warn('PMREM environment unavailable:', e)
    }
    skySystem = buildSkyAndMoon(space, textures)
    buildTerrainAndMountains(space, textures)
    waterSystem = buildReflectiveWater(space, textures)
    shweSystem = buildShwedagonRealm(space, textures, getTerrainHeight)
    baganSystem = buildBaganRealm(space, textures, getTerrainHeight)
    inleSystem = buildInleRealm(space, textures, getTerrainHeight)
    treeSystem = buildTreesAndFoliage(space, textures, getTerrainHeight)
  }

  // ==========================================================
  // 540+ NON-STOP FLOATING 3D LANTERNS + GLOW HALOS + EMBERS
  // ==========================================================
  let ambientMesh = null
  let ambientMat = null
  const ambientData = []
  let ambientAlphaAttr = null
  let ambientColorAttr = null
  let ambientPhaseAttr = null
  let haloGeo = null
  let haloPosAttr = null
  let haloColAttr = null
  let haloAlphaAttr = null
  let haloMat = null

  let emberGeo = null
  let emberMat = null
  const emberData = []
  let emberPosAttr = null

  function createLanternGeometry() {
    const pts = [
      new T.Vector2(0.01, -0.58),
      new T.Vector2(0.30, -0.56),
      new T.Vector2(0.36, -0.44),
      new T.Vector2(0.41, -0.15),
      new T.Vector2(0.44, 0.18),
      new T.Vector2(0.43, 0.42),
      new T.Vector2(0.38, 0.54),
      new T.Vector2(0.28, 0.60),
      new T.Vector2(0.01, 0.62),
    ]
    return new T.LatheGeometry(pts, 14)
  }

  function createLanternShaderMaterial() {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      side: T.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aPhase;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        varying vec3 vLocal;
        varying float vAngle;
        varying float vPhase;
        varying float vDepth;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vLocal = position;
          vAngle = atan(position.z, position.x);
          vPhase = aPhase;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        varying vec3 vLocal;
        varying float vAngle;
        varying float vPhase;
        varying float vDepth;
        void main() {
          float h = clamp((vLocal.y + 0.58) / 1.20, 0.0, 1.0);
          float pleat = 0.90 + 0.10 * sin(vAngle * 10.0);
          float flicker = 0.91 + 0.09 * sin(uTime * 6.5 + vPhase * 9.0) * cos(uTime * 3.1 + vPhase);

          vec3 core = vec3(1.0, 0.96, 0.72);
          vec3 midTone = mix(vec3(1.0, 0.76, 0.42), vColor, 0.68);
          vec3 topTone = vColor * 0.72;
          vec3 col = mix(core, midTone, smoothstep(0.0, 0.38, h));
          col = mix(col, topTone, smoothstep(0.38, 0.96, h));

          float rimBottom = smoothstep(0.08, 0.0, h) * 0.42;
          col = mix(col, vec3(0.45, 0.22, 0.10), rimBottom * 0.4);
          col *= pleat * flicker * (1.28 - h * 0.32);

          float fogFactor = smoothstep(45.0, 145.0, vDepth);
          col = mix(col, vec3(0.07, 0.12, 0.24), fogFactor * 0.52);

          gl_FragColor = vec4(col, vAlpha);
        }
      `,
    })
  }

  function spawnAmbientLantern(item, randomHeight = false, customColorHex = null) {
    const zone = rand()
    let sx = 0
    let sz = 0
    if (zone < 0.24) {
      sx = -22 + (rand() - 0.5) * 34
      sz = -10 + (rand() - 0.5) * 34
    } else if (zone < 0.46) {
      sx = 25 + (rand() - 0.5) * 32
      sz = -12 + (rand() - 0.5) * 32
    } else if (zone < 0.72) {
      sx = (rand() - 0.5) * 36
      sz = 4 + (rand() - 0.5) * 30
    } else {
      const a = rand() * pi * 2
      const r = 18 + rand() * 44
      sx = Math.cos(a) * r
      sz = Math.sin(a) * r
    }

    const groundFloor = Math.max(0.5, getTerrainHeight(sx, sz) + 1.4)
    item.x = sx
    item.z = sz
    item.y = randomHeight ? groundFloor + 1.2 + rand() * 62 : groundFloor + rand() * 2.5
    item.speed = 1.05 + rand() * 1.45
    item.scale = 0.62 + Math.pow(rand(), 1.35) * 0.88
    item.swayAmp = 0.45 + rand() * 1.25
    item.swayFreq = 0.24 + rand() * 0.36
    item.driftX = (rand() - 0.46) * 0.42
    item.driftZ = (rand() - 0.5) * 0.32
    item.phase = rand() * 6.283
    item.spin = (rand() - 0.5) * 0.25
    const hex = customColorHex || SKY_PALETTE[Math.floor(rand() * SKY_PALETTE.length)]
    item.color = hexToRgbArray(hex)
  }

  function buildAmbientLanterns() {
    const geo = createLanternGeometry()
    const colorArr = new Float32Array(AMBIENT_COUNT * 3)
    const phaseArr = new Float32Array(AMBIENT_COUNT)
    const alphaArr = new Float32Array(AMBIENT_COUNT)

    ambientColorAttr = new T.InstancedBufferAttribute(colorArr, 3)
    ambientPhaseAttr = new T.InstancedBufferAttribute(phaseArr, 1)
    ambientAlphaAttr = new T.InstancedBufferAttribute(alphaArr, 1)
    geo.setAttribute('aColor', ambientColorAttr)
    geo.setAttribute('aPhase', ambientPhaseAttr)
    geo.setAttribute('aAlpha', ambientAlphaAttr)

    ambientMat = createLanternShaderMaterial()
    ambientMesh = new T.InstancedMesh(geo, ambientMat, AMBIENT_COUNT)
    ambientMesh.frustumCulled = false

    const haloPos = new Float32Array(AMBIENT_COUNT * 3)
    const haloCol = new Float32Array(AMBIENT_COUNT * 3)
    const haloAlpha = new Float32Array(AMBIENT_COUNT)
    haloPosAttr = new T.BufferAttribute(haloPos, 3)
    haloColAttr = new T.BufferAttribute(haloCol, 3)
    haloAlphaAttr = new T.BufferAttribute(haloAlpha, 1)

    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const it = {}
      spawnAmbientLantern(it, true)
      ambientData.push(it)
      colorArr[i * 3] = it.color[0]
      colorArr[i * 3 + 1] = it.color[1]
      colorArr[i * 3 + 2] = it.color[2]
      phaseArr[i] = it.phase
      alphaArr[i] = 1
      haloCol[i * 3] = it.color[0]
      haloCol[i * 3 + 1] = it.color[1]
      haloCol[i * 3 + 2] = it.color[2]
    }
    space.add(ambientMesh)

    haloGeo = new T.BufferGeometry()
    haloGeo.setAttribute('position', haloPosAttr)
    haloGeo.setAttribute('aColor', haloColAttr)
    haloGeo.setAttribute('aAlpha', haloAlphaAttr)
    haloMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uMap: { value: textures.glowTex },
        uRatio: { value: Math.min(devicePixelRatio || 1, 1.75) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aAlpha;
        uniform float uRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(uRatio * 145.0 / max(-mv.z, 3.0), 4.0, 96.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.55), vColor, 0.45), tex.a * vAlpha * 0.44);
        }
      `,
    })
    space.add(new T.Points(haloGeo, haloMat))

    // Rising golden embers / fireflies
    const ePos = new Float32Array(EMBER_COUNT * 3)
    const ePhase = new Float32Array(EMBER_COUNT)
    for (let i = 0; i < EMBER_COUNT; i++) {
      const a = rand() * pi * 2
      const r = 3 + rand() * 52
      const item = {
        x: Math.cos(a) * r,
        y: 1 + rand() * 56,
        z: Math.sin(a) * r,
        speed: 0.7 + rand() * 1.4,
        phase: rand() * 6.283,
      }
      emberData.push(item)
      ePos[i * 3] = item.x
      ePos[i * 3 + 1] = item.y
      ePos[i * 3 + 2] = item.z
      ePhase[i] = item.phase
    }
    emberPosAttr = new T.BufferAttribute(ePos, 3)
    emberGeo = new T.BufferGeometry()
    emberGeo.setAttribute('position', emberPosAttr)
    emberGeo.setAttribute('aPhase', new T.BufferAttribute(ePhase, 1))
    emberMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uRatio: { value: Math.min(devicePixelRatio || 1, 1.75) },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform float uRatio;
        varying float vAlpha;
        void main() {
          vAlpha = 0.35 + 0.65 * sin(uTime * 2.4 + aPhase * 3.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(uRatio * 68.0 / max(-mv.z, 3.0), 1.5, 11.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(1.0, 0.84, 0.48, smoothstep(0.5, 0.05, d) * vAlpha * 0.78);
        }
      `,
    })
    space.add(new T.Points(emberGeo, emberMat))
  }

  // ==========================================================
  // WISH-BEARING 3D LANTERNS (RAYCASTING + 2D PROJECTION)
  // ==========================================================
  function spawnWishNode(node, randomHeight = true) {
    const a = rand() * pi * 2
    const r = 7 + rand() * 21
    node.x = Math.cos(a) * r
    node.z = Math.sin(a) * r - 3
    node.y = randomHeight ? 5 + rand() * 34 : 3.2 + rand() * 2.5
    node.speed = 0.72 + rand() * 0.58
    node.swayAmp = 0.55 + rand() * 0.85
    node.swayFreq = 0.28 + rand() * 0.25
    node.phase = rand() * 6.283
  }

  function buildWishLanterns() {
    const baseGeo = createLanternGeometry()
    const geo = baseGeo.clone()
    for (let i = 0; i < WISH_SLOTS; i++) {
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: T.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new T.Color(colors[i % colors.length] || '#ff922d') },
          uAlpha: { value: 1 },
          uPhase: { value: i * 1.1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vLocal;
          varying float vAngle;
          void main() {
            vLocal = position;
            vAngle = atan(position.z, position.x);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uAlpha;
          uniform float uPhase;
          varying vec3 vLocal;
          varying float vAngle;
          void main() {
            float h = clamp((vLocal.y + 0.58) / 1.20, 0.0, 1.0);
            float pleat = 0.90 + 0.10 * sin(vAngle * 10.0);
            float flicker = 0.92 + 0.08 * sin(uTime * 6.0 + uPhase * 7.0);
            vec3 core = vec3(1.0, 0.98, 0.78);
            vec3 col = mix(core, uColor, smoothstep(0.0, 0.65, h));
            col = mix(col, uColor * 0.84, smoothstep(0.55, 1.0, h));
            float emblem = exp(-pow(h - 0.52, 2.0) * 90.0) * exp(-pow(sin(vAngle * 2.0), 2.0) * 28.0);
            col = mix(col, vec3(0.52, 0.25, 0.08), emblem * 0.35);
            col *= pleat * flicker * 1.32;
            gl_FragColor = vec4(col, uAlpha);
          }
        `,
      })
      const mesh = new T.Mesh(geo, mat)
      mesh.scale.setScalar(1.38)
      mesh.visible = false
      const aura = new T.Sprite(
        new T.SpriteMaterial({
          map: textures.glowTex,
          color: colors[i % colors.length] || '#ff922d',
          transparent: true,
          opacity: 0.62,
          blending: T.AdditiveBlending,
          depthWrite: false,
        })
      )
      aura.scale.set(4.1, 4.1, 1)
      mesh.add(aura)
      space.add(mesh)

      const node = {
        slot: i,
        mesh,
        mat,
        aura,
        wish: null,
        wishIndex: -1,
        wx: 0,
        wy: 0,
        wz: 0,
      }
      spawnWishNode(node, true)
      wishNodes.push(node)
    }
  }

  function setWishes(list) {
    wishList = Array.isArray(list) ? list : []
    const prevMap = wishMap
    wishMap = new Map()

    const usedSlots = new Set()
    const unassigned = []
    wishList.forEach((wish, idx) => {
      const existing = prevMap.get(wish.id)
      if (existing && !usedSlots.has(existing.slot)) {
        usedSlots.add(existing.slot)
        const node = wishNodes[existing.slot]
        node.wish = wish
        node.wishIndex = idx
        const cHex = colors[wish.color] || colors[0]
        node.mat.uniforms.uColor.value.set(cHex)
        node.aura.material.color.set(cHex)
        node.mesh.visible = true
        wishMap.set(wish.id, { slot: existing.slot, wish, index: idx })
      } else {
        unassigned.push({ wish, idx })
      }
    })

    let cursor = 0
    for (const { wish, idx } of unassigned) {
      while (cursor < WISH_SLOTS && usedSlots.has(cursor)) cursor++
      if (cursor >= WISH_SLOTS) break
      usedSlots.add(cursor)
      const node = wishNodes[cursor]
      node.wish = wish
      node.wishIndex = idx
      const cHex = colors[wish.color] || colors[0]
      node.mat.uniforms.uColor.value.set(cHex)
      node.aura.material.color.set(cHex)
      if (!node.mesh.visible) spawnWishNode(node, true)
      node.mesh.visible = true
      wishMap.set(wish.id, { slot: cursor, wish, index: idx })
      cursor++
    }

    for (let i = 0; i < WISH_SLOTS; i++) {
      if (!usedSlots.has(i)) {
        wishNodes[i].wish = null
        wishNodes[i].wishIndex = -1
        wishNodes[i].mesh.visible = false
      }
    }
  }

  // ==========================================================
  // 3D FIREWORK BURSTS
  // ==========================================================
  const bursts = []
  function spawnBurst(origin, radius, timeSec, tintHex = '#ffba52') {
    if (slow || !textures) return
    const count = 96
    const vel = new Float32Array(count * 3)
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const baseC = new T.Color(tintHex)
    const goldC = new T.Color('#fff2bc')
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1
      const theta = rand() * pi * 2
      const s = Math.sqrt(1 - u * u)
      const spd = radius * (0.45 + rand() * 0.72)
      vel[i * 3] = s * Math.cos(theta) * spd
      vel[i * 3 + 1] = u * spd
      vel[i * 3 + 2] = s * Math.sin(theta) * spd
      pos[i * 3] = origin.x
      pos[i * 3 + 1] = origin.y
      pos[i * 3 + 2] = origin.z
      const cc = rand() > 0.5 ? goldC : baseC
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.BufferAttribute(col, 3))
    const mat = new T.PointsMaterial({
      size: 0.72,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: T.AdditiveBlending,
      depthWrite: false,
      map: textures.glowTex,
    })
    const pts = new T.Points(geo, mat)
    space.add(pts)
    bursts.push({ pts, geo, mat, vel, origin: origin.clone(), birth: timeSec, life: 2.35 })
    boom()
  }

  // ==========================================================
  // HERO CLOSE-UP LANTERN (lantern.json)
  // ==========================================================
  async function loadHero() {
    try {
      const model = await (await fetch('/lantern.json')).json()
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(model.v, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(model.uv, 2))
      geo.setIndex(model.f)
      geo.computeVertexNormals()

      const paper = document.createElement('canvas')
      paper.width = 1024
      paper.height = 512
      const g = paper.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, 1024, 512)
      for (let i = 0; i < 48000; i++) {
        g.fillStyle = `rgba(90,30,0,${rand() * 0.16})`
        g.fillRect(rand() * 1024, rand() * 512, 1, rand() * 5)
      }
      g.strokeStyle = '#944720'
      g.lineWidth = 3
      for (const y of [20, 26, 55, 459, 490, 496]) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke()
      }
      for (let i = 0; i < 32; i++) {
        for (const y of [40, 474]) {
          g.save(); g.translate(i * 32, y); g.rotate(pi / 4); g.strokeRect(-8, -8, 16, 16); g.restore()
        }
      }
      for (let i = 0; i < 8; i++) {
        g.save(); g.translate(i * 128 + 64, 257); g.strokeStyle = '#b77631'
        for (let j = -2; j <= 2; j++) {
          g.save(); g.rotate(j * 0.49)
          g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(-32, -4, 0, -50); g.quadraticCurveTo(32, -4, 0, 30); g.stroke()
          g.restore()
        }
        g.restore()
      }

      heroGroup = new T.Group()
      heroGroup.visible = false
      heroMat = new T.MeshStandardMaterial({
        map: new T.CanvasTexture(paper),
        side: T.DoubleSide,
        roughness: 0.9,
      })
      heroGroup.add(new T.Mesh(geo, heroMat))
      const rim = new T.Mesh(new T.TorusGeometry(0.34, 0.015, 8, 48), new T.MeshBasicMaterial({ color: 0x763718 }))
      rim.rotation.x = pi / 2
      rim.position.y = -0.64
      heroGroup.add(rim)
      heroFlame = new T.PointLight(0xffd292, 0, 4.5)
      heroFlame.position.y = -0.49
      heroGroup.add(heroFlame)
      heroWick = new T.Mesh(new T.SphereGeometry(0.068, 10, 10), new T.MeshBasicMaterial({ color: 0xffffcf }))
      heroWick.position.y = -0.065
      heroWick.scale.y = 2
      heroFlame.add(heroWick)
      heroGlow = new T.Sprite(
        new T.SpriteMaterial({
          map: textures.glowTex,
          color: colors[heroColor] || '#ff922d',
          transparent: true,
          opacity: 0,
          blending: T.AdditiveBlending,
          depthWrite: false,
        })
      )
      heroGlow.scale.set(4.8, 4.8, 1)
      heroGroup.add(heroGlow)
      space.add(heroGroup)
    } catch (e) {
      console.warn('Hero lantern unavailable:', e)
    }
  }

  if (renderer) {
    buildAmbientLanterns()
    buildWishLanterns()
  }

  // ==========================================================
  // CAMERA CONTROLS (360° ORBIT, PINCH/WHEEL ZOOM, PRESETS)
  // ==========================================================
  function applyCamera() {
    const cosEl = Math.cos(elevation)
    const x = camTarget.x + distance * cosEl * Math.sin(azimuth)
    const y = Math.max(1.5, camTarget.y + distance * Math.sin(elevation))
    const z = camTarget.z + distance * cosEl * Math.cos(azimuth)
    camera.position.set(x, y, z)
    camera.lookAt(camTarget)
  }

  function setView(name) {
    const p = VIEW_PRESETS[name] || VIEW_PRESETS.side
    currentView = name in VIEW_PRESETS ? name : 'side'
    camTargetGoal.set(...p.target)
    elevationGoal = p.elevation
    distanceGoal = p.distance
    fovGoal = p.fov
    lastInteractTime = performance.now() / 1000
    if (!interacted) {
      interacted = true
      onFirstInteract()
    }
  }

  function getView() {
    return currentView
  }

  function focusWish(idx) {
    const wItem = wishList[idx]
    if (!wItem) return
    const entry = wishMap.get(wItem.id)
    if (!entry) return
    const node = wishNodes[entry.slot]
    azimuthGoal = Math.atan2(node.wx, node.wz)
    elevationGoal = Math.max(-0.28, Math.min(0.65, (node.wy - 14) / 36))
  }

  // Pointer & touch orbit + pinch zoom + raycast tap
  const activePointers = new Map()
  let dragDist = 0
  let lastPinchDist = null

  function handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (activePointers.size === 1) {
      dragDist = 0
      isDragging = true
      lastInteractTime = performance.now() / 1000
      onDragChange(true)
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()]
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
    }
    try { interactiveEl.setPointerCapture(e.pointerId) } catch {}
  }

  function handlePointerMove(e) {
    const prev = activePointers.get(e.pointerId)
    if (!prev) return
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    prev.x = e.clientX
    prev.y = e.clientY
    lastInteractTime = performance.now() / 1000

    if (activePointers.size === 1) {
      dragDist += Math.hypot(dx, dy)
      if (dragDist > 4 && !interacted) {
        interacted = true
        onFirstInteract()
      }
      azimuthGoal -= dx * 0.0052
      elevationGoal = Math.max(-0.46, Math.min(1.32, elevationGoal + dy * 0.0048))
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()]
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      if (lastPinchDist != null) {
        distanceGoal = Math.max(16, Math.min(82, distanceGoal - (dist - lastPinchDist) * 0.09))
      }
      lastPinchDist = dist
    }
  }

  function handlePointerUp(e) {
    const wasSingleTap = activePointers.size === 1 && dragDist < 7 && !active
    activePointers.delete(e.pointerId)
    if (activePointers.size < 2) lastPinchDist = null
    if (activePointers.size === 0) {
      isDragging = false
      onDragChange(false)
    }
    if (wasSingleTap && renderer && showLabels && wishList.length) {
      pickWishAt(e.clientX, e.clientY)
    }
  }

  function handleWheel(e) {
    if (active) return
    e.preventDefault()
    lastInteractTime = performance.now() / 1000
    distanceGoal = Math.max(16, Math.min(82, distanceGoal + e.deltaY * 0.032))
    if (!interacted) {
      interacted = true
      onFirstInteract()
    }
  }

  function pickWishAt(clientX, clientY) {
    pointerNdc.x = (clientX / w) * 2 - 1
    pointerNdc.y = -(clientY / h) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
    const activeMeshes = []
    for (const node of wishNodes) {
      if (node.mesh.visible && node.wishIndex >= 0) activeMeshes.push(node.mesh)
    }
    const hits = raycaster.intersectObjects(activeMeshes, false)
    if (hits.length) {
      const hitMesh = hits[0].object
      const node = wishNodes.find((n) => n.mesh === hitMesh)
      if (node && node.wishIndex >= 0) {
        onSelectWish(node.wishIndex)
        return
      }
    }
    let bestIdx = -1
    let bestD = 54
    for (const node of wishNodes) {
      if (!node.mesh.visible || node.wishIndex < 0) continue
      tmpVec.set(node.wx, node.wy, node.wz).project(camera)
      if (tmpVec.z < -1 || tmpVec.z > 1) continue
      const sx = (tmpVec.x * 0.5 + 0.5) * w
      const sy = (-tmpVec.y * 0.5 + 0.5) * h
      const d = Math.hypot(sx - clientX, sy - clientY)
      if (d < bestD) {
        bestD = d
        bestIdx = node.wishIndex
      }
    }
    if (bestIdx >= 0) onSelectWish(bestIdx)
  }

  interactiveEl.addEventListener('pointerdown', handlePointerDown)
  interactiveEl.addEventListener('pointermove', handlePointerMove)
  interactiveEl.addEventListener('pointerup', handlePointerUp)
  interactiveEl.addEventListener('pointercancel', handlePointerUp)
  interactiveEl.addEventListener('wheel', handleWheel, { passive: false })

  // ==========================================================
  // RESIZE
  // ==========================================================
  function resize() {
    w = innerWidth
    h = innerHeight
    const ratio = Math.min(devicePixelRatio || 1, 1.75)
    canvas.width = Math.max(1, Math.floor(w * ratio))
    canvas.height = Math.max(1, Math.floor(h * ratio))
    if (fallbackCtx) fallbackCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
    camera.aspect = Math.max(1, w) / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (renderer) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      skySystem?.setPixelRatio(ratio)
      shweSystem?.setPixelRatio(ratio)
      if (haloMat) haloMat.uniforms.uRatio.value = ratio
      if (emberMat) emberMat.uniforms.uRatio.value = ratio
    }
  }
  resize()
  addEventListener('resize', resize)

  // ==========================================================
  // PROJECT WISH LANTERNS TO 2D SCREEN (NON-OVERLAPPING)
  // ==========================================================
  function projectWishLabels() {
    if (!showLabels || !wishList.length) {
      onProjectWishes([])
      return
    }
    const maxLabels = w < 760 ? 5 : 8
    const boxW = w < 760 ? 156 : 196
    const boxH = w < 760 ? 64 : 76
    const topSafe = w < 760 ? 195 : 185
    const botSafe = h - (w < 760 ? 170 : 165)

    const candidates = []
    for (const node of wishNodes) {
      if (!node.mesh.visible || !node.wish || node.wishIndex < 0) continue
      tmpVec.set(node.wx, node.wy + 1.0, node.wz)
      const camDist = tmpVec.distanceTo(camera.position)
      if (camDist < 7 || camDist > 68) continue
      tmpVec.project(camera)
      if (tmpVec.z < -1 || tmpVec.z > 1) continue
      const sx = (tmpVec.x * 0.5 + 0.5) * w
      const sy = (-tmpVec.y * 0.5 + 0.5) * h
      if (sx < 60 || sx > w - 60 || sy < topSafe || sy > botSafe) continue
      const edgeFade =
        Math.min(1, (sx - 55) / 70, (w - 55 - sx) / 70) *
        Math.min(1, (sy - topSafe + 10) / 55, (botSafe - sy + 10) / 55)
      const scale = Math.max(0.76, Math.min(1.06, 26 / camDist))
      candidates.push({
        id: node.wish.id,
        index: node.wishIndex,
        wish: node.wish.wish,
        brand: !!node.wish.brand,
        color: node.wish.color,
        x: sx,
        y: sy,
        scale,
        opacity: Math.max(0, Math.min(1, edgeFade)),
        dist: camDist,
      })
    }

    candidates.sort((a, b) => a.dist - b.dist)
    const picked = []
    for (const c of candidates) {
      if (picked.length >= maxLabels) break
      const overlaps = picked.some(
        (p) => Math.abs(p.x - c.x) < boxW * 0.88 && Math.abs(p.y - c.y) < boxH * 0.86
      )
      if (!overlaps) picked.push(c)
    }
    onProjectWishes(picked)
  }

  // ==========================================================
  // PUBLIC API
  // ==========================================================
  function show(c) {
    active = true
    heroColor = c
    flight = 0
    lit = false
    if (!heroLoaded && renderer) {
      heroLoaded = true
      loadHero()
    }
    if (heroGroup) heroGroup.visible = true
  }

  function reset() {
    active = false
    flight = 0
    if (heroGroup) heroGroup.visible = false
  }

  function add(c = 0) {
    const idx = Math.floor(rand() * AMBIENT_COUNT)
    const it = ambientData[idx]
    if (!it) return
    const hex = colors[c] || SKY_PALETTE[0]
    spawnAmbientLantern(it, false, hex)
    if (ambientColorAttr && haloColAttr) {
      ambientColorAttr.setXYZ(idx, it.color[0], it.color[1], it.color[2])
      haloColAttr.setXYZ(idx, it.color[0], it.color[1], it.color[2])
      ambientColorAttr.needsUpdate = true
      haloColAttr.needsUpdate = true
    }
  }

  function setShowLabels(v) {
    showLabels = !!v
    if (!showLabels) onProjectWishes([])
  }

  function snapshot() {
    if (renderer) {
      waterSystem?.renderReflection(renderer, space, camera, camTarget, active && heroGroup ? [heroGroup] : [])
      renderer.render(space, camera)
      return renderer.domElement
    }
    return canvas
  }

  // ==========================================================
  // 2D FALLBACK (ONLY IF WEBGL2 IS UNAVAILABLE)
  // ==========================================================
  const fbLanterns = Array.from({ length: 160 }, () => ({
    x: rand(),
    y: rand(),
    s: 8 + rand() * 20,
    v: 0.02 + rand() * 0.035,
    p: rand() * 6.28,
    c: SKY_PALETTE[Math.floor(rand() * SKY_PALETTE.length)],
  }))

  function drawFallback(ms, dt, timeSec) {
    const ctx = fallbackCtx
    if (!ctx) return
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#050b1f')
    grad.addColorStop(0.55, '#12214a')
    grad.addColorStop(1, '#3b2434')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    for (const l of fbLanterns) {
      if (!slow) l.y -= l.v * dt
      if (l.y < -0.08) { l.y = 1.08; l.x = rand() }
      const x = l.x * w + Math.sin(timeSec * 0.4 + l.p) * 14
      const y = l.y * h
      ctx.globalAlpha = 0.88
      ctx.fillStyle = l.c
      ctx.beginPath()
      ctx.ellipse(x, y, l.s * 0.42, l.s * 0.58, 0, 0, pi * 2)
      ctx.fill()
      ctx.fillStyle = '#fff9c4'
      ctx.beginPath()
      ctx.ellipse(x, y + l.s * 0.34, l.s * 0.18, l.s * 0.14, 0, 0, pi * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // ==========================================================
  // MAIN ANIMATION LOOP
  // ==========================================================
  function draw(ms) {
    requestAnimationFrame(draw)
    if (ms - lastMs < (slow ? 66 : 14)) return
    const dt = Math.min(0.06, lastMs ? (ms - lastMs) / 1000 : 0.016)
    lastMs = ms
    const timeSec = ms / 1000

    if (fallbackMode) {
      drawFallback(ms, dt, timeSec)
      return
    }

    if (!slow && !isDragging && !active && timeSec - lastInteractTime > 5.0) {
      azimuthGoal += dt * 0.028
    }

    camTarget.x = damp(camTarget.x, camTargetGoal.x, 4.5, dt)
    camTarget.y = damp(camTarget.y, camTargetGoal.y, 4.5, dt)
    camTarget.z = damp(camTarget.z, camTargetGoal.z, 4.5, dt)
    azimuth = damp(azimuth, azimuthGoal, 6.0, dt)
    elevation = damp(elevation, elevationGoal, 6.0, dt)
    distance = damp(distance, distanceGoal, 5.5, dt)
    if (Math.abs(fov - fovGoal) > 0.05) {
      fov = damp(fov, fovGoal, 4.8, dt)
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    applyCamera()

    // Update animated realistic world systems
    skySystem?.update(timeSec)
    waterSystem?.update(timeSec)
    shweSystem?.update(timeSec)
    baganSystem?.update(timeSec)
    inleSystem?.update(timeSec)
    treeSystem?.update(timeSec)

    if (ambientMat) ambientMat.uniforms.uTime.value = timeSec
    if (emberMat) emberMat.uniforms.uTime.value = timeSec

    // Update 540+ non-stop floating ambient lanterns
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const it = ambientData[i]
      if (!slow) {
        it.y += it.speed * dt
        it.x += it.driftX * dt
        it.z += it.driftZ * dt
      }
      if (it.y > 72) {
        spawnAmbientLantern(it, false)
        ambientColorAttr.setXYZ(i, it.color[0], it.color[1], it.color[2])
        haloColAttr.setXYZ(i, it.color[0], it.color[1], it.color[2])
        ambientColorAttr.needsUpdate = true
        haloColAttr.needsUpdate = true
      }

      const wx = it.x + Math.sin(timeSec * it.swayFreq + it.phase) * it.swayAmp
      const wy = it.y
      const wz = it.z + Math.cos(timeSec * it.swayFreq * 0.82 + it.phase) * it.swayAmp * 0.65
      const fadeIn = Math.min(1, Math.max(0, (wy - 1.5) / 5.0))
      const fadeOut = Math.min(1, Math.max(0, (72 - wy) / 14.0))
      const alpha = fadeIn * fadeOut

      dummy.position.set(wx, wy, wz)
      dummy.rotation.set(
        Math.sin(timeSec * 0.55 + it.phase) * 0.08,
        timeSec * it.spin + it.phase,
        Math.cos(timeSec * 0.48 + it.phase) * 0.09
      )
      dummy.scale.setScalar(it.scale)
      dummy.updateMatrix()
      ambientMesh.setMatrixAt(i, dummy.matrix)
      ambientAlphaAttr.setX(i, alpha)

      haloPosAttr.setXYZ(i, wx, wy, wz)
      haloAlphaAttr.setX(i, alpha)
    }
    ambientMesh.instanceMatrix.needsUpdate = true
    ambientAlphaAttr.needsUpdate = true
    haloPosAttr.needsUpdate = true
    haloAlphaAttr.needsUpdate = true

    // Update rising golden embers
    for (let i = 0; i < EMBER_COUNT; i++) {
      const e = emberData[i]
      if (!slow) e.y += e.speed * dt
      if (e.y > 58) e.y = 0.8
      const ex = e.x + Math.sin(timeSec * 0.6 + e.phase) * 0.8
      const ez = e.z + Math.cos(timeSec * 0.5 + e.phase) * 0.8
      emberPosAttr.setXYZ(i, ex, e.y, ez)
    }
    emberPosAttr.needsUpdate = true

    // Update wish-bearing 3D lanterns
    for (const node of wishNodes) {
      if (!node.mesh.visible) continue
      if (!slow) node.y += node.speed * dt
      if (node.y > 46) spawnWishNode(node, false)
      node.wx = node.x + Math.sin(timeSec * node.swayFreq + node.phase) * node.swayAmp
      node.wy = node.y
      node.wz = node.z + Math.cos(timeSec * node.swayFreq * 0.8 + node.phase) * node.swayAmp * 0.6
      const alpha = Math.min(1, Math.max(0, (node.wy - 2.6) / 4.0)) * Math.min(1, Math.max(0, (46 - node.wy) / 8.0))
      node.mesh.position.set(node.wx, node.wy, node.wz)
      node.mesh.rotation.set(
        Math.sin(timeSec * 0.6 + node.phase) * 0.08,
        timeSec * 0.25 + node.phase,
        Math.cos(timeSec * 0.5 + node.phase) * 0.08
      )
      node.mat.uniforms.uTime.value = timeSec
      node.mat.uniforms.uAlpha.value = alpha
      node.aura.material.opacity = 0.58 * alpha
    }

    // Periodic ambient & midnight celebration fireworks
    const elapsed = (now() - mid) / 1000
    const party = elapsed >= 0 && elapsed < 90
    if (!slow && timeSec > nextBurst) {
      const side = rand() < 0.5 ? -1 : 1
      const origin = new T.Vector3(side * (16 + rand() * 14), 22 + rand() * 12, -24 + (rand() - 0.5) * 18)
      const tint = colors[Math.floor(rand() * colors.length)] || '#ffba52'
      spawnBurst(origin, 6.2 + rand() * 3.8, timeSec, tint)
      nextBurst = timeSec + (party ? 0.55 : 4.2 + rand() * 2.4)
      if (party) {
        for (let i = 0; i < 4; i++) add(i % colors.length)
      }
    }

    // Update active 3D firework bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]
      const age = timeSec - b.birth
      if (age > b.life) {
        space.remove(b.pts)
        b.geo.dispose()
        b.mat.dispose()
        bursts.splice(i, 1)
        continue
      }
      const posAttr = b.geo.getAttribute('position')
      const drag = 1 - Math.exp(-age * 2.1)
      for (let k = 0; k < posAttr.count; k++) {
        posAttr.setXYZ(
          k,
          b.origin.x + b.vel[k * 3] * drag,
          b.origin.y + b.vel[k * 3 + 1] * drag - age * age * 1.9,
          b.origin.z + b.vel[k * 3 + 2] * drag
        )
      }
      posAttr.needsUpdate = true
      b.mat.opacity = Math.max(0, 1 - age / b.life)
    }

    // Hero lantern anchored in front of active camera
    if (active && heroGroup && heroMat && heroFlame) {
      heroGroup.visible = true
      camera.getWorldDirection(tmpForward)
      tmpRight.crossVectors(tmpForward, camera.up).normalize()
      tmpUp.crossVectors(tmpRight, tmpForward).normalize()

      const p = flight ? Math.min(1, (ms - flight) / 4400) : 0
      if (!flight) {
        heroReleasePos
          .copy(camera.position)
          .addScaledVector(tmpForward, 5.2)
          .addScaledVector(tmpUp, 0.35 + Math.sin(timeSec * 1.4) * 0.08)
          .addScaledVector(tmpRight, Math.sin(timeSec * 0.9) * 0.08)
        heroReleaseDir.copy(tmpForward)
        heroGroup.position.copy(heroReleasePos)
      } else {
        heroGroup.position.set(
          heroReleasePos.x + Math.sin(timeSec * 1.2) * 0.25 + p * heroReleaseDir.x * 22,
          heroReleasePos.y + p * 34,
          heroReleasePos.z + p * heroReleaseDir.z * 22
        )
      }
      heroGroup.scale.setScalar(1.32 * (1 - 0.86 * p))
      heroGroup.rotation.set(-0.18, timeSec * 0.35, Math.sin(timeSec * 1.6) * 0.05)
      heroMat.color.set(colors[heroColor])
      heroMat.emissive.set(colors[heroColor])
      heroMat.emissiveIntensity = lit ? 0.56 : 0.06
      heroFlame.visible = lit
      heroFlame.intensity = lit ? 1.7 + Math.sin(timeSec * 16) * 0.16 : 0
      if (heroGlow) {
        heroGlow.material.color.set(colors[heroColor])
        heroGlow.material.opacity = lit ? 0.62 * (1 - p * 0.6) : 0
      }
    }

    // Live planar reflection pass before main scene render
    waterSystem?.renderReflection(renderer, space, camera, camTarget, active && heroGroup ? [heroGroup] : [])
    renderer.render(space, camera)
    if (showLabels) projectWishLabels()
  }

  requestAnimationFrame(draw)

  return {
    show,
    reset,
    add,
    light() { lit = true },
    fly() {
      flight = performance.now()
      if (renderer) {
        camera.getWorldDirection(tmpForward)
        const burstPos = camera.position.clone().addScaledVector(tmpForward, 26)
        burstPos.y += 7
        spawnBurst(burstPos, 9.5, flight / 1000, colors[heroColor] || '#ffba52')
      }
    },
    setView,
    getView,
    setWishes,
    setShowLabels,
    snapshot,
    focusWish,
  }
}
