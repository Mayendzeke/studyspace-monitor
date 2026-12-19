export function parseEmisSectionHeading(heading) {
  const privateMatch = heading.match(/\b(HHOHHO|LUBOMBO|MANZINI|SHISELWENI)\s+(?:REGION\s+)?PRIVATE\s+SCHOOLS?\b/i)
  if (privateMatch) {
    return {
      region: privateMatch[1][0] + privateMatch[1].slice(1).toLowerCase(),
      ownership: 'private',
      educationLevel: null,
    }
  }

  const sectionMatch = heading.match(/\b(HHOHHO|LUBOMBO|MANZINI|SHISELWENI)\s+(?:REGION\s+)?(PRIVATE\s+)?(PRIMARY|HIGH|SECONDARY|COMBINED)\s+SCHOOLS?\b/i)
  if (!sectionMatch) return null

  const type = sectionMatch[3].toUpperCase()
  return {
    region: sectionMatch[1][0] + sectionMatch[1].slice(1).toLowerCase(),
    ownership: sectionMatch[2] ? 'private' : 'non_private',
    educationLevel: type === 'PRIMARY'
      ? 'primary_school'
      : type === 'COMBINED'
        ? 'combined_school'
        : 'secondary_school',
  }
}

export function inferPrivateSchoolLevel(name) {
  const value = name.replace(/\s+/g, ' ').trim()
  if (/\bprimary\b/i.test(value) || /\bpr\.?$/i.test(value)) return 'primary_school'
  if (/\bhigh\b|\bsecondary\b/i.test(value)) return 'secondary_school'
  if (/\bcombined\b/i.test(value)) return 'combined_school'
  return null
}
