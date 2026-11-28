import type { TileCoord, TiledMap } from './types'
import { INTERACTIVE_TARGETS } from '../config/profile'

export const TILE_SIZE = 16
export const MAP_COLS = 30
export const MAP_ROWS = 20
export const MAP_WIDTH = MAP_COLS * TILE_SIZE
export const MAP_HEIGHT = MAP_ROWS * TILE_SIZE

const BRIDGE_GID = 268
const BED_GIDS = new Set([231, 232, 263, 264, 295, 296])

export interface MapObstacle {
  x: number
  y: number
  w: number
  h: number
}

export interface TorchProp {
  id: string
  x: number
  y: number
}

export const TORCH_PROPS: TorchProp[] = [
  { id: 'torch-west', x: 178, y: 35 },
  { id: 'torch-east', x: 254, y: 35 },
]

export const SIGNPOST_POS = { x: 98, y: 38 }

export interface ParsedMapWorld {
  map: TiledMap
  walkable: boolean[][]
  obstacles: MapObstacle[]
  pondTiles: TileCoord[]
}

/**
 * Builds both tile-level walkability (for A* click-to-walk) and
 * pixel-level collision boxes (for smooth 60fps keyboard movement).
 */
export function buildMapWorld(map: TiledMap): ParsedMapWorld {
  const w = map.width
  const h = map.height

  const walkable: boolean[][] = Array.from({ length: h }, () =>
    Array.from({ length: w }, () => true)
  )

  const bridgeMask = new Set<number>()
  const waterMask = new Set<number>()
  const pondTiles: TileCoord[] = []
  const obstacles: MapObstacle[] = []

  // Layer 5 holds wooden bridge planks (gid 268) and rocks
  const bridgeLayer = map.layers[5]
  if (bridgeLayer?.data) {
    bridgeLayer.data.forEach((gid, idx) => {
      if (gid === BRIDGE_GID) {
        bridgeMask.add(idx)
      } else if (gid > 0) {
        const tx = idx % w
        const ty = Math.floor(idx / w)
        walkable[ty][tx] = false
        obstacles.push({ x: tx * TILE_SIZE + 2, y: ty * TILE_SIZE + 2, w: 12, h: 12 })
      }
    })
  }

  // Layer 3 holds pond water tiles; block everything not covered by the wooden bridge
  const waterLayer = map.layers[3]
  if (waterLayer?.data) {
    waterLayer.data.forEach((gid, idx) => {
      if (gid > 0) {
        const tx = idx % w
        const ty = Math.floor(idx / w)
        pondTiles.push({ tx, ty })
        if (!bridgeMask.has(idx)) {
          waterMask.add(idx)
          walkable[ty][tx] = false
          obstacles.push({ x: tx * TILE_SIZE, y: ty * TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE })
        }
      }
    })
  }

  // Layer 2 holds flower bed + bed tiles
  const boxesLayer = map.layers[2]
  if (boxesLayer?.data) {
    boxesLayer.data.forEach((gid, idx) => {
      if (BED_GIDS.has(gid)) {
        const tx = idx % w
        const ty = Math.floor(idx / w)
        walkable[ty][tx] = false
        obstacles.push({ x: tx * TILE_SIZE + 2, y: ty * TILE_SIZE + 2, w: 12, h: 12 })
      }
    })
  }

  // Layer 6 holds trees/bushes, Layer 7 holds object collisions, Layer 8 holds statue/girl
  const treeLayer = map.layers[6]
  if (treeLayer?.data) {
    treeLayer.data.forEach((gid, idx) => {
      if (gid > 0) {
        const tx = idx % w
        const ty = Math.floor(idx / w)
        walkable[ty][tx] = false
      }
    })
  }

  const objLayer = map.layers[7]
  if (objLayer?.objects) {
    for (const obj of objLayer.objects) {
      const rx = Math.round(obj.x)
      const ry = Math.round(obj.y) - obj.height
      const tx = Math.max(0, Math.min(w - 1, Math.round(rx / TILE_SIZE)))
      const ty = Math.max(0, Math.min(h - 1, Math.round(ry / TILE_SIZE)))
      // Keep bridge tiles strictly walkable even if adjacent collision objects touch them
      if (!bridgeMask.has(ty * w + tx)) {
        walkable[ty][tx] = false
        obstacles.push({ x: rx + 2, y: ry + 3, w: obj.width - 4, h: obj.height - 4 })
      }
    }
  }

  const topObjLayer = map.layers[8]
  if (topObjLayer?.data) {
    topObjLayer.data.forEach((gid, idx) => {
      if (gid > 0) {
        const tx = idx % w
        const ty = Math.floor(idx / w)
        walkable[ty][tx] = false
        obstacles.push({ x: tx * TILE_SIZE + 1, y: ty * TILE_SIZE + 2, w: 14, h: 12 })
      }
    })
  }

  // Solid interactive props (chests, signpost, well, torches)
  for (const target of INTERACTIVE_TARGETS) {
    if (target.kind === 'chest') {
      const baseTx = Math.floor(target.hitbox.x / TILE_SIZE)
      const baseTy = Math.floor(target.hitbox.y / TILE_SIZE)
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const tx = baseTx + dx
          const ty = baseTy + dy
          if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
            walkable[ty][tx] = false
          }
        }
      }
      obstacles.push({
        x: target.hitbox.x + 2,
        y: target.hitbox.y + 6,
        w: target.hitbox.w - 4,
        h: target.hitbox.h - 8,
      })
    } else if (target.id === 'prop-sign') {
      walkable[3][6] = false
      obstacles.push({ x: SIGNPOST_POS.x + 3, y: SIGNPOST_POS.y + 12, w: 18, h: 12 })
    }
  }

  // Torches sit cleanly at y=35..64 (pedestal on tile row 3)
  walkable[3][11] = false
  obstacles.push({ x: 181, y: 50, w: 14, h: 12 })
  walkable[3][16] = false
  obstacles.push({ x: 257, y: 50, w: 14, h: 12 })

  return { map, walkable, obstacles, pondTiles }
}

/**
 * Finds the closest walkable tile to (targetTx, targetTy) via BFS.
 */
export function findNearestWalkable(
  walkable: boolean[][],
  targetTx: number,
  targetTy: number
): TileCoord | null {
  const h = walkable.length
  const w = walkable[0]?.length ?? 0
  const clampX = Math.max(0, Math.min(w - 1, targetTx))
  const clampY = Math.max(0, Math.min(h - 1, targetTy))

  if (walkable[clampY][clampX]) {
    return { tx: clampX, ty: clampY }
  }

  const visited = new Set<number>([clampY * w + clampX])
  const queue: TileCoord[] = [{ tx: clampX, ty: clampY }]
  const dirs = [
    [0, 1],
    [-1, 0],
    [1, 0],
    [0, -1],
  ]

  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const [dx, dy] of dirs) {
      const nx = cur.tx + dx
      const ny = cur.ty + dy
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue
      const key = ny * w + nx
      if (visited.has(key)) continue
      visited.add(key)
      if (walkable[ny][nx]) {
        return { tx: nx, ty: ny }
      }
      queue.push({ tx: nx, ty: ny })
    }
  }

  return null
}
