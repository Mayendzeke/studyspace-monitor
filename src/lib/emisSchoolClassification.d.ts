export type EmisEducationLevel = 'primary_school' | 'secondary_school' | 'combined_school' | null
export type EmisOwnership = 'private' | 'non_private'
export interface EmisSectionContext {
  region: string
  ownership: EmisOwnership
  educationLevel: EmisEducationLevel
}
export function parseEmisSectionHeading(heading: string): EmisSectionContext | null
export function inferPrivateSchoolLevel(name: string): Exclude<EmisEducationLevel, null> | null
