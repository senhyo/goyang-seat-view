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
