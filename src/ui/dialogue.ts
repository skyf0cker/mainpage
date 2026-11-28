import type { DialogueAction, InteractiveTarget, Lang, PortraitKind } from '../game/types'
import { UI_COPY } from '../config/profile'

export interface DialogueCallbacks {
  onClose: () => void
  onCopy: (text: string) => void
  onSelectSound?: () => void
}

export class DialogueUI {
  private container: HTMLElement
  private speakerEl: HTMLElement
  private closeHintEl: HTMLElement
  private textEl: HTMLElement
  private actionsEl: HTMLElement
  private portraitCanvas: HTMLCanvasElement
  private portraitCtx: CanvasRenderingContext2D

  private sheet: HTMLImageElement
  private currentTarget: InteractiveTarget | null = null
  private lang: Lang = 'zh'
  private fullText = ''
  private shownChars = 0
  private timerId = 0
  private selectedIdx = 0
  private callbacks: DialogueCallbacks

  constructor(
    container: HTMLElement,
    sheet: HTMLImageElement,
    callbacks: DialogueCallbacks
  ) {
    this.container = container
    this.sheet = sheet
    this.callbacks = callbacks

    this.speakerEl = container.querySelector('[data-role="speaker"]')!
    this.closeHintEl = container.querySelector('[data-role="close-hint"]')!
    this.textEl = container.querySelector('[data-role="text"]')!
    this.actionsEl = container.querySelector('[data-role="actions"]')!
    this.portraitCanvas = container.querySelector(
      '[data-role="portrait"]'
    ) as HTMLCanvasElement
    this.portraitCtx = this.portraitCanvas.getContext('2d')!

    window.addEventListener('keydown', this.onKeyDown)
  }

  destroy(): void {
    window.clearInterval(this.timerId)
    window.removeEventListener('keydown', this.onKeyDown)
  }

  isOpen(): boolean {
    return this.currentTarget !== null
  }

  setLang(lang: Lang): void {
    this.lang = lang
    if (this.currentTarget) {
      this.renderContent(true)
    }
  }

  open(target: InteractiveTarget): void {
    this.currentTarget = target
    this.selectedIdx = 0
    this.container.classList.add('is-open')
    this.container.setAttribute('aria-hidden', 'false')
    this.drawPortrait(target.portrait ?? 'hero')
    this.renderContent(false)
  }

  close(): void {
    if (!this.currentTarget) return
    window.clearInterval(this.timerId)
    this.currentTarget = null
    this.container.classList.remove('is-open')
    this.container.setAttribute('aria-hidden', 'true')
    this.callbacks.onClose()
  }

  private drawPortrait(kind: PortraitKind): void {
    const ctx = this.portraitCtx
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, 32, 32)
    // Exact Sharm sprites from basictiles.png
    const sx = kind === 'girl' ? 96 : 0
    const sy = 16 * 16
    ctx.drawImage(this.sheet, sx, sy, 32, 32, 0, 0, 32, 32)
  }

  private renderContent(instant: boolean): void {
    if (!this.currentTarget) return
    const t = this.currentTarget

    this.speakerEl.textContent = t.speaker[this.lang]
    this.closeHintEl.textContent = UI_COPY[this.lang].closeHint
    this.fullText = t.text[this.lang]

    window.clearInterval(this.timerId)
    if (instant) {
      this.shownChars = this.fullText.length
      this.textEl.textContent = this.fullText
    } else {
      this.shownChars = 0
      this.textEl.textContent = ''
      this.timerId = window.setInterval(() => {
        this.shownChars += 1
        this.textEl.textContent = this.fullText.slice(0, this.shownChars)
        if (this.shownChars >= this.fullText.length) {
          window.clearInterval(this.timerId)
        }
      }, 20)
    }

    this.renderActions()
  }

  private renderActions(): void {
    if (!this.currentTarget) return
    this.actionsEl.innerHTML = ''
    this.currentTarget.actions.forEach((action, idx) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'rpg-action-btn'
      if (idx === this.selectedIdx) {
        btn.classList.add('is-selected')
      }

      if (idx === this.selectedIdx) {
        const arrow = document.createElement('span')
        arrow.className = 'rpg-cursor'
        arrow.textContent = '▸'
        btn.appendChild(arrow)
      }

      const label = document.createElement('span')
      label.textContent = action.label[this.lang]
      btn.appendChild(label)

      btn.addEventListener('mouseenter', () => {
        this.selectedIdx = idx
        this.updateSelectionClasses()
      })
      btn.addEventListener('click', () => {
        this.executeAction(action)
      })

      this.actionsEl.appendChild(btn)
    })
  }

  private updateSelectionClasses(): void {
    const buttons = this.actionsEl.querySelectorAll('.rpg-action-btn')
    buttons.forEach((btn, idx) => {
      const existingArrow = btn.querySelector('.rpg-cursor')
      if (idx === this.selectedIdx) {
        btn.classList.add('is-selected')
        if (!existingArrow) {
          const arrow = document.createElement('span')
          arrow.className = 'rpg-cursor'
          arrow.textContent = '▸'
          btn.insertBefore(arrow, btn.firstChild)
        }
      } else {
        btn.classList.remove('is-selected')
        if (existingArrow) existingArrow.remove()
      }
    })
  }

  private executeAction(action: DialogueAction): void {
    if (action.kind === 'link' && action.url) {
      window.open(action.url, '_blank', 'noopener,noreferrer')
      this.callbacks.onSelectSound?.()
    } else if (action.kind === 'copy' && action.copyValue) {
      this.callbacks.onCopy(action.copyValue)
    } else if (action.kind === 'close') {
      this.close()
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.currentTarget) return

    if (e.repeat) {
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }

    if (e.code === 'Escape' || e.code === 'Space') {
      e.preventDefault()
      e.stopImmediatePropagation()
      this.close()
      return
    }

    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault()
      e.stopImmediatePropagation()
      this.selectedIdx =
        (this.selectedIdx + 1) % this.currentTarget.actions.length
      this.updateSelectionClasses()
      return
    }

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault()
      e.stopImmediatePropagation()
      this.selectedIdx =
        (this.selectedIdx - 1 + this.currentTarget.actions.length) %
        this.currentTarget.actions.length
      this.updateSelectionClasses()
      return
    }

    if (e.code === 'Enter') {
      e.preventDefault()
      e.stopImmediatePropagation()
      if (this.shownChars < this.fullText.length) {
        window.clearInterval(this.timerId)
        this.shownChars = this.fullText.length
        this.textEl.textContent = this.fullText
        return
      }
      const action = this.currentTarget.actions[this.selectedIdx]
      if (action) {
        this.executeAction(action)
      }
    }
  }
}
