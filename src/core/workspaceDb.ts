import { db } from './db'
import { DocsRepository, NodesRepository, OutboxRepository, RequestsRepository } from './repositories'

export async function clearWorkspace(workspaceId: string): Promise<void> {
  await db.transaction('rw', db.nodes, db.requests, db.docs, db.outbox, async () => {
    await Promise.all([
      NodesRepository.deleteNodesByWorkspace(workspaceId),
      RequestsRepository.deleteRequestsByWorkspace(workspaceId),
      DocsRepository.deleteDocsByWorkspace(workspaceId),
      OutboxRepository.clearOutbox(workspaceId)
    ])
  })
}
