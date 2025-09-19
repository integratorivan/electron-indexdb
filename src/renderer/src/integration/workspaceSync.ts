import { db, type DocsRow, type Node, type RequestRow } from '@core/db'
import {
  DocsRepository,
  NodesRepository,
  OutboxRepository,
  RequestsRepository
} from '@core/repositories'
import { normalizeWorkspacePath, workspaceIdFromPath } from '@core/workspace'
import { parentPath, relativeToWorkspace } from '@core/path'
import { readDirectory, readFileText } from '../platform/fsAdapter'
import { registerWorkspacePath } from '../workspaceRegistry'

interface DirectoryEntryInfo {
  absolutePath: string
  relativePath: string
  name: string
}

interface FileEntryInfo extends DirectoryEntryInfo {}

function folderNodeId(workspaceId: string, relativePath: string): string {
  return `folder:${workspaceId}:${relativePath}`
}

function ensureFolderNodes(
  workspaceId: string,
  relativePath: string,
  accumulator: Map<string, Node>,
  nodes: Node[]
): void {
  if (!relativePath || accumulator.has(relativePath)) {
    return
  }

  const parentRelative = parentPath(relativePath)

  if (parentRelative) {
    ensureFolderNodes(workspaceId, parentRelative, accumulator, nodes)
  }

  const name = relativePath.split('/').pop() ?? relativePath
  const node: Node = {
    id: folderNodeId(workspaceId, relativePath),
    workspaceId,
    parentId: parentRelative ? folderNodeId(workspaceId, parentRelative) : null,
    path: relativePath,
    name,
    type: 'folder',
    updatedAt: Date.now(),
    version: 1
  }

  accumulator.set(relativePath, node)
  nodes.push(node)
}

function extractUrlParts(rawUrl: string): { host: string; path: string } {
  try {
    const parsed = new URL(rawUrl)
    return { host: parsed.host, path: parsed.pathname || '/' }
  } catch (_error) {
    return { host: '', path: rawUrl }
  }
}

async function scanWorkspace(
  workspacePath: string,
  directoryPath: string,
  directories: DirectoryEntryInfo[],
  files: FileEntryInfo[]
): Promise<void> {
  const entries = await readDirectory(directoryPath)

  for (const entry of entries) {
    const relativePath = relativeToWorkspace(workspacePath, entry.path)

    if (entry.isDirectory) {
      directories.push({
        absolutePath: entry.path,
        relativePath,
        name: entry.name
      })

      await scanWorkspace(workspacePath, entry.path, directories, files)
    } else {
      files.push({
        absolutePath: entry.path,
        relativePath,
        name: entry.name
      })
    }
  }
}

export interface ImportWorkspaceStats {
  requests: number
  docs: number
  skipped: number
}

export async function importWorkspaceFromFs(workspacePath: string): Promise<ImportWorkspaceStats> {
  const normalizedWorkspacePath = normalizeWorkspacePath(workspacePath)
  const workspaceId = workspaceIdFromPath(normalizedWorkspacePath)
  const directories: DirectoryEntryInfo[] = []
  const files: FileEntryInfo[] = []
  await scanWorkspace(normalizedWorkspacePath, normalizedWorkspacePath, directories, files)
  const folderAccumulator = new Map<string, Node>()
  const nodes: Node[] = []
  const requests: RequestRow[] = []
  const docs: DocsRow[] = []
  let skipped = 0

  for (const directory of directories) {
    ensureFolderNodes(workspaceId, directory.relativePath, folderAccumulator, nodes)
  }

  for (const entry of files) {
    if (!entry.name.endsWith('.json')) {
      skipped += 1
      continue
    }

    const parentRelative = parentPath(entry.relativePath)

    try {
      const raw = await readFileText(entry.absolutePath)
      const parsed = JSON.parse(raw)

      if (parsed.schema === 'modus.request' && parsed.version === 2) {
        const dto = parsed as RequestRow['dto']
        const parentId = parentRelative ? folderNodeId(workspaceId, parentRelative) : null

        if (parentRelative) {
          ensureFolderNodes(workspaceId, parentRelative, folderAccumulator, nodes)
        }

        const { host, path } = extractUrlParts(dto.url)

        const node: Node = {
          id: dto.id,
          workspaceId,
          parentId,
          path: entry.relativePath,
          name: entry.name,
          type: 'request',
          updatedAt: dto.updatedAt,
          version: dto.version
        }

        nodes.push(node)
        requests.push({
          id: dto.id,
          workspaceId,
          name: dto.name,
          method: dto.method,
          urlHost: host,
          urlPath: path,
          updatedAt: dto.updatedAt,
          dto
        })
        continue
      }

      if (parsed.schema === 'modus.doc' && parsed.version === 1) {
        const dto = parsed as DocsRow['dto']
        const parentId = parentRelative ? folderNodeId(workspaceId, parentRelative) : null

        if (parentRelative) {
          ensureFolderNodes(workspaceId, parentRelative, folderAccumulator, nodes)
        }

        const node: Node = {
          id: dto.id,
          workspaceId,
          parentId,
          path: entry.relativePath,
          name: entry.name,
          type: 'doc',
          updatedAt: dto.updatedAt,
          version: dto.version
        }

        nodes.push(node)
        docs.push({
          id: dto.id,
          workspaceId,
          name: dto.name,
          kind: dto.content.kind,
          tags: dto.tags,
          updatedAt: dto.updatedAt,
          dto
        })
        continue
      }

      skipped += 1
    } catch (error) {
      console.error('Failed to import file', entry.absolutePath, error)
      skipped += 1
    }
  }

  await db.transaction('rw', db.nodes, db.requests, db.docs, db.outbox, async () => {
    await NodesRepository.deleteNodesByWorkspace(workspaceId)
    await RequestsRepository.deleteRequestsByWorkspace(workspaceId)
    await DocsRepository.deleteDocsByWorkspace(workspaceId)
    await OutboxRepository.clearOutbox(workspaceId)

    if (nodes.length > 0) {
      await NodesRepository.bulkUpsertNodes(nodes)
    }

    if (requests.length > 0) {
      await RequestsRepository.bulkUpsertRequests(requests)
    }

    if (docs.length > 0) {
      await DocsRepository.bulkUpsertDocs(docs)
    }
  })

  registerWorkspacePath(workspaceId, normalizedWorkspacePath)

  return {
    requests: requests.length,
    docs: docs.length,
    skipped
  }
}
