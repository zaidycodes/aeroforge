import * as THREE from 'three'
import type { Vec3 } from '../types/studio'

const MIN_POINT_DIST_SQ = 0.0001 // 1cm min separation

/**
 * Deduplicates near-identical sequential points so CatmullRomCurve3 never
 * produces degenerate zero-length tangents or NaN normals.
 */
export function sanitizeStrokePoints(points: readonly Vec3[]): THREE.Vector3[] {
  const result: THREE.Vector3[] = []
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      continue
    }
    if (result.length === 0) {
      result.push(new THREE.Vector3(p.x, p.y, p.z))
      continue
    }
    const prev = result[result.length - 1]
    const dx = p.x - prev.x
    const dy = p.y - prev.y
    const dz = p.z - prev.z
    if (dx * dx + dy * dy + dz * dz >= MIN_POINT_DIST_SQ) {
      result.push(new THREE.Vector3(p.x, p.y, p.z))
    }
  }
  return result
}

/**
 * Builds a volumetric glowing Catmull-Rom TubeGeometry for a stroke.
 * Returns null if fewer than 2 distinct points remain.
 */
export function buildStrokeTubeGeometry(
  points: readonly Vec3[],
  radius: number,
  options?: {
    isLive?: boolean
    radialSegments?: number
  },
): THREE.TubeGeometry | null {
  const clean = sanitizeStrokePoints(points)
  if (clean.length < 2) return null

  const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal', 0.5)
  const curveLength = curve.getLength()
  if (!Number.isFinite(curveLength) || curveLength < 0.005) return null

  const isLive = options?.isLive ?? false
  const radialSegments = options?.radialSegments ?? (isLive ? 10 : 14)

  // Scale tubular segments proportionally to curve length with safe caps
  const maxSegments = isLive ? 180 : 280
  const minSegments = Math.max(8, clean.length * 2)
  const estimatedSegments = Math.round(curveLength * 26)
  const tubularSegments = Math.min(
    maxSegments,
    Math.max(minSegments, estimatedSegments),
  )

  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false)
}
