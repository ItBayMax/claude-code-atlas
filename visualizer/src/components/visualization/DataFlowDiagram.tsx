import { useMemo } from 'react'
import type { DataFlow } from '../../data/types'

const NODE_W = 180
const NODE_H = 56
const H_GAP = 60
const V_GAP = 30

const stepColors: Record<string, string> = {
  input: '#3b82f6',
  process: '#22c55e',
  output: '#f59e0b',
  decision: '#ef4444',
  storage: '#8b5cf6',
}

const stepTypeNames: Record<string, string> = {
  input: '输入',
  process: '处理',
  output: '输出',
  decision: '决策',
  storage: '存储',
}

interface Props {
  flow: DataFlow
  onStepClick?: (stepId: string) => void
  selectedStepId?: string | null
}

export default function DataFlowDiagram({ flow, onStepClick, selectedStepId }: Props) {
  const layout = useMemo(() => {
    const stepMap = new Map(flow.steps.map(s => [s.id, s]))
    const inDegree = new Map<string, number>()
    flow.steps.forEach(s => inDegree.set(s.id, 0))
    flow.steps.forEach(s => {
      s.connections.forEach(cid => {
        inDegree.set(cid, (inDegree.get(cid) || 0) + 1)
      })
    })

    // Topological sort via BFS
    const levels: string[][] = []
    const visited = new Set<string>()
    let queue = flow.steps.filter(s => (inDegree.get(s.id) || 0) === 0).map(s => s.id)
    if (queue.length === 0 && flow.steps.length > 0) {
      queue = [flow.steps[0].id]
    }

    while (queue.length > 0) {
      levels.push([...queue])
      queue.forEach(id => visited.add(id))
      const next: string[] = []
      queue.forEach(id => {
        const step = stepMap.get(id)
        if (step) {
          step.connections.forEach(cid => {
            if (!visited.has(cid) && !next.includes(cid)) {
              next.push(cid)
            }
          })
        }
      })
      queue = next
    }

    // Place any unvisited nodes
    flow.steps.forEach(s => {
      if (!visited.has(s.id)) {
        levels.push([s.id])
        visited.add(s.id)
      }
    })

    // Compute positions
    const positions = new Map<string, { x: number; y: number; level: number }>()
    let maxCols = 0
    levels.forEach(lvl => { if (lvl.length > maxCols) maxCols = lvl.length })

    levels.forEach((lvl, li) => {
      const startX = 40
      lvl.forEach((id, ci) => {
        positions.set(id, {
          x: startX + ci * (NODE_W + H_GAP),
          y: 40 + li * (NODE_H + V_GAP),
          level: li,
        })
      })
    })

    const maxLevel = levels.length - 1
    const svgW = Math.max(maxCols * (NODE_W + H_GAP) + 80, 400)
    const svgH = 40 + (maxLevel + 1) * (NODE_H + V_GAP) + 40

    return { positions, svgW, svgH, stepMap }
  }, [flow])

  const { positions, svgW, svgH, stepMap } = layout

  // Build edges
  const edges: { from: string; to: string }[] = []
  flow.steps.forEach(s => {
    s.connections.forEach(cid => {
      edges.push({ from: s.id, to: cid })
    })
  })

  return (
    <div className="w-full overflow-x-auto">
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="block"
      >
        <defs>
          <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#1e3a5f" />
          </marker>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Edges */}
        {edges.map((e, i) => {
          const from = positions.get(e.from)
          const to = positions.get(e.to)
          if (!from || !to) return null
          const x1 = from.x + NODE_W / 2
          const y1 = from.y + NODE_H
          const x2 = to.x + NODE_W / 2
          const y2 = to.y
          return (
            <g key={`edge-${i}`}>
              <line
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="#1e3a5f"
                strokeWidth={1.5}
                strokeDasharray="4 2"
                markerEnd="url(#arrowhead)"
              >
                <animate attributeName="stroke-dashoffset" from="0" to="-12" dur="1.5s" repeatCount="indefinite" />
              </line>
            </g>
          )
        })}

        {/* Nodes */}
        {flow.steps.map(step => {
          const pos = positions.get(step.id)
          if (!pos) return null
          const color = stepColors[step.type] || '#666'
          const isSelected = selectedStepId === step.id
          return (
            <g
              key={step.id}
              className="cursor-pointer"
              onClick={() => onStepClick?.(step.id)}
              filter={isSelected ? 'url(#glow)' : undefined}
            >
              <rect
                x={pos.x}
                y={pos.y}
                width={NODE_W}
                height={NODE_H}
                rx={8}
                fill={isSelected ? color + '30' : '#0d1117'}
                stroke={isSelected ? color : color + '60'}
                strokeWidth={isSelected ? 2 : 1}
              />
              {/* Left accent bar */}
              <rect
                x={pos.x}
                y={pos.y + 8}
                width={3}
                height={NODE_H - 16}
                rx={1.5}
                fill={color}
              />
              {/* Step label */}
              <text
                x={pos.x + 12}
                y={pos.y + 22}
                fill="#e5e7eb"
                fontSize={11}
                fontWeight={600}
              >
                {step.label.length > 14 ? step.label.slice(0, 14) + '...' : step.label}
              </text>
              {/* Type badge */}
              <text
                x={pos.x + 12}
                y={pos.y + 40}
                fill={color}
                fontSize={9}
              >
                {stepTypeNames[step.type]}
              </text>
            </g>
          )
        })}
      </svg>

      {/* Selected step detail */}
      {selectedStepId && (() => {
        const step = stepMap.get(selectedStepId)
        if (!step) return null
        const color = stepColors[step.type] || '#666'
        return (
          <div className="mt-4 p-4 rounded-xl border" style={{ backgroundColor: color + '10', borderColor: color + '30' }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-medium text-white">{step.label}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ backgroundColor: color + '20', color }}>
                {stepTypeNames[step.type]}
              </span>
            </div>
            <p className="text-xs text-gray-400">{step.description}</p>
          </div>
        )
      })()}
    </div>
  )
}
