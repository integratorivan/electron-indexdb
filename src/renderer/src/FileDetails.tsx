import type { JSX } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type DocsRow, type Node, type RequestRow } from '@core/db'
import { enqueueOutboxItem } from './sync/outboxQueue'

interface FileDetailsProps {
  selectedNodeId: string | null
}

type RequestDetail = { kind: 'request'; node: Node; data: RequestRow }
type DocDetail = { kind: 'doc'; node: Node; data: DocsRow }
type FolderDetail = { kind: 'folder'; node: Node }
type MissingDetail = { kind: 'missing' }

type DetailState = RequestDetail | DocDetail | FolderDetail | MissingDetail | null

export function FileDetails({ selectedNodeId }: FileDetailsProps): JSX.Element {
  const [requestUrl, setRequestUrl] = useState('')
  const [docContent, setDocContent] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const details = useLiveQuery<DetailState>(async () => {
    if (!selectedNodeId) {
      return null
    }

    const node = await db.nodes.get(selectedNodeId)

    if (!node) {
      return { kind: 'missing' }
    }

    if (node.type === 'request') {
      const request = await db.requests.get(node.id)
      if (!request) {
        return { kind: 'missing' }
      }

      return { kind: 'request', node, data: request }
    }

    if (node.type === 'doc') {
      const doc = await db.docs.get(node.id)
      if (!doc) {
        return { kind: 'missing' }
      }

      return { kind: 'doc', node, data: doc }
    }

    return { kind: 'folder', node }
  }, [selectedNodeId])

  useEffect(() => {
    setFeedback(null)

    if (details?.kind === 'request') {
      setRequestUrl(details.data.dto.url)
      setDocContent('')
      return
    }

    if (details?.kind === 'doc') {
      setDocContent(details.data.dto.content.text)
      setRequestUrl('')
      return
    }

    setRequestUrl('')
    setDocContent('')
  }, [details])

  const disabled = useMemo(() => isSaving, [isSaving])

  const handleSaveRequest = async (): Promise<void> => {
    if (details?.kind !== 'request') {
      return
    }

    setIsSaving(true)
    setFeedback(null)

    try {
      const now = Date.now()
      const { node, data } = details
      const updatedDto: RequestRow['dto'] = {
        ...data.dto,
        url: requestUrl,
        updatedAt: now
      }

      const { host: urlHost, path: urlPath } = extractUrlParts(requestUrl)

      const updatedRow: RequestRow = {
        ...data,
        urlHost,
        urlPath,
        updatedAt: now,
        dto: updatedDto
      }

      await db.transaction('rw', db.requests, db.nodes, db.outbox, async () => {
        await db.requests.put(updatedRow)
        await db.nodes.update(node.id, { updatedAt: now })
        await enqueueOutboxItem({
          workspaceId: node.workspaceId,
          kind: 'request',
          op: 'upsert',
          payload: {
            path: node.path,
            dto: updatedDto
          }
        })
      })

      setFeedback('Изменения сохранены')
    } catch (error) {
      console.error('Failed to save request', error)
      setFeedback('Не удалось сохранить изменения')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveDoc = async (): Promise<void> => {
    if (details?.kind !== 'doc') {
      return
    }

    setIsSaving(true)
    setFeedback(null)

    try {
      const now = Date.now()
      const { node, data } = details
      const updatedDto: DocsRow['dto'] = {
        ...data.dto,
        content: {
          ...data.dto.content,
          text: docContent
        },
        updatedAt: now
      }

      const updatedRow: DocsRow = {
        ...data,
        updatedAt: now,
        dto: updatedDto
      }

      await db.transaction('rw', db.docs, db.nodes, db.outbox, async () => {
        await db.docs.put(updatedRow)
        await db.nodes.update(node.id, { updatedAt: now })
        await enqueueOutboxItem({
          workspaceId: node.workspaceId,
          kind: 'doc',
          op: 'upsert',
          payload: {
            path: node.path,
            dto: updatedDto
          }
        })
      })

      setFeedback('Изменения сохранены')
    } catch (error) {
      console.error('Failed to save doc', error)
      setFeedback('Не удалось сохранить изменения')
    } finally {
      setIsSaving(false)
    }
  }

  if (!selectedNodeId) {
    return <p>Выберите файл, чтобы увидеть подробности.</p>
  }

  if (!details) {
    return <p>Загружаем данные...</p>
  }

  if (details.kind === 'missing') {
    return <p>Не удалось найти информацию о выбранном элементе.</p>
  }

  if (details.kind === 'folder') {
    return <p>Для папок предпросмотр не доступен.</p>
  }

  if (details.kind === 'request') {
    const { data } = details
    const { dto } = data

    return (
      <div>
        <h2 style={{ marginTop: 0 }}>{dto.name}</h2>
        <p style={{ margin: '0.5rem 0' }}>
          <strong>Метод:</strong> {dto.method}
        </p>
        <label style={{ display: 'block', margin: '0.5rem 0' }}>
          <strong>URL:</strong>
          <input
            type="text"
            value={requestUrl}
            onChange={(event) => setRequestUrl(event.target.value)}
            style={{ width: '100%', marginTop: '0.25rem', padding: '0.5rem' }}
            disabled={disabled}
          />
        </label>
        {dto.description && (
          <p style={{ margin: '0.5rem 0' }}>
            <strong>Описание:</strong> {dto.description}
          </p>
        )}
        {dto.tags && dto.tags.length > 0 && (
          <p style={{ margin: '0.5rem 0' }}>
            <strong>Теги:</strong> {dto.tags.join(', ')}
          </p>
        )}
        <button onClick={() => void handleSaveRequest()} disabled={disabled}>
          Сохранить URL
        </button>
        {feedback && <p style={{ marginTop: '0.5rem' }}>{feedback}</p>}
      </div>
    )
  }

  const { data } = details
  const { dto } = data

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>{dto.name}</h2>
      {dto.description && (
        <p style={{ margin: '0.5rem 0' }}>
          <strong>Описание:</strong> {dto.description}
        </p>
      )}
      <div
        style={{
          marginTop: '1rem',
          border: '1px solid #ddd',
          borderRadius: '4px',
          padding: '0.75rem',
          background: '#fafafa'
        }}
      >
        <textarea
          value={docContent}
          onChange={(event) => setDocContent(event.target.value)}
          style={{
            margin: 0,
            border: 'none',
            resize: 'vertical',
            width: '100%',
            minHeight: '200px',
            background: 'transparent',
            fontFamily: 'inherit'
          }}
          disabled={disabled}
        />
      </div>
      <button style={{ marginTop: '0.75rem' }} onClick={() => void handleSaveDoc()} disabled={disabled}>
        Сохранить документ
      </button>
      {feedback && <p style={{ marginTop: '0.5rem' }}>{feedback}</p>}
    </div>
  )
}

function extractUrlParts(rawUrl: string): { host: string; path: string } {
  try {
    const parsed = new URL(rawUrl)
    return { host: parsed.host, path: parsed.pathname || '/' }
  } catch (_error) {
    return { host: '', path: rawUrl }
  }
}
