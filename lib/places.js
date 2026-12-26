/**
 * Place knowledge for search.
 *
 * The catalogue covers 41 stays, so people often ask for a city we do not have
 * (Bangalore, London, Delhi...). This file knows the city, the state and the
 * country behind the names people type, including the common alternate names,
 * so search can say "no stays in Bangalore yet" and then show Karnataka stays
 * instead of something unrelated from another country.
 *
 * The places the catalogue actually covers are built from data/listings.js, so
 * adding a stay adds its city, state and country here automatically. The extras
 * below are places people ask for that we do not cover yet.
 */
const listings = require('../data/listings');

// Other names people use for places the catalogue already covers.
const CITY_ALIASES = {
  Alibaug: ['alibag'],
  Alleppey: ['alappuzha'],
  Chittorgarh: ['chittor'],
  Coorg: ['kodagu', 'madikeri'],
  Eisenach: ['wartburg'],
  Kaza: ['spiti'],
  Kochi: ['cochin', 'ernakulam'],
  Lisbon: ['lisboa'],
  Mumbai: ['bombay'],
  Nashik: ['nasik'],
  'New York': ['nyc', 'new york city', 'manhattan'],
  Schwangau: ['neuschwanstein'],
  Shimla: ['simla']
};

const REGION_ALIASES = {
  'Andhra Pradesh': ['andhra'],
  Bavaria: ['bayern'],
  'Himachal Pradesh': ['himachal'],
  'Ile-de-France': ['ile de france'],
  'Jammu and Kashmir': ['kashmir'],
  'Saint Petersburg': ['st petersburg', 'saint petersburg'],
  'Tamil Nadu': ['tamilnadu'],
  Uttarakhand: ['uttaranchal']
};

const COUNTRY_ALIASES = {
  India: ['bharat'],
  Germany: ['deutschland'],
  'United Arab Emirates': ['uae', 'emirates'],
  'United Kingdom': ['uk', 'great britain', 'britain'],
  'United States': ['usa', 'united states of america', 'america']
};

// States and regions people ask for that the catalogue does not cover yet.
const EXTRA_REGIONS = [
  { region: 'Andhra Pradesh', country: 'India', aliases: ['andhra'] },
  { region: 'Arunachal Pradesh', country: 'India' },
  { region: 'Assam', country: 'India' },
  { region: 'Bihar', country: 'India' },
  { region: 'Chhattisgarh', country: 'India' },
  { region: 'Haryana', country: 'India' },
  { region: 'Jharkhand', country: 'India' },
  { region: 'Ladakh', country: 'India' },
  { region: 'Madhya Pradesh', country: 'India', aliases: ['mp'] },
  { region: 'Manipur', country: 'India' },
  { region: 'Meghalaya', country: 'India' },
  { region: 'Mizoram', country: 'India' },
  { region: 'Nagaland', country: 'India' },
  { region: 'Odisha', country: 'India', aliases: ['orissa'] },
  { region: 'Puducherry', country: 'India', aliases: ['pondicherry'] },
  { region: 'Punjab', country: 'India' },
  { region: 'Sikkim', country: 'India' },
  { region: 'Tripura', country: 'India' },
  { region: 'West Bengal', country: 'India', aliases: ['bengal'] },
  { region: 'England', country: 'United Kingdom' },
  { region: 'Scotland', country: 'United Kingdom' },
  { region: 'Wales', country: 'United Kingdom' },
  { region: 'Bali', country: 'Indonesia' }
];

// Cities people ask for that the catalogue does not have yet. Each one is
// mapped to its state and country so search can point at real nearby stays.
const EXTRA_CITIES = [
  // India
  { city: 'Bangalore', region: 'Karnataka', country: 'India', aliases: ['bengaluru', 'banglore'] },
  { city: 'Mysore', region: 'Karnataka', country: 'India', aliases: ['mysuru'] },
  { city: 'Mangalore', region: 'Karnataka', country: 'India', aliases: ['mangaluru'] },
  { city: 'Hubli', region: 'Karnataka', country: 'India', aliases: ['hubballi'] },
  { city: 'Belgaum', region: 'Karnataka', country: 'India', aliases: ['belagavi'] },
  { city: 'Shimoga', region: 'Karnataka', country: 'India', aliases: ['shivamogga'] },
  { city: 'Udupi', region: 'Karnataka', country: 'India' },
  { city: 'Hampi', region: 'Karnataka', country: 'India' },
  { city: 'Gokarna', region: 'Karnataka', country: 'India' },
  { city: 'Kabini', region: 'Karnataka', country: 'India' },
  { city: 'Chennai', region: 'Tamil Nadu', country: 'India', aliases: ['madras'] },
  { city: 'Ooty', region: 'Tamil Nadu', country: 'India', aliases: ['udhagamandalam', 'udhagai'] },
  { city: 'Kodaikanal', region: 'Tamil Nadu', country: 'India', aliases: ['kodai'] },
  { city: 'Madurai', region: 'Tamil Nadu', country: 'India' },
  { city: 'Coimbatore', region: 'Tamil Nadu', country: 'India' },
  { city: 'Coonoor', region: 'Tamil Nadu', country: 'India' },
  { city: 'Yercaud', region: 'Tamil Nadu', country: 'India' },
  { city: 'Kanyakumari', region: 'Tamil Nadu', country: 'India' },
  { city: 'Puducherry', region: 'Puducherry', country: 'India', aliases: ['pondicherry', 'pondy'] },
  { city: 'Thiruvananthapuram', region: 'Kerala', country: 'India', aliases: ['trivandrum'] },
  { city: 'Kozhikode', region: 'Kerala', country: 'India', aliases: ['calicut'] },
  { city: 'Thrissur', region: 'Kerala', country: 'India', aliases: ['trichur'] },
  { city: 'Wayanad', region: 'Kerala', country: 'India' },
  { city: 'Varkala', region: 'Kerala', country: 'India' },
  { city: 'Delhi', region: 'Delhi', country: 'India', aliases: ['new delhi'] },
  { city: 'Gurgaon', region: 'Haryana', country: 'India', aliases: ['gurugram'] },
  { city: 'Jaipur', region: 'Rajasthan', country: 'India' },
  { city: 'Jodhpur', region: 'Rajasthan', country: 'India' },
  { city: 'Pushkar', region: 'Rajasthan', country: 'India' },
  { city: 'Mount Abu', region: 'Rajasthan', country: 'India' },
  { city: 'Pune', region: 'Maharashtra', country: 'India' },
  { city: 'Nagpur', region: 'Maharashtra', country: 'India' },
  { city: 'Lonavala', region: 'Maharashtra', country: 'India' },
  { city: 'Mahabaleshwar', region: 'Maharashtra', country: 'India' },
  { city: 'Ahmedabad', region: 'Gujarat', country: 'India' },
  { city: 'Surat', region: 'Gujarat', country: 'India' },
  { city: 'Vadodara', region: 'Gujarat', country: 'India', aliases: ['baroda'] },
  { city: 'Kolkata', region: 'West Bengal', country: 'India', aliases: ['calcutta'] },
  { city: 'Darjeeling', region: 'West Bengal', country: 'India' },
  { city: 'Siliguri', region: 'West Bengal', country: 'India' },
  { city: 'Varanasi', region: 'Uttar Pradesh', country: 'India', aliases: ['banaras', 'kashi'] },
  { city: 'Lucknow', region: 'Uttar Pradesh', country: 'India' },
  { city: 'Noida', region: 'Uttar Pradesh', country: 'India' },
  { city: 'Amritsar', region: 'Punjab', country: 'India' },
  { city: 'Chandigarh', region: 'Chandigarh', country: 'India' },
  { city: 'Dharamshala', region: 'Himachal Pradesh', country: 'India', aliases: ['mcleod ganj', 'mcleodganj'] },
  { city: 'Kullu', region: 'Himachal Pradesh', country: 'India' },
  { city: 'Bir', region: 'Himachal Pradesh', country: 'India', aliases: ['bir billing'] },
  { city: 'Leh', region: 'Ladakh', country: 'India' },
  { city: 'Dehradun', region: 'Uttarakhand', country: 'India' },
  { city: 'Mussoorie', region: 'Uttarakhand', country: 'India' },
  { city: 'Haridwar', region: 'Uttarakhand', country: 'India' },
  { city: 'Jim Corbett', region: 'Uttarakhand', country: 'India', aliases: ['corbett'] },
  { city: 'Visakhapatnam', region: 'Andhra Pradesh', country: 'India', aliases: ['vizag'] },
  { city: 'Vijayawada', region: 'Andhra Pradesh', country: 'India' },
  { city: 'Tirupati', region: 'Andhra Pradesh', country: 'India' },
  { city: 'Araku', region: 'Andhra Pradesh', country: 'India' },
  { city: 'Bhubaneswar', region: 'Odisha', country: 'India' },
  { city: 'Puri', region: 'Odisha', country: 'India' },
  { city: 'Guwahati', region: 'Assam', country: 'India' },
  { city: 'Shillong', region: 'Meghalaya', country: 'India' },
  { city: 'Gangtok', region: 'Sikkim', country: 'India' },
  { city: 'Panaji', region: 'Goa', country: 'India', aliases: ['panjim'] },
  { city: 'Palolem', region: 'Goa', country: 'India' },

  // Rest of the world
  { city: 'London', region: 'England', country: 'United Kingdom' },
  { city: 'Manchester', region: 'England', country: 'United Kingdom' },
  { city: 'Rome', region: 'Lazio', country: 'Italy' },
  { city: 'Venice', region: 'Veneto', country: 'Italy' },
  { city: 'Florence', region: 'Tuscany', country: 'Italy' },
  { city: 'Milan', region: 'Lombardy', country: 'Italy' },
  { city: 'Barcelona', region: 'Catalonia', country: 'Spain' },
  { city: 'Madrid', region: 'Madrid', country: 'Spain' },
  { city: 'Amsterdam', region: 'North Holland', country: 'Netherlands' },
  { city: 'Berlin', region: 'Berlin', country: 'Germany' },
  { city: 'Munich', region: 'Bavaria', country: 'Germany', aliases: ['munchen'] },
  { city: 'Zurich', region: 'Zurich', country: 'Switzerland' },
  { city: 'Geneva', region: 'Geneva', country: 'Switzerland' },
  { city: 'Vienna', region: 'Vienna', country: 'Austria' },
  { city: 'Prague', region: 'Prague', country: 'Czechia' },
  { city: 'Budapest', region: 'Budapest', country: 'Hungary' },
  { city: 'Porto', region: 'Porto', country: 'Portugal' },
  { city: 'Athens', region: 'Attica', country: 'Greece' },
  { city: 'Santorini', region: 'South Aegean', country: 'Greece' },
  { city: 'Istanbul', region: 'Istanbul', country: 'Turkey' },
  { city: 'Cappadocia', region: 'Nevsehir', country: 'Turkey' },
  { city: 'Bangkok', region: 'Bangkok', country: 'Thailand' },
  { city: 'Chiang Mai', region: 'Chiang Mai', country: 'Thailand' },
  { city: 'Singapore', region: 'Singapore', country: 'Singapore' },
  { city: 'Kuala Lumpur', region: 'Kuala Lumpur', country: 'Malaysia' },
  { city: 'Jakarta', region: 'Jakarta', country: 'Indonesia' },
  { city: 'Hanoi', region: 'Hanoi', country: 'Vietnam' },
  { city: 'Ho Chi Minh City', region: 'Ho Chi Minh', country: 'Vietnam', aliases: ['saigon'] },
  { city: 'Seoul', region: 'Seoul', country: 'South Korea' },
  { city: 'Kyoto', region: 'Kyoto', country: 'Japan' },
  { city: 'Osaka', region: 'Osaka', country: 'Japan' },
  { city: 'Hong Kong', region: 'Hong Kong', country: 'Hong Kong' },
  { city: 'Shanghai', region: 'Shanghai', country: 'China' },
  { city: 'Beijing', region: 'Beijing', country: 'China' },
  { city: 'Sydney', region: 'New South Wales', country: 'Australia' },
  { city: 'Melbourne', region: 'Victoria', country: 'Australia' },
  { city: 'Auckland', region: 'Auckland', country: 'New Zealand' },
  { city: 'San Francisco', region: 'California', country: 'United States', aliases: ['sf'] },
  { city: 'Los Angeles', region: 'California', country: 'United States', },
  { city: 'Chicago', region: 'Illinois', country: 'United States' },
  { city: 'Boston', region: 'Massachusetts', country: 'United States' },
  { city: 'Miami', region: 'Florida', country: 'United States' },
  { city: 'Seattle', region: 'Washington', country: 'United States' },
  { city: 'Toronto', region: 'Ontario', country: 'Canada' },
  { city: 'Vancouver', region: 'British Columbia', country: 'Canada' },
  { city: 'Mexico City', region: 'Mexico City', country: 'Mexico' },
  { city: 'Rio de Janeiro', region: 'Rio de Janeiro', country: 'Brazil', aliases: ['rio'] },
  { city: 'Cape Town', region: 'Western Cape', country: 'South Africa' },
  { city: 'Cairo', region: 'Cairo', country: 'Egypt' },
  { city: 'Marrakech', region: 'Marrakech-Safi', country: 'Morocco', aliases: ['marrakesh'] },
  { city: 'Abu Dhabi', region: 'Abu Dhabi', country: 'United Arab Emirates' },
  { city: 'Doha', region: 'Doha', country: 'Qatar' },
  { city: 'Colombo', region: 'Western', country: 'Sri Lanka' },
  { city: 'Kathmandu', region: 'Bagmati', country: 'Nepal' },
  { city: 'Pokhara', region: 'Gandaki', country: 'Nepal' },
  { city: 'Moscow', region: 'Moscow', country: 'Russia' },
  { city: 'Reykjavik', region: 'Capital Region', country: 'Iceland' }
];

function norm(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function aliasesFor(name, table) {
  const extra = table[name] || [];
  return [norm(name)].concat(extra.map(norm));
}

const places = [];
const seen = new Set();

function addPlace(place) {
  const key = `${place.kind}|${norm(place.name)}|${norm(place.country)}`;
  if (seen.has(key)) return;
  seen.add(key);
  const aliases = new Set(aliasesFor(place.name, place.aliasTable || {}));
  for (const alias of place.extraAliases || []) aliases.add(norm(alias));
  places.push({
    kind: place.kind,
    name: place.name,
    city: place.city || null,
    region: place.region || null,
    country: place.country,
    aliases: Array.from(aliases).filter(Boolean)
  });
}

// Places the catalogue covers: every city, then every state, then every country.
const covered = new Map();
for (const listing of listings) {
  const key = norm(listing.city);
  if (!covered.has(key)) {
    covered.set(key, { city: listing.city, region: listing.region, country: listing.country });
  }
}
for (const place of covered.values()) {
  addPlace({
    kind: 'city',
    name: place.city,
    city: place.city,
    region: place.region,
    country: place.country,
    aliasTable: CITY_ALIASES
  });
  addPlace({
    kind: 'region',
    name: place.region,
    region: place.region,
    country: place.country,
    aliasTable: REGION_ALIASES
  });
  addPlace({ kind: 'country', name: place.country, country: place.country, aliasTable: COUNTRY_ALIASES });
}

// States and regions people ask for that we do not cover yet.
for (const extra of EXTRA_REGIONS) {
  addPlace({
    kind: 'region',
    name: extra.region,
    region: extra.region,
    country: extra.country,
    aliasTable: REGION_ALIASES,
    extraAliases: extra.aliases
  });
}

// Places people ask for that we do not cover yet.
for (const extra of EXTRA_CITIES) {
  addPlace({
    kind: 'city',
    name: extra.city,
    city: extra.city,
    region: extra.region,
    country: extra.country,
    aliasTable: CITY_ALIASES,
    extraAliases: extra.aliases
  });
}

const KIND_ORDER = { city: 0, region: 1, country: 2 };

/**
 * Finds the most specific place a sentence names, or null.
 */
function detect(query) {
  const text = ` ${norm(query).replace(/[^a-z0-9&]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
  if (text.trim().length < 3) return null;

  const found = [];
  for (const place of places) {
    for (const alias of place.aliases) {
      if (text.includes(` ${alias} `)) {
        found.push(place);
        break;
      }
    }
  }
  if (!found.length) return null;

  found.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
  return found[0];
}

/**
 * True when the listing sits inside the place, at the level the place names.
 */
function isIn(listing, place) {
  if (!place) return false;
  const sameCountry = norm(listing.country) === norm(place.country);
  if (place.kind === 'city') return sameCountry && norm(listing.city) === norm(place.city);
  if (place.kind === 'region') return sameCountry && norm(listing.region) === norm(place.region);
  return sameCountry;
}

module.exports = { detect, isIn, places };
