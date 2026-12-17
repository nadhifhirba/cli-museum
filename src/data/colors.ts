export const sourceColors: Record<string, string> = {
  Claude: '#FF6B35',
  Gemini: '#4285F4',
  Kimi: '#00D9FF',
  Codex: '#B4233C',
  Antigravity: '#A855F7',
  OpenCode: '#F59E0B',
  User: '#22C55E',
  'Z.ai': '#3D4F5C',
  MiMo: '#5B6B2F',
  OpenRouter: '#10B981',
  Cursor: '#6366F1',
  GitHub: '#8B5CF6',
  'Factory AI': '#EC4899',
}

export const colorFor = (name: string, fallback = '#14130f') => {
  const key = Object.keys(sourceColors).find((k) => name === k || name.startsWith(`${k} `))
  return key ? sourceColors[key] : fallback
}

export const shortName = (name: string) => name.split(' (')[0].split(' $')[0]
