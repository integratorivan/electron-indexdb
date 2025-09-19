import type { JSX } from 'react'
import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Node } from '@core/db'

interface TreeNode {
  node: Node
  children: TreeNode[]
}

interface FileTreeProps {
  workspaceId: string | null
  isLoading: boolean
  selectedNodeId: string | null
  onSelectNode: (node: Node) => void
}

function compareNodes(a: Node, b: Node): number {
  if (a.type === b.type) {
    return a.name.localeCompare(b.name)
  }

  if (a.type === 'folder') {
    return -1
  }

  if (b.type === 'folder') {
    return 1
  }

  return a.name.localeCompare(b.name)
}

function buildTree(nodes: Node[]): TreeNode[] {
  const sortedNodes = [...nodes].sort(compareNodes)
  const map = new Map<string, TreeNode>()

  for (const node of sortedNodes) {
    map.set(node.id, { node, children: [] })
  }

  const roots: TreeNode[] = []

  for (const node of sortedNodes) {
    const treeNode = map.get(node.id)!

    if (node.parentId && map.has(node.parentId)) {
      const parent = map.get(node.parentId)!
      parent.children.push(treeNode)
    } else {
      roots.push(treeNode)
    }
  }

  const sortChildren = (items: TreeNode[]): void => {
    items.sort((a, b) => compareNodes(a.node, b.node))
    items.forEach((item) => sortChildren(item.children))
  }

  sortChildren(roots)

  return roots
}

interface TreeItemProps {
  treeNode: TreeNode
  depth: number
  onSelect: (node: Node) => void
  selectedNodeId: string | null
}

function TreeItem({ treeNode, depth, onSelect, selectedNodeId }: TreeItemProps): JSX.Element {
  const { node, children } = treeNode

  const label = useMemo(() => {
    if (node.type === 'folder') {
      return `📁 ${node.name}`
    }

    if (node.type === 'request') {
      return `➡️ ${node.name}`
    }

    return `📄 ${node.name}`
  }, [node.name, node.type])

  const isSelected = selectedNodeId === node.id

  const handleClick = (): void => {
    onSelect(node)
  }

  return (
    <li style={{ marginLeft: depth === 0 ? 0 : '1rem' }}>
      <button
        type="button"
        onClick={handleClick}
        style={{
          border: 'none',
          background: isSelected ? '#e3f2fd' : 'transparent',
          padding: '0.25rem 0.5rem',
          width: '100%',
          textAlign: 'left',
          cursor: 'pointer',
          borderRadius: '4px',
          fontWeight: isSelected ? 600 : 400,
          color: '#1a1a1a'
        }}
      >
        {label}
      </button>
      {children.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0.25rem 0 0 0', padding: 0 }}>
          {children.map((child) => (
            <TreeItem
              key={child.node.id}
              treeNode={child}
              depth={depth + 1}
              onSelect={onSelect}
              selectedNodeId={selectedNodeId}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export const FileTree = ({ workspaceId, isLoading, selectedNodeId, onSelectNode }: FileTreeProps): JSX.Element => {
  const nodes = useLiveQuery(async () => {
    if (!workspaceId) {
      return [] as Node[]
    }

    return db.nodes.where('workspaceId').equals(workspaceId).toArray()
  }, [workspaceId])

  if (!workspaceId) {
    return <p>Выберите workspace, чтобы увидеть содержимое.</p>
  }

  if (isLoading && (!nodes || nodes.length === 0)) {
    return <p>Загрузка данных...</p>
  }

  if (!nodes || nodes.length === 0) {
    return <p>В IndexedDB пока нет данных. Выполните сканирование.</p>
  }

  const tree = buildTree(nodes)

  return (
    <div>
      <h2>Дерево файлов</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {tree.map((treeNode) => (
          <TreeItem
            key={treeNode.node.id}
            treeNode={treeNode}
            depth={0}
            onSelect={onSelectNode}
            selectedNodeId={selectedNodeId}
          />
        ))}
      </ul>
    </div>
  )
}
