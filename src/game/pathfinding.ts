import type { TileCoord } from './types'

interface Node {
  tx: number
  ty: number
  g: number
  f: number
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
]

/**
 * 4-directional A* shortest path on the 30x20 walkability grid.
 * Returns waypoints excluding the starting tile.
 */
export function findPath(
  walkable: boolean[][],
  start: TileCoord,
  goal: TileCoord
): TileCoord[] {
  const h = walkable.length
  const w = walkable[0]?.length ?? 0
  if (
    start.tx < 0 ||
    start.tx >= w ||
    start.ty < 0 ||
    start.ty >= h ||
    goal.tx < 0 ||
    goal.tx >= w ||
    goal.ty < 0 ||
    goal.ty >= h
  ) {
    return []
  }

  if (!walkable[goal.ty][goal.tx]) {
    return []
  }

  if (start.tx === goal.tx && start.ty === goal.ty) {
    return []
  }

  const startKey = start.ty * w + start.tx
  const goalKey = goal.ty * w + goal.tx

  const open: Node[] = [
    {
      tx: start.tx,
      ty: start.ty,
      g: 0,
      f: Math.abs(goal.tx - start.tx) + Math.abs(goal.ty - start.ty),
    },
  ]
  const gScore = new Map<number, number>([[startKey, 0]])
  const cameFrom = new Map<number, number>()
  const closed = new Set<number>()

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f)
    const current = open.shift()!
    const curKey = current.ty * w + current.tx

    if (curKey === goalKey) {
      const path: TileCoord[] = []
      let stepKey: number | undefined = goalKey
      while (stepKey !== undefined && stepKey !== startKey) {
        path.push({ tx: stepKey % w, ty: Math.floor(stepKey / w) })
        stepKey = cameFrom.get(stepKey)
      }
      return path.reverse()
    }

    closed.add(curKey)

    for (const [dx, dy] of DIRS) {
      const nx = current.tx + dx
      const ny = current.ty + dy
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue
      if (!walkable[ny][nx]) continue

      const nKey = ny * w + nx
      if (closed.has(nKey)) continue

      const tentativeG = current.g + 1
      const prevG = gScore.get(nKey)
      if (prevG !== undefined && tentativeG >= prevG) continue

      cameFrom.set(nKey, curKey)
      gScore.set(nKey, tentativeG)
      const hCost = Math.abs(goal.tx - nx) + Math.abs(goal.ty - ny)

      const existing = open.find((n) => n.tx === nx && n.ty === ny)
      if (existing) {
        existing.g = tentativeG
        existing.f = tentativeG + hCost
      } else {
        open.push({ tx: nx, ty: ny, g: tentativeG, f: tentativeG + hCost })
      }
    }
  }

  return []
}
