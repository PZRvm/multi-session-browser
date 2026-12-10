// 会话身份色（2026-12-10 定稿稿）：会话 id 哈希映射 --id-0…7 身份色板，落在行首
// 字块上；不落盘、不新增 IPC，克隆会话按自己的 id 取色（同 id 恒同色）。

const IDENTITY_PALETTE_SIZE = 8

export function identityColor(sessionId: string): string {
  let hash = 0
  for (let i = 0; i < sessionId.length; i++) {
    hash = (hash * 31 + sessionId.charCodeAt(i)) | 0
  }
  return `var(--id-${Math.abs(hash) % IDENTITY_PALETTE_SIZE})`
}
