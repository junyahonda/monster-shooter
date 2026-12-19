import type { Ray, Vector3 } from 'three'

export const ammoHitRadiusSquared = .78

function depthAlong(ray: Ray, point: Vector3) {
  return (point.x - ray.origin.x) * ray.direction.x
    + (point.y - ray.origin.y) * ray.direction.y
    + (point.z - ray.origin.z) * ray.direction.z
}

export function piercingLaunch(ray: Ray, speed: number) {
  return { origin: ray.origin, velocity: ray.direction.clone().multiplyScalar(speed) }
}

export function targetDepth(ray: Ray, center: Vector3, range: number, hitRadiusSquared = ammoHitRadiusSquared) {
  const depth = depthAlong(ray, center)
  if (depth <= 0 || depth >= range || ray.distanceSqToPoint(center) >= hitRadiusSquared) return range
  return depth
}
