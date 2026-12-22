export function toolLabel(tool: string): string {
  return tool
    .replace(/\s*\((?:[^()]*\$[^()]*|[^()]*total[^()]*|free models|native)\)/gi, '')
    .replace(/\s*\$\d+(?:\.\d+)?/g, '')
    .trim()
}

export function sessionLabel(ref: string, fallbackDate?: string): string {
  const date = ref.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? fallbackDate
  return date ? `Session ${date}` : 'Session'
}
