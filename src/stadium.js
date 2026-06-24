import * as THREE from 'three'
import { degToRad } from './vec.js'

function ellipsePoint(config, thetaDeg) {
  const t = degToRad(thetaDeg)
  return new THREE.Vector3(
    config.field.ellipseAX * Math.cos(t),
    0,
    config.field.ellipseBZ * Math.sin(t),
  )
}

function tierColor(tierId) {
  return { '1F': 0x9bbcff, '2F': 0x7da3ff, '3F': 0x5e88ff }[tierId] ?? 0x888888
}

export function buildStage(config, stageId = 'default') {
  const s = config.stages.find((x) => x.id === stageId) ?? config.stages[0]
  const geo = new THREE.BoxGeometry(s.widthM, s.heightM, 4)
  const mat = new THREE.MeshStandardMaterial({ color: 0xff5a5f })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(s.centerXYZ[0], s.centerXYZ[1], s.centerXYZ[2])
  mesh.userData = { kind: 'stage' }
  return mesh
}

export function buildStadium(config) {
  const group = new THREE.Group()

  // field (oval ground)
  const field = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64).scale(config.field.ellipseAX, config.field.ellipseBZ, 1),
    new THREE.MeshStandardMaterial({ color: 0x2e7d32 }),
  )
  field.rotation.x = -Math.PI / 2
  group.add(field)

  // sections: a low-res block of seats per tier represented as a sloped slab
  for (const section of config.sections) {
    const midTheta = (section.angleStartDeg + section.angleEndDeg) / 2
    const dir = ellipsePoint(config, midTheta).normalize()
    for (const tierId of section.tiers) {
      const tier = config.tiers.find((t) => t.id === tierId)
      const rows = section.rowsByTier[tierId]
      const seats = section.seatsPerRowByTier[tierId]
      const depth = rows * tier.rowDepthM
      const width = seats * section.seatWidthM
      const rise = rows * tier.riseM

      const geo = new THREE.BoxGeometry(width, Math.hypot(depth, rise), 0.4)
      const mat = new THREE.MeshStandardMaterial({ color: tierColor(tierId) })
      const slab = new THREE.Mesh(geo, mat)

      const innerR = tier.radialStartM
      const centerR = innerR + depth / 2
      const baseY = tier.baseHeightM + rise / 2
      const base = ellipsePoint(config, midTheta).add(dir.clone().multiplyScalar(centerR))
      slab.position.set(base.x, baseY, base.z)
      slab.lookAt(0, baseY, 0)
      slab.rotateX(degToRad(tier.rakeDeg))
      slab.userData = { sectionId: section.id, tierId }
      group.add(slab)
    }

    // front-edge railings
    for (const rail of config.railings) {
      if (!section.tiers.includes(rail.tier)) continue
      const tier = config.tiers.find((t) => t.id === rail.tier)
      const seats = section.seatsPerRowByTier[rail.tier]
      const width = seats * section.seatWidthM
      const railR = tier.radialStartM - rail.offsetFromRow1M
      const pos = ellipsePoint(config, midTheta).add(dir.clone().multiplyScalar(railR))
      const railGeo = new THREE.BoxGeometry(width, rail.heightM, 0.1)
      const railMat = new THREE.MeshStandardMaterial({ color: 0xcccccc })
      const railMesh = new THREE.Mesh(railGeo, railMat)
      railMesh.position.set(pos.x, tier.baseHeightM + rail.heightM / 2, pos.z)
      railMesh.lookAt(0, tier.baseHeightM + rail.heightM / 2, 0)
      railMesh.userData = { kind: 'railing', tierId: rail.tier, sectionId: section.id }
      group.add(railMesh)
    }
  }

  group.add(buildStage(config))
  return group
}
