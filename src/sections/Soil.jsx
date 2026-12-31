import { useRef, useState } from 'react'
import { useLang } from '../i18n/hooks'
import { useScrollStory, enter, photoDrift } from '../lib/scrollStory'
import { gsap } from '../lib/scroll'
import { Blossom } from '../components/Blossom'

function heritage(root, desktop) {
  enter(root, root.querySelectorAll('.chronicle-copy > *'), { stagger: 0.1 })
  photoDrift(root.querySelector('.city-arch img'), desktop, 4)
  if (desktop)
    gsap.fromTo(
      root.querySelector('.malli'),
      { yPercent: 12 },
      {
        yPercent: -16,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
      },
    )
}
export default function Soil() {
  const ref = useRef(null)
  const { lang } = useLang()
  const ta = lang === 'ta'
  const [chapter, setChapter] = useState(0)
  useScrollStory(ref, heritage, lang)
  const stories = ta
    ? [
        [
          'மண்',
          'மதுரை கேட்கும்',
          'சாப்பிட்டீங்களா?',
          'காலை மல்லிகை மணம். மாலை கோபுர ஒளி. இடையில் தெருவுக்குத் தெரு ஒலிக்கும் ஒரு கேள்வி. “சாப்பிட்டீங்களா?” அந்த அக்கறையிலிருந்துதான் மருதீஸ்வராவின் கதை தொடங்குகிறது.',
        ],
        [
          'மரபு',
          'வீட்டின்',
          'திண்ணை',
          'வீட்டு வாசலில் அமர்ந்து ஊர்க்கதை பேச ஒரு திண்ணை. வந்தவருக்கு இடம் கொடுக்கும் அந்தப் பழக்கம் எங்கள் உணவுக்கூடத்திலும் தொடர்கிறது.',
        ],
        [
          'இலை',
          'வாழை இலையில்',
          'ஒரு விருந்து',
          'வாழை இலையில் சிறிதளவு ஊறுகாய், சூடான சாதம், மேலே ஒரு கரண்டி சாம்பார். ஒவ்வொன்றுக்கும் ஓர் இடம், ஒவ்வொருவருக்கும் ஒரு பிடித்த சுவை.',
        ],
      ]
    : [
        [
          'The city',
          'A city asks,',
          'Saaptingala?',
          '“Have you eaten?” In Madurai, a neighbour might ask before you’ve even stepped inside. At Marudheeswara, the answer starts with a seat at the table.',
        ],
        [
          'The thinnai',
          'A seat by',
          'the door',
          'In a traditional Tamil home, the thinnai is a raised verandah where a neighbour can sit and talk. Our dining room borrows that small gesture of welcome. There’s always room to pull up a chair.',
        ],
        [
          'The leaf',
          'A place for',
          'every flavour',
          'A dab of pickle at the edge. Hot rice in the middle. A ladle of sambar just as you’re ready for it. On a banana leaf, every little serving finds its place.',
        ],
      ]
  const [, line, em, body] = stories[chapter]
  const pics = ['pillars-hall-1400.webp', 'venue/heritage-room.webp', 'thali-1400.webp']
  return (
    <section id="soil" ref={ref} className="chronicle">
      <div className="city-pair">
        <div className="city-arch">
          <img loading="lazy" src={'/images/' + pics[chapter]} alt={stories[chapter][0]} />
        </div>
        <img
          className="malli"
          loading="lazy"
          src="/images/jasmine-800.webp"
          alt={ta ? 'மதுரை மல்லி' : 'Madurai jasmine'}
        />
      </div>
      <div className="chronicle-copy">
        <p className="chapter-tag">{ta ? 'மதுரை மரபு' : 'Our heritage'}</p>
        <div key={chapter} aria-live="polite" className="page-turn">
          <h2 className="house-title">
            {line}
            <br />
            <em>{em}</em>
          </h2>
          <p>{body}</p>
        </div>
        <div className="story-tabs">
          {stories.map(([name], i) => (
            <button key={name} aria-pressed={i === chapter} onClick={() => setChapter(i)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <Blossom className="story-flower" />
    </section>
  )
}
