import type { InteractiveTarget, Lang } from '../game/types'

export const PROFILE_META = {
  name: 'LI HAO',
  email: 'vophanlee@gmail.com',
  githubUrl: 'https://github.com/skyf0cker',
  twitterUrl: 'https://twitter.com/vophanlee',
  blogName: 'MONOGRAPH',
  blogUrl: 'https://thought.vophan.day',
}

export const UI_COPY: Record<
  Lang,
  {
    subtitle: string
    hintControl: string
    footerControls: string
    mobileTapHint: string
    treasureCounter: (found: number, total: number) => string
    aboutBtn: string
    blogBtn: string
    blogTitle: string
    githubBtn: string
    twitterBtn: string
    emailBtn: string
    copiedToast: string
    closeHint: string
    credits: string
  }
> = {
  zh: {
    subtitle: '使用方向键 / WASD 或鼠标点击行走 · Space 交互',
    hintControl: '找到小岛上的 4 个宝箱，了解关于我的故事',
    footerControls: '/ WASD / 鼠标点击行走  ·  Space 交互',
    mobileTapHint: '轻触地图任意位置移动 · 点击宝箱直接互动',
    treasureCounter: (found, total) => `宝箱 ${found}/${total}`,
    aboutBtn: '关于我',
    blogBtn: '博客',
    blogTitle: 'MONOGRAPH — Agent 系统、平台工程、工具折腾记录与杂文',
    githubBtn: 'GitHub',
    twitterBtn: 'Twitter',
    emailBtn: 'Email',
    copiedToast: '已复制邮箱: vophanlee@gmail.com',
    closeHint: '[ESC / Space 关闭]',
    credits: 'Art by Sharm (OpenGameArt) · Inspired by nekocode.cn',
  },
  en: {
    subtitle: 'Walk with Arrow Keys, WASD, or Click · Space to interact',
    hintControl: 'Find the 4 treasures on the island to learn about me',
    footerControls: '/ WASD / Click to walk  ·  Space to interact',
    mobileTapHint: 'Tap anywhere on the map to walk · Tap a chest to interact',
    treasureCounter: (found, total) => `Treasure ${found}/${total}`,
    aboutBtn: 'About',
    blogBtn: 'Blog',
    blogTitle:
      'MONOGRAPH — Essays & notes on Agent systems, platform engineering, self-hosted tools & thoughts',
    githubBtn: 'GitHub',
    twitterBtn: 'Twitter',
    emailBtn: 'Email',
    copiedToast: 'Email copied: vophanlee@gmail.com',
    closeHint: '[ESC / Space to close]',
    credits: 'Art by Sharm (OpenGameArt) · Inspired by nekocode.cn',
  },
}

export const INTERACTIVE_TARGETS: InteractiveTarget[] = [
  {
    id: 'chest-github',
    kind: 'chest',
    tileX: 2,
    tileY: 6,
    hitbox: { x: 16, y: 80, w: 32, h: 32 },
    bubbleAnchor: { x: 32, y: 74 },
    faceDirection: 'left',
    approachTile: { tx: 3, ty: 6 },
    speaker: {
      zh: '宝箱 #1 · 开源项目',
      en: 'TREASURE #1 · PROJECTS',
    },
    portrait: 'hero',
    text: {
      zh: '发现了开源代码宝箱！目前主要在维护基于 Cloudflare Workers 的代理订阅控制面 Tower，以及 macOS 全天候 AI 桌面管家 Valet。',
      en: 'Found the open-source chest! Featuring Tower (a Cloudflare Workers proxy & routing control plane) and Valet (an always-on AI desktop steward for macOS).',
    },
    actions: [
      {
        id: 'github',
        label: { zh: 'GitHub · skyf0cker', en: 'GitHub · skyf0cker' },
        kind: 'link',
        url: 'https://github.com/skyf0cker',
        primary: true,
      },
      {
        id: 'tower',
        label: { zh: 'Tower', en: 'Tower' },
        kind: 'link',
        url: 'https://github.com/skyf0cker/tower',
      },
      {
        id: 'valet',
        label: { zh: 'Valet', en: 'Valet' },
        kind: 'link',
        url: 'https://github.com/skyf0cker/valet',
      },
      {
        id: 'close',
        label: { zh: '继续探索', en: 'Keep exploring' },
        kind: 'close',
      },
    ],
  },
  {
    id: 'chest-contact',
    kind: 'chest',
    tileX: 21,
    tileY: 1,
    hitbox: { x: 320, y: 0, w: 32, h: 32 },
    bubbleAnchor: { x: 336, y: 6 },
    faceDirection: 'up',
    approachTile: { tx: 21, ty: 2 },
    speaker: {
      zh: '宝箱 #2 · 社交与联系',
      en: 'TREASURE #2 · CONNECT',
    },
    portrait: 'hero',
    text: {
      zh: '这里藏着我的联系方式与日常输出。欢迎逛逛个人博客 MONOGRAPH、关注 Twitter，或者直接复制邮箱给我写信。',
      en: 'Ways to connect and read along. Visit my blog MONOGRAPH, follow on X / Twitter, or drop me an email anytime.',
    },
    actions: [
      {
        id: 'twitter',
        label: { zh: 'X / Twitter', en: 'X / Twitter' },
        kind: 'link',
        url: 'https://twitter.com/vophanlee',
        primary: true,
      },
      {
        id: 'blog',
        label: { zh: 'MONOGRAPH · 博客', en: 'MONOGRAPH · Blog' },
        kind: 'link',
        url: 'https://thought.vophan.day',
      },
      {
        id: 'email',
        label: { zh: '复制邮箱', en: 'Copy Email' },
        kind: 'copy',
        copyValue: 'vophanlee@gmail.com',
      },
      {
        id: 'close',
        label: { zh: '关闭', en: 'Close' },
        kind: 'close',
      },
    ],
  },
  {
    id: 'chest-about',
    kind: 'chest',
    tileX: 17,
    tileY: 13,
    hitbox: { x: 256, y: 192, w: 32, h: 32 },
    bubbleAnchor: { x: 272, y: 186 },
    faceDirection: 'right',
    approachTile: { tx: 15, ty: 13 },
    speaker: {
      zh: '宝箱 #3 · 关于 LI HAO',
      en: 'TREASURE #3 · ABOUT LI HAO',
    },
    portrait: 'hero',
    text: {
      zh: 'Hi，我是 Li Hao，一名关注 AI 与全栈开发的软件工程师。平时在 MONOGRAPH 记录 Agent 系统、平台工程与工具折腾笔记。“Attention is all you need.”',
      en: 'Hi, I\'m Li Hao, a software engineer focused on AI & full-stack development. I write about Agent systems, platform engineering, and self-hosted tools on MONOGRAPH. "Attention is all you need."',
    },
    actions: [
      {
        id: 'github',
        label: { zh: 'GitHub · skyf0cker', en: 'GitHub · skyf0cker' },
        kind: 'link',
        url: 'https://github.com/skyf0cker',
        primary: true,
      },
      {
        id: 'blog',
        label: { zh: 'MONOGRAPH · 博客', en: 'MONOGRAPH · Blog' },
        kind: 'link',
        url: 'https://thought.vophan.day',
      },
      {
        id: 'twitter',
        label: { zh: 'X / Twitter', en: 'X / Twitter' },
        kind: 'link',
        url: 'https://twitter.com/vophanlee',
      },
      {
        id: 'email',
        label: { zh: '复制邮箱', en: 'Copy Email' },
        kind: 'copy',
        copyValue: 'vophanlee@gmail.com',
      },
      {
        id: 'close',
        label: { zh: '继续探索', en: 'Keep exploring' },
        kind: 'close',
      },
    ],
  },
  {
    id: 'chest-blog',
    kind: 'chest',
    tileX: 28,
    tileY: 6,
    hitbox: { x: 432, y: 80, w: 32, h: 32 },
    bubbleAnchor: { x: 448, y: 74 },
    faceDirection: 'right',
    approachTile: { tx: 26, ty: 6 },
    speaker: {
      zh: '宝箱 #4 · 博客 MONOGRAPH',
      en: 'TREASURE #4 · MONOGRAPH',
    },
    portrait: 'hero',
    text: {
      zh: '发现了笔记宝箱！MONOGRAPH 是我的个人博客，记录 Agent 系统、平台工程、工具折腾记录与杂文。',
      en: 'Found the journal chest! MONOGRAPH is my personal blog — essays & notes on Agent systems, platform engineering, self-hosted tools & thoughts.',
    },
    actions: [
      {
        id: 'blog',
        label: { zh: '阅读 MONOGRAPH', en: 'Read MONOGRAPH' },
        kind: 'link',
        url: 'https://thought.vophan.day',
        primary: true,
      },
      {
        id: 'github',
        label: { zh: 'GitHub · skyf0cker', en: 'GitHub · skyf0cker' },
        kind: 'link',
        url: 'https://github.com/skyf0cker',
      },
      {
        id: 'close',
        label: { zh: '继续探索', en: 'Keep exploring' },
        kind: 'close',
      },
    ],
  },
  {
    id: 'npc-cherry',
    kind: 'npc',
    tileX: 25,
    tileY: 16,
    hitbox: { x: 384, y: 224, w: 32, h: 48 },
    bubbleAnchor: { x: 400, y: 218 },
    faceDirection: 'up',
    approachTile: { tx: 25, ty: 17 },
    speaker: {
      zh: '花海秘境 · 彩蛋',
      en: 'FLOWER GARDEN · SECRET',
    },
    portrait: 'girl',
    text: {
      zh: '你穿过花丛找到了这处秘密角落！祝你今天也有一份明朗好心情。',
      en: 'You wandered through the flowers and found this secret corner! Wishing you a bright day.',
    },
    actions: [
      {
        id: 'close',
        label: { zh: '离开', en: 'Close' },
        kind: 'close',
        primary: true,
      },
    ],
  },
  {
    id: 'prop-sign',
    kind: 'prop',
    tileX: 6,
    tileY: 2,
    hitbox: { x: 98, y: 36, w: 24, h: 26 },
    bubbleAnchor: { x: 110, y: 30 },
    faceDirection: 'up',
    approachTile: { tx: 6, ty: 4 },
    speaker: {
      zh: '木制路牌',
      en: 'WOODEN SIGN',
    },
    portrait: 'hero',
    text: {
      zh: '欢迎来到 Li Hao 的像素小岛！可以用方向键、WASD 或鼠标点击地面行走，打开 4 个宝箱了解更多。',
      en: 'Welcome to Li Hao\'s pixel island! Move with Arrow Keys, WASD, or by clicking anywhere. Open all 4 chests to explore.',
    },
    actions: [
      {
        id: 'close',
        label: { zh: '知道了', en: 'Got it' },
        kind: 'close',
        primary: true,
      },
    ],
  },
  {
    id: 'prop-well',
    kind: 'prop',
    tileX: 8.5,
    tileY: 17.5,
    hitbox: { x: 128, y: 272, w: 32, h: 32 },
    bubbleAnchor: { x: 144, y: 266 },
    faceDirection: 'left',
    approachTile: { tx: 10, ty: 17 },
    speaker: {
      zh: '古老水井',
      en: 'OLD STONE WELL',
    },
    portrait: 'hero',
    text: {
      zh: '清澈的井水倒映着阳光。你往井里看了看，心里默念：愿每次构建一次通过，线上永不报警。',
      en: 'Clear water reflects the sunlit sky. You make a quiet wish for clean builds and calm deploys.',
    },
    actions: [
      {
        id: 'close',
        label: { zh: '离开', en: 'Step back' },
        kind: 'close',
        primary: true,
      },
    ],
  },
]
