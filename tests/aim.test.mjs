import assert from 'node:assert/strict'
import test from 'node:test'
import { Line3, Ray, Vector3 } from 'three'
import { ammoHitRadiusSquared, piercingLaunch, targetDepth } from '../src/aim.ts'

const ray = new Ray(new Vector3(), new Vector3(0, 0, -1))

test('aim converges on the crosshair at both near and far hit depths', () => {
  const muzzle = new Vector3(.6, -.5, -1.6)
  for (const z of [-3, -25]) {
    const center = new Vector3(.75, 0, z)
    const depth = targetDepth(ray, center, 40)
    assert.equal(depth, -z)
    const shot = new Ray(muzzle, ray.at(depth, new Vector3()).sub(muzzle).normalize())
    assert.ok(shot.distanceSqToPoint(center) < ammoHitRadiusSquared)
  }
})

test('aim retains the nearer depth and does not snap to a miss or a target behind the player', () => {
  const near = targetDepth(ray, new Vector3(0, 0, -4), 40)
  for (const center of [new Vector3(0, 0, -9), new Vector3(1, 0, -2), new Vector3(0, 0, 1)]) {
    assert.equal(targetDepth(ray, center, near), near)
  }
})

test('aim accepts the larger hit radius of a scaled apex', () => {
  const center = new Vector3(1.1, 0, -8)
  assert.equal(targetDepth(ray, center, 40), 40)
  assert.equal(targetDepth(ray, center, 40, ammoHitRadiusSquared * 1.5 ** 2), 8)
})

test('piercing shots reach a point-blank target and both aligned targets beyond the muzzle', () => {
  const { origin, velocity } = piercingLaunch(ray, 36)
  const shardPath = new Line3(origin, origin.clone().addScaledVector(velocity, 1.3))
  for (const center of [new Vector3(.87, 0, -1.4), new Vector3(0, 0, -5), new Vector3(0, 0, -25)]) {
    assert.ok(shardPath.closestPointToPoint(center, true, new Vector3()).distanceToSquared(center) < ammoHitRadiusSquared)
  }
})
