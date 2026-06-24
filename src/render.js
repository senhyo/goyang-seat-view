import * as THREE from 'three'
import { buildStadium } from './stadium.js'

export function createRenderer(canvas, config) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x101418)

  scene.add(new THREE.AmbientLight(0xffffff, 0.7))
  const dir = new THREE.DirectionalLight(0xffffff, 0.8)
  dir.position.set(50, 120, 50)
  scene.add(dir)

  scene.add(buildStadium(config))

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.8, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd400 }),
  )
  marker.visible = false
  scene.add(marker)

  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 2000)

  let mode = 'fpv'
  let pose = null
  let stageCenter = new THREE.Vector3(0, 8, -60)

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }

  function applyCamera() {
    if (!pose) return
    if (mode === 'fpv') {
      cam.position.set(pose.eye.x, pose.eye.y, pose.eye.z)
      cam.lookAt(stageCenter)
      marker.visible = false
    } else {
      cam.position.set(0, 220, 1)
      cam.lookAt(0, 0, 0)
      marker.position.set(pose.eye.x, pose.eye.y, pose.eye.z)
      marker.visible = true
    }
  }

  function render() {
    resize()
    applyCamera()
    renderer.render(scene, cam)
  }

  return {
    setSeat(p, sc) {
      pose = p
      if (sc) stageCenter = new THREE.Vector3(sc[0], sc[1], sc[2])
      applyCamera()
    },
    setMode(m) { mode = m; applyCamera() },
    render,
  }
}
