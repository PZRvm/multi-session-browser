/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 属性测试 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: {
    contents: `
      export * from './omniboxSuggest'
      export * from './addressInput'
      export * from './searchEngines'
    `,
    resolveDir: 'src/renderer/src/components/browser'
  },
  bundle: true,
  format: 'esm',
  write: false
})
const { classifyAddressInput, inlineCompletion, matchSearchEngine, splitByQuery, suggest } =
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)

const now = 1_800_000_000_000
function entry(url, title = '', visitCount = 1, lastVisitedAt = now) {
  return { url, title, faviconUrl: null, visitCount, lastVisitedAt }
}

function random(seed) {
  return (max) => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) % max
  }
}

// 每次从当前字段计算排序键，与生产 WeakMap 无关。
function reference(entries, rawInput, time, limit) {
  const normalize = (s) =>
    s
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
  const query = normalize(rawInput)
  if (query.length < 2) return []
  return entries
    .map((entry, index) => {
      const url = normalize(entry.url)
      let host = ''
      try {
        host = new URL(entry.url).hostname.toLowerCase().replace(/^www\./, '')
      } catch {
        // 历史数据也可能含 URL 解析器无法识别的条目。
      }
      const tier = [
        host.startsWith(query),
        url.startsWith(query),
        url.includes(query),
        entry.title.toLowerCase().includes(query)
      ].indexOf(true)
      const age = Math.max(0, (time - entry.lastVisitedAt) / 86_400_000)
      const score = 0.5 ** (age / 7) + Math.log2(entry.visitCount + 1) * 0.25
      return { entry, index, tier, score }
    })
    .filter(({ tier }) => tier >= 0)
    .sort((a, b) => a.tier - b.tier || b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ entry, tier }) => ({ entry, tier }))
}

test('历史查询等价于现算模型，包含同分、条目替换和字段变化', (t) => {
  let time = now
  t.mock.method(Date, 'now', () => time)
  const seed = 0x5aeb1a7
  const pick = random(seed)
  const hosts = ['www.qa.invalid', 'www.www.qa.invalid', '例子.测试', '[::1]', 'bad host']
  const paths = ['/', '/page?env=QA', '/qA', '/notes?check=AB', '/İab']
  const titles = ['', 'QA 标题', 'AB', 'İab']
  const inputs = [
    '',
    'q',
    'qa',
    ' QA ',
    'https://www.QA',
    'www.qa',
    'enV=QA',
    '例子',
    'xn--',
    '[::',
    'ab',
    'bad',
    'absent'
  ]
  function makeEntry() {
    const url = `https://${hosts[pick(hosts.length)]}${paths[pick(paths.length)]}`
    return entry(url, titles[pick(titles.length)], pick(3), now + (pick(100) - 50) * 86_400_000)
  }
  for (let run = 0; run < 600; run++) {
    const history = Array.from({ length: pick(50) }, makeEntry)
    const one = makeEntry()
    const twin = { ...one, faviconUrl: 'data:image/png;base64,fixture' }
    history.push(one, twin)
    for (let step = 0; step < 4; step++) {
      time += pick(14) * 86_400_000
      const input = inputs[pick(inputs.length)]
      const limit = pick(16) - 2
      const expected = reference(history, input, time, limit)
      const actual = suggest(history, input, limit)
      assert.deepEqual(actual, expected, `seed=${seed}, run=${run}, step=${step}`)
      actual.forEach((item, index) => assert.equal(item.entry, expected[index].entry))
      // 真实更新使用替换对象，兼容调用方直接修改相同对象的字段。
      Object.assign(one, makeEntry())
      history[0] = makeEntry()
    }
  }

  const first = entry('https://qa.invalid')
  const second = { ...first }
  const tied = suggest([first, second], 'qa')
  assert.equal(tied[0].entry, first)
  assert.equal(tied[1].entry, second)
})

test('重复击键只解析首次出现或 URL 已改变的条目', () => {
  const history = Array.from({ length: 2000 }, (_, i) => entry(`https://qa-${i}.invalid/`))
  const OriginalURL = globalThis.URL
  let parsed = 0
  globalThis.URL = class extends OriginalURL {
    constructor(...args) {
      super(...args)
      parsed++
    }
  }
  try {
    assert.equal(suggest(history, 'qa').length, 8)
    assert.equal(parsed, 2000)
    assert.equal(suggest(history, 'qa-19').length, 8)
    assert.equal(suggest(history, 'missing').length, 0)
    assert.equal(parsed, 2000)
    history[0].title = 'title-only'
    assert.equal(suggest(history, 'title-only')[0].entry, history[0])
    assert.equal(parsed, 2000)
    history[0].url = 'https://updated.invalid/'
    history[1] = entry('https://new.invalid/')
    assert.equal(suggest(history, 'updated')[0].tier, 0)
    assert.equal(suggest(history, 'qa-0').length, 0)
    assert.equal(parsed, 2002)
    assert.deepEqual(suggest([], 'qa'), [])
    assert.deepEqual(suggest([entry('https://other.invalid/')], 'qa'), [])
  } finally {
    globalThis.URL = OriginalURL
  }
})

test('5aeb1a7 地址意图回归覆盖未知协议、下划线主机和 Unicode 空白', () => {
  const pick = random(0x5aeb1a7)
  const spaces = ['\u00a0', '\u2003', '\u3000', ' ']
  for (let i = 0; i < 300; i++) {
    const suffix = pick(100_000)
    const body = `qa${suffix}.invalid`
    for (const scheme of ['javascript', 'CuStOm', `local+${suffix}`]) {
      assert.deepEqual(classifyAddressInput(`${scheme}://${body}`), { kind: 'invalid' })
    }
    assert.deepEqual(classifyAddressInput(`bad_name${suffix}.invalid/foo`), { kind: 'invalid' })
    const query = `test${spaces[pick(spaces.length)]}${body}`
    assert.deepEqual(classifyAddressInput(query), { kind: 'search', query })
    for (const url of [`https://${body}/`, `devbox:${1024 + pick(50_000)}/`]) {
      assert.equal(classifyAddressInput(url).kind, 'navigate')
    }
  }
})

test('行内补全保留原始导航目标和连续后缀，历史根地址仍允许进入搜索模式', () => {
  const pick = random(0x8a2c0f7)
  for (let i = 0; i < 300; i++) {
    const input = `qa${pick(100_000)}`
    const suffix = ['/A?key=1#TOP', '/path?raw=%C3%A9', '/'][pick(3)]
    const url = `https://www.${input}.invalid${suffix}`
    const history = [entry(url), entry('https://other.invalid/', input)]
    const completion = inlineCompletion(suggest(history, input), input)
    assert.equal(completion?.targetUrl, url)
    assert.equal(completion.displayText.slice(0, completion.selectionStart), input)
    assert.equal(completion.selectionEnd, completion.displayText.length)
    assert.equal(completion.displayText, `${input}.invalid${suffix === '/' ? '' : suffix}`)
    assert.equal(inlineCompletion(suggest(history.slice(1), input), input), null)
  }
  const root = entry('https://www.baidu.com/')
  const completion = inlineCompletion(suggest([root], 'bai'), 'bai')
  assert.equal(completion?.displayText, 'baidu.com')
  assert.equal(matchSearchEngine(completion.displayText)?.id, 'baidu')
})

test('0c1c353 高亮保留原文，对大小写映射等长的输入高亮首个命中', () => {
  const pick = random(0x0c1c353)
  for (let i = 0; i < 300; i++) {
    const prefix = '中'.repeat(pick(12))
    const hit = `Ab${pick(100)}`
    const query = hit.toLowerCase()
    const text = `${prefix}${hit}-${query}`
    const parts = splitByQuery(text, query)
    assert.equal(parts.map((part) => part.text).join(''), text)
    assert.deepEqual(
      parts.filter((part) => part.hit),
      [{ text: hit, hit: true }]
    )
    assert.deepEqual(splitByQuery(text, 'missing'), [{ text, hit: false }])
  }
})

test('2026-12-07 大小写映射变长时高亮仍命中原文正确区间', () => {
  // İ（U+0130）toLowerCase 变 i+◌̣（1→2 码元），下标切片会错位高亮错误原文
  const variants = ['İ', 'I', 'ẞ', 'ẛ', 'ﬁ'.toLowerCase() !== 'ﬁ' ? 'İ' : 'İ']
  const pick = random(0x130)
  for (let i = 0; i < 300; i++) {
    const prefix = variants[pick(variants.length)].repeat(1 + pick(3))
    const hit = 'Dot' + String(pick(100))
    const query = hit.toLowerCase()
    const text = `${prefix}${hit}tail`
    const parts = splitByQuery(text, query)
    // 属性 1：展示文本逐字保留（拼接还原原文）
    assert.equal(parts.map((part) => part.text).join(''), text)
    // 属性 2：hit 段拼起来 = 原文中与 query 大小写不敏感命中的区间
    const hitText = parts
      .filter((part) => part.hit)
      .map((part) => part.text)
      .join('')
    assert.equal(hitText, hit, `round${i}: 高亮应命中原文区间而非错位字符`)
  }
})
