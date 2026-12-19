#!/usr/bin/env node
// 部署后通知 IndexNow：sitemap.txt 全量 URL 推给 api.indexnow.org（Bing/Yandex/Naver 即时收录）
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INDEXNOW_KEY, SITE_URL } from './data/releases.mjs'

const SITE_DIR = dirname(fileURLToPath(import.meta.url))
const DIST_DIR = join(SITE_DIR, 'dist')
const KEY_LOCATION = SITE_URL + '/' + INDEXNOW_KEY + '.txt'

const raw = readFileSync(join(DIST_DIR, 'sitemap.txt'), 'utf8')
const urls = raw.trim().split('\n').filter(Boolean)
if (!urls.length) {
  console.log('sitemap.txt 为空，跳过 IndexNow ping')
  process.exit(0)
}

const body = {
  host: new URL(SITE_URL).host,
  key: INDEXNOW_KEY,
  keyLocation: KEY_LOCATION,
  urlList: urls
}


if (process.argv.includes('--dry-run')) {
  console.log('[dry-run] 将提交 ' + urls.length + ' 个 URL 至 IndexNow（host=' + body.host + '）')
  console.log('keyLocation: ' + KEY_LOCATION)
  process.exit(0)
}

const res = await fetch('https://api.indexnow.org/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body)
})
if (!res.ok) {
  console.error('IndexNow ping 失败: HTTP ' + res.status + ' ' + (await res.text()))
  process.exit(1)
}
console.log('IndexNow ping 成功：已提交 ' + urls.length + ' 个 URL（HTTP ' + res.status + '）')
