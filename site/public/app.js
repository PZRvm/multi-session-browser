/* Multi Session Browser — 官网脚本
   语言下拉框跳转、通用出场动效、首页「一扇窗裂成三扇」滚动叙事与首屏入场。
   依赖 gsap / ScrollTrigger 与 vendor/msbwin、wren（仅首页）。
   无脚本与减少动态效果时，页面按 CSS 默认的结尾静止画面直接可读。 */
(function () {
  'use strict'

  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)) }

  /* ---------- 语言下拉框：change 即跳转对应语言的同页 URL ---------- */
  var langSel = $('.lang-select')
  if (langSel) {
    langSel.addEventListener('change', function () {
      if (langSel.value) window.location.href = langSel.value
    })
  }

  /* ---------- 锚点平滑滚动（scroll-behavior 全局 smooth 会破 pin 测量） ---------- */
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]')
    if (!a) return
    var hash = a.getAttribute('href')
    if (!hash || hash.length < 2) return
    var el = document.querySelector(hash)
    if (!el) return
    e.preventDefault()
    el.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' })
    history.pushState(null, '', hash)
  })

  /* ---------- 通用出场（无 gsap 时跳过；内容默认可见） ---------- */
  if (!window.gsap || !window.ScrollTrigger) return

  gsap.registerPlugin(ScrollTrigger)
  var mm = gsap.matchMedia()

  mm.add('(prefers-reduced-motion: no-preference)', function () {
    $$('.sec-head, .band-inner, .cta-inner, .page-head').forEach(function (head) {
      var parts = $$('.eyebrow, .ln > i, p', head)
      if (!parts.length) return
      gsap.from(parts, {
        y: 26,
        opacity: 0,
        duration: 0.7,
        stagger: 0.09,
        ease: 'power3.out',
        scrollTrigger: { trigger: head, start: 'top 88%', once: true }
      })
    })

    gsap.from('.cap-row', {
      x: 20,
      opacity: 0,
      duration: 0.55,
      stagger: 0.08,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.cap-list', start: 'top 86%', once: true }
    })

    gsap.from('.iso-col', {
      y: 30,
      opacity: 0,
      duration: 0.75,
        stagger: 0.08,
      ease: 'back.out(1.3)',
      scrollTrigger: { trigger: '.iso', start: 'top 86%', once: true }
    })

    gsap.from('.code-line', {
      y: 18,
      opacity: 0,
      duration: 0.6,
      scrollTrigger: { trigger: '.code-line', start: 'top 90%', once: true }
    })

    gsap.from('.shot img', {
      clipPath: 'inset(0 0 100% 0)',
      scale: 1.06,
      duration: 1.05,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.shot', start: 'top 82%', once: true }
    })

    gsap.from('.steps li', {
      x: 18,
      opacity: 0,
      duration: 0.55,
      stagger: 0.09,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.steps', start: 'top 84%', once: true }
    })

    gsap.from('.dl-row', {
      y: 22,
      opacity: 0,
      duration: 0.6,
      stagger: 0.07,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.dl-list', start: 'top 86%', once: true }
    })

    gsap.from('.log-ver', {
      y: 22,
      opacity: 0,
      duration: 0.6,
      stagger: 0.08,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.log-list', start: 'top 86%', once: true }
    })
  })

  /* ---------- 首页专属：首屏入场 + 一扇窗裂成三扇 ---------- */
  if (!$('.story')) return

  var endOf = function (sel) {
    var el = $(sel)
    if (!el) return { x: 0, y: 0, s: 1 }
    var cs = getComputedStyle(el)
    return {
      x: parseFloat(cs.getPropertyValue('--x')) || 0,
      y: parseFloat(cs.getPropertyValue('--y')) || 0,
      s: parseFloat(cs.getPropertyValue('--s')) || 1
    }
  }

  function setupStory() {
    var caps = gsap.utils.toArray('.story-cap')
    var end = ['.stw-a', '.stw-b', '.stw-c'].map(endOf)
    var narrow = window.matchMedia('(max-width: 900px)').matches
    var flyB = narrow ? 180 : 320
    var flyC = narrow ? -120 : -320
    gsap.set('.stw-a', { x: 0, y: 0, rotation: 0, scale: 1 })
    gsap.set(['.stw-b', '.stw-c'], { x: 0, y: 0, rotation: 0, scale: 1, opacity: 0 })
    gsap.set('.story-tag', { opacity: 0, y: 8 })
    gsap.set(caps, { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 })
    gsap.set(caps[0], { opacity: 1 })

    var tl = gsap.timeline({
      scrollTrigger: {
        trigger: '.story',
        start: 'top top',
        end: '+=230%',
        pin: true,
        scrub: 0.8,
        anticipatePin: 1
      }
    })

    tl.to('.stw-b', { x: flyB, y: -8, scale: 0.84, rotation: 1.6, opacity: 1, duration: 1, ease: 'power2.out' }, 0)
      .to(caps[0], { opacity: 0, y: -8, duration: 0.2 }, 0.45)
      .to(caps[1], { opacity: 1, y: 0, duration: 0.25 }, 0.75)
      .to({}, { duration: 0.35 })
      .to('.stw-c', { x: flyC, y: -4, scale: 0.8, rotation: -1.6, opacity: 1, duration: 1, ease: 'power2.out' })
      .to(caps[1], { opacity: 0, y: -8, duration: 0.2 }, '-=0.55')
      .to(caps[2], { opacity: 1, y: 0, duration: 0.25 }, '-=0.25')
      .to({}, { duration: 0.35 })
      .to(
        ['.stw-a', '.stw-b', '.stw-c'],
        {
          x: function (i) { return end[i].x },
          y: function (i) { return end[i].y },
          scale: function (i) { return end[i].s },
          rotation: 0,
          duration: 1,
          ease: 'power2.inOut'
        }
      )
    tl.to('.story-tag', { opacity: 1, y: 0, duration: 0.4, stagger: 0.08 }, '-=0.3')
    tl.to({}, { duration: 0.5 })
  }

  mm.add('(prefers-reduced-motion: no-preference)', function () {
    gsap
      .timeline({ defaults: { ease: 'power3.out' } })
      .from('.cell-word', { yPercent: 118, duration: 0.9, stagger: 0.1 })
      .from('.cell-meta', { opacity: 0, y: -8, duration: 0.5, stagger: 0.07 }, '-=0.55')
      .from(['.hero-copy', '.hero-cta'], { y: 16, opacity: 0, duration: 0.6, stagger: 0.08 }, '-=0.4')

    setupStory()
  })
})()
