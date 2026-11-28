import { INTERACTIVE_TARGETS } from '../config/profile'
import { RetroAudio } from './audio'
import {
  MAP_COLS,
  MAP_HEIGHT,
  MAP_ROWS,
  MAP_WIDTH,
  SIGNPOST_POS,
  TILE_SIZE,
  TORCH_PROPS,
  buildMapWorld,
  findNearestWalkable,
  type ParsedMapWorld,
} from './mapData'
import { findPath } from './pathfinding'
import type { Direction, InteractiveTarget, TileCoord, TiledMap } from './types'

interface Sparkle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
}

interface TapRipple {
  x: number
  y: number
  age: number
}

const HERO_ROW_Y: Record<Direction, number> = {
  down: 16 * 16,
  left: 18 * 16,
  right: 20 * 16,
  up: 22 * 16,
}

const TORCH_FRAMES = [422, 454, 486]
const CHEST_FRAMES = [8 * 16, 10 * 16, 12 * 16, 14 * 16]

export interface EngineCallbacks {
  onInteract: (target: InteractiveTarget, newlyOpenedChest: boolean) => void
  onChestCountChange: (opened: number, total: number) => void
}

export class GameEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private buffer: HTMLCanvasElement
  private bctx: CanvasRenderingContext2D
  private staticMapCanvas: HTMLCanvasElement

  private sheet: HTMLImageElement
  private world: ParsedMapWorld
  private audio: RetroAudio
  private callbacks: EngineCallbacks

  // Hero position represents center of sprite (32x32), matching original character.ts
  private heroX = 4 * TILE_SIZE
  private heroY = 4 * TILE_SIZE
  private heroDir: Direction = 'down'
  private heroWalkTimer = 0
  private heroMoving = false
  private readonly speed = 82 // logical px/sec

  private keysDown = new Set<string>()
  private pathQueue: TileCoord[] = []
  private pendingTarget: InteractiveTarget | null = null
  private tapRipple: TapRipple | null = null

  private openedChests = new Set<string>()
  private chestFrameProgress = new Map<string, number>() // 0..3 float
  private sparkles: Sparkle[] = []
  private dialogueOpen = false
  private nearbyTarget: InteractiveTarget | null = null

  // Responsive viewport state
  private isMobile = false
  private camX = 0
  private camY = 0
  private viewLogicalW = MAP_WIDTH
  private viewLogicalH = MAP_HEIGHT

  private rafId = 0
  private lastTime = 0
  private elapsed = 0

  constructor(
    canvas: HTMLCanvasElement,
    sheet: HTMLImageElement,
    mapJson: TiledMap,
    audio: RetroAudio,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not acquire 2D canvas context')
    this.ctx = ctx

    this.buffer = document.createElement('canvas')
    this.buffer.width = MAP_WIDTH
    this.buffer.height = MAP_HEIGHT
    const bctx = this.buffer.getContext('2d')
    if (!bctx) throw new Error('Could not acquire offscreen context')
    this.bctx = bctx

    this.staticMapCanvas = document.createElement('canvas')
    this.staticMapCanvas.width = MAP_WIDTH
    this.staticMapCanvas.height = MAP_HEIGHT

    this.sheet = sheet
    this.audio = audio
    this.callbacks = callbacks
    this.world = buildMapWorld(mapJson)

    for (const t of INTERACTIVE_TARGETS) {
      if (t.kind === 'chest') {
        this.chestFrameProgress.set(t.id, 0)
      }
    }

    this.preRenderStaticMap()
    this.handleResize()
    this.bindEvents()
  }

  private preRenderStaticMap(): void {
    const sctx = this.staticMapCanvas.getContext('2d')!
    sctx.imageSmoothingEnabled = false
    const { map } = this.world
    const w = map.width
    const h = map.height

    for (const layer of map.layers) {
      if (layer.type === 'objectgroup' && layer.objects) {
        for (const obj of layer.objects) {
          const gid = obj.gid - 1
          const sx = (gid % 32) * TILE_SIZE
          const sy = Math.floor(gid / 32) * TILE_SIZE
          const dx = Math.round(obj.x)
          const dy = Math.round(obj.y) - obj.height
          sctx.drawImage(
            this.sheet,
            sx,
            sy,
            TILE_SIZE,
            TILE_SIZE,
            dx,
            dy,
            obj.width,
            obj.height
          )
        }
      } else if (layer.type === 'tilelayer' && layer.data) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const raw = layer.data[y * w + x]
            if (!raw) continue
            const gid = raw - 1
            const sx = (gid % 32) * TILE_SIZE
            const sy = Math.floor(gid / 32) * TILE_SIZE
            sctx.drawImage(
              this.sheet,
              sx,
              sy,
              TILE_SIZE,
              TILE_SIZE,
              x * TILE_SIZE,
              y * TILE_SIZE,
              TILE_SIZE,
              TILE_SIZE
            )
          }
        }
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('resize', this.handleResize)
    window.addEventListener('blur', this.onBlur)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.handleResize)
    window.removeEventListener('blur', this.onBlur)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
  }

  setDialogueOpen(open: boolean): void {
    this.dialogueOpen = open
    if (open) {
      this.keysDown.clear()
    }
  }

  getSheet(): HTMLImageElement {
    return this.sheet
  }

  openTargetDirectly(targetId: string): void {
    const target = INTERACTIVE_TARGETS.find((t) => t.id === targetId)
    if (!target) return
    this.pathQueue = []
    this.pendingTarget = null
    this.heroX = target.approachTile.tx * TILE_SIZE + TILE_SIZE / 2
    this.heroY = target.approachTile.ty * TILE_SIZE + TILE_SIZE / 2
    if (target.faceDirection) {
      this.heroDir = target.faceDirection
    }
    this.triggerInteraction(target)
  }

  private onBlur = (): void => {
    this.keysDown.clear()
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault()
    }

    if (this.dialogueOpen) {
      return
    }

    if (code === 'Space' || code === 'Enter') {
      e.preventDefault()
      if (e.repeat) return
      if (this.nearbyTarget) {
        this.triggerInteraction(this.nearbyTarget)
      }
      return
    }

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD'
    ) {
      // Manual keyboard input cancels automated pathfinding
      this.pathQueue = []
      this.pendingTarget = null
      this.keysDown.add(code)
    }
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code)
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.dialogueOpen) return

    const rect = this.canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const normX = (e.clientX - rect.left) / rect.width
    const normY = (e.clientY - rect.top) / rect.height
    const mapX = this.camX + normX * this.viewLogicalW
    const mapY = this.camY + normY * this.viewLogicalH

    // Check if user clicked directly on an interactive target
    const clickedTarget = INTERACTIVE_TARGETS.find((t) => {
      const pad = 6
      return (
        mapX >= t.hitbox.x - pad &&
        mapX <= t.hitbox.x + t.hitbox.w + pad &&
        mapY >= t.hitbox.y - pad &&
        mapY <= t.hitbox.y + t.hitbox.h + pad
      )
    })

    const startTx = Math.max(
      0,
      Math.min(MAP_COLS - 1, Math.floor(this.heroX / TILE_SIZE))
    )
    const startTy = Math.max(
      0,
      Math.min(MAP_ROWS - 1, Math.floor((this.heroY + 4) / TILE_SIZE))
    )

    if (clickedTarget) {
      if (this.isNearTarget(clickedTarget)) {
        if (clickedTarget.faceDirection) {
          this.heroDir = clickedTarget.faceDirection
        }
        this.triggerInteraction(clickedTarget)
        return
      }
      const goal = findNearestWalkable(
        this.world.walkable,
        clickedTarget.approachTile.tx,
        clickedTarget.approachTile.ty
      )
      if (goal) {
        const path = findPath(this.world.walkable, { tx: startTx, ty: startTy }, goal)
        this.pathQueue = path
        this.pendingTarget = clickedTarget
        this.tapRipple = {
          x: goal.tx * TILE_SIZE + TILE_SIZE / 2,
          y: goal.ty * TILE_SIZE + TILE_SIZE / 2,
          age: 0,
        }
      }
      return
    }

    const rawTx = Math.floor(mapX / TILE_SIZE)
    const rawTy = Math.floor(mapY / TILE_SIZE)
    const goal = findNearestWalkable(this.world.walkable, rawTx, rawTy)
    if (!goal) return

    const path = findPath(this.world.walkable, { tx: startTx, ty: startTy }, goal)
    this.pathQueue = path
    this.pendingTarget = null
    this.tapRipple = {
      x: goal.tx * TILE_SIZE + TILE_SIZE / 2,
      y: goal.ty * TILE_SIZE + TILE_SIZE / 2,
      age: 0,
    }
  }

  handleResize = (): void => {
    this.isMobile = window.innerWidth <= 768
    if (this.isMobile) {
      // Zoomed crisp viewport showing ~15x13 tiles at clean integer scaling
      this.viewLogicalW = 240
      this.viewLogicalH = 214
      this.canvas.width = 480
      this.canvas.height = 428
    } else {
      this.viewLogicalW = MAP_WIDTH
      this.viewLogicalH = MAP_HEIGHT
      this.canvas.width = MAP_WIDTH * 2
      this.canvas.height = MAP_HEIGHT * 2
    }
    this.updateCamera()
  }

  start(): void {
    this.lastTime = 0
    const tick = (now: number) => {
      const dt =
        this.lastTime === 0
          ? 0
          : Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000))
      this.lastTime = now
      this.update(dt)
      this.render()
      this.rafId = requestAnimationFrame(tick)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  private update(dt: number): void {
    this.elapsed += dt

    if (!this.dialogueOpen) {
      this.updateMovement(dt)
    }

    // Animate opening chests smoothly through 4 frames
    for (const [id, frame] of this.chestFrameProgress.entries()) {
      if (this.openedChests.has(id) && frame < 3) {
        this.chestFrameProgress.set(id, Math.min(3, frame + dt * 9))
      }
    }

    // Update sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i]
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.life += dt
      if (s.life >= s.maxLife) {
        this.sparkles.splice(i, 1)
      }
    }

    // Update click ripple
    if (this.tapRipple) {
      this.tapRipple.age += dt
      if (this.tapRipple.age > 0.55) {
        this.tapRipple = null
      }
    }

    this.nearbyTarget = this.findNearbyTarget()
    this.updateCamera()
  }

  private updateMovement(dt: number): void {
    let vx = 0
    let vy = 0

    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) vx -= 1
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) vx += 1
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) vy -= 1
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) vy += 1

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy)
      vx = (vx / len) * this.speed * dt
      vy = (vy / len) * this.speed * dt

      if (Math.abs(vx) >= Math.abs(vy)) {
        this.heroDir = vx < 0 ? 'left' : 'right'
      } else {
        this.heroDir = vy < 0 ? 'up' : 'down'
      }

      this.moveWithSlide(vx, vy)
      this.heroMoving = true
      this.heroWalkTimer += dt
      this.audio.playStep()
      return
    }

    // Automated A* click-to-walk
    if (this.pathQueue.length > 0) {
      const next = this.pathQueue[0]
      const targetX = next.tx * TILE_SIZE + TILE_SIZE / 2
      const targetY = next.ty * TILE_SIZE + TILE_SIZE / 2 - 4
      const dx = targetX - this.heroX
      const dy = targetY - this.heroY
      const dist = Math.hypot(dx, dy)
      const step = this.speed * dt

      if (dist <= step) {
        this.heroX = targetX
        this.heroY = targetY
        this.pathQueue.shift()
        if (this.pathQueue.length === 0 && this.pendingTarget) {
          const target = this.pendingTarget
          this.pendingTarget = null
          if (target.faceDirection) {
            this.heroDir = target.faceDirection
          }
          this.triggerInteraction(target)
        }
      } else {
        if (Math.abs(dx) >= Math.abs(dy)) {
          this.heroDir = dx < 0 ? 'left' : 'right'
        } else {
          this.heroDir = dy < 0 ? 'up' : 'down'
        }
        this.heroX += (dx / dist) * step
        this.heroY += (dy / dist) * step
      }

      this.heroMoving = true
      this.heroWalkTimer += dt
      this.audio.playStep()
      return
    }

    this.heroMoving = false
    this.heroWalkTimer = 0
  }

  private moveWithSlide(dx: number, dy: number): void {
    const nextX = this.heroX + dx
    if (!this.collidesAt(nextX, this.heroY)) {
      this.heroX = nextX
    }

    const nextY = this.heroY + dy
    if (!this.collidesAt(this.heroX, nextY)) {
      this.heroY = nextY
    }
  }

  private collidesAt(cx: number, cy: number): boolean {
    // 10x10 feet hitbox centered horizontally at lower body so 16px bridges feel effortless
    const left = cx - 5
    const right = cx + 5
    const top = cy + 2
    const bottom = cy + 12

    if (left < 2 || right > MAP_WIDTH - 2 || top < 2 || bottom > MAP_HEIGHT - 2) {
      return true
    }

    for (const obs of this.world.obstacles) {
      if (
        left < obs.x + obs.w &&
        right > obs.x &&
        top < obs.y + obs.h &&
        bottom > obs.y
      ) {
        return true
      }
    }

    return false
  }

  private distanceToHitbox(
    px: number,
    py: number,
    box: { x: number; y: number; w: number; h: number }
  ): number {
    const cx = Math.max(box.x, Math.min(px, box.x + box.w))
    const cy = Math.max(box.y, Math.min(py, box.y + box.h))
    return Math.hypot(px - cx, py - cy)
  }

  private isNearTarget(t: InteractiveTarget): boolean {
    return this.distanceToHitbox(this.heroX, this.heroY + 4, t.hitbox) <= 16
  }

  private findNearbyTarget(): InteractiveTarget | null {
    let best: InteractiveTarget | null = null
    let bestDist = Infinity
    for (const t of INTERACTIVE_TARGETS) {
      const d = this.distanceToHitbox(this.heroX, this.heroY + 4, t.hitbox)
      if (d <= 16 && d < bestDist) {
        bestDist = d
        best = t
      }
    }
    return best
  }

  private triggerInteraction(target: InteractiveTarget): void {
    let newlyOpened = false
    if (target.kind === 'chest' && !this.openedChests.has(target.id)) {
      this.openedChests.add(target.id)
      newlyOpened = true
      this.audio.playChestOpen()
      this.spawnChestSparkles(
        target.hitbox.x + target.hitbox.w / 2,
        target.hitbox.y + 8
      )
      const totalChests = INTERACTIVE_TARGETS.filter(
        (t) => t.kind === 'chest'
      ).length
      this.callbacks.onChestCountChange(this.openedChests.size, totalChests)
    } else {
      this.audio.playInteract()
    }
    this.callbacks.onInteract(target, newlyOpened)
  }

  private spawnChestSparkles(cx: number, cy: number): void {
    const colors = ['#FFF8D6', '#F0C05A', '#F0A83C', '#FFFFFF']
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12
      const speed = 14 + (i % 3) * 8
      this.sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        life: 0,
        maxLife: 0.65,
        color: colors[i % colors.length],
      })
    }
  }

  private updateCamera(): void {
    if (!this.isMobile) {
      this.camX = 0
      this.camY = 0
      return
    }
    const targetCamX = this.heroX - this.viewLogicalW / 2
    const targetCamY = this.heroY - this.viewLogicalH / 2
    this.camX = Math.max(0, Math.min(MAP_WIDTH - this.viewLogicalW, targetCamX))
    this.camY = Math.max(0, Math.min(MAP_HEIGHT - this.viewLogicalH, targetCamY))
  }

  private render(): void {
    const b = this.bctx
    b.imageSmoothingEnabled = false

    // 1. Static tile map
    b.drawImage(this.staticMapCanvas, 0, 0)

    // 2. Subtle pond water glints
    this.renderWaterGlints(b)

    // 3. Click-to-walk target ripple
    if (this.tapRipple) {
      this.renderTapRipple(b, this.tapRipple)
    }

    // 4. Depth-sorted dynamic entities (Hero, Chests, Torches, Signpost)
    type DrawItem = { sortY: number; draw: () => void }
    const queue: DrawItem[] = []

    // Signpost
    queue.push({
      sortY: SIGNPOST_POS.y + 24,
      draw: () => {
        b.drawImage(
          this.sheet,
          292,
          166,
          24,
          26,
          SIGNPOST_POS.x,
          SIGNPOST_POS.y,
          24,
          26
        )
      },
    })

    // Animated Torches
    const torchIdx = Math.max(0, Math.floor(this.elapsed * 5)) % TORCH_FRAMES.length
    const torchSx = TORCH_FRAMES[torchIdx]
    for (const torch of TORCH_PROPS) {
      queue.push({
        sortY: torch.y + 28,
        draw: () => {
          // Subtle warm pixel glow beneath flame
          b.fillStyle = 'rgba(240, 168, 60, 0.14)'
          b.fillRect(torch.x - 2, torch.y + 4, 24, 24)
          b.drawImage(this.sheet, torchSx, 385, 20, 29, torch.x, torch.y, 20, 29)
        },
      })
    }

    // Treasure Chests
    for (const t of INTERACTIVE_TARGETS) {
      if (t.kind !== 'chest') continue
      const frameIdx = Math.min(3, Math.floor(this.chestFrameProgress.get(t.id) ?? 0))
      const sx = CHEST_FRAMES[frameIdx]
      queue.push({
        sortY: t.hitbox.y + 26,
        draw: () => {
          b.drawImage(
            this.sheet,
            sx,
            4 * TILE_SIZE,
            32,
            32,
            t.hitbox.x,
            t.hitbox.y,
            32,
            32
          )
        },
      })
    }

    // Hero
    queue.push({
      sortY: this.heroY + 12,
      draw: () => {
        const walkSeq = [32, 0, 64, 0]
        const sx = this.heroMoving
          ? walkSeq[Math.max(0, Math.floor(this.heroWalkTimer * 8)) % walkSeq.length]
          : 0
        const sy = HERO_ROW_Y[this.heroDir]
        b.drawImage(
          this.sheet,
          sx,
          sy,
          32,
          32,
          Math.round(this.heroX - 16),
          Math.round(this.heroY - 16),
          32,
          32
        )
      },
    })

    queue.sort((a, bItem) => a.sortY - bItem.sortY)
    for (const item of queue) {
      item.draw()
    }

    // 5. Sparkles
    for (const s of this.sparkles) {
      const alpha = 1 - s.life / s.maxLife
      b.globalAlpha = Math.max(0, alpha)
      b.fillStyle = s.color
      b.fillRect(Math.round(s.x), Math.round(s.y), 2, 2)
    }
    b.globalAlpha = 1

    // 6. Floating '!' indicator bubble when adjacent to an interactive target
    if (this.nearbyTarget && !this.dialogueOpen) {
      const bob = Math.round(Math.sin(this.elapsed * 6) * 1.5)
      this.drawBangBubble(
        b,
        this.nearbyTarget.bubbleAnchor.x,
        this.nearbyTarget.bubbleAnchor.y + bob
      )
    }

    // 7. Gentle warm edge vignette
    this.renderVignette(b)

    // 8. Blit cropped or full logical buffer crisply onto display canvas
    this.ctx.imageSmoothingEnabled = false
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.ctx.drawImage(
      this.buffer,
      Math.round(this.camX),
      Math.round(this.camY),
      this.viewLogicalW,
      this.viewLogicalH,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    )
  }

  private renderWaterGlints(b: CanvasRenderingContext2D): void {
    const pond = this.world.pondTiles
    if (pond.length === 0) return
    const phase = Math.max(0, Math.floor(this.elapsed * 2.5))
    for (let i = 0; i < 6; i++) {
      const idx =
        (((i * 17 + phase * 5) % pond.length) + pond.length) % pond.length
      const tile = pond[idx]
      if (!tile) continue
      if ((tile.tx === 11 && tile.ty >= 7) || (tile.ty === 7 && tile.tx >= 11 && tile.tx <= 15)) {
        continue
      }
      const gx = tile.tx * TILE_SIZE + ((tile.tx * 5 + i * 3) % 12) + 2
      const gy = tile.ty * TILE_SIZE + ((tile.ty * 7 + i * 5) % 12) + 2
      b.fillStyle = 'rgba(248, 252, 255, 0.55)'
      b.fillRect(gx, gy, 2, 1)
    }
  }

  private renderTapRipple(b: CanvasRenderingContext2D, r: TapRipple): void {
    const cx = Math.round(r.x)
    const cy = Math.round(r.y)
    const spread = r.age < 0.25 ? 4 : 3
    b.fillStyle = '#FFFFFF'
    b.fillRect(cx - spread, cy - spread, 2, 1)
    b.fillRect(cx + spread - 1, cy - spread, 2, 1)
    b.fillRect(cx - spread, cy + spread, 2, 1)
    b.fillRect(cx + spread - 1, cy + spread, 2, 1)
    b.fillStyle = '#6BD4A8'
    b.fillRect(cx - 1, cy - 1, 2, 2)
  }

  private drawBangBubble(
    b: CanvasRenderingContext2D,
    cx: number,
    bottomY: number
  ): void {
    const bw = 11
    const bh = 12
    const x0 = Math.round(cx - bw / 2)
    const y0 = Math.round(bottomY - bh - 3)

    b.fillStyle = '#2C2526'
    b.fillRect(x0 + 1, y0, bw - 2, bh)
    b.fillRect(x0, y0 + 1, bw, bh - 2)
    b.fillRect(cx - 2, y0 + bh - 1, 5, 2)
    b.fillRect(cx - 1, y0 + bh + 1, 3, 1)
    b.fillRect(cx, y0 + bh + 2, 1, 1)

    b.fillStyle = '#F8F5EC'
    b.fillRect(x0 + 1, y0 + 1, bw - 2, bh - 2)
    b.fillRect(cx - 1, y0 + bh - 1, 3, 1)
    b.fillRect(cx, y0 + bh, 1, 1)

    b.fillStyle = '#CE5A3C'
    b.fillRect(cx - 1, y0 + 3, 2, 4)
    b.fillRect(cx - 1, y0 + 8, 2, 2)
  }

  private renderVignette(b: CanvasRenderingContext2D): void {
    const grad = b.createRadialGradient(
      MAP_WIDTH / 2,
      MAP_HEIGHT / 2,
      MAP_HEIGHT * 0.44,
      MAP_WIDTH / 2,
      MAP_HEIGHT / 2,
      MAP_WIDTH * 0.62
    )
    grad.addColorStop(0, 'rgba(24, 20, 18, 0)')
    grad.addColorStop(1, 'rgba(24, 20, 18, 0.22)')
    b.fillStyle = grad
    b.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT)
  }
}
