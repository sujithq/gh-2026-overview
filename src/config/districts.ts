export const districts = [
  { name: 'Energy & Solar', color: '#ffd477', repos: ['myenergy', 'solar-home', 'solar-systray-rust', 'energy', 'energy-invoice-dashboard', 'solar-agent-character'] },
  { name: 'Copilot FinOps & AI cost', color: '#50edcf', repos: ['gh-cost-compass', 'gh-cp-cost-compass', 'copilot-finops-demo', 'ai-capacity-compas', 'ghccp', 'ptu'] },
  { name: 'Finance apps', color: '#f699bb', repos: ['beursrally', 'optionslab', 'mycrypto'] },
  { name: 'Model evaluation', color: '#ae9dff', repos: ['model-evaluator', 'model-meridian'] },
  { name: 'Copilot & platform engineering', color: '#70bcff', repos: ['copilot-harness-regression', 'dotnet-stacked-pr-demo', 'nexus-nuget-quarantine-poc', 'hackathon2026', 'glow', 'flightrecorder', 'afd-waf', 'gh-copilot-cli-model-switcher', 'ghcp-monitor'] },
  { name: 'Personal & web', color: '#ff9068', repos: ['sujithq', 'sujithq.github.io', 'career', 'ms-learn', 'rally', 'upptime'] },
  { name: 'Other', color: '#91a8bc', repos: [] },
]
export const other = districts.length - 1
export function group(repo: string) {
  const index = districts.findIndex(d => d.repos.includes(repo.toLowerCase()))
  return index < 0 ? other : index
}
