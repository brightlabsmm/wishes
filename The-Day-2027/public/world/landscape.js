import * as T from '../three.js'

const MOON_POS = new T.Vector3(-42, 46, -86)

// Deterministic smooth 2D value noise + FBM for sculpted terrain & ridges
function hash2(ix, iz) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function noise2(x, z) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function fbm(x, z, oct = 4) {
  let v = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < oct; i++) {
    v += noise2(x * freq, z * freq) * amp
    freq *= 2.02
    amp *= 0.5
  }
  return v
}

function gaussian(x, z, cx, cz, rx, rz) {
  const dx = (x - cx) / rx
  const dz = (z - cz) / rz
  return Math.exp(-(dx * dx + dz * dz))
}

// Unified heightmap shaping Bagan plains (W), Inle Lake (center/S), & Singuttara Hill (E)
export function getTerrainHeight(x, z) {
  // Base lakebed basin below water level (y = 0)
  let h = -1.35 + (fbm(x * 0.045 + 3.1, z * 0.045 - 1.7, 3) - 0.5) * 0.8

  // Bagan rolling riverbank plains (West / NW)
  const baganMain = gaussian(x, z, -30, -10, 21, 24)
  const baganSouth = gaussian(x, z, -24, 9, 13, 12)
  const baganFar = gaussian(x, z, -44, -22, 18, 22)
  h += (baganMain * 3.1 + baganSouth * 2.1 + baganFar * 2.7) * (0.85 + fbm(x * 0.08, z * 0.08, 3) * 0.35)

  // Singuttara Hill (Shwedagon summit at 24, -19)
  const singuttara = gaussian(x, z, 24, -19, 14.5, 14.0)
  const yangonSlope = gaussian(x, z, 39, 1, 20, 22)
  h += singuttara * 7.25 + yangonSlope * 3.0 * (0.82 + fbm(x * 0.09 + 5, z * 0.09, 3) * 0.3)

  // Gentle soft distant rim bank behind Inle Lake so lake sits naturally in a valley
  const r = Math.hypot(x, z)
  if (r > 52) {
    const rimT = Math.min(1, (r - 52) / 36)
    h += rimT * rimT * (4.2 + fbm(x * 0.06, z * 0.06, 3) * 5.2)
  }

  // Keep central/southern Inle water channel clearly navigable & reflective
  const channel = gaussian(x, z, -1, 5, 13.5, 18)
  const southLake = gaussian(x, z, 11, 16, 13, 11)
  h -= (channel * 1.4 + southLake * 1.0)

  // Flatten the immediate Shwedagon summit terrace slightly so pagoda sits cleanly
  const dShwe = Math.hypot(x - 24, z + 19)
  if (dShwe < 10.5) {
    const t = Math.max(0, 1 - dShwe / 10.5)
    h = h * (1 - t * t) + 5.65 * (t * t)
  }

  return h
}

export function buildEnvironmentMap(renderer) {
  const pmrem = new T.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const envScene = new T.Scene()
  const envGeo = new T.SphereGeometry(40, 24, 16)
  const envMat = new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 zenith = vec3(0.06, 0.12, 0.28);
        vec3 horiz = vec3(0.62, 0.34, 0.16);
        vec3 warmGlow = vec3(1.0, 0.72, 0.30);
        vec3 nadir = vec3(0.08, 0.07, 0.09);
        vec3 col = mix(horiz, zenith, smoothstep(0.0, 0.65, max(0.0, d.y)));
        col = mix(col, nadir, smoothstep(0.0, -0.35, d.y));
        float lanternBand = exp(-pow(d.y - 0.16, 2.0) * 18.0);
        col += warmGlow * lanternBand * 0.62;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  envScene.add(new T.Mesh(envGeo, envMat))
  const rt = pmrem.fromScene(envScene, 0.04)
  pmrem.dispose()
  envGeo.dispose()
  envMat.dispose()
  return rt.texture
}

export function buildSkyAndMoon(space, textures) {
  // Deep twilight sky dome with Milky Way band
  const skyGeo = new T.SphereGeometry(250, 48, 32)
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.018, 0.038, 0.120);
        vec3 midSky = vec3(0.052, 0.108, 0.270);
        vec3 lowSky = vec3(0.215, 0.130, 0.240);
        vec3 horizon = vec3(0.410, 0.210, 0.188);
        vec3 nadir = vec3(0.020, 0.042, 0.105);

        vec3 col = mix(lowSky, midSky, smoothstep(0.03, 0.34, up));
        col = mix(col, zenith, smoothstep(0.28, 0.90, up));
        col = mix(horizon, col, smoothstep(-0.02, 0.15, d.y));
        if (d.y < 0.0) col = mix(horizon * 0.65, nadir, smoothstep(0.0, -0.35, d.y));

        // Subtle Milky Way nebula diagonal band
        vec3 mwAxis = normalize(vec3(0.58, 0.42, -0.69));
        float bandDist = abs(dot(d, mwAxis));
        float band = exp(-bandDist * bandDist * 13.0) * smoothstep(-0.04, 0.26, d.y);
        float dust = noise(vec2(d.x * 10.0 + d.z * 5.0, d.y * 9.0 - d.x * 4.0)) * 0.65 +
                     noise(vec2(d.z * 18.0 - d.y * 7.0, d.x * 15.0 + 3.1)) * 0.35;
        col += vec3(0.19, 0.15, 0.32) * band * dust * 0.56;
        col += vec3(0.32, 0.22, 0.39) * band * smoothstep(0.45, 0.94, dust) * 0.28;

        // Warm horizon glow behind Bagan & Shwedagon
        float westGlow = smoothstep(0.2, 0.95, dot(normalize(vec2(d.x, d.z)), normalize(vec2(-0.7, -0.7)))) * exp(-abs(d.y - 0.03) * 10.0);
        float eastGlow = smoothstep(0.2, 0.95, dot(normalize(vec2(d.x, d.z)), normalize(vec2(0.7, -0.7)))) * exp(-abs(d.y - 0.03) * 10.0);
        col += vec3(0.44, 0.21, 0.08) * (westGlow + eastGlow) * 0.34;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  space.add(new T.Mesh(skyGeo, skyMat))

  // 2,200+ twinkling multi-tinted stars
  const starCount = 2200
  const starPos = new Float32Array(starCount * 3)
  const starPhase = new Float32Array(starCount)
  const starSize = new Float32Array(starCount)
  const starCol = new Float32Array(starCount * 3)
  const rand = Math.random
  for (let i = 0; i < starCount; i++) {
    const u = rand()
    const v = rand()
    const theta = 2 * Math.PI * u
    const phi = Math.acos(0.05 + 0.95 * v)
    const r = 190 + rand() * 35
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    starPos[i * 3 + 1] = r * Math.cos(phi)
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    starPhase[i] = rand() * 6.283
    starSize[i] = 1.0 + Math.pow(rand(), 3.2) * 3.8
    const tint = rand()
    if (tint < 0.2) { starCol[i * 3] = 0.78; starCol[i * 3 + 1] = 0.87; starCol[i * 3 + 2] = 1.0 }
    else if (tint < 0.38) { starCol[i * 3] = 1.0; starCol[i * 3 + 1] = 0.89; starCol[i * 3 + 2] = 0.72 }
    else { starCol[i * 3] = 0.96; starCol[i * 3 + 1] = 0.96; starCol[i * 3 + 2] = 1.0 }
  }
  const starGeo = new T.BufferGeometry()
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3))
  starGeo.setAttribute('aPhase', new T.BufferAttribute(starPhase, 1))
  starGeo.setAttribute('aSize', new T.BufferAttribute(starSize, 1))
  starGeo.setAttribute('aColor', new T.BufferAttribute(starCol, 3))
  const starMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uRatio: { value: Math.min(devicePixelRatio || 1, 1.75) },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase; attribute float aSize; attribute vec3 aColor;
      uniform float uTime; uniform float uRatio;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = (0.5 + 0.5 * sin(uTime * (0.9 + fract(aPhase) * 1.5) + aPhase * 3.0)) * 0.92;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uRatio * (260.0 / max(-mv.z, 10.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vColor, smoothstep(0.5, 0.02, d) * vAlpha);
      }
    `,
  })
  space.add(new T.Points(starGeo, starMat))

  // Photorealistic cratered full moon with bump relief, limb darkening & Rayleigh halo
  const moonMat = new T.ShaderMaterial({
    fog: false,
    uniforms: {
      uMap: { value: textures.moonMap },
      uNormalMap: { value: textures.moonNormal },
      uSunDir: { value: new T.Vector3(0.42, 0.25, 0.87).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 base = texture2D(uMap, vUv).rgb;
        vec3 nPerturb = texture2D(uNormalMap, vUv).rgb * 2.0 - 1.0;
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float ndl = clamp(dot(N, uSunDir) * 0.55 + 0.55 + nPerturb.x * 0.16 + nPerturb.y * 0.14, 0.45, 1.15);
        float limb = pow(max(0.0, dot(N, V)), 0.38);
        vec3 col = base * ndl * mix(0.66, 1.06, limb);
        col = mix(vec3(0.76, 0.82, 0.96), col, 0.88);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const moon = new T.Mesh(new T.SphereGeometry(6.4, 44, 44), moonMat)
  moon.position.copy(MOON_POS)
  moon.rotation.y = 0.28
  space.add(moon)

  // Multi-layer lunar atmospheric corona
  const corona1 = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.glowTex,
      color: 0xd9e4ff,
      transparent: true,
      opacity: 0.48,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  )
  corona1.position.copy(MOON_POS)
  corona1.scale.set(28, 28, 1)
  space.add(corona1)

  const corona2 = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.softLightTex,
      color: 0x9ab4f0,
      transparent: true,
      opacity: 0.22,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  )
  corona2.position.copy(MOON_POS)
  corona2.scale.set(58, 58, 1)
  space.add(corona2)

  // Slowly drifting translucent night clouds passing across the moon & sky
  const clouds = []
  for (let i = 0; i < 8; i++) {
    const mat = new T.SpriteMaterial({
      map: textures.cloudTex,
      color: i < 2 ? 0xcfd6f5 : 0x8d8cb8,
      transparent: true,
      opacity: i < 2 ? 0.34 : 0.22,
      depthWrite: false,
      fog: false,
    })
    const sp = new T.Sprite(mat)
    const cx = -90 + i * 28
    const cy = i < 2 ? 43 + i * 5 : 26 + rand() * 26
    const cz = i < 2 ? -76 - i * 4 : -65 - rand() * 32
    sp.position.set(cx, cy, cz)
    sp.scale.set(52 + rand() * 32, 16 + rand() * 8, 1)
    space.add(sp)
    clouds.push({ sp, baseX: cx, speed: 0.8 + rand() * 0.65, phase: rand() * 10 })
  }

  // Night lighting
  space.add(new T.HemisphereLight(0xa4bdff, 0x3b281c, 0.95))
  const moonLight = new T.DirectionalLight(0xcddbff, 0.72)
  moonLight.position.set(-42, 48, -70)
  space.add(moonLight)

  return {
    starMat,
    update(timeSec) {
      starMat.uniforms.uTime.value = timeSec
      for (const c of clouds) {
        c.sp.position.x = ((c.baseX + timeSec * c.speed + 120) % 240) - 120
      }
    },
    setPixelRatio(ratio) {
      starMat.uniforms.uRatio.value = ratio
    },
  }
}

export function buildTerrainAndMountains(space, textures) {
  // Continuous 144x144 sculpted FBM terrain mesh with vertex-color biome blending
  const segs = 144
  const size = 184
  const geo = new T.PlaneGeometry(size, size, segs, segs)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)

  const sandWet = new T.Color('#1d2029')
  const baganEarth = new T.Color('#4d3528')
  const singuttaraGreen = new T.Color('#1c3329')
  const ridgeStone = new T.Color('#232a3d')
  const tmpC = new T.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = getTerrainHeight(x, z)
    pos.setY(i, y)

    const westWeight = Math.max(0, Math.min(1, (-x - 4) / 20))
    const eastWeight = Math.max(0, Math.min(1, (x - 4) / 20))
    tmpC.copy(sandWet)
    if (y > 0.25) {
      const landT = Math.min(1, (y - 0.25) / 1.4)
      const biome = new T.Color().copy(singuttaraGreen).lerp(baganEarth, westWeight / Math.max(0.01, westWeight + eastWeight))
      tmpC.lerp(biome, landT)
    }
    if (y > 4.5 && x < 5) {
      tmpC.lerp(ridgeStone, Math.min(1, (y - 4.5) / 4.0))
    }
    // Slight dark moisture variation below shoreline
    if (y < 0) tmpC.multiplyScalar(0.65)
    colors[i * 3] = tmpC.r
    colors[i * 3 + 1] = tmpC.g
    colors[i * 3 + 2] = tmpC.b
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  const terrainMat = new T.MeshStandardMaterial({
    map: textures.terrainMap,
    normalMap: textures.terrainNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.04,
    side: T.FrontSide,
  })
  const terrain = new T.Mesh(geo, terrainMat)
  space.add(terrain)

  // 3-layer atmospheric distant mountain ranges (360° encircling Shan & Bagan hills)
  const layers = [
    { r: 88, base: 10.5, amp: 8.5, colLow: '#0d1832', colHigh: '#243154', mist: 0.22 },
    { r: 114, base: 16.5, amp: 12.0, colLow: '#111d3c', colHigh: '#323a64', mist: 0.36 },
    { r: 144, base: 23.0, amp: 15.0, colLow: '#192244', colHigh: '#463a5f', mist: 0.52 },
  ]
  layers.forEach((ly, li) => {
    const segsM = 160
    const mPos = []
    const mH = []
    const mIdx = []
    for (let i = 0; i <= segsM; i++) {
      const a = (i / segsM) * Math.PI * 2
      const n1 = Math.abs(fbm(Math.cos(a) * 2.8 + li * 4.1, Math.sin(a) * 2.8 - li * 2.3, 4) - 0.5) * 2
      const ridge =
        ly.base +
        (1 - n1) * ly.amp +
        Math.sin(a * 7 + li * 1.9) * 3.8 +
        Math.cos(a * 15 - li * 0.8) * 1.9
      const x = Math.cos(a) * ly.r
      const z = Math.sin(a) * ly.r
      mPos.push(x, -3, z, x, Math.max(4, ridge), z)
      mH.push(0, 1)
      if (i < segsM) {
        const k = i * 2
        mIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
    const mg = new T.BufferGeometry()
    mg.setAttribute('position', new T.Float32BufferAttribute(mPos, 3))
    mg.setAttribute('aHeight', new T.Float32BufferAttribute(mH, 1))
    mg.setIndex(mIdx)
    const mMat = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      uniforms: {
        uLow: { value: new T.Color(ly.colLow) },
        uHigh: { value: new T.Color(ly.colHigh) },
        uMistCol: { value: new T.Color('#2c223c') },
        uMist: { value: ly.mist },
      },
      vertexShader: /* glsl */ `
        attribute float aHeight;
        varying float vH;
        varying vec3 vWorld;
        void main() {
          vH = aHeight;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uMistCol; uniform float uMist;
        varying float vH; varying vec3 vWorld;
        void main() {
          vec3 col = mix(uLow, uHigh, smoothstep(0.18, 0.96, vH));
          // Subtle moonlit rim on NW facing hills
          float moonSide = smoothstep(-0.3, 0.9, dot(normalize(vWorld.xz), normalize(vec2(-42.0, -86.0))));
          col += vec3(0.12, 0.16, 0.28) * moonSide * vH;
          col = mix(uMistCol, col, smoothstep(0.0, 0.65, vH));
          col = mix(col, uMistCol, uMist * 0.45);
          gl_FragColor = vec4(col, 0.96);
        }
      `,
    })
    space.add(new T.Mesh(mg, mMat))
  })
}

export function buildReflectiveWater(space, textures) {
  const reflectionRT = new T.WebGLRenderTarget(512, 512, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    format: T.RGBAFormat,
  })
  const reflectCam = new T.PerspectiveCamera()
  const reflectViewProj = new T.Matrix4()
  const clipPlaneUp = new T.Plane(new T.Vector3(0, 1, 0), 0.14)
  const mirrorTarget = new T.Vector3()

  const waterGeo = new T.PlaneGeometry(184, 184, 96, 96)
  waterGeo.rotateX(-Math.PI / 2)
  const wpAttr = waterGeo.attributes.position
  const depthArr = new Float32Array(wpAttr.count)
  for (let i = 0; i < wpAttr.count; i++) {
    const x = wpAttr.getX(i)
    const z = wpAttr.getZ(i)
    depthArr[i] = Math.max(-0.5, -getTerrainHeight(x, z))
  }
  waterGeo.setAttribute('aDepth', new T.BufferAttribute(depthArr, 1))

  const waterMat = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      tReflection: { value: reflectionRT.texture },
      tNormal: { value: textures.waterNormal },
      uReflectViewProj: { value: reflectViewProj },
      uCamPos: { value: new T.Vector3() },
      uMoonDir: { value: MOON_POS.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      attribute float aDepth;
      uniform mat4 uReflectViewProj;
      varying vec3 vWorld;
      varying vec4 vReflectClip;
      varying float vDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vDepth = aDepth;
        vReflectClip = uReflectViewProj * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D tReflection;
      uniform sampler2D tNormal;
      uniform vec3 uCamPos;
      uniform vec3 uMoonDir;
      varying vec3 vWorld;
      varying vec4 vReflectClip;
      varying float vDepth;

      void main() {
        // Hide pixels slightly inside terrain banks
        if (vDepth < -0.02) discard;

        vec2 p = vWorld.xz;
        float dist = length(p);

        // Dual-scrolling seamless ripple normal maps
        vec2 uv1 = p * 0.048 + vec2(uTime * 0.018, uTime * 0.012);
        vec2 uv2 = p * 0.072 + vec2(-uTime * 0.015, uTime * 0.022);
        vec3 n1 = texture2D(tNormal, uv1).rgb * 2.0 - 1.0;
        vec3 n2 = texture2D(tNormal, uv2).rgb * 2.0 - 1.0;
        vec3 N = normalize(vec3((n1.x + n2.x) * 0.24, 1.0, (n1.y + n2.y) * 0.24));

        vec3 V = normalize(uCamPos - vWorld);
        float ndotv = max(0.0, dot(N, V));
        // Schlick Fresnel (grazing Ground/Side views act like a liquid mirror)
        float fresnel = clamp(0.08 + 0.92 * pow(1.0 - ndotv, 3.6), 0.14, 0.94);

        // Projected planar reflection UV with ripple distortion
        vec2 refUv = (vReflectClip.xy / max(vReflectClip.w, 0.001)) * 0.5 + 0.5;
        float distortAmt = mix(0.032, 0.012, smoothstep(8.0, 58.0, length(uCamPos - vWorld)));
        refUv += N.xz * distortAmt;
        refUv = clamp(refUv, vec2(0.004), vec2(0.996));
        vec3 reflCol = texture2D(tReflection, refUv).rgb;

        // Deep midnight water body color
        vec3 deepWater = vec3(0.015, 0.034, 0.095);
        vec3 shallowWater = vec3(0.038, 0.068, 0.125);
        vec3 baseWater = mix(shallowWater, deepWater, smoothstep(0.0, 1.3, vDepth));

        // Combine base water with live planar reflection via Fresnel
        vec3 col = mix(baseWater, reflCol * 1.08, fresnel * 0.90);

        // Crisp moonlight specular sparkle path across water ripples
        vec3 H = normalize(uMoonDir + V);
        float moonSpec = pow(max(0.0, dot(N, H)), 110.0);
        float moonBroad = pow(max(0.0, dot(N, H)), 16.0);
        col += vec3(0.88, 0.92, 1.0) * moonSpec * 0.85;
        col += vec3(0.45, 0.55, 0.82) * moonBroad * 0.16;

        // Soft shoreline & outer distance horizon blend
        float shoreFade = smoothstep(0.0, 0.24, vDepth);
        float horizonFade = smoothstep(90.0, 62.0, dist);
        float alpha = shoreFade * horizonFade * 0.96;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const mesh = new T.Mesh(waterGeo, waterMat)
  mesh.position.y = 0
  space.add(mesh)

  return {
    mesh,
    update(timeSec) {
      waterMat.uniforms.uTime.value = timeSec
    },
    renderReflection(renderer, scene, camera, target, hiddenObjects = []) {
      waterMat.uniforms.uCamPos.value.copy(camera.position)

      // Copy camera intrinsics and mirror position & look target across y = 0
      reflectCam.fov = camera.fov
      reflectCam.aspect = camera.aspect
      reflectCam.near = camera.near
      reflectCam.far = camera.far
      reflectCam.updateProjectionMatrix()

      reflectCam.position.set(camera.position.x, -camera.position.y, camera.position.z)
      mirrorTarget.set(target.x, -target.y, target.z)
      reflectCam.up.set(0, 1, 0)
      reflectCam.lookAt(mirrorTarget)
      reflectCam.updateMatrixWorld(true)

      reflectViewProj.multiplyMatrices(reflectCam.projectionMatrix, reflectCam.matrixWorldInverse)

      const prevVisibility = hiddenObjects.map((o) => o.visible)
      hiddenObjects.forEach((o) => { o.visible = false })
      mesh.visible = false

      const prevClipping = renderer.clippingPlanes
      renderer.clippingPlanes = [clipPlaneUp]
      renderer.setRenderTarget(reflectionRT)
      renderer.clear()
      renderer.render(scene, reflectCam)
      renderer.setRenderTarget(null)
      renderer.clippingPlanes = prevClipping

      mesh.visible = true
      hiddenObjects.forEach((o, i) => { o.visible = prevVisibility[i] })
    },
  }
}
