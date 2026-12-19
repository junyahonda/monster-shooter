import type { Ray, Vector3 } from 'three'

export const ammoHitRadiusSquared = .78

export function targetDepth(ray: Ray, center: Vector3, range: number) {
  const depth = (center.x - ray.origin.x) * ray.direction.x
    + (center.y - ray.origin.y) * ray.direction.y
    + (center.z - ray.origin.z) * ray.direction.z
  if (depth <= 0 || depth >= range || ray.distanceSqToPoint(center) >= ammoHitRadiusSquared) return range
  return depth
}
