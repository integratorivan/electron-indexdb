import { db, type OutboxItem } from '../db'

export async function listOutbox(workspaceId: string): Promise<OutboxItem[]> {
  return db.outbox.where('workspaceId').equals(workspaceId).sortBy('ts')
}

export async function enqueue(items: OutboxItem[]): Promise<void> {
  if (items.length === 0) {
    return
  }

  await db.outbox.bulkPut(items)
}

export async function removeFromOutbox(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return
  }

  await db.outbox.bulkDelete(ids)
}

export async function clearOutbox(workspaceId: string): Promise<void> {
  await db.outbox.where('workspaceId').equals(workspaceId).delete()
}
