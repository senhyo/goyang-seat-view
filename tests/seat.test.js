import { describe, it, expect } from 'vitest'
import { seatAngleDeg, validateSelection, seatToPose, findSection } from '../src/seat.js'

const cfg = {
  eyeHeightM: 1.2,
  field: { ellipseAX: 80, ellipseBZ: 50 },
  tiers: [{ id: 'T', label: 'T', baseHeightM: 10, radialStartM: 5, rowDepthM: 0.8, riseM: 0.5, rakeDeg: 30, rows: 5 }],
  sections: [{ id: 'S', label: 'S', side: 'N', angleStartDeg: 80, angleEndDeg: 100,
    tiers: ['T'], seatWidthM: 0.5, seatsPerRowByTier: { T: 1 }, rowsByTier: { T: 5 } }],
}

describe('seat math', () => {
  it('seatAngleDeg centers single seat at 90deg', () => {
    expect(seatAngleDeg(findSection(cfg, 'S'), 'T', 1)).toBeCloseTo(90)
  })

  it('seatToPose at theta=90 (north end)', () => {
    const pose = seatToPose(cfg, { sectionId: 'S', tierId: 'T', row: 1, seat: 1 })
    expect(pose.seat.x).toBeCloseTo(0)
    expect(pose.seat.z).toBeCloseTo(55)
    expect(pose.seat.y).toBeCloseTo(10)
    expect(pose.eye.y).toBeCloseTo(11.2)
    expect(pose.forward.z).toBeCloseTo(-1)
    expect(pose.forward.x).toBeCloseTo(0)
    expect(pose.forward.y).toBeCloseTo(0)
  })

  it('seatToPose row 3 increases radius and height', () => {
    const pose = seatToPose(cfg, { sectionId: 'S', tierId: 'T', row: 3, seat: 1 })
    expect(pose.seat.z).toBeCloseTo(56.6)
    expect(pose.seat.y).toBeCloseTo(11)
    expect(pose.eye.y).toBeCloseTo(12.2)
  })

  it('validateSelection rejects out-of-range row/seat and bad tier', () => {
    expect(validateSelection(cfg, { sectionId: 'S', tierId: 'T', row: 1, seat: 1 }).ok).toBe(true)
    expect(validateSelection(cfg, { sectionId: 'S', tierId: 'T', row: 6, seat: 1 }).ok).toBe(false)
    expect(validateSelection(cfg, { sectionId: 'S', tierId: 'T', row: 1, seat: 2 }).ok).toBe(false)
    expect(validateSelection(cfg, { sectionId: 'S', tierId: 'X', row: 1, seat: 1 }).ok).toBe(false)
    expect(validateSelection(cfg, { sectionId: 'Z', tierId: 'T', row: 1, seat: 1 }).ok).toBe(false)
  })
})
