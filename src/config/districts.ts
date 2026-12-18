import settings from '../../.skyline/settings.json' with { type: 'json' }

export const { username, displayName, year, featured } = settings
export const districts: { id:string; name:string; color:string; repos:string[] }[] = settings.districts
export const other = districts.findIndex(d=>d.id === 'other')
export const modelName = `${username}-${year}-github-skyline.stl`
export const modelLabel = `${username} ${year}`
export function group(repo: string) {
  const index = districts.findIndex(d => d.repos.includes(repo.toLowerCase()))
  return index < 0 ? other : index
}
