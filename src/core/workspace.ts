export function normalizeWorkspacePath(path: string): string {
  let normalized = path.replaceAll('\\', '/')

  while (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1)
  }

  return normalized
}

export function workspaceIdFromPath(path: string): string {
  const normalized = normalizeWorkspacePath(path)
  return encodeURIComponent(normalized)
}
