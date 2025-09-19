const workspacePaths = new Map<string, string>()

export function registerWorkspacePath(workspaceId: string, absolutePath: string): void {
  workspacePaths.set(workspaceId, absolutePath)
}

export function getWorkspacePath(workspaceId: string): string | undefined {
  return workspacePaths.get(workspaceId)
}
