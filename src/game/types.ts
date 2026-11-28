export type Lang = 'zh' | 'en'

export type Direction = 'down' | 'left' | 'right' | 'up'

export type PortraitKind = 'hero' | 'girl'

export interface DialogueAction {
  id: string
  label: Record<Lang, string>
  kind: 'link' | 'copy' | 'close'
  url?: string
  copyValue?: string
  primary?: boolean
}

export interface InteractiveTarget {
  id: string
  kind: 'chest' | 'npc' | 'prop'
  /** Tile center X in 16px tile units (can be half-tile for 32x32 chests) */
  tileX: number
  /** Tile center Y in 16px tile units */
  tileY: number
  /** Collision / click box in logical 480x320 map pixels */
  hitbox: { x: number; y: number; w: number; h: number }
  /** Anchor position for floating '!' indicator in logical 480x320 map pixels */
  bubbleAnchor: { x: number; y: number }
  /** Preferred direction hero faces when arriving via click-to-interact */
  faceDirection?: Direction
  /** Walkable tile to route to when clicking directly on this target */
  approachTile: { tx: number; ty: number }
  speaker: Record<Lang, string>
  portrait?: PortraitKind
  text: Record<Lang, string>
  actions: DialogueAction[]
}

export interface TileCoord {
  tx: number
  ty: number
}

export interface TiledLayer {
  name: string
  type: 'tilelayer' | 'objectgroup'
  data?: number[]
  objects?: Array<{
    gid: number
    x: number
    y: number
    width: number
    height: number
  }>
}

export interface TiledMap {
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: TiledLayer[]
}
