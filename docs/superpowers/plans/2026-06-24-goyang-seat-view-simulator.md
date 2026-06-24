# 고양종합운동장 좌석 시야 시뮬레이터 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 고양종합운동장 임의의 좌석(구역/층/열/번호)에서 무대까지의 시야를 기하 근사 3D로 렌더링하고, 거리·각도·난간 가림을 계산하며, 후기 있는 구역을 색상·링크로 연결하는 localhost 웹앱을 만든다.

**Architecture:** 순수 기하 계산(좌표 환산·시선·가림)은 Three.js와 분리된 테스트 가능한 ES 모듈로 작성하고, 렌더링(`stadium.js`/`render.js`)·UI(`ui.js`)는 그 위에 얹는다. 경기장/후기 데이터는 JSON으로 분리해 파라미터 교체만으로 정밀화·확장한다.

**Tech Stack:** Vite + Three.js + 바닐라 ES Modules, Vitest(단위 테스트). 런타임 외부 API 의존 없음.

## Global Constraints

- 좌표 단위는 **미터**, Y축이 위(up). 필드 중심 = 원점 `(0,0,0)`.
- 순수 계산 모듈(`vec.js`, `seat.js`, `sightline.js`, `reviews.js`)은 **Three.js를 import 하지 않는다** (테스트 가능성·경량성).
- 위치/방향은 평범한 객체 `{x, y, z}` 로 주고받는다. Three.Vector3 변환은 렌더 계층에서만.
- 좌석배치도/치수는 **근사치**이며 데이터 파일에 `source` 주석을 남긴다.
- 후기 연결은 **구역 단위**. 후기 링크는 `target="_blank"` + `rel="noopener"`.
- 커밋 메시지에 `Co-Authored-By` 줄을 넣지 않는다.

---

## File Structure

- `package.json` — 의존성·스크립트 (`dev`, `test`)
- `vite.config.js` — Vite 설정
- `index.html` — 진입 HTML (캔버스 + UI 컨테이너)
- `data/goyang.json` — 경기장 근사 설정 (보울/구역/난간/무대)
- `data/reviews.json` — 구역 → 후기 URL 매핑
- `src/vec.js` — 순수 벡터 헬퍼 (sub/add/scale/length/normalize, 수평 거리)
- `src/seat.js` — `(구역,층,열,번호)` → 좌석/눈 좌표 + 정면 방향 (핵심 수학)
- `src/sightline.js` — 거리·방위각·고도각·난간 가림 (순수 시선 계산)
- `src/reviews.js` — 구역 후기 조회/존재 여부
- `src/stadium.js` — 설정 → 보울/구역/난간/무대 Three.js 메시
- `src/render.js` — 씬·카메라(1인칭/조감도)·렌더 루프
- `src/ui.js` — 좌석 선택 UI, 뷰 토글, 후기 색상·링크, 지표 패널
- `src/main.js` — 데이터 로드 + 모듈 연결 부트스트랩
- `tests/vec.test.js`, `tests/seat.test.js`, `tests/sightline.test.js`, `tests/reviews.test.js`

---

### Task 1: 프로젝트 스캐폴드 + 데이터 파일

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `index.html`
- Create: `data/goyang.json`
- Create: `data/reviews.json`
- Create: `.gitignore`

**Interfaces:**
- Consumes: 없음
- Produces: `data/goyang.json` 스키마 (이후 모든 태스크가 참조):
  - `field: { ellipseAX:number, ellipseBZ:number }` — 필드 가장자리 타원 반축(미터)
  - `tiers: [{ id, label, baseHeightM, radialStartM, rowDepthM, riseM, rakeDeg, rows }]`
  - `sections: [{ id, label, side, angleStartDeg, angleEndDeg, tiers:[tierId], seatWidthM, seatsPerRowByTier:{tierId:number}, rowsByTier:{tierId:number} }]`
  - `railings: [{ tier:tierId, type, heightM, offsetFromRow1M }]`
  - `stages: [{ id, label, centerXYZ:[x,y,z], bottomY:number, widthM, heightM }]`
  - `eyeHeightM: number` (착석 눈높이, 기본 1.2)

- [ ] **Step 1: package.json 작성**

```json
{
  "name": "goyang-seat-view",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "three": "^0.160.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

- [ ] **Step 2: vite.config.js 작성**

```js
import { defineConfig } from 'vite'

export default defineConfig({
  server: { open: true },
})
```

- [ ] **Step 3: .gitignore 작성**

```
node_modules
dist
```

- [ ] **Step 4: index.html 작성**

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>고양종합운동장 좌석 시야</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; font-family: system-ui, sans-serif; }
      #app { display: grid; grid-template-columns: 320px 1fr; height: 100vh; }
      #panel { padding: 16px; overflow-y: auto; border-right: 1px solid #ddd; }
      #viewport { position: relative; }
      #canvas { display: block; width: 100%; height: 100%; }
      .banner { background: #fff3cd; color: #664d03; padding: 8px; font-size: 12px; border-radius: 6px; }
      .metric { margin: 4px 0; font-size: 14px; }
      .warn { color: #b02a37; font-weight: 600; }
      label { display: block; margin: 8px 0 2px; font-size: 13px; }
      select, input { width: 100%; padding: 6px; }
    </style>
  </head>
  <body>
    <div id="app">
      <div id="panel">
        <div class="banner">기하 근사 모델 — 실제 사진이 아닙니다. 최종 확인은 구역 후기 링크를 참고하세요.</div>
        <div id="controls"></div>
        <div id="metrics"></div>
        <div id="reviews"></div>
      </div>
      <div id="viewport"><canvas id="canvas"></canvas></div>
    </div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

- [ ] **Step 5: data/goyang.json 작성 (근사치, source 주석 포함)**

```json
{
  "_source": "좌석배치도 + 위성사진 치수 + 자리어때 실사진 교차검증 (근사치, 2026-06-24)",
  "eyeHeightM": 1.2,
  "field": { "ellipseAX": 84, "ellipseBZ": 52 },
  "tiers": [
    { "id": "1F", "label": "1층", "baseHeightM": 1.5, "radialStartM": 8,  "rowDepthM": 0.8, "riseM": 0.42, "rakeDeg": 27, "rows": 26 },
    { "id": "2F", "label": "2층", "baseHeightM": 14,  "radialStartM": 6,  "rowDepthM": 0.8, "riseM": 0.48, "rakeDeg": 31, "rows": 20 },
    { "id": "3F", "label": "A3층", "baseHeightM": 26, "radialStartM": 5,  "rowDepthM": 0.8, "riseM": 0.50, "rakeDeg": 32, "rows": 15 }
  ],
  "sections": [
    { "id": "W6", "label": "W6구역", "side": "W", "angleStartDeg": 198, "angleEndDeg": 214,
      "tiers": ["1F", "2F", "3F"], "seatWidthM": 0.5,
      "seatsPerRowByTier": { "1F": 40, "2F": 40, "3F": 40 },
      "rowsByTier": { "1F": 26, "2F": 20, "3F": 15 } }
  ],
  "railings": [
    { "tier": "3F", "type": "frontEdge", "heightM": 1.1, "offsetFromRow1M": 0.4 },
    { "tier": "2F", "type": "frontEdge", "heightM": 1.1, "offsetFromRow1M": 0.4 }
  ],
  "stages": [
    { "id": "default", "label": "기본 무대(남측 끝)", "centerXYZ": [0, 8, -60], "bottomY": 0, "widthM": 30, "heightM": 12 }
  ]
}
```

> 비고: `sections`는 1단계 검증용으로 W6만 둔다. Task 9 이후 전 구역을 채운다. `angle`은 타원 매개변수 θ(도) 기준이며 `P(θ)=(ellipseAX·cosθ, 0, ellipseBZ·sinθ)`.

- [ ] **Step 6: data/reviews.json 작성**

```json
{
  "_note": "구역 단위 후기 링크. 키는 '<구역id>-<층id>'.",
  "W6-3F": [
    { "site": "자리어때", "url": "https://myseatcheck.com/%EA%B3%A0%EC%96%91%EC%A2%85%ED%95%A9%EC%9A%B4%EB%8F%99%EC%9E%A5/" },
    { "site": "오프메이트", "url": "https://www.offmate.kr/seat-map/16" }
  ]
}
```

- [ ] **Step 7: 의존성 설치 및 확인**

Run: `npm install`
Expected: 성공, `node_modules` 생성, 에러 없음.

- [ ] **Step 8: Commit**

```bash
git add package.json vite.config.js index.html data/ .gitignore
git commit -m "chore: scaffold seat-view simulator (vite+three+vitest) and venue data"
```

---

### Task 2: 벡터 헬퍼 (`src/vec.js`)

**Files:**
- Create: `src/vec.js`
- Test: `tests/vec.test.js`

**Interfaces:**
- Consumes: 없음
- Produces:
  - `sub(a,b) -> {x,y,z}`
  - `add(a,b) -> {x,y,z}`
  - `scale(a,s) -> {x,y,z}`
  - `length(a) -> number` (3D)
  - `normalize(a) -> {x,y,z}` (영벡터면 `{x:0,y:0,z:0}`)
  - `horizDist(a,b) -> number` (xz 평면 거리)
  - `degToRad(d) -> number`, `radToDeg(r) -> number`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// tests/vec.test.js
import { describe, it, expect } from 'vitest'
import { sub, add, scale, length, normalize, horizDist, degToRad, radToDeg } from '../src/vec.js'

describe('vec', () => {
  it('sub/add/scale', () => {
    expect(sub({x:1,y:2,z:3}, {x:1,y:1,z:1})).toEqual({x:0,y:1,z:2})
    expect(add({x:1,y:2,z:3}, {x:1,y:1,z:1})).toEqual({x:2,y:3,z:4})
    expect(scale({x:1,y:2,z:3}, 2)).toEqual({x:2,y:4,z:6})
  })
  it('length & horizDist', () => {
    expect(length({x:3,y:0,z:4})).toBeCloseTo(5)
    expect(horizDist({x:0,y:99,z:0}, {x:3,y:-99,z:4})).toBeCloseTo(5)
  })
  it('normalize handles zero vector', () => {
    expect(normalize({x:0,y:0,z:0})).toEqual({x:0,y:0,z:0})
    const n = normalize({x:0,y:0,z:5})
    expect(n).toEqual({x:0,y:0,z:1})
  })
  it('deg/rad', () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI)
    expect(radToDeg(Math.PI)).toBeCloseTo(180)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/vec.test.js`
Expected: FAIL — `src/vec.js` 모듈/함수 없음.

- [ ] **Step 3: 최소 구현 작성**

```js
// src/vec.js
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/vec.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/vec.js tests/vec.test.js
git commit -m "feat: add pure vector helpers"
```

---

### Task 3: 좌석 → 좌표 환산 (`src/seat.js`)

**Files:**
- Create: `src/seat.js`
- Test: `tests/seat.test.js`

**Interfaces:**
- Consumes: `vec.js` (degToRad, normalize, add, scale), `goyang.json` 스키마
- Produces:
  - `findSection(config, sectionId) -> section | undefined`
  - `findTier(config, tierId) -> tier | undefined`
  - `seatAngleDeg(section, tierId, seatNumber) -> number`
    - `θ = angleStartDeg + (angleEndDeg-angleStartDeg) * (seatNumber-0.5)/seatsPerRow`
  - `validateSelection(config, sel) -> { ok:boolean, error?:string }`
    - `sel = { sectionId, tierId, row, seat }`
    - row은 1..rowsByTier[tier], seat은 1..seatsPerRowByTier[tier], tier은 section.tiers 포함
  - `seatToPose(config, sel) -> { seat:{x,y,z}, eye:{x,y,z}, forward:{x,y,z} }`
    - 타원 위 점 `B=(aX·cosθ, 0, bZ·sinθ)`, 반경 단위 `u=normalize(B)`
    - `radial = tier.radialStartM + (row-1)*tier.rowDepthM`
    - `seat = B + u*radial`, `seat.y = tier.baseHeightM + (row-1)*tier.riseM`
    - `eye = { ...seat 수평, y: seat.y + config.eyeHeightM }`
    - `forward = normalize(필드중심(0,0,0) - eye)` 의 수평성분(y=0)

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// tests/seat.test.js
import { describe, it, expect } from 'vitest'
import { seatAngleDeg, validateSelection, seatToPose, findSection } from '../src/seat.js'

// 깨끗한 수치를 위한 합성 config: 좌석 1개짜리 구역을 90°에 배치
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
    // B=(0,0,50), u=(0,0,1), radial=5 -> seat z=55, x=0
    expect(pose.seat.x).toBeCloseTo(0)
    expect(pose.seat.z).toBeCloseTo(55)
    expect(pose.seat.y).toBeCloseTo(10)
    expect(pose.eye.y).toBeCloseTo(11.2)
    // forward toward field center -> -z
    expect(pose.forward.z).toBeCloseTo(-1)
    expect(pose.forward.x).toBeCloseTo(0)
    expect(pose.forward.y).toBeCloseTo(0)
  })

  it('seatToPose row 3 increases radius and height', () => {
    const pose = seatToPose(cfg, { sectionId: 'S', tierId: 'T', row: 3, seat: 1 })
    expect(pose.seat.z).toBeCloseTo(56.6) // 50 + 5 + 2*0.8
    expect(pose.seat.y).toBeCloseTo(11)   // 10 + 2*0.5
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
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/seat.test.js`
Expected: FAIL — `src/seat.js` 없음.

- [ ] **Step 3: 최소 구현 작성**

```js
// src/seat.js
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/seat.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/seat.js tests/seat.test.js
git commit -m "feat: add seat-to-coordinate math with validation"
```

---

### Task 4: 시선 지표 — 거리·방위각·고도각 (`src/sightline.js`)

**Files:**
- Create: `src/sightline.js`
- Test: `tests/sightline.test.js`

**Interfaces:**
- Consumes: `vec.js` (sub, horizDist, normalize, radToDeg)
- Produces:
  - `distanceToStage(eye, stageCenter) -> number` (3D 거리)
  - `elevationDeg(eye, stageCenter) -> number` (수평 대비 위/아래 각, 위가 +)
  - `azimuthDeg(eye, forward, stageCenter) -> number`
    - forward(수평)와 eye→stageCenter(수평) 사이 부호 있는 각. 정면이면 0, 오른쪽 +.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// tests/sightline.test.js
import { describe, it, expect } from 'vitest'
import { distanceToStage, elevationDeg, azimuthDeg } from '../src/sightline.js'

const eye = { x: 0, y: 11.2, z: 55 }
const stage = { x: 0, y: 1, z: -60 }     // 남측, 정면
const forward = { x: 0, y: 0, z: -1 }

describe('sightline metrics', () => {
  it('distance is 3D', () => {
    // horiz 115, dy -10.2 -> hypot ~115.45
    expect(distanceToStage(eye, stage)).toBeCloseTo(115.45, 1)
  })
  it('elevation negative (looking down)', () => {
    // atan2(-10.2, 115) ~ -5.07deg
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
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/sightline.test.js`
Expected: FAIL — `src/sightline.js` 없음.

- [ ] **Step 3: 최소 구현 작성**

```js
// src/sightline.js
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
  // signed angle from f to t on the horizontal (xz) plane.
  const dot = f.x * t.x + f.z * t.z
  // cross product y-component: f x t
  const cross = f.x * t.z - f.z * t.x
  return radToDeg(Math.atan2(cross, dot))
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/sightline.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/sightline.js tests/sightline.test.js
git commit -m "feat: add distance/elevation/azimuth sightline metrics"
```

---

### Task 5: 난간 가림 계산 (`src/sightline.js` 확장)

**Files:**
- Modify: `src/sightline.js`
- Test: `tests/sightline.test.js` (테스트 추가)

**Interfaces:**
- Consumes: `vec.js` (horizDist)
- Produces:
  - `railingOccludes(eye, stageBottom, railingPoint, railingTopY) -> boolean`
    - 수평 보간 비율 `t = horizDist(eye, railingPoint) / horizDist(eye, stageBottom)`
    - 시선 높이 `lineY = eye.y + t*(stageBottom.y - eye.y)`
    - `t`가 (0,1) 밖이면 난간이 시선 경로 밖 → `false`
    - `lineY < railingTopY` 이면 무대 하단이 난간에 가림 → `true`

- [ ] **Step 1: 실패하는 테스트 추가**

```js
// tests/sightline.test.js 에 추가
import { railingOccludes } from '../src/sightline.js'

describe('railing occlusion', () => {
  const eye = { x: 0, y: 11.2, z: 55 }
  const stageBottom = { x: 0, y: 0, z: -60 }
  const railingPoint = { x: 0, y: 0, z: 54.6 } // 앞열 바로 앞

  it('does not occlude when railing top is below the sightline', () => {
    // lineY at z=54.6 ~ 11.16; railing top 11.1 -> clears
    expect(railingOccludes(eye, stageBottom, railingPoint, 11.1)).toBe(false)
  })
  it('occludes when railing top rises above the sightline', () => {
    expect(railingOccludes(eye, stageBottom, railingPoint, 11.5)).toBe(true)
  })
  it('returns false when railing is behind the eye', () => {
    const behind = { x: 0, y: 0, z: 60 }
    expect(railingOccludes(eye, stageBottom, behind, 99)).toBe(false)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/sightline.test.js`
Expected: FAIL — `railingOccludes` 없음.

- [ ] **Step 3: 구현 추가**

```js
// src/sightline.js 끝에 추가
// 부호 있는 projection 사용: 같은 직선상 전방 점은 horizDist 비율과 동일한 t를 주되,
// 눈 뒤(behind) 난간은 t<0 이 되어 올바르게 false 처리된다.
export function railingOccludes(eye, stageBottom, railingPoint, railingTopY) {
  const stageDiff = { x: stageBottom.x - eye.x, z: stageBottom.z - eye.z }
  const stageDist2 = stageDiff.x * stageDiff.x + stageDiff.z * stageDiff.z
  if (stageDist2 === 0) return false
  const railingDiff = { x: railingPoint.x - eye.x, z: railingPoint.z - eye.z }
  const t = (railingDiff.x * stageDiff.x + railingDiff.z * stageDiff.z) / stageDist2
  if (t <= 0 || t >= 1) return false
  const lineY = eye.y + t * (stageBottom.y - eye.y)
  return lineY < railingTopY
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/sightline.test.js`
Expected: PASS (7 tests 합계).

- [ ] **Step 5: Commit**

```bash
git add src/sightline.js tests/sightline.test.js
git commit -m "feat: add railing occlusion check to sightline"
```

---

### Task 6: 구역 후기 조회 (`src/reviews.js`)

**Files:**
- Create: `src/reviews.js`
- Test: `tests/reviews.test.js`

**Interfaces:**
- Consumes: `reviews.json` 스키마 (`"<sectionId>-<tierId>": [{site,url}]`)
- Produces:
  - `reviewKey(sectionId, tierId) -> string` (`"W6-3F"`)
  - `reviewsFor(reviewsData, sectionId, tierId) -> [{site,url}]` (없으면 `[]`)
  - `hasReviews(reviewsData, sectionId, tierId) -> boolean`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// tests/reviews.test.js
import { describe, it, expect } from 'vitest'
import { reviewKey, reviewsFor, hasReviews } from '../src/reviews.js'

const data = {
  '_note': 'x',
  'W6-3F': [{ site: '자리어때', url: 'https://example.com/a' }],
}

describe('reviews', () => {
  it('reviewKey joins ids', () => {
    expect(reviewKey('W6', '3F')).toBe('W6-3F')
  })
  it('reviewsFor returns matches or empty', () => {
    expect(reviewsFor(data, 'W6', '3F')).toHaveLength(1)
    expect(reviewsFor(data, 'W6', '1F')).toEqual([])
  })
  it('hasReviews reflects presence', () => {
    expect(hasReviews(data, 'W6', '3F')).toBe(true)
    expect(hasReviews(data, 'E1', '1F')).toBe(false)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/reviews.test.js`
Expected: FAIL — `src/reviews.js` 없음.

- [ ] **Step 3: 최소 구현 작성**

```js
// src/reviews.js
export const reviewKey = (sectionId, tierId) => `${sectionId}-${tierId}`

export function reviewsFor(reviewsData, sectionId, tierId) {
  const list = reviewsData[reviewKey(sectionId, tierId)]
  return Array.isArray(list) ? list : []
}

export const hasReviews = (reviewsData, sectionId, tierId) =>
  reviewsFor(reviewsData, sectionId, tierId).length > 0
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/reviews.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: 전체 테스트 통과 확인**

Run: `npm test`
Expected: 4개 파일 모든 테스트 PASS.

- [ ] **Step 6: Commit**

```bash
git add src/reviews.js tests/reviews.test.js
git commit -m "feat: add per-section review lookup"
```

---

### Task 7: 경기장 메시 빌더 (`src/stadium.js`)

> 렌더 메시는 단위 테스트가 어렵다. 순수 보조 함수만 가볍게 검증하고, 메시 자체는 Task 8의 수동 확인에서 함께 본다. 이 태스크는 메시 그룹을 만들어 반환하기만 한다.

**Files:**
- Create: `src/stadium.js`

**Interfaces:**
- Consumes: `three`, `seat.js`(findSection/findTier), `goyang.json`
- Produces:
  - `buildStadium(config) -> THREE.Group` — 필드 타원 바닥 + 각 구역의 층별 좌석 박스(저해상도) + 난간 선 + 무대 박스. 각 구역 메시의 `userData = { sectionId, tierId }`.
  - `buildStage(config, stageId='default') -> THREE.Mesh`

- [ ] **Step 1: 메시 빌더 구현**

```js
// src/stadium.js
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

      // center of the slab in world space
      const innerR = tier.radialStartM
      const centerR = innerR + depth / 2
      const baseY = tier.baseHeightM + rise / 2
      const center = dir.clone().multiplyScalar(0)
      const base = ellipsePoint(config, midTheta).add(dir.clone().multiplyScalar(centerR))
      slab.position.set(base.x, baseY, base.z)
      // face the field center and lay back by rake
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
```

- [ ] **Step 2: 임시 수동 확인용 main 스텁으로 렌더 확인은 Task 8에서 수행 (이 태스크에서는 import 에러만 점검)**

Run: `node -e "import('./src/stadium.js').then(()=>console.log('ok')).catch(e=>{console.error(e);process.exit(1)})"`
Expected: three import 경로 문제로 node 단독 실행은 실패할 수 있음. 실패 시 무시하고 Task 8의 브라우저 확인에 의존. (성공하면 `ok` 출력.)

- [ ] **Step 3: Commit**

```bash
git add src/stadium.js
git commit -m "feat: build approximate stadium/section/railing/stage meshes"
```

---

### Task 8: 렌더러 + 부트스트랩 + 타깃 자리 검증 (`src/render.js`, `src/main.js`)

**Files:**
- Create: `src/render.js`
- Create: `src/main.js`

**Interfaces:**
- Consumes: `three`, `stadium.js`(buildStadium), `seat.js`(seatToPose), `sightline.js`(전체)
- Produces:
  - `createRenderer(canvas, config) -> { setSeat(pose, stageCenter), setMode('fpv'|'overview'), render() }`
    - `'fpv'`: 카메라를 `pose.eye`에 두고 `pose.forward`(무대 방향) 바라봄
    - `'overview'`: 경기장 위에서 내려다보며 좌석 위치에 마커 표시
  - `main.js`: `data/goyang.json`·`data/reviews.json` fetch → 렌더러 생성 → 기본 좌석 = **W6 / 3F / 7열 / 30번** 으로 1인칭 표시.

- [ ] **Step 1: render.js 구현**

```js
// src/render.js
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
```

- [ ] **Step 2: main.js 구현 (타깃 자리 기본 선택)**

```js
// src/main.js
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

  // 기본 검증 좌석: W6 / A3층 / 7열 / 30번
  const sel = { sectionId: 'W6', tierId: '3F', row: 7, seat: 30 }
  const pose = seatToPose(config, sel)
  app.setSeat(pose, stage.centerXYZ)
  app.setMode('fpv')

  // 전역에 노출(Task 9 UI가 사용)
  window.__app = { app, config, reviews, sel }

  function loop() {
    app.render()
    requestAnimationFrame(loop)
  }
  loop()
}

boot()
```

- [ ] **Step 3: dev 서버로 수동 확인**

Run: `npm run dev`
확인 사항(브라우저):
- 캔버스에 경기장 보울·무대(빨강 박스)가 보인다.
- 1인칭 시점에서 무대 방향(남측)을 바라보고 있다.
- 콘솔 에러 없음.
- `window.__app.pose` 대신 `window.__app.sel` 이 `{sectionId:'W6',tierId:'3F',row:7,seat:30}` 임을 콘솔에서 확인.

Expected: 위 항목 모두 충족. (서버 종료: Ctrl+C)

- [ ] **Step 4: Commit**

```bash
git add src/render.js src/main.js
git commit -m "feat: render fpv/overview camera and boot with target seat W6-3F-7-30"
```

---

### Task 9: 좌석 선택 UI + 지표 패널 + 후기 색상/링크 (`src/ui.js`)

**Files:**
- Create: `src/ui.js`
- Modify: `src/main.js` (UI 연결)
- Modify: `src/render.js` (후기 구역 하이라이트 + 클릭→링크 콜백)
- Modify: `data/goyang.json` (전 구역 데이터 채우기)

**Interfaces:**
- Consumes: `seat.js`(seatToPose, validateSelection, findSection), `sightline.js`(전체), `reviews.js`(reviewsFor, hasReviews)
- Produces:
  - `mountControls(rootEl, config, onChange)` — 구역/층/열/번호 입력 UI. 변경 시 검증 후 `onChange(sel)` 호출, 범위 밖 값은 경고 표시.
  - `renderMetrics(rootEl, { distanceM, azimuthDeg, elevationDeg, occluded })`
  - `renderReviews(rootEl, reviewList)` — 후기 링크(`target=_blank rel=noopener`) 또는 "후기 없음".
  - `render.js`: `createRenderer` 반환 객체에 `highlightReviewedSections(reviewsData)` 와 `onSectionClick(cb)` 추가. 후기 있는 구역 슬래브는 다른 색(예: 0xffa726)으로, 클릭 시 `cb(sectionId, tierId)`.

- [ ] **Step 1: ui.js 구현**

```js
// src/ui.js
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

  // 초기값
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
    <div class="metric">수평 각도: <b>${m.azimuthDeg.toFixed(1)}°</b> (0=정면)</div>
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
```

- [ ] **Step 2: render.js에 후기 하이라이트 + 섹션 클릭 추가**

`src/render.js`의 `createRenderer` 내부에 raycaster와 메서드를 추가한다. 반환 객체 직전에 삽입:

```js
  // --- review highlight + section click ---
  const raycaster = new THREE.Raycaster()
  let sectionClickCb = null

  function highlightReviewedSections(reviewsData) {
    scene.traverse((obj) => {
      const ud = obj.userData
      if (ud && ud.sectionId && ud.tierId && obj.material && ud.kind !== 'railing') {
        const key = `${ud.sectionId}-${ud.tierId}`
        if (Array.isArray(reviewsData[key]) && reviewsData[key].length) {
          obj.material = obj.material.clone()
          obj.material.color.set(0xffa726) // 후기 있는 구역 강조색
        }
      }
    })
  }

  canvas.addEventListener('click', (ev) => {
    if (!sectionClickCb) return
    const rect = canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.setFromCamera(ndc, cam)
    const hits = raycaster.intersectObjects(scene.children, true)
    const hit = hits.find((h) => h.object.userData && h.object.userData.sectionId)
    if (hit) sectionClickCb(hit.object.userData.sectionId, hit.object.userData.tierId)
  })
```

그리고 반환 객체에 다음 두 메서드를 추가:

```js
    highlightReviewedSections,
    onSectionClick(cb) { sectionClickCb = cb },
```

- [ ] **Step 3: main.js를 UI와 연결하도록 수정**

`src/main.js`의 `boot()` 본문을 아래로 교체:

```js
// src/main.js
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

  // 모드 토글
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
  controlsEl.appendChild(modeBtn)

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
      // 같은 구역·층의 난간 수평 위치를 좌석과 동일 반경 방향에서 근사: row1 앞 offset
      const row1Pose = seatToPose(config, { ...sel, row: 1 })
      const dirx = row1Pose.seat.x, dirz = row1Pose.seat.z
      const len = Math.hypot(dirx, dirz) || 1
      const ux = dirx / len, uz = dirz / len
      const railPoint = {
        x: dirx - ux * (rt.rail.offsetFromRow1M + (config.tiers.find(t=>t.id===sel.tierId).radialStartM === 0 ? 0 : 0)),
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

  // 후기 구역 클릭 → 해당 구역으로 이동 + 후기 새 탭
  app.onSectionClick((sectionId, tierId) => {
    const list = reviewsFor(reviews, sectionId, tierId)
    const sel = { sectionId, tierId, row: 1, seat: 1 }
    controls.set(sel); update(sel)
    if (list.length) window.open(list[0].url, '_blank', 'noopener')
  })

  // 초기 좌석: W6 / 3F / 7열 / 30번
  update({ sectionId: 'W6', tierId: '3F', row: 7, seat: 30 })

  function loop() { app.render(); requestAnimationFrame(loop) }
  loop()
}

boot()
```

- [ ] **Step 4: data/goyang.json에 전 구역 데이터 채우기**

`sections` 배열에 고양종합운동장의 나머지 구역(W1~, E1~, N1~, S1~ 등)을 좌석배치도 기준으로 추가한다. 각 구역은 Task 1의 스키마를 그대로 따르며 `angleStartDeg/angleEndDeg`로 오벌상 위치를, `tiers`/`rowsByTier`/`seatsPerRowByTier`로 규모를 지정한다. (값은 좌석배치도+위성사진 근사치, `_source`에 명시.) 후기가 있는 구역은 `data/reviews.json`에 `"<구역>-<층>"` 키로 자리어때/오프메이트 URL을 추가한다.

> 주의: 실제 구역 개수·각도는 좌석배치도를 보고 채워야 한다. 자리어때 구역 페이지 URL을 그대로 reviews.json에 넣으면 클릭 시 해당 구역 후기로 이동한다.

- [ ] **Step 5: dev 서버로 수동 확인**

Run: `npm run dev`
확인 사항:
- 좌측 패널에서 구역/층/열/번호를 바꾸면 시야와 지표가 갱신된다.
- 범위 밖 열/번호 입력 시 빨간 경고가 뜨고 시야는 바뀌지 않는다.
- 거리/수평각/고도각/난간 가림 지표가 표시된다.
- 조감도 전환 버튼이 동작하고, 조감도에서 노란 마커가 내 자리에 보인다.
- 후기 있는 구역(W6-3F)이 주황색으로 강조된다.
- 후기 구역을 클릭하면 그 구역으로 이동하고 자리어때/오프메이트 탭이 열린다.
- "이 구역 후기" 링크가 새 탭으로 열린다.

Expected: 위 항목 모두 충족.

- [ ] **Step 6: 전체 단위 테스트 재확인**

Run: `npm test`
Expected: 모든 테스트 PASS (회귀 없음).

- [ ] **Step 7: Commit**

```bash
git add src/ui.js src/render.js src/main.js data/goyang.json data/reviews.json
git commit -m "feat: seat picker UI, metrics panel, reviewed-section highlight and links"
```

---

## Self-Review

**1. Spec coverage:**
- 기하 근사 3D 시야 → Task 3/4/7/8 ✓
- 전체 좌석(구역/층/열/번호) → Task 3 검증 + Task 9 UI + 데이터 ✓
- 난간 등 가림 정확 반영 → Task 5(계산) + Task 7(메시) + Task 9(표시) ✓
- 후기 구역 색상 + 클릭 이동 → Task 9 ✓
- 구역 단위 후기 링크 → Task 6 + Task 9 ✓
- 똑똑한 좌석 입력(검증) → Task 3(validateSelection) + Task 9(UI 경고) ✓
- 근사 모델 정직성 표시 → Task 1(배너) + Task 9(지표 "근사") ✓
- localhost → Task 1(vite dev) ✓

**2. Placeholder scan:** 모든 코드 스텝에 실제 코드 포함. Task 9 Step 4만 "데이터 채우기" 서술형인데, 이는 좌석배치도 실측 입력 작업이라 스키마(Task 1)·예시(W6)를 제공하고 채우는 절차로 한정함. 의도된 데이터 입력 작업.

**3. Type consistency:**
- `seatToPose` 반환 `{seat, eye, forward}` — Task 3 정의, Task 8/9 사용 일치 ✓
- `validateSelection` 반환 `{ok, error}` — Task 3/9 일치 ✓
- `createRenderer` 반환 `{setSeat, setMode, render, highlightReviewedSections, onSectionClick}` — Task 8/9 일치 ✓
- `reviewsFor(data, sectionId, tierId)` 시그니처 — Task 6/9 일치 ✓
- 좌표는 전부 `{x,y,z}` 평범 객체, Three 변환은 render/stadium에서만 ✓

---

## 한계 메모

`goyang.json`의 치수는 근사치다. 절대 거리·고도에는 오차가 있으며, 난간 가림은 "경향"을 보여주는 근사 경고다. 최종 좌석 확정은 강조된 구역의 후기 실사 링크로 보완한다. 실측/도면이 확보되면 `data/goyang.json` 파라미터만 교체해 정밀도를 올린다.
