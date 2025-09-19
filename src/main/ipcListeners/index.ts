import { dialog, ipcMain } from 'electron'
import { promises as fs } from 'fs'
import { join } from 'path'

export function registerIpcListeners(): void {
  // IPC test listener
  ipcMain.on('ping', () => {
    console.log('pong')
  })

  ipcMain.handle('select-working-directory', async (_event, defaultPath?: string) => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      defaultPath: defaultPath || undefined
    })

    if (canceled || filePaths.length === 0) {
      return null
    }

    return filePaths[0]
  })

  ipcMain.handle('list-directory', async (_event, directoryPath?: string) => {
    if (!directoryPath) {
      return []
    }

    try {
      const entries = await fs.readdir(directoryPath, { withFileTypes: true })

      return entries.map((entry) => ({
        name: entry.name,
        path: join(directoryPath, entry.name),
        isDirectory: entry.isDirectory()
      }))
    } catch (error) {
      console.error(`Failed to read directory ${directoryPath}`, error)
      return []
    }
  })

  ipcMain.handle('read-file-text', async (_event, filePath?: string) => {
    if (!filePath) {
      return ''
    }

    try {
      return await fs.readFile(filePath, 'utf-8')
    } catch (error) {
      console.error(`Failed to read file ${filePath}`, error)
      throw error
    }
  })

  ipcMain.handle('write-file-text', async (_event, filePath?: string, content?: string) => {
    if (!filePath || typeof content !== 'string') {
      return
    }

    try {
      await fs.writeFile(filePath, content, 'utf-8')
    } catch (error) {
      console.error(`Failed to write file ${filePath}`, error)
      throw error
    }
  })

  ipcMain.handle('ensure-directory', async (_event, directoryPath?: string) => {
    if (!directoryPath) {
      return
    }

    try {
      await fs.mkdir(directoryPath, { recursive: true })
    } catch (error) {
      console.error(`Failed to create directory ${directoryPath}`, error)
      throw error
    }
  })

  ipcMain.handle('remove-file', async (_event, filePath?: string) => {
    if (!filePath) {
      return
    }

    try {
      await fs.rm(filePath, { force: true })
    } catch (error) {
      console.error(`Failed to remove file ${filePath}`, error)
      throw error
    }
  })
}
