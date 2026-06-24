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
