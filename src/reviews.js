export const reviewKey = (sectionId, tierId) => `${sectionId}-${tierId}`

export function reviewsFor(reviewsData, sectionId, tierId) {
  const list = reviewsData[reviewKey(sectionId, tierId)]
  return Array.isArray(list) ? list : []
}

export const hasReviews = (reviewsData, sectionId, tierId) =>
  reviewsFor(reviewsData, sectionId, tierId).length > 0
