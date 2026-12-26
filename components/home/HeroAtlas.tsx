'use client'

import { useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import type { Group } from 'three'
import { SCENE_PALETTES, type ScenePalette } from '@/data/inferenceSpecs'
import { ATLAS_COAST, ATLAS_DOT_COUNT, ATLAS_DOTS, ATLAS_SEGMENT_COUNT } from '@/data/worldAtlas'

const RADIUS = 2.3

/** three r152+ 会把 Color 转成线性空间，而自定义 ShaderMaterial 的片元不再自动做
 *  sRGB 编码：线性值被当成 sRGB 显示，浅底上的青绿会被压到接近黑色。
 *  这里补一次编码，让着色器颜色和设计稿上的十六进制对得上。 */
const SRGB_ENCODE = `
vec3 encodeSRGB(vec3 c) {
  vec3 v = max(c, vec3(0.0));
  return mix(v * 12.92, 1.055 * pow(v, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, v));
}
`

const DUST_COUNT = 220

type City = { name: string; code: string; lon: number; lat: number }

const CITIES: City[] = [
  { name: '北京', code: 'PEK', lon: 116.4, lat: 39.9 },
  { name: '上海', code: 'SHA', lon: 121.5, lat: 31.2 },
  { name: '新加坡', code: 'SIN', lon: 103.8, lat: 1.35 },
  { name: '东京', code: 'TYO', lon: 139.7, lat: 35.7 },
  { name: '迪拜', code: 'DXB', lon: 55.3, lat: 25.2 },
  { name: '柏林', code: 'BER', lon: 13.4, lat: 52.5 },
  { name: '伦敦', code: 'LON', lon: -0.13, lat: 51.5 },
  { name: '纽约', code: 'NYC', lon: -74.0, lat: 40.7 },
  { name: '旧金山', code: 'SFO', lon: -122.4, lat: 37.8 },
  { name: '圣保罗', code: 'SAO', lon: -46.6, lat: -23.5 },
  { name: '悉尼', code: 'SYD', lon: 151.2, lat: -33.9 },
  { name: '内罗毕', code: 'NBO', lon: 36.8, lat: -1.3 },
]

const ROUTES: [number, number][] = [
  [0, 8],
  [0, 2],
  [0, 6],
  [0, 4],
  [0, 3],
  [1, 3],
  [1, 2],
  [2, 10],
  [2, 4],
  [2, 11],
  [6, 7],
  [6, 5],
  [5, 4],
  [7, 9],
  [8, 3],
  [3, 10],
]

type Hud = {
  fps: number
  drawCalls: number
  focus: City | null
}

type Three = typeof import('three')

function decodeInt16(encoded: string) {
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Int16Array(bytes.buffer)
}

const dotVertex = `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio;
    gl_Position = projectionMatrix * view;
  }
`

const dotFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    if (r > 1.0) discard;
    float mask = 1.0 - smoothstep(0.55, 1.0, r);
    gl_FragColor = vec4(encodeSRGB(uColor), mask * vAlpha * uOpacity);
  }
`

const haloVertex = `
  attribute float aSize;
  uniform float uPixelRatio;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio;
    gl_Position = projectionMatrix * view;
  }
`

const haloFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    if (r > 1.0) discard;
    float glow = pow(1.0 - smoothstep(0.0, 1.0, r), 2.0);
    gl_FragColor = vec4(encodeSRGB(uColor), glow * uOpacity);
  }
`

const pulseVertex = `
  attribute float aPhase;
  attribute float aSeed;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vProgress;
  void main() {
    float progress = fract(uTime * 0.34 + aPhase);
    vProgress = progress;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = mix(8.0, 40.0 + aSeed * 18.0, progress) * uPixelRatio;
    gl_Position = projectionMatrix * view;
  }
`

const pulseFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  varying float vProgress;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    if (r > 1.0) discard;
    float ring = smoothstep(0.58, 0.8, r) * (1.0 - smoothstep(0.92, 1.0, r));
    gl_FragColor = vec4(encodeSRGB(uColor), ring * (1.0 - vProgress) * 0.55);
  }
`

const routeVertex = `
  attribute float aParam;
  attribute float aPhase;
  varying float vParam;
  varying float vPhase;
  void main() {
    vParam = aParam;
    vPhase = aPhase;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const routeFragment = `${SRGB_ENCODE}
  uniform vec3 uBase;
  uniform vec3 uHead;
  uniform float uTime;
  uniform float uOpacity;
  varying float vParam;
  varying float vPhase;
  void main() {
    float head = fract(uTime * 0.14 + vPhase);
    float delta = head - vParam;
    float comet = smoothstep(0.0, 0.02, delta) * (1.0 - smoothstep(0.0, 0.18, delta));
    float lit = 0.16 + 0.84 * comet;
    gl_FragColor = vec4(encodeSRGB(mix(uBase, uHead, comet)), lit * uOpacity);
  }
`

const railVertex = `
  attribute float aParam;
  attribute float aPhase;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vGlow;
  void main() {
    float head = fract(uTime * 0.14 + aPhase);
    float delta = head - aParam;
    float comet = smoothstep(0.0, 0.02, delta) * (1.0 - smoothstep(0.0, 0.18, delta));
    vGlow = 0.2 + 0.8 * comet;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = (1.5 + comet * 3.4) * uPixelRatio;
    gl_Position = projectionMatrix * view;
  }
`

const railFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vGlow;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    if (r > 1.0) discard;
    float mask = 1.0 - smoothstep(0.3, 1.0, r);
    gl_FragColor = vec4(encodeSRGB(uColor), mask * vGlow * uOpacity);
  }
`

const dustVertex = `
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vAlpha = 0.3 + 0.7 * aSize;
    gl_PointSize = (1.2 + aSize * 2.6) * uPixelRatio;
    gl_Position = projectionMatrix * view;
  }
`

const dustFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    if (r > 1.0) discard;
    gl_FragColor = vec4(encodeSRGB(uColor), (1.0 - smoothstep(0.2, 1.0, r)) * vAlpha * uOpacity);
  }
`

const atmosphereVertex = `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`

const atmosphereFragment = `${SRGB_ENCODE}
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float rim = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.6);
    gl_FragColor = vec4(encodeSRGB(uColor), rim * uStrength);
  }
`

function toVector(THREE: Three, lon: number, lat: number, radius: number) {
  const phi = ((90 - lat) * Math.PI) / 180
  const theta = ((lon + 180) * Math.PI) / 180
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  )
}

let dotCache: Int16Array | null = null
let coastCache: Int16Array | null = null

function atlasArrays() {
  if (!dotCache) dotCache = decodeInt16(ATLAS_DOTS)
  if (!coastCache) coastCache = decodeInt16(ATLAS_COAST)
  return { dots: dotCache, coast: coastCache }
}

function createAtlasScene(
  THREE: Three,
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  publish: (hud: Hud) => void,
  onFirstFrame: () => void,
  onLost: () => void,
  palette: ScenePalette
) {
  const light = palette.bg === SCENE_PALETTES.light.bg
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(palette.bg)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80)
  camera.position.set(0, 1.65, 8.9)
  camera.lookAt(0, 0, 0)

  const { dots, coast } = atlasArrays()
  const globe: Group = new THREE.Group()
  scene.add(globe)

  // 不透明球体挡住背面的点，避免整颗球变成半透明噪点
  const shellGeometry = new THREE.SphereGeometry(RADIUS * 0.998, 64, 48)
  const shellMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(light ? '#eef6f3' : palette.bg),
  })
  const shell = new THREE.Mesh(shellGeometry, shellMaterial)
  globe.add(shell)

  let seed = 20261209
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  // 点阵大陆
  const dotCount = dots.length / 2
  const dotPositions = new Float32Array(dotCount * 3)
  const dotSizes = new Float32Array(dotCount)
  const dotAlphas = new Float32Array(dotCount)
  for (let i = 0; i < dotCount; i++) {
    const point = toVector(THREE, dots[i * 2] / 10, dots[i * 2 + 1] / 10, RADIUS * 1.001)
    dotPositions.set([point.x, point.y, point.z], i * 3)
    dotSizes[i] = 1.1 + random() * 0.8
    dotAlphas[i] = 0.35 + random() * 0.65
  }
  const dotGeometry = new THREE.BufferGeometry()
  dotGeometry.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3))
  dotGeometry.setAttribute('aSize', new THREE.BufferAttribute(dotSizes, 1))
  dotGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(dotAlphas, 1))
  const dotMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(palette.streaming) },
      uOpacity: { value: light ? 0.9 : 0.62 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: dotVertex,
    fragmentShader: dotFragment,
    transparent: true,
    depthWrite: false,
  })
  const landDots = new THREE.Points(dotGeometry, dotMaterial)

  // 海岸线
  const coastPositions = new Float32Array((coast.length / 4) * 6)
  for (let i = 0, o = 0; i < coast.length; i += 4) {
    const a = toVector(THREE, coast[i] / 10, coast[i + 1] / 10, RADIUS * 1.002)
    const b = toVector(THREE, coast[i + 2] / 10, coast[i + 3] / 10, RADIUS * 1.002)
    coastPositions.set([a.x, a.y, a.z, b.x, b.y, b.z], o)
    o += 6
  }
  const coastGeometry = new THREE.BufferGeometry()
  coastGeometry.setAttribute('position', new THREE.BufferAttribute(coastPositions, 3))
  const coastMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(palette.streaming),
    transparent: true,
    opacity: light ? 0.34 : 0.22,
    depthWrite: false,
  })
  const coastline = new THREE.LineSegments(coastGeometry, coastMaterial)

  // 经纬网
  const gridPositions: number[] = []
  for (let lon = -180; lon < 180; lon += 30) {
    for (let lat = -84; lat < 84; lat += 6) {
      const a = toVector(THREE, lon, lat, RADIUS * 1.0005)
      const b = toVector(THREE, lon, lat + 6, RADIUS * 1.0005)
      gridPositions.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let lon = -180; lon < 180; lon += 6) {
      const a = toVector(THREE, lon, lat, RADIUS * 1.0005)
      const b = toVector(THREE, lon + 6, lat, RADIUS * 1.0005)
      gridPositions.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  const gridGeometry = new THREE.BufferGeometry()
  gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3))
  const gridMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(palette.streaming),
    transparent: true,
    opacity: light ? 0.08 : 0.09,
    depthWrite: false,
  })
  const graticule = new THREE.LineSegments(gridGeometry, gridMaterial)

  // 城市节点
  const cityArray = new Float32Array(CITIES.length * 3)
  const haloArray = new Float32Array(CITIES.length * 3)
  const pulseArray = new Float32Array(CITIES.length * 3)
  const pulsePhases = new Float32Array(CITIES.length)
  const pulseSeeds = new Float32Array(CITIES.length)
  CITIES.forEach((city, index) => {
    const point = toVector(THREE, city.lon, city.lat, RADIUS * 1.004)
    cityArray.set([point.x, point.y, point.z], index * 3)
    haloArray.set([point.x, point.y, point.z], index * 3)
    pulseArray.set([point.x, point.y, point.z], index * 3)
    pulsePhases[index] = (index * 0.137) % 1
    pulseSeeds[index] = (index % 5) / 5
  })

  const cityGeometry = new THREE.BufferGeometry()
  cityGeometry.setAttribute('position', new THREE.BufferAttribute(cityArray, 3))
  cityGeometry.setAttribute(
    'aSize',
    new THREE.BufferAttribute(new Float32Array(CITIES.length).fill(4.2), 1)
  )
  cityGeometry.setAttribute(
    'aAlpha',
    new THREE.BufferAttribute(new Float32Array(CITIES.length).fill(1), 1)
  )
  const cityMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(light ? palette.streaming : palette.partial) },
      uOpacity: { value: 1 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: dotVertex,
    fragmentShader: dotFragment,
    transparent: true,
    depthWrite: false,
  })
  const cityPoints = new THREE.Points(cityGeometry, cityMaterial)

  const haloGeometry = new THREE.BufferGeometry()
  haloGeometry.setAttribute('position', new THREE.BufferAttribute(haloArray, 3))
  haloGeometry.setAttribute(
    'aSize',
    new THREE.BufferAttribute(new Float32Array(CITIES.length).fill(30), 1)
  )
  const haloMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(palette.streaming) },
      uOpacity: { value: light ? 0 : 0.2 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: haloVertex,
    fragmentShader: haloFragment,
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  const cityHalos = new THREE.Points(haloGeometry, haloMaterial)

  const pulseGeometry = new THREE.BufferGeometry()
  pulseGeometry.setAttribute('position', new THREE.BufferAttribute(pulseArray, 3))
  pulseGeometry.setAttribute('aPhase', new THREE.BufferAttribute(pulsePhases, 1))
  pulseGeometry.setAttribute('aSeed', new THREE.BufferAttribute(pulseSeeds, 1))
  const pulseMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(palette.streaming) },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: pulseVertex,
    fragmentShader: pulseFragment,
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  const pulses = new THREE.Points(pulseGeometry, pulseMaterial)

  // 大圆航线
  const routePositions: number[] = []
  const routeParams: number[] = []
  const routePhases: number[] = []
  const railPositions: number[] = []
  const railParams: number[] = []
  const railPhases: number[] = []
  const start = new THREE.Vector3()
  const end = new THREE.Vector3()
  const arcPoint = new THREE.Vector3()

  ROUTES.forEach(([from, to], routeIndex) => {
    const a = CITIES[from]
    const b = CITIES[to]
    start.copy(toVector(THREE, a.lon, a.lat, 1)).normalize()
    end.copy(toVector(THREE, b.lon, b.lat, 1)).normalize()
    const omega = Math.acos(THREE.MathUtils.clamp(start.dot(end), -1, 1))
    const lift = 0.1 + omega * 0.09
    const steps = 48
    const phase = routeIndex * 0.09
    let previous: [number, number, number] | null = null
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const sin = Math.sin(omega) || 1
      arcPoint
        .copy(start)
        .multiplyScalar(Math.sin((1 - t) * omega) / sin)
        .addScaledVector(end, Math.sin(t * omega) / sin)
        .normalize()
        .multiplyScalar(RADIUS * (1.012 + Math.sin(Math.PI * t) * lift))
      if (previous) {
        routePositions.push(...previous, arcPoint.x, arcPoint.y, arcPoint.z)
        routeParams.push((i - 1) / steps, t)
        routePhases.push(phase, phase)
      }
      previous = [arcPoint.x, arcPoint.y, arcPoint.z]
      if (i % 2 === 0) {
        railPositions.push(arcPoint.x, arcPoint.y, arcPoint.z)
        railParams.push(t)
        railPhases.push(phase)
      }
    }
  })

  const routeGeometry = new THREE.BufferGeometry()
  routeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(routePositions, 3))
  routeGeometry.setAttribute('aParam', new THREE.Float32BufferAttribute(routeParams, 1))
  routeGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(routePhases, 1))
  const routeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(palette.streaming) },
      uHead: { value: new THREE.Color(light ? palette.streaming : palette.partial) },
      uTime: { value: 0 },
      uOpacity: { value: light ? 0.9 : 0.85 },
    },
    vertexShader: routeVertex,
    fragmentShader: routeFragment,
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  const routes = new THREE.LineSegments(routeGeometry, routeMaterial)

  const railGeometry = new THREE.BufferGeometry()
  railGeometry.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3))
  railGeometry.setAttribute('aParam', new THREE.Float32BufferAttribute(railParams, 1))
  railGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(railPhases, 1))
  const railMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(light ? palette.streaming : palette.partial) },
      uOpacity: { value: light ? 0.45 : 0.5 },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: railVertex,
    fragmentShader: railFragment,
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  const rails = new THREE.Points(railGeometry, railMaterial)

  // 轨道环
  const ringCurve = new THREE.EllipseCurve(0, 0, RADIUS * 1.18, RADIUS * 1.18, 0, Math.PI * 2)
  const ringPoints = ringCurve.getPoints(200).map((p) => new THREE.Vector3(p.x, 0, p.y))
  const ringGeometry = new THREE.BufferGeometry().setFromPoints(ringPoints)
  const ringMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(palette.streaming),
    transparent: true,
    opacity: light ? 0.16 : 0.26,
    depthWrite: false,
  })
  const orbitRing = new THREE.LineLoop(ringGeometry, ringMaterial)
  orbitRing.rotation.z = 0.42
  orbitRing.rotation.x = 0.16

  // 星尘
  const dustPositions = new Float32Array(DUST_COUNT * 3)
  const dustSizes = new Float32Array(DUST_COUNT)
  for (let i = 0; i < DUST_COUNT; i++) {
    const theta = random() * Math.PI * 2
    const phi = Math.acos(random() * 2 - 1)
    const r = RADIUS * (1.35 + random() * 0.85)
    dustPositions.set(
      [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)],
      i * 3
    )
    dustSizes[i] = random()
  }
  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  dustGeometry.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1))
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(light ? palette.streaming : palette.partial) },
      uOpacity: { value: light ? 0.16 : 0.28 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeometry, dustMaterial)
  dust.frustumCulled = false

  // 大气
  const atmosphereGeometry = new THREE.SphereGeometry(RADIUS * 1.05, 64, 48)
  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(palette.streaming) },
      uStrength: { value: light ? 0.26 : 0.38 },
    },
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial)

  // 亮色下加一圈极细的轮廓，让球体边界成立
  const rimGeometry = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 181 }, (_, index) => {
      const angle = (index / 180) * Math.PI * 2
      return new THREE.Vector3(
        Math.cos(angle) * RADIUS * 1.002,
        Math.sin(angle) * RADIUS * 1.002,
        0
      )
    })
  )
  const rimMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(palette.streaming),
    transparent: true,
    opacity: light ? 0.16 : 0,
  })
  const rim = new THREE.LineLoop(rimGeometry, rimMaterial)

  globe.add(
    rim,
    coastline,
    graticule,
    landDots,
    cityHalos,
    pulses,
    cityPoints,
    routes,
    rails,
    orbitRing,
    dust,
    atmosphere
  )

  let spin = 2.2
  let tilt = 0.1
  let distance = 8.9
  let velocity = 0
  let releasedAt = 0
  let pointer: { x: number; y: number } | null = null
  let drag: {
    id: number
    x: number
    y: number
    startX: number
    startY: number
    at: number
    moved: boolean
  } | null = null
  let width = 1
  let height = 1
  let time = 0
  let lastFrame: number | null = null
  let raf = 0
  let visible = true
  let available = true
  let ready = false
  let frames = 0
  let fps = 0
  let fpsAt = 0
  let lastHudAt = -Infinity
  let focus: City | null = null
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const screenCities = CITIES.map(() => ({ x: 0, y: 0, depth: 0 }))
  const projected = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const facing = new THREE.Vector3()

  function updateState() {
    globe.rotation.set(tilt, spin, 0)
    globe.updateMatrixWorld()
    camera.position.set(0, 1.55, distance)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    CITIES.forEach((city, index) => {
      const point = toVector(THREE, city.lon, city.lat, RADIUS * 1.004)
      point.applyMatrix4(globe.matrixWorld)
      normal.copy(point).normalize()
      facing.copy(point).sub(camera.position).normalize()
      projected.copy(point).project(camera)
      screenCities[index].x = (projected.x * 0.5 + 0.5) * width
      screenCities[index].y = (0.5 - projected.y * 0.5) * height
      screenCities[index].depth = normal.dot(facing)
    })
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    width = Math.max(1, rect.width)
    height = Math.max(1, rect.height)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    dotMaterial.uniforms.uPixelRatio.value = pixelRatio
    cityMaterial.uniforms.uPixelRatio.value = pixelRatio
    haloMaterial.uniforms.uPixelRatio.value = pixelRatio
    pulseMaterial.uniforms.uPixelRatio.value = pixelRatio
    dustMaterial.uniforms.uPixelRatio.value = pixelRatio
    railMaterial.uniforms.uPixelRatio.value = pixelRatio
    updateState()
  }

  function pickCity(x: number, y: number) {
    let best: City | null = null
    let bestDistance = 18
    CITIES.forEach((city, index) => {
      const point = screenCities[index]
      if (point.depth > 0.02) return
      const delta = Math.hypot(x - point.x, y - point.y)
      if (delta < bestDistance) {
        bestDistance = delta
        best = city
      }
    })
    return best
  }

  function resetCamera() {
    spin = 2.2
    tilt = 0.1
    distance = 8.9
    velocity = 0
    updateState()
  }

  function frame(now: number) {
    raf = 0
    const elapsed = lastFrame === null ? 0 : now - lastFrame
    lastFrame = now
    time += elapsed
    if (!drag && !motion.matches) spin += elapsed * 0.000045
    if (!drag && now - releasedAt < 420 && Math.abs(velocity) > 0.00001) {
      const decay = Math.exp(-(now - releasedAt) / 110)
      spin += velocity * Math.min(elapsed, 33) * decay
    }
    updateState()
    routeMaterial.uniforms.uTime.value = time / 1000
    railMaterial.uniforms.uTime.value = time / 1000
    pulseMaterial.uniforms.uTime.value = time / 1000
    dust.rotation.y = time * 0.00002
    orbitRing.rotation.z = 0.42 + Math.sin(time * 0.00013) * 0.06

    const hovered = pointer && !drag?.moved ? pickCity(pointer.x, pointer.y) : null
    if (hovered !== focus) {
      focus = hovered
      canvas.style.cursor = hovered ? 'pointer' : 'grab'
    }
    renderer.render(scene, camera)
    if (!ready) {
      ready = true
      onFirstFrame()
    }
    frames++
    if (time - fpsAt >= 500) {
      fps = Math.round((frames * 1000) / (time - fpsAt))
      fpsAt = time
      frames = 0
    }
    if (time - lastHudAt >= 160) {
      lastHudAt = time
      publish({ fps, drawCalls: renderer.info.render.calls, focus })
    }
    schedule()
  }

  function schedule() {
    if (available && visible && !document.hidden) {
      if (!raf) raf = requestAnimationFrame(frame)
    } else {
      cancelAnimationFrame(raf)
      raf = 0
      lastFrame = null
    }
  }

  function localPointer(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function pointerDown(event: PointerEvent) {
    if (drag || event.button !== 0) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(event.pointerId)
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      at: event.timeStamp,
      moved: false,
    }
    velocity = 0
  }

  function pointerMove(event: PointerEvent) {
    if (!drag) {
      if (event.pointerType !== 'touch') pointer = localPointer(event)
      return
    }
    if (event.pointerId !== drag.id) return
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) drag.moved = true
    if (!drag.moved) return
    const dx = (event.clientX - drag.x) * 0.0052
    const dy = (event.clientY - drag.y) * 0.004
    spin += dx
    tilt = THREE.MathUtils.clamp(tilt + dy, -0.55, 0.55)
    const duration = Math.max(8, event.timeStamp - drag.at)
    velocity = dx / duration
    drag.x = event.clientX
    drag.y = event.clientY
    drag.at = event.timeStamp
    updateState()
  }

  function pointerUp(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return
    const at = drag.at
    drag = null
    const local = localPointer(event)
    pointer =
      event.pointerType !== 'touch' &&
      local.x >= 0 &&
      local.x <= width &&
      local.y >= 0 &&
      local.y <= height
        ? local
        : null
    if (event.timeStamp - at > 90) velocity = 0
    releasedAt = performance.now()
  }

  function cancelDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return
    drag = null
    pointer = null
    velocity = 0
  }

  function pointerLeave() {
    pointer = null
    focus = null
  }

  function wheel(event: WheelEvent) {
    event.preventDefault()
    distance = THREE.MathUtils.clamp(distance * Math.exp(event.deltaY * 0.0012), 7.0, 10.8)
    updateState()
  }

  function keyDown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowLeft':
        spin += 0.12
        break
      case 'ArrowRight':
        spin -= 0.12
        break
      case 'ArrowUp':
        tilt = THREE.MathUtils.clamp(tilt + 0.1, -0.55, 0.55)
        break
      case 'ArrowDown':
        tilt = THREE.MathUtils.clamp(tilt - 0.1, -0.55, 0.55)
        break
      case '+':
      case '=':
        distance = Math.max(7.0, distance / 1.08)
        break
      case '-':
        distance = Math.min(10.8, distance * 1.08)
        break
      case 'Home':
        resetCamera()
        return
      default:
        return
    }
    event.preventDefault()
    updateState()
  }

  function contextLost(event: Event) {
    event.preventDefault()
    available = false
    schedule()
    onLost()
  }

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  visibilityObserver.observe(canvas)
  const events = new AbortController()
  const { signal } = events
  canvas.addEventListener('contextmenu', (event) => event.preventDefault(), { signal })
  canvas.addEventListener('pointerdown', pointerDown, { signal })
  canvas.addEventListener('pointermove', pointerMove, { signal })
  canvas.addEventListener('pointerup', pointerUp, { signal })
  canvas.addEventListener('pointercancel', cancelDrag, { signal })
  canvas.addEventListener('lostpointercapture', cancelDrag, { signal })
  canvas.addEventListener('pointerleave', pointerLeave, { signal })
  canvas.addEventListener('dblclick', resetCamera, { signal })
  canvas.addEventListener('wheel', wheel, { signal, passive: false })
  canvas.addEventListener('keydown', keyDown, { signal })
  canvas.addEventListener('webglcontextlost', contextLost, { signal })
  document.addEventListener('visibilitychange', schedule, { signal })
  resize()
  schedule()

  return {
    resetCamera,
    dispose() {
      available = false
      schedule()
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      events.abort()
      dotGeometry.dispose()
      coastGeometry.dispose()
      gridGeometry.dispose()
      cityGeometry.dispose()
      haloGeometry.dispose()
      pulseGeometry.dispose()
      routeGeometry.dispose()
      railGeometry.dispose()
      ringGeometry.dispose()
      rimGeometry.dispose()
      dustGeometry.dispose()
      shellGeometry.dispose()
      shellMaterial.dispose()
      atmosphereGeometry.dispose()
      atmosphereMaterial.dispose()
      dotMaterial.dispose()
      coastMaterial.dispose()
      gridMaterial.dispose()
      cityMaterial.dispose()
      haloMaterial.dispose()
      pulseMaterial.dispose()
      routeMaterial.dispose()
      railMaterial.dispose()
      ringMaterial.dispose()
      rimMaterial.dispose()
      dustMaterial.dispose()
      renderer.dispose()
    },
  }
}

function AtlasFallback() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const draw = () => {
      const rect = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, rect.width * ratio)
      canvas.height = Math.max(1, rect.height * ratio)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const w = rect.width
      const h = rect.height
      const cx = w / 2
      const cy = h * 0.47
      const radius = Math.min(w * 0.42, h * 0.36)
      ctx.clearRect(0, 0, w, h)

      const projectPoint = (lon: number, lat: number) => {
        const phi = ((90 - lat) * Math.PI) / 180
        const theta = ((lon - 8) * Math.PI) / 180
        const x = -Math.sin(phi) * Math.cos(theta)
        const z = Math.sin(phi) * Math.sin(theta)
        return { x: cx + x * radius, y: cy - Math.cos(phi) * radius, visible: z > 0 }
      }

      // 兜底球也得跟着主题走：暗色页面上留一颗奶白球，比没有 WebGL 更显眼
      const dark = document.documentElement.classList.contains('dark')
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 1.4)
      glow.addColorStop(0, dark ? 'rgba(52, 211, 190, 0.10)' : 'rgba(31, 214, 185, 0.10)')
      glow.addColorStop(1, dark ? 'rgba(52, 211, 190, 0)' : 'rgba(31, 214, 185, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2)
      ctx.fill()

      const shell = ctx.createRadialGradient(
        cx - radius * 0.3,
        cy - radius * 0.35,
        radius * 0.2,
        cx,
        cy,
        radius
      )
      if (dark) {
        shell.addColorStop(0, 'rgba(46, 62, 58, 0.95)')
        shell.addColorStop(1, 'rgba(16, 26, 24, 0.95)')
      } else {
        shell.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
        shell.addColorStop(1, 'rgba(238, 246, 243, 0.95)')
      }
      ctx.fillStyle = shell
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = dark ? 'rgba(120, 232, 210, 0.28)' : 'rgba(31, 214, 185, 0.32)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.stroke()

      const dots = decodeInt16(ATLAS_DOTS)
      ctx.fillStyle = dark ? 'rgba(126, 234, 214, 0.5)' : 'rgba(31, 214, 185, 0.62)'
      for (let i = 0; i < dots.length; i += 2) {
        const point = projectPoint(dots[i] / 10, dots[i + 1] / 10)
        if (!point.visible) continue
        ctx.fillRect(point.x, point.y, 1.1, 1.1)
      }
      const segments = decodeInt16(ATLAS_COAST)
      ctx.strokeStyle = dark ? 'rgba(126, 234, 214, 0.26)' : 'rgba(14, 156, 134, 0.34)'
      ctx.beginPath()
      for (let i = 0; i < segments.length; i += 4) {
        const a = projectPoint(segments[i] / 10, segments[i + 1] / 10)
        const b = projectPoint(segments[i + 2] / 10, segments[i + 3] / 10)
        if (!a.visible || !b.visible) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
      ctx.stroke()

      CITIES.forEach((city) => {
        const point = projectPoint(city.lon, city.lat)
        if (!point.visible) return
        ctx.fillStyle = dark ? 'rgba(140, 240, 222, 0.92)' : 'rgba(14, 156, 134, 0.92)'
        ctx.beginPath()
        ctx.arc(point.x, point.y, 2, 0, Math.PI * 2)
        ctx.fill()
      })
    }
    draw()
    // 老内核没有 ResizeObserver，退回 window.resize，别让整个 effect 抛错后不再重绘
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null
    if (observer) observer.observe(canvas)
    else window.addEventListener('resize', draw)
    const themeObserver = new MutationObserver(draw)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    })
    // 系统明暗切换、页面从 bfcache 恢复时也重绘，避免兜底球停在旧主题
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
    if (media && media.addEventListener) media.addEventListener('change', draw)
    window.addEventListener('pageshow', draw)
    return () => {
      if (observer) observer.disconnect()
      else window.removeEventListener('resize', draw)
      themeObserver.disconnect()
      if (media && media.removeEventListener) media.removeEventListener('change', draw)
      window.removeEventListener('pageshow', draw)
    }
  }, [])
  return <canvas ref={ref} className="atlas-fallback" aria-hidden="true" />
}

const STEPS = [
  ['底图', '海岸线来自 Natural Earth 110m，点阵按 1.7° 采样，全部写死成一份 58KB 的数据模块。'],
  ['连线', '16 条航线走球面大圆，再按角距抬升成弧；节点脉冲与彗星共用一条时间轴。'],
  ['渲染', '点阵、海岸、经纬网、节点、脉冲、航线、轨道环、星尘、大气与轮廓，共 13 次绘制。'],
  ['交付', '首屏不拉外部地图瓦片；WebGL2 不可用时退回 Canvas 2D 静态球面。'],
] as const

export default function HeroAtlas({ variant = 'panel' }: { variant?: 'panel' | 'backdrop' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<ReturnType<typeof createAtlasScene> | null>(null)
  const [ready, setReady] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [hud, setHud] = useState<Hud | null>(null)
  const [hinted, setHinted] = useState(true)
  const [panel, setPanel] = useState<number | 'why' | null>(null)
  const { resolvedTheme } = useTheme()
  const mode: keyof typeof SCENE_PALETTES = resolvedTheme === 'light' ? 'light' : 'dark'
  const palette = SCENE_PALETTES[mode]
  const focus = hud?.focus ?? null

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true
    let engine: ReturnType<typeof createAtlasScene> | undefined
    void import('three')
      .then((THREE) => {
        if (!active) return
        const context = canvas.getContext('webgl2', { antialias: true, alpha: false })
        if (!context) {
          setFallback(true)
          return
        }
        engine = createAtlasScene(
          THREE,
          canvas,
          context,
          setHud,
          () => setReady(true),
          () => setFallback(true),
          palette
        )
        engineRef.current = engine
      })
      .catch(() => {
        if (active) setFallback(true)
      })
    return () => {
      active = false
      engine?.dispose()
      engineRef.current = null
    }
  }, [palette])

  // 背景版只留球体本身：工具栏、说明、HUD 这些「面板文案」在背后会变成噪点
  if (variant === 'backdrop') {
    return (
      <div className="atlas-backdrop" aria-hidden="true">
        {(!ready || fallback) && <AtlasFallback />}
        <canvas
          ref={canvasRef}
          className="hero2-canvas"
          data-ready={ready && !fallback}
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>
    )
  }

  return (
    <section className="hero2-panel atlas-panel" aria-label="Global Atlas 演示">
      <div className="hero2-toolbar">
        <div className="hero2-pipeline" aria-label="从底图到交付">
          {STEPS.map(([step], index) => (
            <div className="hero2-step" key={step}>
              {index > 0 && <span aria-hidden="true">→</span>}
              <button
                type="button"
                onClick={() => setPanel(panel === index ? null : index)}
                aria-expanded={panel === index}
              >
                {step}
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPanel(panel === 'why' ? null : 'why')}
          aria-expanded={panel === 'why'}
        >
          为什么这样做
        </button>
      </div>
      {panel !== null && (
        <div className="hero2-explanation">
          {panel === 'why' ? (
            <>
              <p>地图是「格局」最省解释成本的语言：一眼看到覆盖范围，再看到连接方式。</p>
              <p>点阵负责体量，海岸线负责边界，航线负责方向，轨道环负责时间——四层信息各司其职。</p>
              <p>所有元素共用一套相机和调色板，亮暗主题只换颜色，不换几何。</p>
            </>
          ) : (
            <p>{STEPS[panel][1]}</p>
          )}
        </div>
      )}
      <div className="hero2-caption">
        <span>Atlas · Orbit</span>
        <span>
          {CITIES.length} hubs · {ROUTES.length} routes · {ATLAS_DOT_COUNT.toLocaleString('en-US')}{' '}
          dots
        </span>
      </div>
      <div className="hero2-stage">
        {(!ready || fallback) && <AtlasFallback />}
        {!fallback && ready && hinted && (
          <span className="hero2-gesture">
            <span className="only-pointer">拖拽旋转 · 滚轮缩放 · 点城市看坐标</span>
            <span className="only-touch">单指旋转 · 双指缩放</span>
          </span>
        )}
        {!fallback && ready && (
          <button
            type="button"
            className="hero2-reset"
            onClick={() => {
              engineRef.current?.resetCamera()
              setHinted(true)
            }}
            aria-label="复位视角"
          >
            复位
          </button>
        )}
        <canvas
          ref={canvasRef}
          onPointerDown={() => setHinted(false)}
          className="hero2-canvas"
          data-ready={ready && !fallback}
          aria-hidden={!ready || fallback}
          tabIndex={ready && !fallback ? 0 : -1}
          aria-label="点阵地球。拖拽旋转，滚轮缩放，方向键转动，Home 复位。"
        />
        {!fallback && ready && <span className="hero2-vignette" aria-hidden="true" />}
        {!fallback && focus && (
          <span className="hero2-tooltip" role="tooltip">
            {focus.name} · {focus.code}
          </span>
        )}
      </div>
      <div className="hero2-hud">
        <p>
          {fallback ? (
            'Canvas 2D 备用底图'
          ) : (
            <>
              fps {hud?.fps || '—'} · draw calls {hud?.drawCalls ?? '—'} · dots{' '}
              {ATLAS_DOT_COUNT.toLocaleString('en-US')} · segments{' '}
              {ATLAS_SEGMENT_COUNT.toLocaleString('en-US')}
            </>
          )}
        </p>
        {!fallback && (
          <p className="hero2-state">
            <span className="hero2-pair">
              focus {focus ? `${focus.name} · ${focus.code}` : '—'}
            </span>
            <span className="hero2-pair">
              {focus
                ? `${focus.lat.toFixed(1)}°${focus.lat >= 0 ? 'N' : 'S'} · ${Math.abs(focus.lon).toFixed(1)}°${focus.lon >= 0 ? 'E' : 'W'}`
                : '12 hubs · 16 routes · orbit 140s'}
            </span>
          </p>
        )}
      </div>
    </section>
  )
}
