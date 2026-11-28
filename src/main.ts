import './styles/main.css'
import { INTERACTIVE_TARGETS, PROFILE_META, UI_COPY } from './config/profile'
import { RetroAudio } from './game/audio'
import { GameEngine } from './game/engine'
import type { Lang, TiledMap } from './game/types'
import { DialogueUI } from './ui/dialogue'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`))
    img.src = src
  })
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement
  const dialogueEl = document.getElementById('dialogue-box') as HTMLElement
  const subtitleEl = document.getElementById('subtitle-text') as HTMLElement
  const footerControlsEl = document.getElementById(
    'footer-controls-text'
  ) as HTMLElement
  const treasureCounterEl = document.getElementById(
    'treasure-counter'
  ) as HTMLElement
  const mobileTapHintEl = document.getElementById(
    'mobile-tap-hint'
  ) as HTMLElement
  const creditsEl = document.getElementById('credits-line') as HTMLElement
  const langBtn = document.getElementById('lang-btn') as HTMLButtonElement
  const sfxBtn = document.getElementById('sfx-btn') as HTMLButtonElement
  const headerBlogLink = document.getElementById(
    'header-blog-link'
  ) as HTMLAnchorElement
  const aboutBtn = document.getElementById('link-about') as HTMLButtonElement
  const blogLink = document.getElementById('link-blog') as HTMLAnchorElement
  const emailBtn = document.getElementById('link-email') as HTMLButtonElement
  const toastEl = document.getElementById('toast') as HTMLElement

  const [sheet, mapRes] = await Promise.all([
    loadImage('/assets/basictiles.png'),
    fetch('/assets/vophan_home.json'),
  ])
  if (!mapRes.ok) {
    throw new Error(`Failed to load map: ${mapRes.status}`)
  }
  const mapJson = (await mapRes.json()) as TiledMap

  let lang: Lang = 'zh'
  let openedChests = 0
  const totalChests = INTERACTIVE_TARGETS.filter(
    (t) => t.kind === 'chest'
  ).length
  let toastTimer = 0

  const audio = new RetroAudio()

  const showToast = (msg: string) => {
    window.clearTimeout(toastTimer)
    toastEl.textContent = msg
    toastEl.classList.add('is-visible')
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible')
    }, 2200)
  }

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      const input = document.createElement('input')
      input.value = email
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      input.remove()
    }
    audio.playInteract()
    showToast(UI_COPY[lang].copiedToast)
  }

  let engine: GameEngine

  const dialogue = new DialogueUI(dialogueEl, sheet, {
    onClose: () => {
      audio.playClose()
      engine.setDialogueOpen(false)
    },
    onCopy: (val) => {
      void copyEmail(val)
    },
    onSelectSound: () => {
      audio.playInteract()
    },
  })

  engine = new GameEngine(canvas, sheet, mapJson, audio, {
    onInteract: (target) => {
      engine.setDialogueOpen(true)
      dialogue.open(target)
    },
    onChestCountChange: (opened) => {
      openedChests = opened
      updateCopy()
    },
  })

  const updateCopy = () => {
    const copy = UI_COPY[lang]
    subtitleEl.textContent = copy.subtitle
    footerControlsEl.textContent = copy.footerControls
    treasureCounterEl.textContent = copy.treasureCounter(
      openedChests,
      totalChests
    )
    mobileTapHintEl.textContent = copy.mobileTapHint
    creditsEl.textContent = copy.credits
    aboutBtn.textContent = copy.aboutBtn
    blogLink.textContent = copy.blogBtn
    blogLink.title = copy.blogTitle
    headerBlogLink.title = copy.blogTitle
    emailBtn.textContent = copy.emailBtn
    langBtn.textContent = lang === 'zh' ? '中 / EN' : 'EN / 中文'
    dialogue.setLang(lang)
  }

  langBtn.addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh'
    audio.playInteract()
    updateCopy()
    langBtn.blur()
  })

  sfxBtn.addEventListener('click', () => {
    const enabled = audio.toggle()
    sfxBtn.setAttribute('aria-pressed', String(enabled))
    sfxBtn.blur()
  })

  aboutBtn.addEventListener('click', () => {
    engine.openTargetDirectly('chest-about')
    aboutBtn.blur()
  })

  emailBtn.addEventListener('click', () => {
    void copyEmail(PROFILE_META.email)
    emailBtn.blur()
  })

  updateCopy()
  engine.start()
}

void bootstrap()
