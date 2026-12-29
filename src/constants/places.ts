/**
 * Places in the spreadsheets whose names differ from the map's, or that no longer exist.
 * Each name (lowercase) leads to the present-day areas that are drawn for it, by NAME in countries.geojson.
 */

const GREAT_BRITAIN = ['United Kingdom'];
const FRENCH_PACIFIC = ['Fr. Polynesia', 'New Caledonia', 'Wallis and Futuna Is.'];
const INDOCHINA = ['Cambodia', 'Laos', 'Vietnam'];
const STRAITS = ['Malaysia', 'Singapore'];
const DUTCH_CARIBBEAN = ['Aruba', 'Curaçao', 'Sint Maarten'];
const CZECHOSLOVAKIA = ['Czechia', 'Slovakia'];

export const PLACES: Record<string, string[]> = {
  // Europe
  'england': GREAT_BRITAIN,
  'scotland': GREAT_BRITAIN,
  'wales': GREAT_BRITAIN,
  'great britain': GREAT_BRITAIN,
  'austria-hungary': ['Austria', 'Bosnia and Herz.', 'Croatia', 'Czechia', 'Hungary', 'Slovakia', 'Slovenia'],
  'canary islands': ['Canary Islands'],
  'canary islands (spain)': ['Canary Islands'],
  'czecho slovakia': CZECHOSLOVAKIA,
  'czechoslovakia': CZECHOSLOVAKIA,
  'serbia and montenegro': ['Montenegro', 'Serbia'],
  'serbia and montenegro (aug 2003 - dec 2006)': ['Montenegro', 'Serbia'],
  'soviet union': [
    'Armenia', 'Azerbaijan', 'Belarus', 'Estonia', 'Georgia', 'Kazakhstan', 'Kyrgyzstan', 'Latvia', 'Lithuania',
    'Moldova', 'Russia', 'Tajikistan', 'Turkmenistan', 'Ukraine', 'Uzbekistan'
  ],
  'svalbard and jan mayen': ['Svalbard and Jan Mayen'],
  'sweden and norway (unified kingdoms)': ['Norway', 'Sweden'],
  'trieste': ['Italy'],
  'yugoslavia': ['Bosnia and Herz.', 'Croatia', 'Kosovo', 'Macedonia', 'Montenegro', 'Serbia', 'Slovenia'],

  // Asia and the Middle East
  'aden': ['Yemen'],
  'aden (british colony)': ['Yemen'],
  'aden (yemen)': ['Yemen'],
  'bahrein': ['Bahrain'],
  'burma': ['Myanmar'],
  'burma (myanmar)': ['Myanmar'],
  'ceylon': ['Sri Lanka'],
  'china, canton': ['China'],
  'dutch east indies': ['Indonesia'],
  'netherlands east indies': ['Indonesia'],
  'netherlands indies (indonesia)': ['Indonesia'],
  'federation of malaya': ['Malaysia'],
  'malaya (malaysia)': ['Malaysia'],
  'french east indies': INDOCHINA,
  'french indochina': INDOCHINA,
  'indochina': INDOCHINA,
  'vietnam, laos, cambodia': INDOCHINA,
  'gaza strip': ['Palestine'],
  'west bank': ['Palestine'],
  'west bank administered by israel': ['Palestine'],
  'israel palestine': ['Israel', 'Palestine'],
  'india, calcutta': ['India'],
  'india (british india)n ocean territory': ['Br. Indian Ocean Ter.'],
  'korea': ['North Korea', 'South Korea'],
  'korea republic': ['South Korea'],
  'korea, north': ['North Korea'],
  'korea, south': ['South Korea'],
  'kwantung (china)': ['China'],
  'manchuria': ['China'],
  'macau': ['Macao'],
  'macau, sar of china': ['Macao'],
  'philippines, manila': ['Philippines'],
  'saudi arabian-iraqi neutral zone': ['Iraq', 'Saudi Arabia'],
  'siam': ['Thailand'],
  'signapore and malaysia (straits settlements)': STRAITS,
  'strait settlements (singapore/malaysia)': STRAITS,
  'straits settlements': STRAITS,
  'syrian arab republic': ['Syria'],

  // Africa
  'british east africa': ['Kenya', 'Uganda'],
  'british east africa (kenya and uganda)': ['Kenya', 'Uganda'],
  'british west africa': ['Gambia', 'Ghana', 'Nigeria', 'Sierra Leone'],
  'cape verde': ['Cabo Verde'],
  "cote d'ivoire": ["Côte d'Ivoire"],
  "côte d'ivoire": ["Côte d'Ivoire"],
  'democratic republic of congo': ['Dem. Rep. Congo'],
  'eswatini': ['Swaziland'],
  'eswatini (swaziland)': ['Swaziland'],
  'eygpt': ['Egypt'],
  'federation of rhodesia and nyasaland': ['Malawi', 'Zambia', 'Zimbabwe'],
  'french somaliland (djibouti)': ['Djibouti'],
  'french somolia': ['Djibouti'],
  'gold coast': ['Ghana'],
  'portuguese africa': ['Angola', 'Cabo Verde', 'Guinea-Bissau', 'Mozambique', 'São Tomé and Principe'],
  'sao tome and principe': ['São Tomé and Principe'],
  'são tomé and príncipe': ['São Tomé and Principe'],
  'st helena': ['Saint Helena'],
  'tangier': ['Morocco'],

  // The Americas
  'british guiana': ['Guyana'],
  'guiana (british guiana)': ['Guyana'],
  'british virgin islands': ['British Virgin Is.'],
  'cayman islands': ['Cayman Is.'],
  'curacao': ['Curaçao'],
  'danish west indies': ['U.S. Virgin Is.'],
  'dutch guiana': ['Suriname'],
  'dutch west indies': DUTCH_CARIBBEAN,
  'netherlands antilles': DUTCH_CARIBBEAN,
  'netherlands antilles (through apr 2011)': DUTCH_CARIBBEAN,
  'netherlands west indies': DUTCH_CARIBBEAN,
  'french west indies': ['Guadeloupe', 'Martinique'],
  'gautemala': ['Guatemala'],
  'haitian republic': ['Haiti'],
  'leeward & windward islands': [
    'Anguilla', 'Antigua and Barb.', 'British Virgin Is.', 'Dominica', 'Grenada', 'Montserrat', 'Saint Lucia',
    'St. Kitts and Nevis', 'St. Vin. and Gren.'
  ],
  'lima, peru': ['Peru'],
  'mexico, mazatlán': ['Mexico'],
  'newfoundland': ['Canada'],
  'st kitts and nevis': ['St. Kitts and Nevis'],
  'st lucia': ['Saint Lucia'],
  'st vincent and the grenadines': ['St. Vin. and Gren.'],
  'trinadad': ['Trinidad and Tobago'],
  'trinidad': ['Trinidad and Tobago'],
  'trinidad & tobago': ['Trinidad and Tobago'],
  'turks and caicos islands': ['Turks and Caicos Is.'],
  'venezula': ['Venezuela'],
  'venzuela': ['Venezuela'],

  // The Pacific and other islands
  'british west pacific islands': ['Kiribati', 'Solomon Is.', 'Tonga'],
  'canton and enderbury islands': ['Kiribati'],
  'christmas island': ['Indian Ocean Ter.'],
  'cocos (keeling) islands': ['Indian Ocean Ter.'],
  'cook islands': ['Cook Is.'],
  'french oceania': FRENCH_PACIFIC,
  'french pacific islands': FRENCH_PACIFIC,
  'friendly islands': ['Tonga'],
  'friendly islands (tongo)': ['Tonga'],
  'german oceania': ['Marshall Is.', 'Micronesia', 'N. Mariana Is.', 'Nauru', 'Palau', 'Papua New Guinea', 'Samoa'],
  'gilbert island': ['Kiribati'],
  'heard and mcdonald islands': ['Heard I. and McDonald Is.'],
  'micronesia (federated states of)': ['Micronesia'],
  'naura island': ['Nauru'],
  'new britian': ['Papua New Guinea'],
  'new guinea': ['Papua New Guinea'],
  'new hebrides': ['Vanuatu'],
  'tahiti': ['Fr. Polynesia'],
  'tahiti (french oceania)': ['Fr. Polynesia'],
  'trust territory of the pacific islands': ['Marshall Is.', 'Micronesia', 'N. Mariana Is.', 'Palau'],
  'united states - samoa': ['Samoa']
};

/** Names that cover no particular area, or an area the map does not have. The partner list says so. */
export const NOT_ON_MAP = new Set([
  'british oceania',
  'east indies',
  'internat organization',
  'other asia',
  'other british east indies',
  'other british oceania',
  'other west africa',
  'other west indies',
  'tokelau',
  'tokelau islands',
  'transshipment',
  'tuvalu',
  'unspecified'
]);
