import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface DirectoryEntry {
    name: string
    path: string
    isDirectory: boolean
  }

  interface Api {
    selectWorkingDirectory: (defaultPath?: string) => Promise<string | null>
    listDirectory: (directoryPath: string) => Promise<DirectoryEntry[]>
    readFileText: (filePath: string) => Promise<string>
    writeFileText: (filePath: string, content: string) => Promise<void>
    ensureDirectory: (directoryPath: string) => Promise<void>
    removeFile: (filePath: string) => Promise<void>
  }

  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
