// 线性图标集（macOS 通透空间感重构，2026-12-10 定稿）：24 栅格、1.75 默认描边、
// 圆头圆角，路径取自主窗口定稿稿（book/docs/prototypes/macos-native-main-window.html
// 的 G 集与全覆盖 demo 同源）；替换壳层与各面板的 antd 字体图标——字阶/线宽/风格
// 与原生 SF Symbols 观感对齐。strokeWidth 按钮内可用 1.6/1.9/2.1 分档微调。

interface GlyphProps {
  paths: readonly string[]
  /** SVG 描边宽（默认 1.75；标签关闭钮 1.9、导航箭头 2.1 等） */
  strokeWidth?: number
  className?: string
}

export function Glyph({ paths, strokeWidth = 1.75, className }: GlyphProps): React.JSX.Element {
  return (
    <svg
      className={className ? `glyph ${className}` : 'glyph'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // 路径以完整 <path> 元素字符串单源（rect/circle 等混合形状亦可表达），整段注入
      dangerouslySetInnerHTML={{ __html: paths.join('') }}
    />
  )
}

/** 图形路径单源（24 栅格）；新增图标在此追加，不改调用点 */
export const ICON_PATHS = {
  back: ['<path d="M14.5 5.5L8 12l6.5 6.5"/>'],
  fwd: ['<path d="M9.5 5.5L16 12l-6.5 6.5"/>'],
  reload: ['<path d="M18.5 12a6.5 6.5 0 1 1-1.9-4.6"/><path d="M17.2 3.8v4h-4"/>'],
  lock: [
    '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/>',
    '<path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'
  ],
  sidebar: [
    '<rect x="3" y="4.5" width="18" height="15" rx="3"/>',
    '<path d="M9.5 4.5v15"/>',
    '<path d="M5.6 8h1.6M5.6 10.6h1.6M5.6 13.2h1.6"/>'
  ],
  updown: ['<path d="M7 9.5l5-5 5 5"/><path d="M7 14.5l5 5 5-5"/>'],
  stack: [
    '<path d="M12 3.8L3.5 8.5 12 13.2l8.5-4.7z"/>',
    '<path d="M3.5 12.6L12 17.3l8.5-4.7"/>',
    '<path d="M3.5 16.5L12 21.2l8.5-4.7"/>'
  ],
  pluscircle: ['<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>'],
  plus: ['<path d="M12 5v14M5 12h14"/>'],
  x: ['<path d="M6 6l12 12M18 6L6 18"/>'],
  camera: [
    '<rect x="3" y="6.5" width="18" height="13" rx="3"/>',
    '<circle cx="12" cy="13" r="3.4"/>',
    '<path d="M8.5 6.5l1.2-2h4.6l1.2 2"/>'
  ],
  video: [
    '<rect x="2.8" y="6.5" width="13" height="11" rx="2.6"/>',
    '<path d="M15.8 10.6l5.2-3v8.8l-5.2-3"/>'
  ],
  puzzle: [
    '<path d="M9 4.5a2 2 0 0 1 4 0V6h3.5a1 1 0 0 1 1 1v3.5H19a2 2 0 0 1 0 4h-1.5V18a1 1 0 0 1-1 1H13v-1.5a2 2 0 0 0-4 0V19H5.5a1 1 0 0 1-1-1v-3.5H6a2 2 0 0 0 0-4H4.5V7a1 1 0 0 1 1-1H9z"/>'
  ],
  code: [
    '<path d="M8.5 7L3.5 12l5 5"/>',
    '<path d="M15.5 7l5 5-5 5"/>',
    '<path d="M13.6 4.5l-3.2 15"/>'
  ],
  gear: [
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>',
    '<circle cx="12" cy="12" r="3"/>'
  ],
  globe: [
    '<circle cx="12" cy="12" r="8.5"/>',
    '<path d="M3.5 12h17M12 3.5c2.4 2.4 3.4 5.3 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.3-3.4-8.5s1-6.1 3.4-8.5z"/>'
  ],
  search: ['<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8L20 20"/>'],
  download: ['<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>'],
  play: ['<path d="M8 5.5v13l11-6.5z"/>'],
  pause: ['<path d="M8.5 5v14"/><path d="M15.5 5v14"/>'],
  check: ['<path d="M4.5 12.5l5 5 10-11"/>']
} as const

/** 扩展程序按钮实心图标（圆角方块内双横滑块，evenodd 单路径自动适配 currentColor） */
export function ExtensionsIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      className={className ? `glyph ${className}` : 'glyph'}
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      aria-hidden="true"
    >
      <path d="M7.5 2.5H16.5A5 5 0 0 1 21.5 7.5V16.5A5 5 0 0 1 16.5 21.5H7.5A5 5 0 0 1 2.5 16.5V7.5A5 5 0 0 1 7.5 2.5ZM7.1 8.1H12.14A2.34 2.34 0 0 1 16.46 8.1H16.9A0.9 0.9 0 0 1 16.9 9.9H16.46A2.34 2.34 0 0 1 12.14 9.9H7.1A0.9 0.9 0 0 1 7.1 8.1ZM14.3 8A1 1 0 1 0 14.3 10A1 1 0 1 0 14.3 8ZM7.1 14.1H7.54A2.34 2.34 0 0 1 11.86 14.1H16.9A0.9 0.9 0 0 1 16.9 15.9H11.86A2.34 2.34 0 0 1 7.54 15.9H7.1A0.9 0.9 0 0 1 7.1 14.1ZM9.7 14A1 1 0 1 0 9.7 16A1 1 0 1 0 9.7 14Z" />
    </svg>
  )
}

/** macOS 步进转轮（12 辐条，透明度递减，steps(12) 旋转）——加载中/克隆中行尾指示 */
export function Spinner({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      className={className ? `spin ${className}` : 'spin'}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="12"
          y1="3"
          x2="12"
          y2="7.4"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity={0.18 + (0.82 * (i + 1)) / 12}
          transform={`rotate(${i * 30} 12 12)`}
        />
      ))}
    </svg>
  )
}
