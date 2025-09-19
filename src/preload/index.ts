import { contextBridge } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  selectWorkingDirectory(defaultPath?: string): Promise<string | null> {
    return electronAPI.ipcRenderer.invoke('select-working-directory', defaultPath)
  },
  listDirectory(
    directoryPath: string
  ): Promise<Array<{ name: string; path: string; isDirectory: boolean }>> {
    return electronAPI.ipcRenderer.invoke('list-directory', directoryPath)
  },
  readFileText(filePath: string): Promise<string> {
    return electronAPI.ipcRenderer.invoke('read-file-text', filePath)
  },
  writeFileText(filePath: string, content: string): Promise<void> {
    return electronAPI.ipcRenderer.invoke('write-file-text', filePath, content)
  },
  ensureDirectory(directoryPath: string): Promise<void> {
    return electronAPI.ipcRenderer.invoke('ensure-directory', directoryPath)
  },
  removeFile(filePath: string): Promise<void> {
    return electronAPI.ipcRenderer.invoke('remove-file', filePath)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
