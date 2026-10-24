/**
 * Stable machine `code` values the backend emits on business-rule rejections
 * (403/422). One shared home so every consumer compares against the SAME
 * string the backend actually sends — a literal typo here (or in a consumer)
 * silently breaks the UI branch it gates (an `if` comparing against a string
 * the backend never sends is never true).
 */
export const BUSINESS_CODES = {
  SUBSCRIPTION_INACTIVE: 'SUBSCRIPTION_INACTIVE',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
} as const
