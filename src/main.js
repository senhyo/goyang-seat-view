import { createRenderer } from './render.js'
import { seatToPose } from './seat.js'

const canvas = document.getElementById('canvas')

async function boot() {
  const [config, reviews] = await Promise.all([
    fetch('/data/goyang.json').then((r) => r.json()),
    fetch('/data/reviews.json').then((r) => r.json()),
  ])

  const app = createRenderer(canvas, config)
  const stage = config.stages[0]

  const sel = { sectionId: 'W6', tierId: '3F', row: 7, seat: 30 }
  const pose = seatToPose(config, sel)
  app.setSeat(pose, stage.centerXYZ)
  app.setMode('fpv')

  window.__app = { app, config, reviews, sel }

  function loop() {
    app.render()
    requestAnimationFrame(loop)
  }
  loop()
}

boot()
