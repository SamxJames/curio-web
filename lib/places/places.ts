import type { Place } from "./types";

/** The daily place bank (issue #33). Server-only: importing this from a client component would
 * send every upcoming answer to the browser. Order is the running order (lib/places/schedule.ts).
 * Each name's meaning was checked against both listed sources (2026-12-28); supporting detail
 * comes from Wikipedia. Text adapted from both, CC BY-SA 4.0. */
export const PLACES: Place[] = [
  {
    slug: "reykjavik",
    name: "Reykjavík",
    accept: [],
    kind: "a capital city",
    meaning: "Smoke bay",
    clues: [
      "Smoke bay.",
      "The smoke is said to have been steam, rising from hot springs near the shore.",
      "The capital of a North Atlantic island known for volcanoes and geysers."
    ],
    story: [
      "The name comes from Old Norse words for smoke and bay. The smoke may not have been smoke at all: the name is said to come from steam rising off the hot springs nearby.",
      "It first belonged to a bay and to the farm of the settler Ingólfr Arnarson, then dropped out of use soon after. It came back centuries later, when a town began to grow there."
    ],
    sources: [
      {
        title: "Wikipedia: Reykjavík",
        url: "https://en.wikipedia.org/wiki/Reykjav%C3%ADk"
      },
      {
        title: "Wiktionary: Reykjavík",
        url: "https://en.wiktionary.org/wiki/Reykjav%C3%ADk"
      }
    ]
  },
  {
    slug: "venezuela",
    name: "Venezuela",
    accept: [],
    kind: "a country in the Americas",
    meaning: "Little Venice",
    clues: [
      "Little Venice.",
      "The usual story: in 1499, houses on stilts over a lake reminded an Italian navigator of home.",
      "A country on the Caribbean coast of South America. Its capital is Caracas."
    ],
    story: [
      "The most widely accepted story starts in 1499. Amerigo Vespucci saw houses on stilts around Lake Maracaibo, thought of Venice, and called the region Veneziola, or Little Venice. Venezuela is the Spanish version.",
      "One member of the crew told it differently. He wrote that the people living there already called themselves the Veneciuela, so the name may be older than the joke."
    ],
    sources: [
      {
        title: "Wikipedia: Venezuela",
        url: "https://en.wikipedia.org/wiki/Venezuela"
      },
      {
        title: "Wiktionary: Venezuela",
        url: "https://en.wiktionary.org/wiki/Venezuela"
      }
    ]
  },
  {
    slug: "chicago",
    name: "Chicago",
    accept: [],
    kind: "a big city in the United States",
    meaning: "Wild garlic place",
    clues: [
      "A wild cousin of garlic and onion.",
      "French explorers wrote down a Miami–Illinois word for a smelly plant that grew thickly in the woods there.",
      "A city on Lake Michigan, nicknamed the Windy City."
    ],
    story: [
      "The name is a French spelling of šikaakwa, the Miami–Illinois word for a wild relative of garlic and onion.",
      "It was no secret at the time. In 1687 the explorer Henri Joutel noted in his diary that the place took its name from the amount of garlic growing in the forests around it."
    ],
    sources: [
      {
        title: "Wikipedia: Chicago",
        url: "https://en.wikipedia.org/wiki/Chicago"
      },
      {
        title: "Wiktionary: Chicago",
        url: "https://en.wiktionary.org/wiki/Chicago"
      }
    ]
  },
  {
    slug: "cameroon",
    name: "Cameroon",
    accept: [
      "Cameroun",
      "Kamerun",
      "Camarões"
    ],
    kind: "a country in Africa",
    meaning: "River of shrimps",
    clues: [
      "Shrimps.",
      "Portuguese sailors were so struck by the shrimp in one river that they named the river after them. The country took its name from the river.",
      "A Central African country on the Gulf of Guinea. Its capital is Yaoundé."
    ],
    story: [
      "Portuguese sailors arrived in the 1470s and found the Wouri River full of ghost shrimp. They called it Rio dos Camarões, the river of shrimps.",
      "The name spread from the river to the land around it. In Portuguese the country is still called Camarões, which means shrimps."
    ],
    sources: [
      {
        title: "Wikipedia: Cameroon",
        url: "https://en.wikipedia.org/wiki/Cameroon"
      },
      {
        title: "Wiktionary: Cameroon",
        url: "https://en.wiktionary.org/wiki/Cameroon"
      }
    ]
  },
  {
    slug: "istanbul",
    name: "Istanbul",
    accept: [
      "Stamboul"
    ],
    kind: "a very large city",
    meaning: "To the city",
    clues: [
      "To the city.",
      "Local Greeks used the phrase for the only big city around. It had a grander official name, after a Roman emperor.",
      "Turkey's largest city, on both sides of the Bosphorus."
    ],
    story: [
      "The usual explanation is the Medieval Greek phrase eis tḕn Pólin, meaning to the city. For local Greeks, Constantinople was the only major city nearby, so it needed no other name.",
      "Another view is that the name is just Constantinople worn down over time. The West kept using Constantinople until the 1930s, when Turkey pressed other countries to switch."
    ],
    sources: [
      {
        title: "Wikipedia: Istanbul",
        url: "https://en.wikipedia.org/wiki/Istanbul"
      },
      {
        title: "Wiktionary: Istanbul",
        url: "https://en.wiktionary.org/wiki/Istanbul"
      }
    ]
  },
  {
    slug: "greenland",
    name: "Greenland",
    accept: [
      "Kalaallit Nunaat",
      "Grønland",
      "Gronland"
    ],
    kind: "a very large island",
    meaning: "Green land",
    clues: [
      "A pleasant colour, for a place that is mostly ice.",
      "The sagas say an exile chose an attractive name in the hope that settlers would follow him.",
      "The world's largest island, between Canada and Iceland."
    ],
    story: [
      "According to the sagas, Erik the Red was exiled from Iceland, sailed northwest and settled on an icy coast. He called it Greenland, saying people would be drawn there if it had a favourable name.",
      "In Greenlandic the country is Kalaallit Nunaat, the land of the Kalaallit, who are the main Inuit group living in its west."
    ],
    sources: [
      {
        title: "Wikipedia: Greenland",
        url: "https://en.wikipedia.org/wiki/Greenland"
      },
      {
        title: "Wiktionary: Greenland",
        url: "https://en.wiktionary.org/wiki/Greenland"
      }
    ]
  },
  {
    slug: "singapore",
    name: "Singapore",
    accept: [
      "Singapura"
    ],
    kind: "an island country",
    meaning: "Lion city",
    clues: [
      "Lion city.",
      "The name comes from Sanskrit, by way of Malay. The big cats were linked with power and protection.",
      "A city-state at the southern tip of the Malay Peninsula."
    ],
    story: [
      "The English name comes from Malay Singapura, which goes back to Sanskrit words for lion and city.",
      "It was a popular choice. Several towns in the region used versions of the name before this one, perhaps because lions stood for power and protection in Hindu and Buddhist culture. An older name for the island, Temasek, may mean sea town."
    ],
    sources: [
      {
        title: "Wikipedia: Singapore",
        url: "https://en.wikipedia.org/wiki/Singapore"
      },
      {
        title: "Wiktionary: Singapore",
        url: "https://en.wiktionary.org/wiki/Singapore"
      }
    ]
  },
  {
    slug: "buenos-aires",
    name: "Buenos Aires",
    accept: [],
    kind: "a capital city",
    meaning: "Fair winds",
    clues: [
      "Good air, or fair winds.",
      "It is short for a much longer name honouring the Virgin Mary, whom sailors thanked for a safe crossing.",
      "The capital of Argentina, on the Río de la Plata."
    ],
    story: [
      "The name honours Our Lady of the Fair Winds, a Virgin Mary venerated by sailors. Her shrine is on a hill in Sardinia called Bonaria, said to be named for being free of the stink of the city below.",
      "When the city was refounded in 1580, its name was far longer: City of the Most Holy Trinity and Port of Saint Mary of the Fair Winds. During the 17th century people cut it down."
    ],
    sources: [
      {
        title: "Wikipedia: Buenos Aires",
        url: "https://en.wikipedia.org/wiki/Buenos_Aires"
      },
      {
        title: "Wiktionary: Buenos Aires",
        url: "https://en.wiktionary.org/wiki/Buenos_Aires"
      }
    ]
  },
  {
    slug: "montenegro",
    name: "Montenegro",
    accept: [
      "Crna Gora"
    ],
    kind: "a country in Europe",
    meaning: "Black mountain",
    clues: [
      "Black mountain.",
      "The peak looked dark because thick evergreen forest covered it. English uses the Venetian version of the name.",
      "A small Balkan country on the Adriatic, with the Bay of Kotor on its coast."
    ],
    story: [
      "The name is Venetian for black mountain, a direct translation of the local name, Crna Gora. It is usually traced to Mount Lovćen, which was covered in dense evergreen forest.",
      "At first it covered only a small strip of land. In the 15th century it came to mean most of what is now the country."
    ],
    sources: [
      {
        title: "Wikipedia: Montenegro",
        url: "https://en.wikipedia.org/wiki/Montenegro"
      },
      {
        title: "Wiktionary: Montenegro",
        url: "https://en.wiktionary.org/wiki/Montenegro"
      }
    ]
  },
  {
    slug: "canada",
    name: "Canada",
    accept: [],
    kind: "a country in the Americas",
    meaning: "Village",
    clues: [
      "Village.",
      "In 1535, local people were directing a French explorer to their settlement. He used their word for the whole area.",
      "The second-largest country in the world by area."
    ],
    story: [
      "In 1535, people living near today's Quebec City used the word kanata, meaning village or settlement, to direct Jacques Cartier to a place called Stadacona.",
      "Cartier used it for the whole area ruled by the local chief, and by 1545 European maps were doing the same. The name kept growing along with the territory, and in 1867 it became the name of the new country."
    ],
    sources: [
      {
        title: "Wikipedia: Canada",
        url: "https://en.wikipedia.org/wiki/Canada"
      },
      {
        title: "Wiktionary: Canada",
        url: "https://en.wiktionary.org/wiki/Canada"
      }
    ]
  },
  {
    slug: "hong-kong",
    name: "Hong Kong",
    accept: [
      "Hongkong",
      "HK"
    ],
    kind: "a city and territory",
    meaning: "Fragrant harbour",
    clues: [
      "Fragrant harbour, or incense harbour.",
      "The scent may have come from incense stored by the water for export, or the name may praise fresh river water.",
      "A former British territory on China's southern coast, famous for its skyline."
    ],
    story: [
      "The name comes from Cantonese and means fragrant harbour or incense harbour. It first belonged to a small inlet by Aberdeen, on the south side of the island.",
      "One explanation is the incense stored there for export. Another is the sweet taste of fresh water flowing in from the Pearl River. It was often written as one word until 1926, which is why the H in HSBC stands for Hongkong."
    ],
    sources: [
      {
        title: "Wikipedia: Hong Kong",
        url: "https://en.wikipedia.org/wiki/Hong_Kong"
      },
      {
        title: "Wiktionary: Hong Kong",
        url: "https://en.wiktionary.org/wiki/Hong_Kong"
      }
    ]
  },
  {
    slug: "brazil",
    name: "Brazil",
    accept: [
      "Brasil"
    ],
    kind: "a country in the Americas",
    meaning: "Land of brazilwood, a red dye tree",
    clues: [
      "A tree with ember-red wood.",
      "European merchants cared more about a red dye than about the official name, Land of the Holy Cross.",
      "The largest country in South America."
    ],
    story: [
      "Officially, Portugal called it the Land of the Holy Cross. Sailors and merchants called it after what they came to buy: brazilwood, a tree that gave a valuable deep red dye.",
      "The merchants won. The tree's own name is usually explained as red like an ember, from the Portuguese word brasa, though some think it goes back to an Arabic or Asian word for a red plant."
    ],
    sources: [
      {
        title: "Wikipedia: Brazil",
        url: "https://en.wikipedia.org/wiki/Brazil"
      },
      {
        title: "Wiktionary: Brazil",
        url: "https://en.wiktionary.org/wiki/Brazil"
      }
    ]
  },
  {
    slug: "dublin",
    name: "Dublin",
    accept: [
      "Baile Átha Cliath"
    ],
    kind: "a capital city",
    meaning: "Black pool",
    clues: [
      "Black pool.",
      "The pool was dark and tidal, where one river met another. A castle garden covers the spot now.",
      "The capital of Ireland, on the River Liffey."
    ],
    story: [
      "The name comes from Middle Irish words for black and pool. The pool itself was dark and tidal, where the River Poddle ran into the Liffey, on the site of today's castle gardens.",
      "Irish uses a different name altogether: Baile Átha Cliath, the town of the hurdled ford, after a second settlement a little way up the river."
    ],
    sources: [
      {
        title: "Wikipedia: Dublin",
        url: "https://en.wikipedia.org/wiki/Dublin"
      },
      {
        title: "Wiktionary: Dublin",
        url: "https://en.wiktionary.org/wiki/Dublin"
      }
    ]
  },
  {
    slug: "philippines",
    name: "Philippines",
    accept: [
      "The Philippines",
      "Filipinas",
      "Pilipinas"
    ],
    kind: "an island country",
    meaning: "Philip's islands",
    clues: [
      "Named after a prince who had not yet become king.",
      "In the 1540s a Spanish explorer gave the prince's name to just two islands, Leyte and Samar.",
      "A Southeast Asian country of more than 7,000 islands. Its capital is Manila."
    ],
    story: [
      "During his 1542 expedition, the Spanish explorer Ruy López de Villalobos named the islands of Leyte and Samar Felipinas, after the prince who would become King Philip II of Spain.",
      "The name later stretched to cover the whole archipelago. Before that, Spanish names for islands in the region included the Western Islands, the Eastern Islands and the Islands of Saint Lazarus."
    ],
    sources: [
      {
        title: "Wikipedia: Philippines",
        url: "https://en.wikipedia.org/wiki/Philippines"
      },
      {
        title: "Wiktionary: Philippines",
        url: "https://en.wiktionary.org/wiki/Philippines"
      }
    ]
  },
  {
    slug: "las-vegas",
    name: "Las Vegas",
    accept: [
      "Vegas"
    ],
    kind: "a city in the United States",
    meaning: "The meadows",
    clues: [
      "The meadows.",
      "Travellers on the Old Spanish Trail stopped here for the springs, which kept the grass green in a dry valley.",
      "A Nevada city known for casinos and neon."
    ],
    story: [
      "Las vegas is Spanish for the meadows, or more exactly the low, fertile land near a river. In 1829 a group led by the trader Antonio Armijo stopped here on the way from New Mexico to California.",
      "Natural springs fed streams, grass and mesquite trees in the desert valley, where Southern Paiute people spent the winter. The name described the green land first and the town later."
    ],
    sources: [
      {
        title: "Wikipedia: Las Vegas",
        url: "https://en.wikipedia.org/wiki/Las_Vegas"
      },
      {
        title: "Wiktionary: Las Vegas",
        url: "https://en.wiktionary.org/wiki/Las_Vegas"
      }
    ]
  },
  {
    slug: "sierra-leone",
    name: "Sierra Leone",
    accept: [],
    kind: "a country in Africa",
    meaning: "Lion mountains",
    clues: [
      "Lion mountains.",
      "A Portuguese explorer named the hills in 1462. A Venetian's spelling of the name is the one that stuck.",
      "A West African country whose capital is Freetown."
    ],
    story: [
      "In 1462 the Portuguese explorer Pedro de Sintra named the hills near today's Freetown Serra Leoa, the lioness mountains.",
      "The version we use follows a Venetian spelling. It was introduced by another explorer, Alvise Cadamosto, and European mapmakers copied it until it became the standard name."
    ],
    sources: [
      {
        title: "Wikipedia: Sierra Leone",
        url: "https://en.wikipedia.org/wiki/Sierra_Leone"
      },
      {
        title: "Wiktionary: Sierra Leone",
        url: "https://en.wiktionary.org/wiki/Sierra_Leone"
      }
    ]
  },
  {
    slug: "copenhagen",
    name: "Copenhagen",
    accept: [
      "København",
      "Kobenhavn",
      "Koebenhavn"
    ],
    kind: "a capital city",
    meaning: "Merchants' harbour",
    clues: [
      "Merchants' harbour.",
      "If English had translated the name directly, it might have been something like Chapmen's Haven.",
      "The capital of Denmark."
    ],
    story: [
      "The Old Norse name was Kaupmannahǫfn, the merchants' harbour. The closest matching words in English would be chapmen's haven. English borrowed the Low German version instead.",
      "The city has an unexpected namesake. Its Latin name is Hafnia, from the harbour part, and that gave the chemical element hafnium its name."
    ],
    sources: [
      {
        title: "Wikipedia: Copenhagen",
        url: "https://en.wikipedia.org/wiki/Copenhagen"
      },
      {
        title: "Wiktionary: Copenhagen",
        url: "https://en.wiktionary.org/wiki/Copenhagen"
      }
    ]
  },
  {
    slug: "bolivia",
    name: "Bolivia",
    accept: [],
    kind: "a country in the Americas",
    meaning: "Land of Bolívar",
    clues: [
      "Named after a man who helped free it from Spain.",
      "A congressman argued for the ending: if Romulus gave us Rome, then this hero should give us a country's name.",
      "A landlocked South American country with La Paz and part of Lake Titicaca."
    ],
    story: [
      "The country is named after Simón Bolívar, a Venezuelan leader of South America's wars of independence. In August 1825 it began as the Republic of Bolívar.",
      "Days later a congressman, Manuel Martín Cruz, suggested a better ending: if from Romulus, Rome, then from Bolívar, Bolivia. The new name was approved that October."
    ],
    sources: [
      {
        title: "Wikipedia: Bolivia",
        url: "https://en.wikipedia.org/wiki/Bolivia"
      },
      {
        title: "Wiktionary: Bolivia",
        url: "https://en.wiktionary.org/wiki/Bolivia"
      }
    ]
  },
  {
    slug: "addis-ababa",
    name: "Addis Ababa",
    accept: [
      "Addis Abeba",
      "Finfinne",
      "Finfinnee"
    ],
    kind: "a capital city",
    meaning: "New flower",
    clues: [
      "New flower.",
      "An empress chose the spot for its hot springs and persuaded the emperor to move down from a cold, windy hill.",
      "The capital of Ethiopia."
    ],
    story: [
      "The name means new flower in Amharic. In 1886 Empress Taytu Betul built a house beside the hot springs here and persuaded Emperor Menelik II to move his capital down from windy Entoto. She named the new city.",
      "The place already had a name. In Oromo it is Finfinnee, after the hot springs, and many Oromo people lost their land as the capital grew."
    ],
    sources: [
      {
        title: "Wikipedia: Addis Ababa",
        url: "https://en.wikipedia.org/wiki/Addis_Ababa"
      },
      {
        title: "Wiktionary: Addis Ababa",
        url: "https://en.wiktionary.org/wiki/Addis_Ababa"
      }
    ]
  },
  {
    slug: "los-angeles",
    name: "Los Angeles",
    accept: [
      "LA",
      "L.A."
    ],
    kind: "a big city in the United States",
    meaning: "The angels",
    clues: [
      "The angels.",
      "The original name was far longer. It called the town after Our Lady, the queen of these heavenly beings.",
      "California's largest city, home of Hollywood."
    ],
    story: [
      "In 1781, 44 settlers founded a town named El Pueblo de Nuestra Señora la Reina de los Ángeles: the Town of Our Lady the Queen of the Angels. Sources still disagree about the exact original wording.",
      "How to say the short version was disputed too. In 1908 a librarian counted at least 12 pronunciations, and in 1934 a federal board had to choose one."
    ],
    sources: [
      {
        title: "Wikipedia: Los Angeles",
        url: "https://en.wikipedia.org/wiki/Los_Angeles"
      },
      {
        title: "Wiktionary: Los Angeles",
        url: "https://en.wiktionary.org/wiki/Los_Angeles"
      }
    ]
  },
  {
    slug: "argentina",
    name: "Argentina",
    accept: [
      "The Argentine"
    ],
    kind: "a country in the Americas",
    meaning: "Land of silver",
    clues: [
      "Silver.",
      "European explorers believed in a legend of silver mountains, and the name was on a Venetian map by 1536.",
      "A South American country that shares Patagonia with Chile."
    ],
    story: [
      "The name comes from argentum, Latin for silver. Early explorers heard of silver in the region, and a legend of silver mountains spread among them. A Venetian map used the name in 1536.",
      "In 1602 it was the title of a poem by Martín del Barco Centenera. It reached legal documents in 1826, and a presidential decree settled on Argentine Republic in 1860."
    ],
    sources: [
      {
        title: "Wikipedia: Argentina",
        url: "https://en.wikipedia.org/wiki/Argentina"
      },
      {
        title: "Wiktionary: Argentina",
        url: "https://en.wiktionary.org/wiki/Argentina"
      }
    ]
  },
  {
    slug: "casablanca",
    name: "Casablanca",
    accept: [
      "Dar al-Bayda",
      "Dar el Beida"
    ],
    kind: "a city in Africa",
    meaning: "White house",
    clues: [
      "White house.",
      "It probably refers to a whitewashed building that sailors used as a landmark.",
      "Morocco's largest city, and the title of a 1942 film."
    ],
    story: [
      "The name means white house, and so does the city's Arabic name. One likely explanation is a whitewashed building on a low hill that sailors used as a landmark, though the exact origin is unclear.",
      "The older town was Anfa. Portuguese sailors knew it as Casa Branca, and the Spanish form followed. A sultan rebuilt it after the earthquake of 1755."
    ],
    sources: [
      {
        title: "Wikipedia: Casablanca",
        url: "https://en.wikipedia.org/wiki/Casablanca"
      },
      {
        title: "Wiktionary: Casablanca",
        url: "https://en.wiktionary.org/wiki/Casablanca"
      }
    ]
  },
  {
    slug: "tasmania",
    name: "Tasmania",
    accept: [
      "Tassie",
      "Lutruwita"
    ],
    kind: "a large island",
    meaning: "Tasman's land",
    clues: [
      "Named after a Dutch sailor, though not by him.",
      "He named it after his sponsor, the governor Anthony van Diemen. It was changed to honour the sailor in 1856.",
      "An Australian island state, south of Melbourne."
    ],
    story: [
      "The Dutch explorer Abel Tasman reached the island in 1642, the first European known to have seen it. He named it after his sponsor, Anthony van Diemen, and the British shortened that to Van Diemen's Land.",
      "It was officially renamed after Tasman on 1 January 1856. In palawa kani, a reconstructed Tasmanian Aboriginal language, the island is Lutruwita."
    ],
    sources: [
      {
        title: "Wikipedia: Tasmania",
        url: "https://en.wikipedia.org/wiki/Tasmania"
      },
      {
        title: "Wiktionary: Tasmania",
        url: "https://en.wiktionary.org/wiki/Tasmania"
      }
    ]
  },
  {
    slug: "kuala-lumpur",
    name: "Kuala Lumpur",
    accept: [
      "KL"
    ],
    kind: "a capital city",
    meaning: "Muddy confluence",
    clues: [
      "Muddy meeting of rivers.",
      "Two rivers join there, but by the usual naming rule it should carry the name of one of them. Nobody is sure why it doesn't.",
      "The capital of Malaysia, home of the Petronas Towers."
    ],
    story: [
      "In Malay, kuala is the place where two rivers meet and lumpur is mud. The city does stand where two rivers join, the Gombak and the Klang.",
      "That makes the name a puzzle. A kuala is normally named after the smaller river, so this ought to be Kuala Gombak. There may once have been a stream called the Muddy River, but there is no firm evidence."
    ],
    sources: [
      {
        title: "Wikipedia: Kuala Lumpur",
        url: "https://en.wikipedia.org/wiki/Kuala_Lumpur"
      },
      {
        title: "Wiktionary: kuala",
        url: "https://en.wiktionary.org/wiki/kuala"
      },
      {
        title: "Wiktionary: lumpur",
        url: "https://en.wiktionary.org/wiki/lumpur"
      }
    ]
  },
  {
    slug: "costa-rica",
    name: "Costa Rica",
    accept: [],
    kind: "a country in the Americas",
    meaning: "Rich coast",
    clues: [
      "Rich coast.",
      "The name fits gold jewellery that Spanish visitors saw local people wearing. The riches never turned up.",
      "A Central American country between Nicaragua and Panama."
    ],
    story: [
      "The name is Spanish for rich coast. By some accounts Christopher Columbus used it in 1502, after seeing people there wearing gold jewellery. Others credit Gil González Dávila, who landed in 1522 and got gold from local people, some of it by force.",
      "The wealth did not follow. In 1719 a Spanish governor called it the poorest and most miserable Spanish colony in all America."
    ],
    sources: [
      {
        title: "Wikipedia: Costa Rica",
        url: "https://en.wikipedia.org/wiki/Costa_Rica"
      },
      {
        title: "Wiktionary: Costa Rica",
        url: "https://en.wiktionary.org/wiki/Costa_Rica"
      }
    ]
  },
  {
    slug: "pakistan",
    name: "Pakistan",
    accept: [],
    kind: "a country in Asia",
    meaning: "Land of the pure, and an acronym",
    clues: [
      "Land of the pure, and also an acronym.",
      "An activist built it in 1933 from the names of regions, including Punjab, Kashmir and Sindh.",
      "A South Asian country whose largest city is Karachi."
    ],
    story: [
      "Choudhry Rahmat Ali published the name in a 1933 pamphlet called Now or Never, first spelled Pakstan. He made it from the names of regions: Punjab, Afghania, Kashmir, Sindh and Baluchistan.",
      "It has a second meaning, which he also pointed out. In Persian and Urdu, pak means pure and -stan means land, so the name reads as land of the pure."
    ],
    sources: [
      {
        title: "Wikipedia: Pakistan",
        url: "https://en.wikipedia.org/wiki/Pakistan"
      },
      {
        title: "Wiktionary: Pakistan",
        url: "https://en.wiktionary.org/wiki/Pakistan"
      }
    ]
  },
  {
    slug: "nova-scotia",
    name: "Nova Scotia",
    accept: [
      "Nouvelle-Écosse",
      "New Scotland"
    ],
    kind: "part of a larger country",
    meaning: "New Scotland, in Latin",
    clues: [
      "A new version of a northern European country, in Latin.",
      "The Latin comes from a royal charter of 1621, which gave Sir William Alexander the right to start a colony.",
      "An Atlantic province of Canada. Its capital is Halifax."
    ],
    story: [
      "The name is Latin for New Scotland. It comes from a royal charter of 1621, which gave Sir William Alexander the right to settle a Scottish colony on lands that also took in today's New Brunswick and Prince Edward Island.",
      "Many languages translate the name instead of keeping the Latin. In French it is Nouvelle-Écosse, and in Canadian Gaelic it is Alba Nuadh."
    ],
    sources: [
      {
        title: "Wikipedia: Nova Scotia",
        url: "https://en.wikipedia.org/wiki/Nova_Scotia"
      },
      {
        title: "Wiktionary: Nova Scotia",
        url: "https://en.wiktionary.org/wiki/Nova_Scotia"
      }
    ]
  },
  {
    slug: "liberia",
    name: "Liberia",
    accept: [],
    kind: "a country in Africa",
    meaning: "Land of the free",
    clues: [
      "Land of the free.",
      "It began in the 1820s as a settlement for Black Americans, some born free and some freed from slavery.",
      "A West African country whose capital, Monrovia, is named after a US president."
    ],
    story: [
      "The name comes from liber, Latin for free. The American Colonization Society gave it to a settlement in West Africa where it sent Black Americans, some born free and others freed from slavery.",
      "More than 15,000 people had moved there by 1861. It was not empty land, though. The settlers colonised the peoples already living there, often violently."
    ],
    sources: [
      {
        title: "Wikipedia: Liberia",
        url: "https://en.wikipedia.org/wiki/Liberia"
      },
      {
        title: "Wiktionary: Liberia",
        url: "https://en.wiktionary.org/wiki/Liberia"
      }
    ]
  },
  {
    slug: "idaho",
    name: "Idaho",
    accept: [],
    kind: "a state in the United States",
    meaning: "Unknown, and possibly invented",
    clues: [
      "Possibly nothing at all. It may have been made up.",
      "Congress was told it meant gem of the mountains, then dropped it as a likely fake. It was used for a different territory two years later.",
      "A northwestern US state known for potatoes. Its capital is Boise."
    ],
    story: [
      "In the early 1860s Congress nearly gave this name to what became Colorado, believing it was a Shoshone word for gem of the mountains. Then it learned that the word was quite possibly a fabrication.",
      "It was used for another territory in 1863 anyway. A politician later claimed he had made it up, inspired by a girl called Ida. Others suspect a Plains Apache word for the Comanche. Nobody has proved either."
    ],
    sources: [
      {
        title: "Wikipedia: Idaho",
        url: "https://en.wikipedia.org/wiki/Idaho"
      },
      {
        title: "Wiktionary: Idaho",
        url: "https://en.wiktionary.org/wiki/Idaho"
      }
    ]
  },
  {
    slug: "sahara",
    name: "Sahara",
    accept: [
      "Sahara Desert",
      "The Sahara",
      "The Sahara Desert"
    ],
    kind: "a natural region",
    meaning: "Deserts",
    clues: [
      "Deserts.",
      "English speakers often add a word that the Arabic name already contains.",
      "It covers much of North Africa."
    ],
    story: [
      "The name comes from ṣaḥārā, the Arabic plural of the word for desert. So the name simply means deserts.",
      "That makes the common English phrase Sahara Desert a repetition: it says deserts desert. It is an easy mistake to make when a name crosses into a language that cannot hear its meaning."
    ],
    sources: [
      {
        title: "Wikipedia: Sahara",
        url: "https://en.wikipedia.org/wiki/Sahara"
      },
      {
        title: "Wiktionary: Sahara",
        url: "https://en.wiktionary.org/wiki/Sahara"
      }
    ]
  }
];
