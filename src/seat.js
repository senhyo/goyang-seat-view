import { degToRad, normalize, add, scale, sub } from './vec.js'

export const findSection = (config, sectionId) =>
  config.sections.find((s) => s.id === sectionId)

export const findTier = (config, tierId) =>
  config.tiers.find((t) => t.id === tierId)

export function seatAngleDeg(section, tierId, seatNumber) {
  const n = section.seatsPerRowByTier[tierId]
  const frac = (seatNumber - 0.5) / n
  return section.angleStartDeg + (section.angleEndDeg - section.angleStartDeg) * frac
}

export function validateSelection(config, sel) {
  const section = findSection(config, sel.sectionId)
  if (!section) return { ok: false, error: '존재하지 않는 구역' }
  if (!section.tiers.includes(sel.tierId)) return { ok: false, error: '구역에 없는 층' }
  const rows = section.rowsByTier[sel.tierId]
  const seats = section.seatsPerRowByTier[sel.tierId]
  if (!(sel.row >= 1 && sel.row <= rows)) return { ok: false, error: `열은 1~${rows}` }
  if (!(sel.seat >= 1 && sel.seat <= seats)) return { ok: false, error: `번호는 1~${seats}` }
  return { ok: true }
}

export function seatToPose(config, sel) {
  const section = findSection(config, sel.sectionId)
  const tier = findTier(config, sel.tierId)
  const theta = degToRad(seatAngleDeg(section, sel.tierId, sel.seat))
  const B = { x: config.field.ellipseAX * Math.cos(theta), y: 0, z: config.field.ellipseBZ * Math.sin(theta) }
  const u = normalize(B)
  const radial = tier.radialStartM + (sel.row - 1) * tier.rowDepthM
  const horiz = add(B, scale(u, radial))
  const seatY = tier.baseHeightM + (sel.row - 1) * tier.riseM
  const seat = { x: horiz.x, y: seatY, z: horiz.z }
  const eye = { x: horiz.x, y: seatY + config.eyeHeightM, z: horiz.z }
  const toCenterHoriz = { x: -eye.x, y: 0, z: -eye.z }
  const forward = normalize(toCenterHoriz)
  return { seat, eye, forward }
}
