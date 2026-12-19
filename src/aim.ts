import type { Ray, Vector3 } from 'three'

export const ammoHitRadiusSquared = .78

function depthAlong(ray: Ray, point: Vector3) {
  return (point.x - ray.origin.x) * ray.direction.x
    + (point.y - ray.origin.y) * ray.direction.y
    + (point.z - ray.origin.z) * ray.direction.z
}

export function piercingOrigin(ray: Ray, muzzle: Vector3, out: Vector3) {
  return ray.at(Math.max(0, depthAlong(ray, muzzle)), out)
}

export function targetDepth(ray: Ray, center: Vector3, range: number) {
  const depth = depthAlong(ray, center)
  if (depth <= 0 || depth >= range || ray.distanceSqToPoint(center) >= ammoHitRadiusSquared) return range
  return depth
}
