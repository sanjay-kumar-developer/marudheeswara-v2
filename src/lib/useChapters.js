import { useScrollStory } from './scrollStory'
import { gsap, ScrollTrigger } from './scroll'

function compose(root, desktop) {
  const groups = [
    [
      '.venue-menu-inner > div:first-child,.promotions-heading,.venue-visit-heading,.review-stage,.guest-review-action',
      0.1,
    ],
    ['.room-strip > *, .dish-info > *, .promo-filters, .venue-visit-aside > *', 0.08],
    ['.cinema-footer-grid, .explore-menu, #reserve', 0.06],
  ]
  for (const [selector, stagger] of groups) {
    const nodes = [...root.querySelectorAll(selector)]
    if (!nodes.length) continue
    for (const node of nodes) {
      gsap.fromTo(
        node,
        { opacity: 0.12, y: desktop ? 48 : 24 },
        {
          opacity: 1,
          y: 0,
          ease: 'power1.out',
          immediateRender: false,
          scrollTrigger: {
            trigger: node,
            start: 'top 99%',
            end: 'top 72%',
            scrub: 0.18,
            invalidateOnRefresh: true,
          },
          stagger,
        },
      )
    }
  }
  const room = root.querySelector('.room-gallery')
  if (room)
    gsap.fromTo(
      '.giant-type',
      { xPercent: -12 },
      {
        xPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: room, start: 'top bottom', end: 'bottom top', scrub: 0.4 },
      },
    )
  const dish = root.querySelector('.dish-frame')
  if (dish)
    gsap.fromTo(
      dish,
      { clipPath: 'inset(10% 12% 10% 12% round 100px)' },
      {
        clipPath: 'inset(0% 0% 0% 0% round 0px)',
        scrollTrigger: { trigger: dish, start: 'top 92%', end: 'top 45%', scrub: 0.25 },
      },
    )
  const steam = root.querySelector('.coffee-loop')
  if (steam)
    ScrollTrigger.create({
      trigger: steam,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (t) => steam.classList.toggle('in-view', t.isActive),
    })
}
export default function useChapters(ref, revision) {
  useScrollStory(ref, compose, revision)
}
