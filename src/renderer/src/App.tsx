import type { JSX } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { workspaceIdFromPath } from '@core/workspace'
import { type Node } from '@core/db'
import { importWorkspaceFromFs } from './integration/workspaceSync'
import { FileTree } from './FileTree'
import { FileDetails } from './FileDetails'
import { selectWorkspaceDirectory } from './platform/fsAdapter'
import { startSyncEngine } from './sync/syncEngine'

interface SyncSummary {
  requests: number
  docs: number
  skipped: number
}

const LAST_WORKSPACE_KEY = 'workspacePath'

function App(): JSX.Element {
  const [workspacePath, setWorkspacePath] = useState<string | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<SyncSummary | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const workspaceId = useMemo(() => {
    if (!workspacePath) {
      return null
    }

    return workspaceIdFromPath(workspacePath)
  }, [workspacePath])

  const syncWorkspace = useCallback(async (path: string): Promise<void> => {
    setIsSyncing(true)
    setError(null)

    try {
      const stats = await importWorkspaceFromFs(path)
      setWorkspacePath(path)
      setSummary(stats)
      window.localStorage.setItem(LAST_WORKSPACE_KEY, path)
    } catch (err) {
      console.error('Failed to import workspace', err)
      setError('Не удалось загрузить рабочую директорию')
    } finally {
      setIsSyncing(false)
    }
  }, [])

  useEffect(() => {
    const storedPath = window.localStorage.getItem(LAST_WORKSPACE_KEY)

    if (storedPath) {
      void syncWorkspace(storedPath)
    }
  }, [syncWorkspace])

  useEffect(() => {
    startSyncEngine()
  }, [])

  useEffect(() => {
    setSelectedNodeId(null)
  }, [workspaceId])

  const handleSelectNode = useCallback((node: Node) => {
    setSelectedNodeId(node.id)
  }, [])

  const handleSelectWorkspace = useCallback(async () => {
    const selected = await selectWorkspaceDirectory(workspacePath ?? undefined)

    if (selected) {
      await syncWorkspace(selected)
    }
  }, [syncWorkspace, workspacePath])

  const handleResync = useCallback(() => {
    if (workspacePath) {
      void syncWorkspace(workspacePath)
    }
  }, [syncWorkspace, workspacePath])

  return (
    <div style={{ padding: '1rem', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0 }}>MODUS (MVP)</h1>
          {workspacePath ? (
            <p style={{ margin: '0.25rem 0 0', color: '#555' }}>
              Рабочая директория: {workspacePath}
            </p>
          ) : (
            <p style={{ margin: '0.25rem 0 0', color: '#555' }}>Рабочая директория не выбрана</p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={handleSelectWorkspace} disabled={isSyncing}>
            {workspacePath ? 'Изменить директорию' : 'Выбрать директорию'}
          </button>
          <button onClick={handleResync} disabled={!workspacePath || isSyncing}>
            Пересканировать
          </button>
        </div>
      </header>

      {isSyncing && <p style={{ marginTop: '1rem' }}>Сканируем workspace...</p>}
      {error && <p style={{ marginTop: '1rem', color: '#b00020' }}>{error}</p>}

      {summary && !isSyncing && !error && (
        <p style={{ marginTop: '1rem', color: '#2e7d32' }}>
          Импортировано: {summary.requests} запросов, {summary.docs} документов. Пропущено:{' '}
          {summary.skipped}.
        </p>
      )}

      <section
        style={{
          marginTop: '1.5rem',
          display: 'flex',
          gap: '1.5rem',
          alignItems: 'flex-start'
        }}
      >
        <div style={{ flex: '0 0 320px', minWidth: '260px' }}>
          <FileTree
            workspaceId={workspaceId}
            isLoading={isSyncing}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
          />
        </div>
        <div style={{ flex: 1 }}>
          <FileDetails selectedNodeId={selectedNodeId} />
        </div>
      </section>
    </div>
  )
}

export default App
