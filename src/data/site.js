/**
 * site.js — single source of truth for ALL business content.
 *
 * RULE (demo build): we have NO verified business data. Every field that is
 * not confirmed carries `verified: false`. Swapping real data in must take
 * minutes — edit values here only, no component changes needed.
 *
 * TODO before production (see README "Production replacement checklist"):
 *  - confirm Tamil spelling of the name with the client
 *  - replace sample menu with the real menu (+ prices), set showPrices
 *  - set the real WhatsApp number via VITE_DEMO_WHATSAPP
 *  - add verified hours, phone and address when the client confirms them
 */

// IMAGERY GUARD (updated per client request, v5): the client explicitly asked
// for a temple-interior ambience. Allowed: ARCHITECTURE AND LIGHT ONLY —
// pillared halls, corridors, carved doorways, brass lamps and their glow.
// Keep the temple intro free of deity idols, murals, figures and sacred
// symbols. The user-supplied skyline and real restaurant mural photographs
// are explicit exceptions in the public story; see venue.js/image-credits.md.
export const site = {
  name: {
    en: 'Marudheeswara',
    // TODO: confirm Tamil spelling with client
    ta: 'மருதீஸ்வரா',
  },
  area: {
    en: 'Iyer Bungalow, Madurai',
    ta: 'ஐயர் பங்களா, மதுரை',
  },
  cuisine: { en: 'Pure Vegetarian · South Indian', ta: 'தூய சைவம் · தென் இந்தியன்' },
  verified: false,

  // Render prices only when the client confirms them. When false: NO prices
  // and NO price placeholders are rendered anywhere.
  showPrices: false,

  // Demo number for AURA Agency (digits only, country code first).
  // Configure via VITE_DEMO_WHATSAPP in .env — see .env.example.
  // (Optional chaining so the plain Node seed script can import this module.)
  whatsappNumber: import.meta.env?.VITE_DEMO_WHATSAPP || '919876543210',

  // Directions: a search link only — no invented coordinates.
  directionsUrl:
    'https://www.google.com/maps/search/?api=1&query=Marudheeswara+Restaurant+Iyer+Bungalow+Madurai',

  // Opening hours — NOT verified yet. Render nothing invented while null.
  // When confirmed, set e.g. hours: [{ days: {en:'Mon–Sun',ta:'…'}, sessions: ['7:00–11:00','12:00–15:00','18:30–22:00'] }]
  hours: null,

  // Social profiles — none confirmed yet; an empty array renders nothing.
  // Add e.g. { id: 'instagram', label: 'Instagram', url: 'https://…' } when set.
  social: [],

  /* Reservation demo config — SAMPLE until the client confirms real slots.
     Rendered chips are labelled "sample" in the UI. */
  reservation: {
    sample: true,
    days: 14, // date chips: today + the next 13 days
    timeSlots: ['12:00', '12:30', '13:00', '19:00', '19:30', '20:00'],
  },
}

/* ------------------------------------------------------------------ */
/*  SAMPLE MENU — 5 categories. All dishes are common South Indian     */
/*  vegetarian preparations; descriptions are sensory, not factual     */
/*  claims. Flagged sample until the client provides the real menu.    */
/* ------------------------------------------------------------------ */
export const menu = [
  {
    id: 'tiffin',
    sample: true,
    items: [
      {
        id: 'idli',
        name: { en: 'Steamed Idli', ta: 'ஆவி இட்லி' },
        desc: {
          en: 'Cloud-soft rice cakes with coconut chutney and a ladle of sambar.',
          ta: 'மெதுவாக ஆவியில் வேகவைத்த இட்லி, தேங்காய் சட்னி மற்றும் சாம்பாருடன்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'vada',
        name: { en: 'Medu Vada', ta: 'மெது வடை' },
        desc: {
          en: 'Crisp golden rings, fluffy within, still warm from the kadai.',
          ta: 'பொன்நிற மொறுமொறு வடை, உள்ளே மென்மையாக, சூடாக பரிமாறப்படுகிறது.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'pongal',
        name: { en: 'Ghee Pongal', ta: 'நெய் பொங்கல்' },
        desc: {
          en: 'Rice and dal simmered slow, finished with ghee, pepper and cashew.',
          ta: 'அரிசி பருப்பு மெதுவாக வேகவைத்து, நெய், மிளகு, முந்திரியுடன்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'mini-idli',
        name: { en: 'Sambar Mini Idli', ta: 'சாம்பார் மினி இட்லி' },
        desc: {
          en: 'Button idlis bathed in fragrant sambar, a dab of ghee on top.',
          ta: 'மினி இட்லி மணமான சாம்பாரில் மூழ்கி, மேலே நெய் தடவியது.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'kichadi',
        name: { en: 'Rava Kichadi', ta: 'ரவா கிச்சடி' },
        desc: {
          en: 'Soft semolina tossed with ginger, curry leaf and a gentle ghee glow.',
          ta: 'இஞ்சி, கறிவேப்பிலை, நெய் மணத்துடன் மென்மையான ரவா கிச்சடி.',
        },
        price: null, // set when verified, e.g. 40
        era: 'contemporary',
        available: true,
      },
      {
        id: 'upma',
        name: { en: 'Rava Upma', ta: 'ரவா உப்புமா' },
        desc: {
          en: 'Fluffy upma with the honest smell of curry leaf and fresh coconut.',
          ta: 'கறிவேப்பிலை, பச்சை தேங்காய் மணத்துடன் மொறுமொறு உப்புமா.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
    ],
  },
  {
    id: 'meals',
    sample: true,
    items: [
      {
        id: 'leaf-meals',
        name: { en: 'Banana Leaf Meals', ta: 'வாழை இலை மீல்ஸ்' },
        desc: {
          en: 'Rice, sambar, rasam, poriyal, kootu and curd — served the classic way, on a leaf.',
          ta: 'சாதம், சாம்பார், ரசம், பொரியல், கூடு, தயிர் — பாரம்பரியமாக இலையில்.',
        },
        price: null,
        era: 'traditional',
        available: true,
      },
      {
        id: 'sambar-rice',
        name: { en: 'Sambar Rice', ta: 'சாம்பார் சாதம்' },
        desc: {
          en: 'Comfort in a bowl — rice folded through slow-simmered sambar.',
          ta: 'நெடுநேரம் குழைத்த சாம்பாரில் சாதம் — கிண்ணத்தில் ஆறுதல்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'curd-rice',
        name: { en: 'Curd Rice', ta: 'தயிர் சாதம்' },
        desc: {
          en: 'Cooling curd rice with a tempering of mustard, ginger and curry leaf.',
          ta: 'கடுகு, இஞ்சி, கறிவேப்பிலை தாளித்த குளிர்ச்சியான தயிர் சாதம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'rasam-rice',
        name: { en: 'Rasam Rice', ta: 'ரசம் சாதம்' },
        desc: {
          en: 'Peppery, tamarind-bright rasam over hot rice — clears the head, warms the heart.',
          ta: 'மிளகு, புளிச்சுவை ரசம் சூடான சாதத்தில் — மனதுக்கு இதம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'kootu',
        name: { en: 'Vegetable Kootu', ta: 'காய்கறி கூடு' },
        desc: {
          en: 'Lentil-soft vegetables in coconut gravy, gentle and grounding.',
          ta: 'பருப்பும் காய்கறியும் தேங்காய் சாற்றில் — மென்மையான சுவை.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
    ],
  },
  {
    id: 'dosa',
    sample: true,
    items: [
      {
        id: 'masala-dosa',
        name: { en: 'Masala Dosa', ta: 'மசால் தோசை' },
        desc: {
          en: 'Lace-edged and golden, wrapped around potato masala with ghee.',
          ta: 'தங்க நிறம், விளிம்பு மொறுமொறு, உள்ளே நெய் உருளைக்கிழங்கு மசால்.',
        },
        price: null,
        era: 'traditional',
        available: true,
      },
      {
        id: 'ghee-roast',
        name: { en: 'Ghee Roast', ta: 'நெய் ரோஸ்ட்' },
        desc: {
          en: 'Paper-thin, crackling at the edges, glossy with ghee.',
          ta: 'மெல்லிய, விளிம்பு சிரசிரக்க, நெய் பளபளக்கும் ரோஸ்ட்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'podi-dosa',
        name: { en: 'Podi Dosa', ta: 'பொடி தோசை' },
        desc: {
          en: 'Dusted with gunpowder podi and a slick of sesame oil — bold and toasty.',
          ta: 'மிளகு பொடி தூவி, எள் எண்ணெய் தடவி — காரமான மணம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'rava-dosa',
        name: { en: 'Rava Dosa', ta: 'ரவா தோசை' },
        desc: {
          en: 'Lacy, crackled net of semolina with cumin and green chilli.',
          ta: 'சீரகம், பச்சை மிளகாயுடன் வலைப்போல மொறுமொறு ரவா தோசை.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: false,
      },
      {
        id: 'uthappam',
        name: { en: 'Onion Uthappam', ta: 'வெங்காய ஊத்தாப்பம்' },
        desc: {
          en: 'Thick, pillowy and studded with sweet onion and coriander.',
          ta: 'தடிமனாக, வெங்காயம் கொத்தமல்லியுடன் மெத்தையான ஊத்தாப்பம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'contemporary',
        available: true,
      },
    ],
  },
  {
    id: 'rice',
    sample: true,
    items: [
      {
        id: 'veg-biryani',
        name: { en: 'Vegetable Biryani', ta: 'காய்கறி பிரியாணி' },
        desc: {
          en: 'Long-grain rice layered with garden vegetables and whole spices.',
          ta: 'நீள அரிசி, காய்கறிகள், மொத்த மசாலாக்களுடன் அடுக்கி வைத்தது.',
        },
        price: null,
        era: 'contemporary',
        available: true,
      },
      {
        id: 'lemon-rice',
        name: { en: 'Lemon Rice', ta: 'எலுமிச்சை சாதம்' },
        desc: {
          en: 'Sunlight on a plate — turmeric rice brightened with fresh lemon.',
          ta: 'மஞ்சள் சாதத்தில் புதிய எலுமிச்சை — தட்டில் சூரிய ஒளி.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'puliyodarai',
        name: { en: 'Tamarind Rice', ta: 'புளியோதரை' },
        desc: {
          en: 'Tangy tamarind rice with peanut crunch and curry-leaf tempering.',
          ta: 'புளி சாதம், நிலக்கடலை மொறுமொறு, கறிவேப்பிலை தாளித்தது.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'coconut-rice',
        name: { en: 'Coconut Rice', ta: 'தேங்காய் சாதம்' },
        desc: {
          en: 'Fresh-scraped coconut and cashew folded through soft rice.',
          ta: 'பச்சை தேங்காய், முந்திரியுடன் மென்மையான சாதம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'curry-rice',
        name: { en: 'Kurma & Steamed Rice', ta: 'குழம்பு & ஆவி சாதம்' },
        desc: {
          en: 'Creamy vegetable kurma ladled over hot, separate grains of rice.',
          ta: 'குழைவான காய்கறி குழம்பு, சூடான மொறுமொறு சாதத்தில்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'contemporary',
        available: true,
      },
    ],
  },
  {
    id: 'sweets',
    sample: true,
    items: [
      {
        id: 'filter-coffee',
        name: { en: 'Filter Coffee', ta: 'காபி' },
        desc: {
          en: 'Slow-dripped decoction and hot milk, frothed between tumbler and davara.',
          ta: 'மெதுவாக இறங்கிய டிகாக்ஷன், சூடான பாலுடன், டம்ளர்-தட்டில் பதமாக.',
        },
        price: null,
        era: 'traditional',
        available: true,
      },
      {
        id: 'jalebi',
        name: { en: 'Jalebi', ta: 'ஜிலேபி' },
        desc: {
          en: 'Spirals fried to a crisp shine, soaked in just enough syrup.',
          ta: 'சுருள் சுருளாக பொறித்து, சர்க்கரைப் பாகில் நனைத்தது.',
        },
        price: null, // set when verified, e.g. 40
        era: 'contemporary',
        available: true,
      },
      {
        id: 'mysore-pak',
        name: { en: 'Mysore Pak', ta: 'மைசூர் பாகு' },
        desc: {
          en: 'Ghee-rich squares that dissolve on the tongue, warm and honeyed.',
          ta: 'நெய் நிறைந்த மைசூர் பாகு — நாக்கில் கரையும் இனிப்பு.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'payasam',
        name: { en: 'Payasam', ta: 'பாயசம்' },
        desc: {
          en: 'Slow-cooked vermicelli payasam with cardamom, raisin and cashew.',
          ta: 'ஏலக்காய், திராட்சை, முந்திரியுடன் மெதுவாக காய்ச்சிய பாயசம்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'traditional',
        available: true,
      },
      {
        id: 'badam-milk',
        name: { en: 'Badam Milk', ta: 'பாதாம் பால்' },
        desc: {
          en: 'Chilled almond milk, saffron-flecked and lightly sweet.',
          ta: 'குளிர்ந்த பாதாம் பால், குங்குமப்பூ தூறலுடன்.',
        },
        price: null, // set when verified, e.g. 40
        era: 'contemporary',
        available: true,
      },
    ],
  },
]

/* ------------------------------------------------------------------ */
/*  FEATURED — 6 image-led cards. Images are demo stock (see credits). */
/* ------------------------------------------------------------------ */
export const featured = [
  {
    id: 'f-masala-dosa',
    menuId: 'masala-dosa',
    image: { src: '/images/dosa-800.webp', src2: '/images/dosa-1400.webp', w: 800, h: 1000, alt: { en: 'Masala dosa folded on a plate with chutney, sambar and ghee', ta: 'சட்னி, சாம்பாருடன் மடித்த மசால் தோசை' } },
    name: { en: 'Ghee Masala Dosa', ta: 'நெய் மசால் தோசை' },
    line: { en: 'Crackling bronze, folded around peppered potato.', ta: 'மொறுமொறு தோசை, மிளகு உருளைக்கிழங்கு மசாலுடன்.' },
  },
  {
    id: 'f-platter',
    menuId: 'idli',
    image: { src: '/images/platter-800.webp', src2: '/images/platter-1400.webp', w: 800, h: 474, alt: { en: 'Idli, vada and sambar served with chutneys', ta: 'இட்லி, வடை, சாம்பார் மற்றும் சட்னிகள்' } },
    name: { en: 'Idli · Vada · Sambar', ta: 'இட்லி · வடை · சாம்பார்' },
    line: { en: 'The morning trio, soft crisp and steaming.', ta: 'காலை உணவின் மூன்று சுவைகள்.' },
  },
  {
    id: 'f-biryani',
    menuId: 'veg-biryani',
    image: { src: '/images/biryani-800.webp', src2: '/images/biryani-1400.webp', w: 800, h: 911, alt: { en: 'Vegetable biryani served in a brass handi', ta: 'பித்தளை பாத்திரத்தில் காய்கறி பிரியாணி' } },
    name: { en: 'Vegetable Biryani', ta: 'காய்கறி பிரியாணி' },
    line: { en: 'Layered in a brass handi, opened at the table.', ta: 'பித்தளை பாத்திரத்தில் அடுக்கி, மேசையில் திறக்கிறோம்.' },
  },
  {
    id: 'f-kurma',
    menuId: 'curry-rice',
    image: { src: '/images/curry-rice-800.webp', src2: '/images/curry-rice-1400.webp', w: 800, h: 1066, alt: { en: 'Vegetable kurma with steamed rice', ta: 'ஆவி சாதத்துடன் காய்கறி குழம்பு' } },
    name: { en: 'Kurma & Rice', ta: 'குழம்பு & சாதம்' },
    line: { en: 'Coconut gravy, gentle heat, endless comfort.', ta: 'தேங்காய் குழம்பு — மிதமான காரம், முடிவில்லா ஆறுதல்.' },
  },
  {
    id: 'f-jalebi',
    menuId: 'jalebi',
    image: { src: '/images/jalebi-800.webp', src2: '/images/jalebi-1400.webp', w: 800, h: 1235, alt: { en: 'Glossy jalebi spirals garnished with rose and pistachio', ta: 'ரோஜா, பிஸ்தாவுடன் ஜிலேபி சுருள்கள்' } },
    name: { en: 'Warm Jalebi', ta: 'சூடான ஜிலேபி' },
    line: { en: 'Syrup-shined spirals for a sweet day.', ta: 'பாகு பளபளக்கும் ஜிலேபி — இனிய நாளுக்கு.' },
  },
  {
    id: 'f-coffee',
    menuId: 'filter-coffee',
    image: { src: '/images/coffee-800.webp', src2: '/images/coffee-1400.webp', w: 800, h: 800, alt: { en: 'South Indian filter coffee in a steel tumbler and davara', ta: 'டம்ளர்-தட்டில் தென் இந்திய காபி' } },
    name: { en: 'Filter Coffee', ta: 'டிகாக்ஷன் காபி' },
    line: { en: 'Poured tall between tumbler and davara.', ta: 'டம்ளரில் இருந்து தட்டிற்கு உயரமாக ஊற்றி.' },
  },
]

/* ------------------------------------------------------------------ */
/*  GALLERY "Moments" — food, texture, ambience. Demo imagery.         */
/* ------------------------------------------------------------------ */
export const gallery = [
  {
    id: 'g-samosa',
    image: { src: '/images/samosa-800.webp', src2: '/images/samosa-1400.webp', w: 800, h: 533, alt: { en: 'Samosas with green chutney and pomegranate', ta: 'பச்சை சட்னியுடன் சமோசா' } },
    caption: { en: 'Tiffin hour', ta: 'டிபன் நேரம்' },
    span: 'wide',
  },
  {
    id: 'g-leaf',
    image: { src: '/images/leaf-800.webp', src2: '/images/leaf-1400.webp', w: 800, h: 1066, alt: { en: 'Close-up of a fresh banana leaf', ta: 'பச்சை வாழை இலை நெருக்கமான பார்வை' } },
    caption: { en: 'The leaf is the plate', ta: 'இலையே தட்டு' },
    span: 'tall',
  },
  {
    id: 'g-brass',
    image: { src: '/images/brass-800.webp', src2: '/images/brass-1400.webp', w: 800, h: 800, alt: { en: 'Hammered brass vessels in warm light', ta: 'சூடான வெளிச்சத்தில் பித்தளை பாத்திரங்கள்' } },
    caption: { en: 'Brass, kept bright', ta: 'பளபளக்கும் பித்தளை' },
    span: 'sq',
  },
  {
    id: 'g-coffee-dark',
    image: { src: '/images/coffee-dark-800.webp', src2: '/images/coffee-dark-1400.webp', w: 800, h: 800, alt: { en: 'Filter coffee on a dark wooden table with scattered beans', ta: 'இருண்ட மர மேசையில் காபி' } },
    caption: { en: 'First pour', ta: 'முதல் ஊற்று' },
    span: 'sq',
  },
  {
    id: 'g-jasmine',
    image: { src: '/images/jasmine-800.webp', src2: '/images/jasmine-1400.webp', w: 800, h: 520, alt: { en: 'White jasmine flowers with raindrops', ta: 'மழைத்துளியுடன் மல்லிகை' } },
    caption: { en: 'Malligai mornings', ta: 'மல்லிகை காலைகள்' },
    span: 'wide',
  },
  {
    id: 'g-marigold',
    image: { src: '/images/marigold-800.webp', src2: '/images/marigold-1400.webp', w: 800, h: 531, alt: { en: 'A single orange marigold in focus', ta: 'ஒற்றை சாமந்தி மலர்' } },
    caption: { en: 'A spot of saffron', ta: 'செம்மஞ்சள் துளி' },
    span: 'wide',
  },
  {
    id: 'g-ambience',
    image: { src: '/images/ambience-800.webp', src2: '/images/ambience-1400.webp', w: 800, h: 533, alt: { en: 'Warm restaurant interior with wooden ceilings and pendant lights', ta: 'மர கூரை, தொங்கு விளக்குகளுடன் உணவக உள்ளேறும் இடம்' } },
    caption: { en: 'The room at dusk · sample', ta: 'அந்தி நேர மண்டபம் · மாதிரி' },
    span: 'wide',
  },
  {
    id: 'g-leaf-veins',
    image: { src: '/images/leaf-veins-800.webp', src2: '/images/leaf-veins-1400.webp', w: 800, h: 1422, alt: { en: 'Parallel veins of a green leaf in detail', ta: 'இலையின் நரம்புகள் விரிவாக' } },
    caption: { en: 'Veins of the leaf', ta: 'இலையின் நரம்புகள்' },
    span: 'tall',
  },
]

/* About section image */
export const aboutImage = {
  src: '/images/thali-800.webp',
  src2: '/images/thali-1400.webp',
  w: 800,
  h: 530,
  alt: {
    en: 'A South Indian vegetarian meal served on a banana leaf',
    ta: 'வாழை இலையில் தென் இந்திய சைவ உணவு',
  },
}

/* Hero poster (3D backdrop + static fallback) */
export const heroPoster = {
  src: '/images/leaf-veins-800.webp',
  src2: '/images/leaf-veins-1400.webp',
  w: 800,
  h: 533,
  alt: {
    en: 'Close view of a banana leaf',
    ta: 'மங்கலான வெளிச்சத்தில் இலையில் இட்லி',
  },
}
