import { normalizeWorkspacePath } from './workspace'

export function toPosixPath(path: string): string {
  return path.replaceAll('\\', '/')
}

export function relativeToWorkspace(workspacePath: string, absolutePath: string): string {
  const normalizedWorkspace = normalizeWorkspacePath(workspacePath)
  const normalizedTarget = toPosixPath(absolutePath)

  if (!normalizedTarget.startsWith(normalizedWorkspace)) {
    return normalizedTarget
  }

  const sliceIndex = normalizedWorkspace.length

  if (normalizedTarget.length === sliceIndex) {
    return ''
  }

  const offset = normalizedTarget.charAt(sliceIndex) === '/' ? sliceIndex + 1 : sliceIndex
  return normalizedTarget.slice(offset)
}

export function parentPath(relativePath: string): string | null {
  if (!relativePath) {
    return null
  }

  const segments = relativePath.split('/').filter(Boolean)

  if (segments.length <= 1) {
    return null
  }

  segments.pop()
  return segments.join('/')
}

export function joinWorkspacePath(workspacePath: string, relativePath: string): string {
  const normalizedWorkspace = normalizeWorkspacePath(workspacePath)

  if (!relativePath) {
    return normalizedWorkspace
  }

  if (normalizedWorkspace === '') {
    return relativePath
  }

  return `${normalizedWorkspace}/${relativePath}`
}
