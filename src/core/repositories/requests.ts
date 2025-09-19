import { db, type RequestRow } from '../db'

export async function listRequests(workspaceId: string): Promise<RequestRow[]> {
  return db.requests.where('workspaceId').equals(workspaceId).toArray()
}

export async function getRequest(id: string): Promise<RequestRow | undefined> {
  return db.requests.get(id)
}

export async function bulkUpsertRequests(rows: RequestRow[]): Promise<void> {
  if (rows.length === 0) {
    return
  }

  await db.requests.bulkPut(rows)
}

export async function deleteRequestsByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return
  }

  await db.requests.bulkDelete(ids)
}

export async function deleteRequestsByWorkspace(workspaceId: string): Promise<void> {
  await db.requests.where('workspaceId').equals(workspaceId).delete()
}
