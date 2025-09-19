import Dexie, { type EntityTable } from 'dexie'

import { DocsFileV1, RequestFileV2 } from './types'

/* === Сущности БД === */

// Узел файлового дерева (нужен для иерархии файлов/папок)
export interface Node {
  id: string // = идентификатор файла/папки
  workspaceId: string
  parentId: string | null
  path: string // "folder/sub/file.request.json"
  name: string // "file.request.json"
  type: 'folder' | 'request' | 'doc'
  updatedAt: number
  version: number
}

// Проекция запроса для быстрых списков/поиска + полный DTO
export interface RequestRow {
  id: string // = Node.id
  workspaceId: string
  name: string
  method: RequestFileV2['method']
  urlHost: string // например, api.example.com
  urlPath: string // например, /v1/users/:id
  updatedAt: number
  dto: RequestFileV2 // сам файл запроса
}

// Документ (docs) — краткая проекция + полный DTO
export interface DocsRow {
  id: string // = Node.id
  workspaceId: string
  name: string
  kind: DocsFileV1['content']['kind'] // 'markdown' | 'plaintext'
  tags?: string[]
  updatedAt: number
  dto: DocsFileV1 // сам файл документа
}

// Очередь операций для синхронизации
export interface OutboxItem {
  id: string
  workspaceId: string
  ts: number
  kind: 'request' | 'doc' | 'node'
  op: 'upsert' | 'delete' | 'move' | 'rename'
  payload: unknown
}

/* === Инициализация Dexie === */

export const db = new Dexie('modus') as Dexie & {
  nodes: EntityTable<Node, 'id'>
  requests: EntityTable<RequestRow, 'id'>
  docs: EntityTable<DocsRow, 'id'>
  outbox: EntityTable<OutboxItem, 'id'>
}

db.version(1).stores({
  // дерево
  nodes: 'id, workspaceId, [workspaceId+parentId], [workspaceId+path], type, updatedAt',

  // запросы (проекции для быстрого UI)
  requests: 'id, workspaceId, method, name, urlHost, urlPath, updatedAt',

  // документы (docs)
  docs: 'id, workspaceId, name, kind, updatedAt, *tags',

  // очередь
  outbox: 'id, workspaceId, ts'
})
