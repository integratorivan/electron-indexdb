import { db, type DocsRow } from '../db'

export async function listDocs(workspaceId: string): Promise<DocsRow[]> {
  return db.docs.where('workspaceId').equals(workspaceId).toArray()
}

export async function getDoc(id: string): Promise<DocsRow | undefined> {
  return db.docs.get(id)
}

export async function bulkUpsertDocs(rows: DocsRow[]): Promise<void> {
  if (rows.length === 0) {
    return
  }

  await db.docs.bulkPut(rows)
}

export async function deleteDocsByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return
  }

  await db.docs.bulkDelete(ids)
}

export async function deleteDocsByWorkspace(workspaceId: string): Promise<void> {
  await db.docs.where('workspaceId').equals(workspaceId).delete()
}
