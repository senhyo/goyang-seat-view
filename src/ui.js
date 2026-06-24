import { validateSelection, findSection } from './seat.js'

export function mountControls(rootEl, config, onChange) {
  rootEl.innerHTML = ''
  const mk = (label, el) => {
    const l = document.createElement('label'); l.textContent = label
    rootEl.append(l, el)
  }
  const sectionSel = document.createElement('select')
  for (const s of config.sections) {
    const o = document.createElement('option'); o.value = s.id; o.textContent = s.label
    sectionSel.append(o)
  }
  const tierSel = document.createElement('select')
  const rowInput = document.createElement('input'); rowInput.type = 'number'; rowInput.min = '1'
  const seatInput = document.createElement('input'); seatInput.type = 'number'; seatInput.min = '1'
  const err = document.createElement('div'); err.className = 'warn'

  mk('구역', sectionSel); mk('층', tierSel); mk('열', rowInput); mk('번호', seatInput)
  rootEl.append(err)

  function refreshTiers() {
    const section = findSection(config, sectionSel.value)
    tierSel.innerHTML = ''
    for (const tierId of section.tiers) {
      const tier = config.tiers.find((t) => t.id === tierId)
      const o = document.createElement('option'); o.value = tierId; o.textContent = tier.label
      tierSel.append(o)
    }
  }

  function emit() {
    const sel = {
      sectionId: sectionSel.value,
      tierId: tierSel.value,
      row: Number(rowInput.value),
      seat: Number(seatInput.value),
    }
    const v = validateSelection(config, sel)
    err.textContent = v.ok ? '' : v.error
    if (v.ok) onChange(sel)
  }

  sectionSel.addEventListener('change', () => { refreshTiers(); emit() })
  tierSel.addEventListener('change', emit)
  rowInput.addEventListener('input', emit)
  seatInput.addEventListener('input', emit)

  refreshTiers()
  sectionSel.value = 'W6'; refreshTiers(); tierSel.value = '3F'
  rowInput.value = '7'; seatInput.value = '30'

  return {
    set(sel) {
      sectionSel.value = sel.sectionId; refreshTiers(); tierSel.value = sel.tierId
      rowInput.value = String(sel.row); seatInput.value = String(sel.seat)
    },
  }
}

export function renderMetrics(rootEl, m) {
  rootEl.innerHTML = `
    <div class="metric">무대까지 거리: <b>${m.distanceM.toFixed(1)} m</b></div>
    <div class="metric">수평 각도: <b>${m.azimuthDeg.toFixed(1)}°</b> (0=필드 중심 정면)</div>
    <div class="metric">고도 각도: <b>${m.elevationDeg.toFixed(1)}°</b> (+위/−아래)</div>
    <div class="metric ${m.occluded ? 'warn' : ''}">난간 가림: <b>${m.occluded ? '무대 하단 일부 가림(근사)' : '없음(근사)'}</b></div>
  `
}

export function renderReviews(rootEl, reviewList) {
  if (!reviewList.length) { rootEl.innerHTML = '<div class="metric">이 구역 후기 없음</div>'; return }
  rootEl.innerHTML = '<div class="metric">이 구역 후기:</div>' + reviewList
    .map((r) => `<div class="metric"><a href="${r.url}" target="_blank" rel="noopener">${r.site} →</a></div>`)
    .join('')
}
