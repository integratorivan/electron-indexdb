import { db, type Node } from '../db'

export async function listNodes(workspaceId: string): Promise<Node[]> {
  return db.nodes.where('workspaceId').equals(workspaceId).toArray()
}

export async function getNode(id: string): Promise<Node | undefined> {
  return db.nodes.get(id)
}

export async function bulkUpsertNodes(nodes: Node[]): Promise<void> {
  if (nodes.length === 0) {
    return
  }

  await db.nodes.bulkPut(nodes)
}

export async function upsertNode(node: Node): Promise<void> {
  await db.nodes.put(node)
}

export async function deleteNodesByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return
  }

  await db.nodes.bulkDelete(ids)
}

export async function deleteNodesByWorkspace(workspaceId: string): Promise<void> {
  await db.nodes.where('workspaceId').equals(workspaceId).delete()
}
