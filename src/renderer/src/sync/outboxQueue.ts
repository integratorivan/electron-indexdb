import { OutboxRepository } from '@core/repositories'
import { type OutboxItem } from '@core/db'

function ensureId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return Math.random().toString(36).slice(2)
}

export type NewOutboxItem = Omit<OutboxItem, 'id' | 'ts'> & {
  id?: string
  ts?: number
}

export async function enqueueOutboxItems(items: NewOutboxItem[]): Promise<void> {
  if (items.length === 0) {
    return
  }

  const enriched: OutboxItem[] = items.map((item) => ({
    ...item,
    id: item.id ?? ensureId(),
    ts: item.ts ?? Date.now()
  }))

  await OutboxRepository.enqueue(enriched)
}

export async function enqueueOutboxItem(item: NewOutboxItem): Promise<void> {
  await enqueueOutboxItems([item])
}
