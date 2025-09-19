import { db, type DocsRow, type OutboxItem, type RequestRow } from '@core/db'
import { OutboxRepository } from '@core/repositories'
import { joinWorkspacePath, parentPath } from '@core/path'
import { ensureDirectory, readFileText, removeFile, writeFileText } from '../platform/fsAdapter'
import { getWorkspacePath } from '../workspaceRegistry'

interface RequestUpsertPayload {
  path: string
  dto: RequestRow['dto']
}

interface RequestDeletePayload {
  path: string
}

interface DocUpsertPayload {
  path: string
  dto: DocsRow['dto']
}

interface DocDeletePayload {
  path: string
}

let isRunning = false
let intervalId: number | null = null

async function ensureParentDirectory(workspacePath: string, relativePath: string): Promise<void> {
  const parentRelative = parentPath(relativePath)

  if (!parentRelative) {
    await ensureDirectory(workspacePath)
    return
  }

  const target = joinWorkspacePath(workspacePath, parentRelative)
  await ensureDirectory(target)
}

async function processRequestItem(item: OutboxItem, workspacePath: string): Promise<boolean> {
  if (item.op === 'upsert') {
    const payload = item.payload as RequestUpsertPayload
    const absolutePath = joinWorkspacePath(workspacePath, payload.path)
    await ensureParentDirectory(workspacePath, payload.path)
    await writeFileText(absolutePath, `${JSON.stringify(payload.dto, null, 2)}\n`)
    return true
  }

  if (item.op === 'delete') {
    const payload = item.payload as RequestDeletePayload
    const absolutePath = joinWorkspacePath(workspacePath, payload.path)
    await removeFile(absolutePath)
    return true
  }

  console.warn('Unsupported request outbox op', item)
  return true
}

async function processDocItem(item: OutboxItem, workspacePath: string): Promise<boolean> {
  if (item.op === 'upsert') {
    const payload = item.payload as DocUpsertPayload
    const absolutePath = joinWorkspacePath(workspacePath, payload.path)
    await ensureParentDirectory(workspacePath, payload.path)
    await writeFileText(absolutePath, `${JSON.stringify(payload.dto, null, 2)}\n`)
    return true
  }

  if (item.op === 'delete') {
    const payload = item.payload as DocDeletePayload
    const absolutePath = joinWorkspacePath(workspacePath, payload.path)
    await removeFile(absolutePath)
    return true
  }

  console.warn('Unsupported doc outbox op', item)
  return true
}

async function processNodeItem(item: OutboxItem, workspacePath: string): Promise<boolean> {
  if (item.op === 'rename') {
    const payload = item.payload as { from: string; to: string }
    const fromPath = joinWorkspacePath(workspacePath, payload.from)
    const toPath = joinWorkspacePath(workspacePath, payload.to)

    await ensureParentDirectory(workspacePath, payload.to)
    const content = await readFileText(fromPath)
    await writeFileText(toPath, content)
    await removeFile(fromPath)
    return true
  }

  if (item.op === 'move') {
    const payload = item.payload as { from: string; to: string }
    const fromPath = joinWorkspacePath(workspacePath, payload.from)
    const toPath = joinWorkspacePath(workspacePath, payload.to)

    await ensureParentDirectory(workspacePath, payload.to)
    const content = await readFileText(fromPath)
    await writeFileText(toPath, content)
    await removeFile(fromPath)
    return true
  }

  if (item.op === 'delete') {
    const payload = item.payload as { path: string }
    const targetPath = joinWorkspacePath(workspacePath, payload.path)
    await removeFile(targetPath)
    return true
  }

  console.warn('Unsupported node outbox op', item)
  return true
}

async function processOutboxItem(item: OutboxItem): Promise<boolean> {
  const workspacePath = getWorkspacePath(item.workspaceId)

  if (!workspacePath) {
    console.warn('Workspace path is unknown, postpone sync', item.workspaceId)
    return false
  }

  switch (item.kind) {
    case 'request':
      return processRequestItem(item, workspacePath)
    case 'doc':
      return processDocItem(item, workspacePath)
    case 'node':
      return processNodeItem(item, workspacePath)
    default:
      console.warn('Unsupported outbox item kind', item)
      return true
  }
}

async function processBatch(): Promise<void> {
  const items = await db.outbox.orderBy('ts').limit(10).toArray()

  for (const item of items) {
    try {
      const handled = await processOutboxItem(item)

      if (handled) {
        await OutboxRepository.removeFromOutbox([item.id])
      }
    } catch (error) {
      console.error('Failed to process outbox item', item, error)
      break
    }
  }
}

export function startSyncEngine(): void {
  if (intervalId !== null) {
    return
  }

  intervalId = window.setInterval(() => {
    if (isRunning) {
      return
    }

    isRunning = true
    void processBatch().finally(() => {
      isRunning = false
    })
  }, 2000)
}

export function stopSyncEngine(): void {
  if (intervalId !== null) {
    window.clearInterval(intervalId)
    intervalId = null
  }
}
