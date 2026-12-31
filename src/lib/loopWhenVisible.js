export default function loopWhenVisible(root, video, src) {
  const main = root.closest('main')
  let visible = false
  const show = () => video.classList.add('decoded')
  function sync() {
    if (!visible || document.hidden || main.classList.contains('quiet')) {
      video.pause()
      return
    }
    if (!video.hasAttribute('src')) video.src = src
    video.play().catch(() => {
      if (video.paused) video.classList.remove('decoded')
    })
  }
  video.loop = true
  video.muted = true
  video.addEventListener('playing', show)
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting
      sync()
    },
    { threshold: 0.01 },
  )
  io.observe(root)
  main.addEventListener('ambience', sync)
  document.addEventListener('visibilitychange', sync)
  return () => {
    io.disconnect()
    main.removeEventListener('ambience', sync)
    document.removeEventListener('visibilitychange', sync)
    video.removeEventListener('playing', show)
    video.pause()
    video.loop = false
    video.classList.remove('decoded')
    video.removeAttribute('src')
    video.load()
  }
}
