import { createRenderer } from './render.js'
import { seatToPose, validateSelection } from './seat.js'
import { distanceToStage, elevationDeg, azimuthDeg, railingOccludes } from './sightline.js'
import { reviewsFor } from './reviews.js'
import { mountControls, renderMetrics, renderReviews } from './ui.js'

const canvas = document.getElementById('canvas')

async function boot() {
  const [config, reviews] = await Promise.all([
    fetch('/data/goyang.json').then((r) => r.json()),
    fetch('/data/reviews.json').then((r) => r.json()),
  ])

  const app = createRenderer(canvas, config)
  const stage = config.stages[0]
  app.highlightReviewedSections(reviews)

  const controlsEl = document.getElementById('controls')
  const metricsEl = document.getElementById('metrics')
  const reviewsEl = document.getElementById('reviews')

  const modeBtn = document.createElement('button')
  modeBtn.textContent = '조감도/시야 전환'
  let mode = 'fpv'
  modeBtn.addEventListener('click', () => {
    mode = mode === 'fpv' ? 'overview' : 'fpv'
    app.setMode(mode)
  })

  function railingTopForTier(tierId) {
    const rail = config.railings.find((r) => r.tier === tierId)
    const tier = config.tiers.find((t) => t.id === tierId)
    return rail ? { rail, topY: tier.baseHeightM + rail.heightM } : null
  }

  function update(sel) {
    if (!validateSelection(config, sel).ok) return
    const pose = seatToPose(config, sel)
    app.setSeat(pose, stage.centerXYZ)

    const stageCenter = { x: stage.centerXYZ[0], y: stage.centerXYZ[1], z: stage.centerXYZ[2] }
    const stageBottom = { x: stage.centerXYZ[0], y: stage.bottomY, z: stage.centerXYZ[2] }

    let occluded = false
    const rt = railingTopForTier(sel.tierId)
    if (rt) {
      const row1Pose = seatToPose(config, { ...sel, row: 1 })
      const dirx = row1Pose.seat.x, dirz = row1Pose.seat.z
      const len = Math.hypot(dirx, dirz) || 1
      const ux = dirx / len, uz = dirz / len
      const railPoint = {
        x: dirx - ux * rt.rail.offsetFromRow1M,
        y: 0,
        z: dirz - uz * rt.rail.offsetFromRow1M,
      }
      occluded = railingOccludes(pose.eye, stageBottom, railPoint, rt.topY)
    }

    renderMetrics(metricsEl, {
      distanceM: distanceToStage(pose.eye, stageCenter),
      azimuthDeg: azimuthDeg(pose.eye, pose.forward, stageCenter),
      elevationDeg: elevationDeg(pose.eye, stageCenter),
      occluded,
    })
    renderReviews(reviewsEl, reviewsFor(reviews, sel.sectionId, sel.tierId))
  }

  const controls = mountControls(controlsEl, config, update)
  controlsEl.appendChild(modeBtn)

  app.onSectionClick((sectionId, tierId) => {
    const list = reviewsFor(reviews, sectionId, tierId)
    const sel = { sectionId, tierId, row: 1, seat: 1 }
    controls.set(sel); update(sel)
    if (list.length) window.open(list[0].url, '_blank', 'noopener')
  })

  update({ sectionId: 'W6', tierId: '3F', row: 7, seat: 30 })

  function loop() { app.render(); requestAnimationFrame(loop) }
  loop()
}

boot()
