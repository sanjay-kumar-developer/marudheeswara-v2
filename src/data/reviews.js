// Public business listing lookup, 27 Dec 2026. A snapshot, NOT a live Google API.
export const googleReviewSnapshot = {
  rating: 4.5,
  count: 1254,
  checked: '27 Dec 2026',
  url: 'https://www.google.com/maps/search/?api=1&query=Marudheeswara%20Madurai&query_place_id=ChIJX99KCwDHADsR3R2VCxGNThY',
}
export const districtReviewsUrl='https://www.district.in/dining/madurai/marudheeswara-1-iyer-bungalow'
// Paraphrases of published District reviews, not quotations or Google reviews.
// Keep the published display names and numerical ratings; no fabricated reviews.
export const sourcedReviews=[
  {author:'Harish',rating:5,text:{en:'Appreciated the inventive vegetarian menu, attentive service and dishes such as saiva paya idli and jackfruit coin parotta. Recommended reserving ahead.',ta:'புதுமையான சைவ உணவுப் பட்டியல், சிறப்பான சேவை, சைவ பாயா இட்லி மற்றும் பலாப்பழ காயின் பரோட்டாவைப் பாராட்டினார். முன்பதிவு செய்யப் பரிந்துரைத்தார்.'}},
  {author:'Abhay',rating:5,text:{en:'A visitor from Mumbai enjoyed the food, location and considerate service, and was pleasantly surprised by the dining experience in Madurai.',ta:'மும்பையிலிருந்து வந்த விருந்தினர் உணவு, அமைவிடம் மற்றும் பணிவான சேவையைப் பாராட்டினார். மதுரையின் உணவு அனுபவம் இனிய ஆச்சரியமாக இருந்ததாகக் கூறினார்.'}},
  {author:'Bhava',rating:5,text:{en:'Enjoyed the food and atmosphere and recommended the restaurant for fine dining with family.',ta:'உணவும் சூழலும் பிடித்திருந்ததாகவும், குடும்பத்துடன் சிறப்பாக உணவருந்த பரிந்துரைப்பதாகவும் கூறினார்.'}},
  {author:'Harikarthikeyan',rating:1,text:{en:'Was disappointed with the seasoning of the signature thali and the oiliness of the fried rice, and felt the meal did not offer good value.',ta:'சிக்னேச்சர் தாலியின் சுவையும் ஃப்ரைடு ரைஸின் எண்ணெய் அளவும் ஏமாற்றமளித்ததாகவும், செலவுக்கு ஏற்ற மதிப்பு இல்லை என்றும் கூறினார்.'}},
].map((r,i)=>({...r,id:'source-'+(i+1),source:'district',sourceUrl:districtReviewsUrl,isSummary:true,published:true,sort:i}))
