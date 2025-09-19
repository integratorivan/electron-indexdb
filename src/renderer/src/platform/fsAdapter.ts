export interface PlatformDirectoryEntry {
  name: string
  path: string
  isDirectory: boolean
}

interface RendererApi {
  selectWorkingDirectory: (defaultPath?: string) => Promise<string | null>
  listDirectory: (directoryPath: string) => Promise<PlatformDirectoryEntry[]>
  readFileText: (filePath: string) => Promise<string>
  writeFileText: (filePath: string, content: string) => Promise<void>
  ensureDirectory: (directoryPath: string) => Promise<void>
  removeFile: (filePath: string) => Promise<void>
}

function getRendererApi(): RendererApi {
  return (window as unknown as { api: RendererApi }).api
}

export async function selectWorkspaceDirectory(defaultPath?: string): Promise<string | null> {
  return getRendererApi().selectWorkingDirectory(defaultPath)
}

export async function readDirectory(path: string): Promise<PlatformDirectoryEntry[]> {
  return getRendererApi().listDirectory(path)
}

export async function readFileText(path: string): Promise<string> {
  return getRendererApi().readFileText(path)
}

export async function writeFileText(path: string, content: string): Promise<void> {
  await getRendererApi().writeFileText(path, content)
}

export async function ensureDirectory(path: string): Promise<void> {
  await getRendererApi().ensureDirectory(path)
}

export async function removeFile(path: string): Promise<void> {
  await getRendererApi().removeFile(path)
}
