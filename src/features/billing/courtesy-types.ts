import type { BillingPlan } from './api'

export type CourtesyOverrides = {
  active_listing_limit?: number
  monthly_feature_limit?: number
  branding_level?: 'basic' | 'full'
  reports_level?: 'basic' | 'extended'
  priority_support?: boolean
}

export type CourtesyPlan = BillingPlan & {
  benefits_source_plan_id?: string | null
  benefit_overrides?: CourtesyOverrides
}

export function isCourtesyPlan(plan: BillingPlan | undefined): plan is CourtesyPlan & { benefits_source_plan_id: string } {
  return !!(plan as CourtesyPlan | undefined)?.benefits_source_plan_id
}
