// Clearly labelled concept imagery, never actual advertised offers.
// Shared with the SQLite seed and the static-only preview.
export const demoPromotions = [
  { title: { en: 'A traditional feast', ta: 'பாரம்பரிய விருந்து' }, description: { en: 'A preview of our festive dining stories.', ta: 'விழாக்கால உணவின் முன்னோட்டம்.' }, category: 'event', image: '/images/thali-800.webp' },
  { title: { en: 'Morning at the table', ta: 'காலை உணவு' }, description: { en: 'A glimpse of South Indian breakfast.', ta: 'தென்னிந்திய காலை உணவின் ஓர் பார்வை.' }, category: 'dish', image: '/images/platter-800.webp' },
  { title: { en: 'Flavours of the season', ta: 'பருவத்தின் சுவைகள்' }, description: { en: 'A canvas for seasonal menu announcements.', ta: 'பருவகால உணவுப் பட்டியல் அறிவிப்புகளுக்கான இடம்.' }, category: 'offer', image: '/images/dosa-800.webp' },
  { title: { en: 'Coffee & conversation', ta: 'காபியும் உரையாடலும்' }, description: { en: 'A little moment to share.', ta: 'பகிர்ந்து கொள்ள ஒரு சிறிய தருணம்.' }, category: 'highlight', image: '/images/coffee-dark-800.webp' },
  { title: { en: 'Sweet celebrations', ta: 'இனிய கொண்டாட்டங்கள்' }, description: { en: 'An idea for celebration announcements.', ta: 'கொண்டாட்ட அறிவிப்புகளுக்கான ஒரு மாதிரி.' }, category: 'occasion', image: '/images/jalebi-800.webp' },
  { title: { en: 'From our kitchen', ta: 'எங்கள் சமையலறையிலிருந்து' }, description: { en: 'A showcase of vegetarian flavours.', ta: 'சைவ சுவைகளின் காட்சி.' }, category: 'dish', image: '/images/biryani-800.webp' },
].map((item, i) => ({ ...item, id: 'demo-' + (i + 1), sort: i, sample: true, active: true, startsOn: '', endsOn: '' }))
