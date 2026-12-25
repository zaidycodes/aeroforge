import {
  type ComponentRef,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { OneEuroFilter3D } from '../engine/oneEuroFilter'
import { buildStrokeTubeGeometry } from '../engine/strokeGeometry'
import {
  appendStrokePointIfFarEnough,
  trackingState,
} from '../engine/trackingState'
import { useStudioStore } from '../store/useStudioStore'
import {
  MIN_STROKE_POINT_DIST,
  type Compiled3DModel,
  type CompiledPart,
  type MaterialOverrides,
  type StrokeData,
  type StudioMode,
  type ViewMode,
} from '../types/studio'

const INITIAL_CAMERA_POS: [number, number, number] = [0, 2.75, 7.2]
const ORBIT_TARGET: [number, number, number] = [0, 2.0, 0]

const PROGRESS_RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const PROGRESS_RING_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.76, 0.79, r) * (1.0 - smoothstep(0.91, 0.94, r));

    float angle = atan(p.x, p.y);
    float normalized = angle >= 0.0 ? angle / 6.2831853 : (angle + 6.2831853) / 6.2831853;
    float fill = step(normalized, uProgress);

    float alpha = ring * fill * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const HALO_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float facing = clamp(abs(dot(normalize(vNormalView), viewDir)), 0.0, 1.0);
    float falloff = pow(facing, 2.5);
    gl_FragColor = vec4(uColor, falloff * uOpacity);
  }
`

const SCAN_PLANE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SCAN_PLANE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float circle = 1.0 - smoothstep(0.82, 1.0, r);
    float edge = smoothstep(0.84, 0.90, r) * (1.0 - smoothstep(0.92, 0.97, r));

    // Precision grid etched into the emerald scan disc
    vec2 g = abs(fract(vUv * 18.0 - 0.5) - 0.5) / fwidth(vUv * 18.0);
    float gridLine = 1.0 - min(min(g.x, g.y), 1.0);
    float pulse = 0.72 + 0.28 * sin(uTime * 10.0);

    vec3 emerald = vec3(0.204, 0.827, 0.6);
    vec3 cyan = vec3(0.0, 0.94, 1.0);
    vec3 col = mix(emerald, cyan, edge * 0.65);

    float alpha = (circle * 0.14 + gridLine * circle * 0.26 + edge * 0.88) * pulse;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

interface CommittedStrokeProps {
  stroke: StrokeData
  ghosted: boolean
}

const CommittedStrokeMesh = memo(function CommittedStrokeMesh({
  stroke,
  ghosted,
}: CommittedStrokeProps) {
  const { coreGeo, haloGeo, startPos, endPos, haloUniforms } = useMemo(() => {
    const core = buildStrokeTubeGeometry(stroke.points, stroke.radius, {
      isLive: false,
      radialSegments: 12,
    })
    const halo = buildStrokeTubeGeometry(stroke.points, stroke.radius * 2.15, {
      isLive: false,
      radialSegments: 10,
    })
    const first = stroke.points[0]
    const last = stroke.points[stroke.points.length - 1]
    return {
      coreGeo: core,
      haloGeo: halo,
      startPos: first ? ([first.x, first.y, first.z] as [number, number, number]) : null,
      endPos: last ? ([last.x, last.y, last.z] as [number, number, number]) : null,
      haloUniforms: {
        uColor: { value: new THREE.Color(stroke.color) },
        uOpacity: { value: 0.38 },
      },
    }
  }, [stroke.points, stroke.radius, stroke.color])

  useEffect(() => {
    return () => {
      coreGeo?.dispose()
      haloGeo?.dispose()
    }
  }, [coreGeo, haloGeo])

  if (!coreGeo || !haloGeo) return null

  if (ghosted) {
    return (
      <group>
        <mesh geometry={coreGeo}>
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.14}
            depthWrite={false}
            wireframe
          />
        </mesh>
      </group>
    )
  }

  return (
    <group>
      {/* Crisp laser light ribbon core */}
      <mesh geometry={coreGeo}>
        <meshStandardMaterial
          color={stroke.color}
          emissive={stroke.color}
          emissiveIntensity={1.45}
          roughness={0.14}
          metalness={0.22}
          toneMapped={false}
        />
      </mesh>
      {/* Feathered Fresnel additive glow */}
      <mesh geometry={haloGeo}>
        <shaderMaterial
          vertexShader={HALO_VERTEX}
          fragmentShader={HALO_FRAGMENT}
          uniforms={haloUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {startPos && (
        <mesh position={startPos}>
          <sphereGeometry args={[stroke.radius * 1.04, 10, 10]} />
          <meshStandardMaterial
            color={stroke.color}
            emissive={stroke.color}
            emissiveIntensity={1.45}
            roughness={0.14}
            metalness={0.22}
            toneMapped={false}
          />
        </mesh>
      )}
      {endPos && (
        <mesh position={endPos}>
          <sphereGeometry args={[stroke.radius * 1.04, 10, 10]} />
          <meshStandardMaterial
            color={stroke.color}
            emissive={stroke.color}
            emissiveIntensity={1.45}
            roughness={0.14}
            metalness={0.22}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  )
})

function StrokeCollection() {
  const strokes = useStudioStore((s) => s.strokes)
  const compileResult = useStudioStore((s) => s.compileResult)
  const viewMode = useStudioStore((s) => s.viewMode)

  const hasCompiled3D =
    compileResult?.mode === '3D_OBJECT' && Boolean(compileResult.model)
  const ghosted = hasCompiled3D && viewMode === 'COMPILED'

  return (
    <group name="committed-strokes">
      {strokes.map((stroke) => (
        <CommittedStrokeMesh key={stroke.id} stroke={stroke} ghosted={ghosted} />
      ))}
    </group>
  )
}

/**
 * Updates active Catmull-Rom 3D laser ribbon directly in `useFrame` from
 * `trackingState.activeStroke` with zero React re-renders while drawing.
 */
function LiveStrokeMesh() {
  const coreMeshRef = useRef<THREE.Mesh>(null)
  const haloMeshRef = useRef<THREE.Mesh>(null)
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const haloMatRef = useRef<THREE.ShaderMaterial>(null)
  const startCapRef = useRef<THREE.Mesh>(null)
  const startCapMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const endCapRef = useRef<THREE.Mesh>(null)
  const endCapMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const lastVersionRef = useRef(-1)
  const emptyGeo = useMemo(() => new THREE.BufferGeometry(), [])
  const haloUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#FF4D00') },
      uOpacity: { value: 0.44 },
    }),
    [],
  )

  useEffect(() => {
    const coreMesh = coreMeshRef.current
    const haloMesh = haloMeshRef.current
    return () => {
      if (coreMesh && coreMesh.geometry !== emptyGeo) {
        coreMesh.geometry.dispose()
      }
      if (haloMesh && haloMesh.geometry !== emptyGeo) {
        haloMesh.geometry.dispose()
      }
      emptyGeo.dispose()
    }
  }, [emptyGeo])

  useFrame(() => {
    const coreMesh = coreMeshRef.current
    const haloMesh = haloMeshRef.current
    if (!coreMesh || !haloMesh) return

    const version = trackingState.activeStrokeVersion
    if (version === lastVersionRef.current) return
    lastVersionRef.current = version

    const colorHex = trackingState.activeStrokeColor
    coreMatRef.current?.color.set(colorHex)
    coreMatRef.current?.emissive.set(colorHex)
    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uColor.value.set(colorHex)
    }
    startCapMatRef.current?.color.set(colorHex)
    startCapMatRef.current?.emissive.set(colorHex)
    endCapMatRef.current?.color.set(colorHex)
    endCapMatRef.current?.emissive.set(colorHex)

    const points = trackingState.activeStroke
    const radius = trackingState.activeStrokeRadius

    if (coreMesh.geometry !== emptyGeo) {
      coreMesh.geometry.dispose()
    }
    if (haloMesh.geometry !== emptyGeo) {
      haloMesh.geometry.dispose()
    }

    if (!trackingState.isDrawing || points.length < 2) {
      coreMesh.visible = false
      haloMesh.visible = false
      coreMesh.geometry = emptyGeo
      haloMesh.geometry = emptyGeo
      if (startCapRef.current) {
        if (trackingState.isDrawing && points.length === 1) {
          startCapRef.current.visible = true
          startCapRef.current.position.set(points[0].x, points[0].y, points[0].z)
          startCapRef.current.scale.setScalar(radius * 1.04)
        } else {
          startCapRef.current.visible = false
        }
      }
      if (endCapRef.current) endCapRef.current.visible = false
      return
    }

    const coreGeo = buildStrokeTubeGeometry(points, radius, {
      isLive: true,
      radialSegments: 10,
    })
    const haloGeo = buildStrokeTubeGeometry(points, radius * 2.25, {
      isLive: true,
      radialSegments: 8,
    })

    if (!coreGeo || !haloGeo) {
      coreGeo?.dispose()
      haloGeo?.dispose()
      coreMesh.visible = false
      haloMesh.visible = false
      coreMesh.geometry = emptyGeo
      haloMesh.geometry = emptyGeo
      return
    }

    coreMesh.geometry = coreGeo
    haloMesh.geometry = haloGeo
    coreMesh.visible = true
    haloMesh.visible = true

    const first = points[0]
    const last = points[points.length - 1]
    if (startCapRef.current) {
      startCapRef.current.visible = true
      startCapRef.current.position.set(first.x, first.y, first.z)
      startCapRef.current.scale.setScalar(radius * 1.04)
    }
    if (endCapRef.current) {
      endCapRef.current.visible = true
      endCapRef.current.position.set(last.x, last.y, last.z)
      endCapRef.current.scale.setScalar(radius * 1.04)
    }
  })

  return (
    <group name="live-stroke">
      <mesh ref={coreMeshRef} geometry={emptyGeo} visible={false} frustumCulled={false}>
        <meshStandardMaterial
          ref={coreMatRef}
          color="#FF4D00"
          emissive="#FF4D00"
          emissiveIntensity={1.65}
          roughness={0.14}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={haloMeshRef} geometry={emptyGeo} visible={false} frustumCulled={false}>
        <shaderMaterial
          ref={haloMatRef}
          vertexShader={HALO_VERTEX}
          fragmentShader={HALO_FRAGMENT}
          uniforms={haloUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={startCapRef} visible={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          ref={startCapMatRef}
          color="#FF4D00"
          emissive="#FF4D00"
          emissiveIntensity={1.65}
          roughness={0.14}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={endCapRef} visible={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          ref={endCapMatRef}
          color="#FF4D00"
          emissive="#FF4D00"
          emissiveIntensity={1.65}
          roughness={0.14}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

/** Emerald horizontal laser scan plane sweeping vertically during AI compile */
function LaserScanPlane() {
  const groupRef = useRef<THREE.Group>(null)
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame(({ clock }) => {
    const group = groupRef.current
    if (!group) return
    const active = trackingState.scanActive
    group.visible = active
    if (!active) return

    const t = clock.elapsedTime
    const elapsed = (performance.now() - trackingState.scanStartedAt) / 1000
    // Smooth sinusoidal vertical sweep across the sculpture volume (y: 0.35 <-> 3.9)
    const sweep = 0.5 - 0.5 * Math.cos(elapsed * Math.PI * 1.45)
    group.position.y = 0.35 + sweep * 3.55

    if (matRef.current) {
      matRef.current.uniforms.uTime.value = t
    }
  })

  return (
    <group ref={groupRef} visible={false} name="laser-scan-plane">
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 5.4]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={SCAN_PLANE_VERTEX}
          fragmentShader={SCAN_PLANE_FRAGMENT}
          uniforms={uniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <pointLight color="#34D399" intensity={2.2} distance={5} />
    </group>
  )
}

/** Shared centered triangular prism (wedge) spanning [-0.5, 0.5] on X, Y, Z. */
const SHARED_WEDGE_GEOMETRY = (() => {
  const shape = new THREE.Shape()
  shape.moveTo(-0.5, -0.5)
  shape.lineTo(0.5, -0.5)
  shape.lineTo(0, 0.5)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
})()

function PartGeometry({ shape }: { shape: CompiledPart['shape'] }) {
  switch (shape) {
    case 'cylinder':
      return <cylinderGeometry args={[1, 1, 1, 32]} />
    case 'sphere':
      return <sphereGeometry args={[1, 28, 20]} />
    case 'dome':
      return <sphereGeometry args={[1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
    case 'wedge':
      return <primitive object={SHARED_WEDGE_GEOMETRY} attach="geometry" dispose={null} />
    case 'arch':
      return <torusGeometry args={[1, 0.14, 18, 48, Math.PI]} />
    case 'torus':
      return <torusGeometry args={[1, 0.088, 20, 64]} />
    case 'torusKnot':
      return <torusKnotGeometry args={[0.7, 0.22, 64, 12]} />
    case 'capsule':
      return <capsuleGeometry args={[1, 1.4, 12, 24]} />
    case 'cone':
      return <coneGeometry args={[1, 1, 36]} />
    case 'ring':
      return <ringGeometry args={[0.88, 1, 64]} />
    default:
      return <boxGeometry args={[1, 1, 1]} />
  }
}

interface CompiledPartMeshProps {
  part: CompiledPart
  overrides: MaterialOverrides
  xray: boolean
}

const CompiledPartMesh = memo(function CompiledPartMesh({
  part,
  overrides,
  xray,
}: CompiledPartMeshProps) {
  const m = part.material
  const metalness = THREE.MathUtils.clamp(
    m.metalness * 0.4 + overrides.metalness * 0.6,
    0,
    1,
  )
  const roughness = THREE.MathUtils.clamp(
    m.roughness * 0.35 + overrides.roughness * 0.65,
    0.04,
    1,
  )
  const emissiveIntensity =
    (m.emissiveIntensity ?? 0.28) * overrides.emissiveGlow

  if (xray) {
    return (
      <mesh
        name={part.name}
        position={part.position}
        rotation={part.rotation}
        scale={part.scale}
      >
        <PartGeometry shape={part.shape} />
        <meshBasicMaterial
          color="#00F0FF"
          wireframe
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </mesh>
    )
  }

  return (
    <mesh
      name={part.name}
      position={part.position}
      rotation={part.rotation}
      scale={part.scale}
    >
      <PartGeometry shape={part.shape} />
      {m.transmission > 0.05 ? (
        <meshPhysicalMaterial
          color={m.color}
          metalness={0.04}
          roughness={Math.min(0.08, m.roughness + overrides.roughness * 0.06)}
          transmission={m.transmission}
          thickness={0.18}
          ior={1.48}
          transparent
          opacity={0.42}
          envMapIntensity={1.6}
        />
      ) : (
        <meshStandardMaterial
          color={m.color}
          metalness={metalness}
          roughness={roughness}
          emissive={m.emissive}
          emissiveIntensity={emissiveIntensity}
          envMapIntensity={1.25}
          side={
            part.shape === 'ring' || part.shape === 'dome'
              ? THREE.DoubleSide
              : THREE.FrontSide
          }
        />
      )}
    </mesh>
  )
})

interface CompiledModelViewProps {
  model: Compiled3DModel
  compiledAt: number
  viewMode: ViewMode
  overrides: MaterialOverrides
}

/**
 * Spring-scales the compiled multi-part PBR 3D model into center stage, registers
 * the live Group in `trackingState.compiledGroup` for 1-click `.GLB` export.
 */
function CompiledModelView({
  model,
  compiledAt,
  viewMode,
  overrides,
}: CompiledModelViewProps) {
  const outerRef = useRef<THREE.Group>(null)
  const exportGroupRef = useRef<THREE.Group>(null)
  const springScaleRef = useRef(0.01)
  const springVelRef = useRef(0)

  // Re-trigger spring pop-in on every new compilation
  useEffect(() => {
    springScaleRef.current = 0.01
    springVelRef.current = 0
  }, [compiledAt])

  useEffect(() => {
    const grp = exportGroupRef.current
    trackingState.compiledGroup = grp
    return () => {
      if (trackingState.compiledGroup === grp) {
        trackingState.compiledGroup = null
      }
    }
  }, [model])

  useFrame(({ clock }, rawDelta) => {
    const outer = outerRef.current
    if (!outer) return

    const visible = viewMode !== 'RAW'
    outer.visible = visible
    if (!visible) return

    const dt = Math.min(rawDelta, 0.04)
    // Damped spring toward scale 1.0 (tactile overshoot morph)
    const stiffness = 130
    const damping = 14
    const force = (1.0 - springScaleRef.current) * stiffness
    springVelRef.current = (springVelRef.current + force * dt) * Math.exp(-damping * dt)
    springScaleRef.current = Math.max(
      0.01,
      springScaleRef.current + springVelRef.current * dt,
    )

    outer.scale.setScalar(springScaleRef.current)
    const t = clock.elapsedTime
    outer.position.y = 2.05 + Math.sin(t * 1.15) * 0.045
    outer.rotation.y = Math.sin(t * 0.35) * 0.32
  })

  return (
    <group ref={outerRef} position={[0, 2.05, 0]} name="compiled-3d-stage">
      <group ref={exportGroupRef} name={model.name}>
        {model.parts.map((part, idx) => (
          <CompiledPartMesh
            key={`${part.name}-${idx}`}
            part={part}
            overrides={overrides}
            xray={viewMode === 'XRAY'}
          />
        ))}
      </group>
    </group>
  )
}

/**
 * Dynamic gesture-reactive 3D laser reticle cursor + radial Victory progress arc.
 * Smoothly interpolates `cursor` -> `targetCursor` at full 60fps even when
 * MediaPipe runs decoupled at ~24–30Hz.
 */
function SpatialCursor() {
  const groupRef = useRef<THREE.Group>(null)
  const outerRingRef = useRef<THREE.Mesh>(null)
  const outerMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const innerDotRef = useRef<THREE.Mesh>(null)
  const innerMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const orbitTicksRef = useRef<THREE.Group>(null)
  const tickMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const progressPlaneRef = useRef<THREE.Mesh>(null)
  const floorDropRef = useRef<THREE.Mesh>(null)
  const floorDropMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const targetColor = useMemo(() => new THREE.Color('#FF4D00'), [])
  const currentColor = useMemo(() => new THREE.Color('#FF4D00'), [])

  const progressMatRef = useRef<THREE.ShaderMaterial>(null)
  const progressUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color('#C9A84C') },
      uOpacity: { value: 0.95 },
    }),
    [],
  )

  useFrame(({ camera, clock }, rawDelta) => {
    const group = groupRef.current
    if (!group) return

    const delta = Math.min(rawDelta, 0.05)
    const t = clock.elapsedTime
    const visible = trackingState.cursorVisible
    group.visible = visible

    if (floorDropRef.current) {
      floorDropRef.current.visible = visible
    }
    if (!visible) return

    // Smooth 60fps cursor interpolation toward latest MediaPipe/Mouse/Demo target
    const follow = trackingState.camActive && !trackingState.demoPlaying
      ? Math.min(1, delta * 22)
      : 1
    trackingState.cursor.x = THREE.MathUtils.lerp(
      trackingState.cursor.x,
      trackingState.targetCursor.x,
      follow,
    )
    trackingState.cursor.y = THREE.MathUtils.lerp(
      trackingState.cursor.y,
      trackingState.targetCursor.y,
      follow,
    )
    trackingState.cursor.z = THREE.MathUtils.lerp(
      trackingState.cursor.z,
      trackingState.targetCursor.z,
      follow,
    )

    const { x, y, z } = trackingState.cursor
    group.position.set(x, y, z)
    group.quaternion.copy(camera.quaternion)

    if (floorDropRef.current && floorDropMatRef.current) {
      floorDropRef.current.position.set(x, 0.008, z)
      const heightFade = THREE.MathUtils.clamp(1 - (y - 0.3) / 5.2, 0.14, 0.65)
      floorDropMatRef.current.opacity =
        heightFade * (trackingState.isDrawing ? 0.52 : 0.22)
    }

    const gesture = trackingState.gesture
    let targetScale = 1.0
    let targetOpacity = 0.65

    if (gesture === 'PINCH' || trackingState.isDrawing) {
      targetColor.set(trackingState.activeStrokeColor)
      targetScale = 0.72 + Math.sin(t * 14) * 0.07
      targetOpacity = 0.98
    } else if (gesture === 'OPEN_PALM') {
      targetColor.set('#00F0FF')
      targetScale = 1.48 + Math.sin(t * 4.2) * 0.06
      targetOpacity = 0.88
    } else if (gesture === 'VICTORY') {
      targetColor.set('#C9A84C')
      targetScale = 1.32 + Math.sin(t * 8) * 0.05
      targetOpacity = 0.95
    } else if (gesture === 'FIST') {
      targetColor.set('#E2E8F0')
      targetScale = 0.88
      targetOpacity = 0.75
    } else {
      targetColor.set(trackingState.activeStrokeColor)
      targetScale = 1.0 + Math.sin(t * 2.8) * 0.05
      targetOpacity = 0.55
    }

    const lerpRate = Math.min(1, delta * 14)
    currentColor.lerp(targetColor, lerpRate)

    if (outerRingRef.current && outerMatRef.current) {
      const s = THREE.MathUtils.lerp(
        outerRingRef.current.scale.x,
        targetScale,
        lerpRate,
      )
      outerRingRef.current.scale.setScalar(s)
      outerMatRef.current.color.copy(currentColor)
      outerMatRef.current.opacity = THREE.MathUtils.lerp(
        outerMatRef.current.opacity,
        targetOpacity,
        lerpRate,
      )
    }

    if (innerDotRef.current && innerMatRef.current) {
      const dotScale = gesture === 'PINCH' || trackingState.isDrawing ? 1.15 : 0.78
      innerDotRef.current.scale.setScalar(
        THREE.MathUtils.lerp(innerDotRef.current.scale.x, dotScale, lerpRate),
      )
      innerMatRef.current.color.copy(currentColor)
    }

    if (floorDropMatRef.current) {
      floorDropMatRef.current.color.copy(currentColor)
    }

    if (orbitTicksRef.current && tickMatRef.current) {
      const showTicks = gesture === 'OPEN_PALM'
      orbitTicksRef.current.visible = showTicks
      if (showTicks) {
        orbitTicksRef.current.rotation.z += delta * 1.1
        tickMatRef.current.color.copy(currentColor)
      }
    }

    if (progressPlaneRef.current) {
      const prog = trackingState.victoryProgress
      const showProg = gesture === 'VICTORY' && prog > 0.005
      progressPlaneRef.current.visible = showProg
      if (showProg && progressMatRef.current) {
        progressMatRef.current.uniforms.uProgress.value = prog
        progressMatRef.current.uniforms.uOpacity.value = 0.95
      }
    }
  })

  return (
    <>
      <group ref={groupRef} name="spatial-cursor" visible={false}>
        <mesh ref={outerRingRef}>
          <ringGeometry args={[0.14, 0.168, 48]} />
          <meshBasicMaterial
            ref={outerMatRef}
            color="#FF4D00"
            transparent
            opacity={0.6}
            depthTest={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh ref={innerDotRef}>
          <circleGeometry args={[0.032, 20]} />
          <meshBasicMaterial
            ref={innerMatRef}
            color="#FF4D00"
            transparent
            opacity={0.95}
            depthTest={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <group ref={orbitTicksRef} visible={false}>
          {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((angle) => (
            <mesh
              key={angle}
              position={[Math.cos(angle) * 0.28, Math.sin(angle) * 0.28, 0]}
              rotation={[0, 0, angle]}
            >
              <planeGeometry args={[0.09, 0.018]} />
              <meshBasicMaterial
                ref={angle === 0 ? tickMatRef : undefined}
                color="#00F0FF"
                transparent
                opacity={0.85}
                depthTest={false}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>

        <mesh ref={progressPlaneRef} visible={false} position={[0, 0, 0.002]}>
          <planeGeometry args={[0.62, 0.62]} />
          <shaderMaterial
            ref={progressMatRef}
            vertexShader={PROGRESS_RING_VERTEX}
            fragmentShader={PROGRESS_RING_FRAGMENT}
            uniforms={progressUniforms}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      <mesh
        ref={floorDropRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        visible={false}
      >
        <ringGeometry args={[0.1, 0.13, 32]} />
        <meshBasicMaterial
          ref={floorDropMatRef}
          color="#FF4D00"
          transparent
          opacity={0.22}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  )
}

interface StageControlsProps {
  mode: StudioMode
}

function InteractionRig({ mode }: StageControlsProps) {
  const inputMode = useStudioStore((s) => s.inputMode)
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera, gl } = useThree()

  const mouseFilterRef = useRef(new OneEuroFilter3D(1.2, 0.05, 1.0))
  const velYawRef = useRef(0)
  const velPitchRef = useRef(0)
  const isMouseDrawingRef = useRef(false)
  const activePointerIdRef = useRef<number | null>(null)
  const drawPlaneRef = useRef(new THREE.Plane())
  const planeNormalRef = useRef(new THREE.Vector3())
  const raycasterRef = useRef(new THREE.Raycaster())
  const pointerNdcRef = useRef(new THREE.Vector2())
  const hitPointRef = useRef(new THREE.Vector3())
  const sphericalRef = useRef(new THREE.Spherical())
  const offsetRef = useRef(new THREE.Vector3())
  const modeRef = useRef(mode)

  useEffect(() => {
    modeRef.current = mode
  }, [mode])

  // Apply OPEN_PALM orbit velocity smoothly inside useFrame
  useFrame((_, rawDelta) => {
    const controls = controlsRef.current
    if (!controls) return
    const delta = Math.min(rawDelta, 0.05)

    if (
      trackingState.orbitDeltaYaw !== 0 ||
      trackingState.orbitDeltaPitch !== 0
    ) {
      velYawRef.current += trackingState.orbitDeltaYaw
      velPitchRef.current += trackingState.orbitDeltaPitch
      trackingState.orbitDeltaYaw = 0
      trackingState.orbitDeltaPitch = 0
    }

    const damping = Math.exp(-delta * 10)
    if (
      Math.abs(velYawRef.current) > 1e-4 ||
      Math.abs(velPitchRef.current) > 1e-4
    ) {
      const stepYaw = velYawRef.current * (1 - damping)
      const stepPitch = velPitchRef.current * (1 - damping)
      velYawRef.current *= damping
      velPitchRef.current *= damping

      offsetRef.current.copy(camera.position).sub(controls.target)
      sphericalRef.current.setFromVector3(offsetRef.current)
      sphericalRef.current.theta -= stepYaw
      sphericalRef.current.phi = THREE.MathUtils.clamp(
        sphericalRef.current.phi - stepPitch,
        0.24,
        Math.PI * 0.49,
      )
      offsetRef.current.setFromSpherical(sphericalRef.current)
      camera.position.copy(controls.target).add(offsetRef.current)
      controls.update()
    }
  })

  // First-class Mouse/Trackpad Fallback drawing (same 1€ filter + minDist 0.06)
  useEffect(() => {
    const dom = gl.domElement
    if (inputMode !== 'MOUSE') {
      isMouseDrawingRef.current = false
      activePointerIdRef.current = null
      return
    }

    const projectPointer = (
      clientX: number,
      clientY: number,
    ): THREE.Vector3 | null => {
      const rect = dom.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null

      pointerNdcRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdcRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycasterRef.current.setFromCamera(pointerNdcRef.current, camera)

      const target = controlsRef.current?.target
      if (modeRef.current === 'UI_WIREFRAME') {
        planeNormalRef.current.set(0, 0, 1)
        drawPlaneRef.current.setFromNormalAndCoplanarPoint(
          planeNormalRef.current,
          hitPointRef.current.set(0, 2.0, 0),
        )
        const hit = raycasterRef.current.ray.intersectPlane(
          drawPlaneRef.current,
          hitPointRef.current,
        )
        if (hit && Math.abs(hit.x) < 18 && Math.abs(hit.y) < 18) {
          return hit.clone()
        }
      }

      camera.getWorldDirection(planeNormalRef.current).negate()
      drawPlaneRef.current.setFromNormalAndCoplanarPoint(
        planeNormalRef.current,
        target ?? new THREE.Vector3(0, 2.0, 0),
      )
      const hit = raycasterRef.current.ray.intersectPlane(
        drawPlaneRef.current,
        hitPointRef.current,
      )
      if (!hit) return null
      hit.y = Math.max(0.08, hit.y)
      return hit.clone()
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || trackingState.demoPlaying) return
      const hit = projectPointer(e.clientX, e.clientY)
      if (!hit) return

      const nowSec = performance.now() / 1000
      mouseFilterRef.current.reset()
      const filtered = mouseFilterRef.current.filter(hit.x, hit.y, hit.z, nowSec)

      trackingState.targetCursor.x = filtered.x
      trackingState.targetCursor.y = filtered.y
      trackingState.targetCursor.z = filtered.z
      trackingState.cursor.x = filtered.x
      trackingState.cursor.y = filtered.y
      trackingState.cursor.z = filtered.z
      trackingState.cursorVisible = true
      trackingState.gesture = 'PINCH'
      trackingState.isDrawing = true
      trackingState.activeStroke = [{ x: filtered.x, y: filtered.y, z: filtered.z }]
      trackingState.activeStrokeVersion += 1

      isMouseDrawingRef.current = true
      activePointerIdRef.current = e.pointerId
      dom.setPointerCapture(e.pointerId)
      trackingState.callbacks?.onPinchStart()
      trackingState.callbacks?.onGestureChange('PINCH', 'IDLE')
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (trackingState.demoPlaying) return
      const hit = projectPointer(e.clientX, e.clientY)
      if (!hit) return

      const nowSec = performance.now() / 1000
      const filtered = mouseFilterRef.current.filter(
        hit.x,
        hit.y,
        hit.z,
        nowSec,
        trackingState.targetCursor,
      )
      trackingState.cursor.x = filtered.x
      trackingState.cursor.y = filtered.y
      trackingState.cursor.z = filtered.z
      trackingState.cursorVisible = true

      if (isMouseDrawingRef.current && e.pointerId === activePointerIdRef.current) {
        if (
          appendStrokePointIfFarEnough(
            trackingState.activeStroke,
            filtered,
            MIN_STROKE_POINT_DIST,
          )
        ) {
          trackingState.activeStrokeVersion += 1
        }
      }
    }

    const finishStroke = (e: PointerEvent) => {
      if (!isMouseDrawingRef.current || e.pointerId !== activePointerIdRef.current) {
        return
      }
      isMouseDrawingRef.current = false
      activePointerIdRef.current = null
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId)
      }

      trackingState.isDrawing = false
      trackingState.gesture = 'IDLE'

      if (trackingState.activeStroke.length >= 2) {
        const committed = trackingState.activeStroke.map((p) => ({ ...p }))
        trackingState.callbacks?.onStrokeCommit(committed)
      } else {
        trackingState.callbacks?.onPinchCancel()
      }
      trackingState.activeStroke = []
      trackingState.activeStrokeVersion += 1
      trackingState.callbacks?.onGestureChange('IDLE', 'PINCH')
    }

    const handlePointerLeave = () => {
      if (!isMouseDrawingRef.current && !trackingState.demoPlaying) {
        trackingState.cursorVisible = false
      }
    }

    dom.addEventListener('pointerdown', handlePointerDown)
    dom.addEventListener('pointermove', handlePointerMove)
    dom.addEventListener('pointerup', finishStroke)
    dom.addEventListener('pointercancel', finishStroke)
    dom.addEventListener('pointerleave', handlePointerLeave)

    return () => {
      dom.removeEventListener('pointerdown', handlePointerDown)
      dom.removeEventListener('pointermove', handlePointerMove)
      dom.removeEventListener('pointerup', finishStroke)
      dom.removeEventListener('pointercancel', finishStroke)
      dom.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [camera, gl, inputMode])

  const mouseButtons = useMemo(
    () =>
      inputMode === 'MOUSE'
        ? {
            LEFT: undefined as unknown as THREE.MOUSE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.ROTATE,
          }
        : {
            LEFT: THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.ROTATE,
          },
    [inputMode],
  )

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={ORBIT_TARGET}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={3.0}
      maxDistance={15}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.49}
      mouseButtons={mouseButtons}
    />
  )
}

function ObsidianDust() {
  const geometry = useMemo(() => {
    const count = 150
    const positions = new Float32Array(count * 3)
    let seed = 0x9e3779b9
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (nextRand() - 0.5) * 18
      positions[i * 3 + 1] = 0.25 + nextRand() * 8
      positions[i * 3 + 2] = (nextRand() - 0.5) * 16
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geo
  }, [])

  useEffect(() => {
    return () => geometry.dispose()
  }, [geometry])

  return (
    <points geometry={geometry}>
      <pointsMaterial
        color="#64748B"
        size={0.032}
        transparent
        opacity={0.3}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}

function WireframeArtboard({ visible }: { visible: boolean }) {
  const borderGeo = useMemo(() => {
    const rect = new THREE.PlaneGeometry(5.6, 3.2)
    const edges = new THREE.EdgesGeometry(rect)
    rect.dispose()
    return edges
  }, [])

  useEffect(() => {
    return () => borderGeo.dispose()
  }, [borderGeo])

  if (!visible) return null

  return (
    <group position={[0, 2.0, -0.04]}>
      <mesh>
        <planeGeometry args={[5.6, 3.2]} />
        <meshBasicMaterial
          color="#0F172A"
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineSegments geometry={borderGeo}>
        <lineBasicMaterial color="#00F0FF" transparent opacity={0.42} />
      </lineSegments>
      <mesh position={[0, 1.18, 0.002]}>
        <planeGeometry args={[5.2, 0.008]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.25} />
      </mesh>
      {[-1.8, 0, 1.8].map((x) => (
        <mesh key={x} position={[x, -0.15, 0.001]}>
          <planeGeometry args={[0.006, 2.5]} />
          <meshBasicMaterial color="#334155" transparent opacity={0.25} />
        </mesh>
      ))}
    </group>
  )
}

function StudioFloor({ mode }: { mode: StudioMode }) {
  const isWireframe = mode === 'UI_WIREFRAME'
  return (
    <group name="studio-floor">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color="#090B10"
          roughness={0.86}
          metalness={0.18}
        />
      </mesh>

      <Grid
        position={[0, 0.001, 0]}
        args={[40, 40]}
        cellSize={0.6}
        cellThickness={0.55}
        cellColor={isWireframe ? '#132638' : '#181E2B'}
        sectionSize={3.0}
        sectionThickness={1.0}
        sectionColor={isWireframe ? '#1E4663' : '#263248'}
        fadeDistance={23}
        fadeStrength={1.6}
        infiniteGrid
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[1.98, 2.01, 96]} />
        <meshBasicMaterial
          color={isWireframe ? '#00F0FF' : '#475569'}
          transparent
          opacity={isWireframe ? 0.22 : 0.16}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.16, 0.18, 32]} />
        <meshBasicMaterial
          color={isWireframe ? '#00F0FF' : '#64748B'}
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

const VIEW_MODE_OPTIONS: ReadonlyArray<{ id: ViewMode; label: string }> = [
  { id: 'COMPILED', label: 'COMPILED' },
  { id: 'XRAY', label: 'X-RAY OVERLAY' },
  { id: 'RAW', label: 'RAW SKETCH' },
] as const

export function StudioStage() {
  const mode = useStudioStore((s) => s.mode)
  const inputMode = useStudioStore((s) => s.inputMode)
  const compileResult = useStudioStore((s) => s.compileResult)
  const viewMode = useStudioStore((s) => s.viewMode)
  const setViewMode = useStudioStore((s) => s.setViewMode)
  const overrides = useStudioStore((s) => s.materialOverrides)
  const isCompiling = useStudioStore((s) => s.isCompiling)
  const drawerOpen = useStudioStore((s) => s.drawerOpen)
  const [contextLost, setContextLost] = useState(false)

  useEffect(() => {
    return () => {
      trackingState.canvasElement = null
    }
  }, [])

  const compiledModel =
    compileResult?.mode === '3D_OBJECT' ? compileResult.model : undefined

  return (
    <div
      className={`relative h-full w-full bg-[#07080B] ${
        inputMode === 'MOUSE'
          ? 'cursor-crosshair'
          : 'cursor-grab active:cursor-grabbing'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Quick View Pill (COMPILED | X-RAY OVERLAY | RAW SKETCH) + engine badge */}
      {compiledModel && (
        <div
          className={`pointer-events-none fixed top-[64px] left-0 z-30 flex justify-center px-3 transition-[right] duration-300 ${
            drawerOpen ? 'right-0 lg:right-[376px]' : 'right-0'
          }`}
        >
          <div className="studio-glass-tight pointer-events-auto flex items-center gap-1 rounded-full p-1">
            {VIEW_MODE_OPTIONS.map((opt) => {
              const active = viewMode === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setViewMode(opt.id)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[9.5px] font-medium tracking-[0.11em] transition whitespace-nowrap cursor-pointer ${
                    active
                      ? opt.id === 'XRAY'
                        ? 'bg-[#00F0FF]/18 text-[#00F0FF] shadow-[inset_0_0_0_1px_rgba(0,240,255,0.35)]'
                        : 'bg-white/[0.14] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
            <span className="mx-1 h-3.5 w-px bg-white/10" aria-hidden="true" />
            <span
              className="px-2 font-mono text-[8.5px] font-semibold tracking-[0.12em] whitespace-nowrap"
              style={{
                color:
                  compileResult?.source === 'GEMINI_VISION'
                    ? '#34D399'
                    : '#00F0FF',
              }}
            >
              {compileResult?.source === 'GEMINI_VISION'
                ? 'GEMINI VISION'
                : 'LOCAL ENGINE'}
            </span>
          </div>
        </div>
      )}

      {/* Subtle Laser Scan HUD Badge while scanning */}
      {isCompiling && (
        <div
          className={`pointer-events-none fixed top-[64px] left-0 z-30 flex justify-center transition-[right] duration-300 ${
            drawerOpen && compileResult ? 'right-0 lg:right-[376px]' : 'right-0'
          }`}
        >
          <div className="flex items-center gap-2 rounded-full border border-[#34D399]/40 bg-[#07080B]/80 px-3.5 py-1 font-mono text-[10px] font-medium tracking-[0.18em] text-[#34D399] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] animate-pulse-soft" />
            <span>SCANNING SPATIAL GEOMETRY…</span>
          </div>
        </div>
      )}

      {contextLost && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#07080B]/90">
          <div className="studio-glass rounded-xl px-5 py-3 text-center">
            <div className="font-mono text-[11px] tracking-[0.2em] text-[#FF4D00]">
              WEBGL CONTEXT LOST
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Restoring GPU stage automatically…
            </p>
          </div>
        </div>
      )}

      <Canvas
        dpr={[1, 1.5]}
        camera={{
          position: INITIAL_CAMERA_POS,
          fov: 42,
          near: 0.1,
          far: 80,
        }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor('#07080B', 1)
          const canvas = gl.domElement
          trackingState.canvasElement = canvas
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            setContextLost(true)
          })
          canvas.addEventListener('webglcontextrestored', () => {
            setContextLost(false)
          })
        }}
      >
        <color attach="background" args={['#07080B']} />
        <fog attach="fog" args={['#07080B', 11, 28]} />

        <Environment resolution={256} frames={1} environmentIntensity={0.85}>
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#E2E8F0"
            scale={[10, 4, 1]}
            position={[0, 7, 1]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#00F0FF"
            scale={[6, 3.5, 1]}
            position={[-7, 3, -2]}
            rotation={[0, Math.PI / 2.2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.9}
            color="#FF8A50"
            scale={[6, 3, 1]}
            position={[7, 3.5, 2]}
            rotation={[0, -Math.PI / 2.2, 0]}
          />
          <Lightformer
            form="ring"
            intensity={1.0}
            color="#334155"
            scale={10}
            position={[0, 2, -8]}
          />
        </Environment>

        <ambientLight intensity={0.32} color="#B8C4D8" />
        <directionalLight
          position={[5, 8, 6]}
          intensity={1.25}
          color="#F8FAFC"
        />
        <directionalLight
          position={[-6, 4, -5]}
          intensity={0.72}
          color="#00F0FF"
        />
        <pointLight
          position={[0, 2.5, 2.8]}
          intensity={0.55}
          distance={12}
          color="#C9A84C"
        />

        <StudioFloor mode={mode} />
        <WireframeArtboard visible={mode === 'UI_WIREFRAME'} />
        <ObsidianDust />
        <StrokeCollection />
        <LiveStrokeMesh />
        <LaserScanPlane />
        {compiledModel && compileResult && (
          <CompiledModelView
            model={compiledModel}
            compiledAt={compileResult.compiledAt}
            viewMode={viewMode}
            overrides={overrides}
          />
        )}
        <SpatialCursor />
        <InteractionRig mode={mode} />
      </Canvas>
    </div>
  )
}
