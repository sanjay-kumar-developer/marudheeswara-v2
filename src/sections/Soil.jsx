import { useRef, useState, useCallback } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { useScrollStory, enter, photoDrift } from '../lib/scrollStory'
import { gsap } from '../lib/scroll'
import Lightbox from '../components/Lightbox'
import { venuePhotos } from '../data/venue'

const details = [
  {id:'art',photo:0,className:'detail-art',en:{tab:'Art & memory',title:'The walls tell a story.',body:'Narrative wall art and historical motifs turn the room into a conversation with Tamil culture. There is something to notice, even before the first plate arrives.'},ta:{tab:'கலை & நினைவு',title:'சுவர்கள் சொல்லும் கதைகள்.',body:'சுவர் ஓவியங்களும் பாரம்பரிய வடிவங்களும் தமிழ்ப் பண்பாட்டை நினைவூட்டுகின்றன. உணவு வருவதற்கு முன்பே ரசிக்க நிறைய இருக்கிறது.'}},
  {id:'light',photo:1,className:'detail-light',en:{tab:'Light & texture',title:'Warmth, drawn in light.',body:'Layered chandeliers, curved lighting and the woven ceiling soften the room. The earthy wall colours and wood bring an intimacy to the contemporary space.'},ta:{tab:'ஒளி & வேலைப்பாடு',title:'ஒளியில் பிறக்கும் வெம்மை.',body:'அடுக்கான விளக்குகள், வளைந்த ஒளிக்கோடுகள், பின்னல் கூரை ஆகியவை அறைக்கு மென்மை தருகின்றன. மண்நிறச் சுவர்களும் மரமும் நெருக்கமான சூழலை உருவாக்குகின்றன.'}},
  {id:'table',photo:0,className:'detail-table',en:{tab:'The table',title:'Craft within reach.',body:'Earth-toned ceramic vessels, cane and muted green upholstery make the dining table part of the setting. Everyday details carry the warmth of tradition.'},ta:{tab:'உணவு மேசை',title:'கைக்கு எட்டும் கைவினை.',body:'மண்நிறப் பாத்திரங்கள், பிரம்பு மற்றும் மென்மையான பச்சை இருக்கைகள் உணவு மேசையைச் சூழலின் ஒரு பகுதியாக்குகின்றன. அன்றாட விவரங்களில் பாரம்பரியத்தின் வெம்மை தெரிகிறது.'}},
  {id:'room',photo:2,className:'detail-room',en:{tab:'A quiet corner',title:'A moment to slow down.',body:'Framed artwork, greenery and the gentler corners of the dining room invite you to settle in and enjoy the company at your table.'},ta:{tab:'அமைதியான மூலை',title:'நிதானமாக ரசிக்கும் தருணம்.',body:'கலைப்படங்கள், பசுமைச் செடிகள் மற்றும் அமைதியான இருக்கைகள் உங்களை அமர்ந்து அன்பானவர்களுடன் நேரத்தை ரசிக்க அழைக்கின்றன.'}},
]
function experienceStory(root, desktop) {
  const intro=root.querySelector('.venue-story-intro')
  enter(intro,intro.querySelectorAll('[data-arrive]'),{stagger:.13,start:'top 86%'})
  const roots=root.querySelector('.venue-roots')
  enter(roots,roots.querySelectorAll('[data-arrive]'),{stagger:.11})
  roots.querySelectorAll('[data-drift]').forEach(img=>photoDrift(img,desktop,3))
  const culture=root.querySelector('.sangam-culture')
  culture.querySelectorAll('figure').forEach(figure => {
    enter(figure, figure.querySelectorAll('[data-arrive]'), {y:22, start:'top 90%'})
    photoDrift(figure.querySelector('img'),desktop,3)
  })
  const detail=root.querySelector('.venue-detail')
  enter(detail,detail.querySelectorAll('[data-arrive]'),{stagger:.12,y:20})
  if(desktop) {
    gsap.fromTo(root.querySelector('.venue-roots-caption'),{y:18},{y:-12,ease:'none',scrollTrigger:{trigger:roots,start:'top bottom',end:'bottom top',scrub:.55}})
  }
}
export default function Soil(){
  const {lang}=useLang()
  const ta=lang==='ta'
  const ref=useRef(null)
  const [active,setActive]=useState(0)
  const [lightbox,setLightbox]=useState(-1)
  const close=useCallback(()=>setLightbox(-1),[])
  useScrollStory(ref,experienceStory,lang)
  const d=details[active], photo=venuePhotos[d.photo], words=d[lang]??d.en
  const choose=(i)=>setActive((i+details.length)%details.length)
  return <section id="soil" className="venue-story" ref={ref} aria-labelledby="venue-story-title">
    <div className="venue-story-intro venue-wrap">
      <div data-arrive>
        <p className="venue-eyebrow"><span className="venue-line"/>{ta?'மதுரையின் மண்ணும் மரபும்':'Tradition & heritage'}</p>
        <h2 id="venue-story-title" className="venue-display">{ta?<>மண்ணின் கதைகள்.<br/><em>மரபின் அழகு.</em></>:<>A city of stories.<br/><em>A room that remembers.</em></>}</h2>
      </div>
      <div data-arrive className="venue-story-intro-side">
        <p>{ta?'மதுரையின் மரபு உணவில் மட்டும் இல்லை. கலை, கட்டிட வடிவம், ஒளி, மனிதர்களின் அன்பு ஆகியவற்றிலும் அது வாழ்கிறது. அந்த உணர்வுக்கு மருதீஸ்வராவில் ஒரு இடம் இருக்கிறது.':'Madurai’s heritage is more than its cuisine. It lives in its art, its architecture, its light and the warmth of its people. At Marudheeswara, that feeling has a place at the table.'}</p>
      </div>
    </div>
    <div className="venue-roots venue-wrap">
      <figure className="venue-city-image" data-arrive>
        <div className="venue-photo-mask"><img data-drift src="/images/hero-madurai.webp" srcSet="/images/hero-madurai-800.webp 800w, /images/hero-madurai.webp 1672w" sizes="(min-width:850px) 55vw,100vw" width="1672" height="941" alt={ta?'மதுரையின் இரவுநேர நகரக் காட்சி':'Madurai’s illuminated cityscape at dusk'} loading="lazy" decoding="async"/></div>
        <figcaption>{ta?'மதுரை · நகரத்தின் அடையாளம்':'Madurai · The city that inspires us'}</figcaption>
      </figure>
      <figure className="venue-roots-image" data-arrive>
        <div className="venue-photo-mask"><img data-drift src="/images/venue/heritage-room.webp" width="800" height="600" alt={venuePhotos[1].image.alt[lang]} loading="lazy" decoding="async"/></div>
        <figcaption>{ta?'மருதீஸ்வரா · கலை நிறைந்த உணவுக்கூடம்':'Marudheeswara · A room shaped by culture'}</figcaption>
      </figure>
      <div className="venue-roots-caption" data-arrive><span lang="ta">மண்ணின் மணம்</span><p>{ta?'பழமையின் நினைவும் இன்றைய அழகும் சந்திக்கும் இடம்.':'The memory of the old city, in a contemporary room.'}</p></div>
    </div>
    <div className="sangam-culture venue-wrap">
      <figure className="sangam-culture-wide">
        <div className="venue-photo-mask"><img src="/images/pillars-hall-1400.webp" srcSet="/images/pillars-hall-800.webp 800w, /images/pillars-hall-1400.webp 1400w" sizes="(min-width:900px) 56vw, 100vw" width="1400" height="900" alt={ta?'திருமலை நாயக்கர் மஹாலின் தூண்களும் கூரையும்':'Pillars and ceiling of Thirumalai Nayakkar Mahal, Madurai'} loading="lazy" decoding="async"/></div>
        <figcaption data-arrive><h3>{ta?'கல்லில் ஒரு கதை':'Architecture as memory'}</h3><p>{ta?'மதுரையின் தூண்கள், வளைவுகள், கைவினை — இன்றும் அழகுக்கு ஒரு மொழியாக இருக்கின்றன.':'The city’s columns, arches and craftsmanship are a language of beauty that endures.'}</p><a href="https://commons.wikimedia.org/wiki/File:S-TN-23_Thirumalai_Naicker_Palace_Pillars_and_Ceiling_Perspective.jpg" target="_blank" rel="noreferrer">Madhuranthakan Jagadeesan · CC BY-SA 4.0</a></figcaption>
      </figure>
      <figure className="sangam-culture-small">
        <div className="venue-photo-mask"><img src="/images/jasmine-800.webp" width="800" height="800" alt={ta?'மல்லிகை மலர்கள்':'Jasmine flowers'} loading="lazy" decoding="async"/></div>
        <figcaption data-arrive><h3>{ta?'மண்ணின் மணம்':'The fragrance of home'}</h3><p>{ta?'மல்லிகையின் மணமும் அன்றாட வாழ்வின் அன்பும் மதுரையின் நினைவுகள்.':'Jasmine and the warmth of everyday life evoke memories of Madurai.'}</p></figcaption>
      </figure>
    </div>
    <div className="venue-detail" id="interiors">
      <div className="venue-wrap venue-detail-heading" data-arrive>
        <div><p className="venue-eyebrow"><span className="venue-line"/>{ta?'உள்ளே ஒரு பார்வை':'A closer look'}</p><h2 className="venue-display">{ta?<>ஒவ்வொரு விவரத்திலும் <em>ஒரு மரபு.</em></>:<>A room with <em>stories.</em></>}</h2></div>
        <p>{ta?'கலை, ஒளி, உணவு மேசை — உணவுக்கூடத்தின் விவரங்களை ஆராயுங்கள்.':'Explore the art, the light and the details that shape the dining experience.'}</p>
      </div>
      <div className="venue-wrap venue-detail-grid" data-arrive>
        <div className="venue-viewfinder">
          <img key={d.id} className={'venue-detail-photo '+d.className} src={photo.image.src} alt={photo.image.alt[lang]} width={photo.image.w} height={photo.image.h} loading="lazy" decoding="async"/>
          <button className="venue-view-expand" type="button" onClick={()=>setLightbox(d.photo)} aria-label={ta?'முழுப் படத்தைப் பார்க்க':'View full interior photograph'}><Expand size={18}/></button>
        </div>
        <div className="venue-detail-content">
          <div className="venue-detail-tabs" role="group" aria-label={ta?'உணவுக்கூடத்தின் விவரங்கள்':'Interior details'}>
            {details.map((item,i)=><button key={item.id} type="button" aria-pressed={i===active} onClick={()=>choose(i)}>{(item[lang]??item.en).tab}<ArrowUpRight size={15}/></button>)}
          </div>
          <div className="venue-detail-description" aria-live="polite" key={d.id}>
            <h3>{words.title}</h3><p>{words.body}</p>
          </div>
          <div className="venue-detail-controls">
            <button type="button" onClick={()=>choose(active-1)} aria-label={ta?'முந்தைய விவரம்':'Previous interior detail'}><ChevronLeft size={20}/></button>
            <button type="button" onClick={()=>choose(active+1)} aria-label={ta?'அடுத்த விவரம்':'Next interior detail'}><ChevronRight size={20}/></button>
          </div>
        </div>
      </div>
    </div>
    {lightbox>=0&&<Lightbox photos={venuePhotos} index={lightbox} onClose={close} onNavigate={setLightbox}/>}
  </section>
}
