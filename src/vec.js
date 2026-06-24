export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s })
export const length = (a) => Math.hypot(a.x, a.y, a.z)
export const normalize = (a) => {
  const len = length(a)
  return len === 0 ? { x: 0, y: 0, z: 0 } : scale(a, 1 / len)
}
export const horizDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const degToRad = (d) => (d * Math.PI) / 180
export const radToDeg = (r) => (r * 180) / Math.PI
