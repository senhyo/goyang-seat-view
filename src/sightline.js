import { sub, horizDist, normalize, radToDeg } from './vec.js'

export function distanceToStage(eye, stageCenter) {
  const d = sub(stageCenter, eye)
  return Math.hypot(d.x, d.y, d.z)
}

export function elevationDeg(eye, stageCenter) {
  const dy = stageCenter.y - eye.y
  const hd = horizDist(eye, stageCenter)
  return radToDeg(Math.atan2(dy, hd))
}

export function azimuthDeg(eye, forward, stageCenter) {
  const f = normalize({ x: forward.x, y: 0, z: forward.z })
  const t = normalize({ x: stageCenter.x - eye.x, y: 0, z: stageCenter.z - eye.z })
  const dot = f.x * t.x + f.z * t.z
  const cross = f.x * t.z - f.z * t.x
  return radToDeg(Math.atan2(cross, dot))
}
