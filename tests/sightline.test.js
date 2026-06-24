import { describe, it, expect } from 'vitest'
import { distanceToStage, elevationDeg, azimuthDeg } from '../src/sightline.js'

const eye = { x: 0, y: 11.2, z: 55 }
const stage = { x: 0, y: 1, z: -60 }
const forward = { x: 0, y: 0, z: -1 }

describe('sightline metrics', () => {
  it('distance is 3D', () => {
    expect(distanceToStage(eye, stage)).toBeCloseTo(115.45, 1)
  })
  it('elevation negative (looking down)', () => {
    expect(elevationDeg(eye, stage)).toBeCloseTo(-5.07, 1)
  })
  it('azimuth ~0 when stage is straight ahead', () => {
    expect(azimuthDeg(eye, forward, stage)).toBeCloseTo(0, 1)
  })
  it('azimuth positive when stage is to the right', () => {
    const stageRight = { x: 40, y: 1, z: -60 }
    expect(azimuthDeg(eye, forward, stageRight)).toBeGreaterThan(0)
  })
})
