// 地址栏历史建议的匹配与排序（纯函数，无 DOM/IPC 副作用，可整体迁 Web Worker）：
// 输入与条目 URL 先规范化（小写、去 http(s):// 与 www. 前缀；**保留 query**——测试场景
// 常靠 query 参数区分环境，调研定案不学 Min 的去 query），分级匹配：域名前缀 >
// URL 前缀 > URL 子串 > 标题子串；同级内按新近度（7 天半衰的指数衰减）+ 访问频次
// （log2 加成）排序。连续击键复用条目的匹配字段，分数仍按本次查询的时刻计算。

import type { HistoryEntry } from '../../../../shared/history'
import { SUGGEST_MAX_RESULTS, SUGGEST_MIN_INPUT } from '../../../../shared/history'

export interface OmniboxSuggestion {
  entry: HistoryEntry
  /** 匹配等级：0=域名前缀 1=URL 前缀 2=URL 子串 3=标题子串；数字越小越优 */
  tier: number
}

/** 匹配用规范化：小写、去 http(s):// 与 www. 前缀、去首尾空白；query 保留 */
export function normalizeForMatch(input: string): string {
  let text = input.trim().toLowerCase()
  text = text.replace(/^https?:\/\//, '')
  text = text.replace(/^www\./, '')
  return text
}

/** URL 的域名部分（小写、去 www. 前缀；解析失败返回 null——file:// 等异常形态降级子串匹配） */
function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
}

interface MatchFields {
  url: string
  title: string
  host: string | null
  normalizedUrl: string
  normalizedTitle: string
}

// 历史镜像更新时复用未变条目的对象，旧会话条目随对象释放。
const matchFields = new WeakMap<HistoryEntry, MatchFields>()

function fieldsFor(entry: HistoryEntry): MatchFields {
  const { url, title } = entry
  const cached = matchFields.get(entry)
  const sameUrl = cached?.url === url
  if (sameUrl && cached.title === title) return cached
  const fields = {
    url,
    title,
    host: sameUrl ? cached.host : hostOf(url),
    normalizedUrl: sameUrl ? cached.normalizedUrl : normalizeForMatch(url),
    normalizedTitle: title.toLowerCase()
  }
  matchFields.set(entry, fields)
  return fields
}

/** 新近度分（0—1）：7 天半衰的指数衰减，刚访问趋近 1、一月前趋近 0 */
function recencyScore(lastVisitedAt: number, now: number): number {
  const ageDays = Math.max(0, (now - lastVisitedAt) / 86_400_000)
  return Math.pow(0.5, ageDays / 7)
}

/**
 * 命中子串切分（供建议行加粗渲染，Chrome omnibox 同款）：按规范化查询在原文中
 * 逐字符大小写不敏感定位首个命中段，命中位置带回原串（大小写保留）；未命中返回
 * 整段非命中，不加粗——诚实优先于硬凑高亮。不用 toLowerCase 后的下标切片——
 * Unicode 变长映射（İ→i+◌̣、ẞ→ss）会使小写下标与原文错位，高亮切到错误字符
 * （issue 2026-12-07）。朴素 O(n·m)：n≤历史条目文本长（≤2000）、m=查询长度（短），
 * 建议路径可接受
 */
export function splitByQuery(
  text: string,
  normalizedQuery: string
): { text: string; hit: boolean }[] {
  if (!normalizedQuery) return [{ text, hit: false }]
  let at = -1
  outer: for (let i = 0; i <= text.length - normalizedQuery.length; i++) {
    for (let j = 0; j < normalizedQuery.length; j++) {
      if (text[i + j].toLowerCase() !== normalizedQuery[j]) continue outer
    }
    at = i
    break
  }
  if (at < 0) return [{ text, hit: false }]
  return [
    { text: text.slice(0, at), hit: false },
    { text: text.slice(at, at + normalizedQuery.length), hit: true },
    { text: text.slice(at + normalizedQuery.length), hit: false }
  ].filter((part) => part.text.length > 0)
}

/**
 * 计算地址栏输入的历史建议：输入长度不足阈值返回空（不弹面板）；每条取其最优
 * 匹配等级，等级为主序、（新近度 + 频次）为次序，截断至上限条
 */
export function suggest(
  entries: HistoryEntry[],
  rawInput: string,
  limit: number = SUGGEST_MAX_RESULTS
): OmniboxSuggestion[] {
  const query = normalizeForMatch(rawInput)
  if (query.length < SUGGEST_MIN_INPUT) return []
  const now = Date.now()
  const matched: { entry: HistoryEntry; tier: number; score: number }[] = []
  for (const entry of entries) {
    const { host, normalizedUrl, normalizedTitle } = fieldsFor(entry)
    let tier: number | null = null
    if (host !== null && host.startsWith(query)) tier = 0
    else if (normalizedUrl.startsWith(query)) tier = 1
    else if (normalizedUrl.includes(query)) tier = 2
    else if (normalizedTitle.includes(query)) tier = 3
    if (tier === null) continue
    const score = recencyScore(entry.lastVisitedAt, now) + Math.log2(entry.visitCount + 1) * 0.25
    matched.push({ entry, tier, score })
  }
  matched.sort((a, b) => a.tier - b.tier || b.score - a.score)
  return matched.slice(0, limit).map((item) => ({ entry: item.entry, tier: item.tier }))
}

export interface InlineCompletion {
  displayText: string
  selectionStart: number
  selectionEnd: number
  targetUrl: string
}

/** 仅做大小写敏感的连续前缀追加；匹配排序仍沿用 suggest，原始导航目标不改写。
 * 去 scheme/www 的展示变体逐一保留原串，不能用规范化查询的下标截原 URL。 */
export function inlineCompletion(
  suggestions: OmniboxSuggestion[],
  input: string
): InlineCompletion | null {
  if (input.length < SUGGEST_MIN_INPUT || /\s/.test(input)) return null
  for (const { entry } of suggestions) {
    if (!/^https?:\/\//i.test(entry.url)) continue
    const withoutScheme = entry.url.replace(/^https?:\/\//i, '')
    const variants = [entry.url, withoutScheme, withoutScheme.replace(/^www\./i, '')]
    for (const variant of variants) {
      // 根地址隐藏末尾 /，使接受域名补全后下一次 Tab 可以精确进入搜索模式。
      const displayText = /^[^/?#]+\/$/.test(variant) ? variant.slice(0, -1) : variant
      if (displayText.length <= input.length || !displayText.startsWith(input)) continue
      return {
        displayText,
        selectionStart: input.length,
        selectionEnd: displayText.length,
        targetUrl: entry.url
      }
    }
  }
  return null
}
