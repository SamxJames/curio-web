# Place-name origins: feasibility spike

Date: 2026-12-28. Issue: #31 (go-ahead in #30). Docs only: no app code, no Redis writes, no production changes.

## Recommendation: conditional go

**Go for a small public test. No-go, for now, on building the full sibling site.**

- **Content works for places people recognise.** All 10 famous-place samples were good. Of 10 random places, 4 were good, 2 thin and 4 rejects.
- **Supply is large.** Curio's own Wiktionary file has 12,792 place names with an origin of 8+ words, and Wikipedia adds longer sources.
- **Cost should be about the same as Curio:** roughly $0.007 per attempt. This is an estimate, because the API account is out of credit (#21).
- **Reach is unproven, and reach is what Curio lacks.** Daily geography games have an audience, but nothing here shows that audience wants name origins, or that we can get in front of it. The dig launch never ran (#26), so that skill is untested too.

**Proposed test:** one playable page, "Which place is this?", using 30 hand-checked famous places, posted by Sam to two or three geography communities.
- **Continue** if at least 200 people finish a first game within 14 days and at least 15% come back on a later day. The 200 and 15% follow dig's kill line.
- **Stop** if it is posted and misses either number.
- **Don't build it** unless Sam commits to posting it. Without that, the result will be the same as dig's.

## 1. Supply

### Wiktionary (same source and file as Curio)
Local `en-compact.jsonl` (Wiktextract dump, 2026-10-30). Counts are distinct spellings of proper names in place categories (`en:Cities…`, `en:Rivers…`, `en:Places…` and so on). The file cuts long origins short, so these are counts, not finished sources.

| Type | Names | Any origin | 8+ words | 15+ words |
|---|---|---|---|---|
| Settlement | 43,295 | 17,598 | 8,256 | 4,143 |
| Region / country | 5,982 | 3,922 | 1,916 | 467 |
| Island | 1,976 | 815 | 557 | 325 |
| River | 2,159 | 1,140 | 578 | 331 |
| Mountain | 503 | 279 | 160 | 85 |
| Other place | 8,896 | 2,564 | 1,325 | 570 |
| **Total** | **62,811** | **26,318** | **12,792** | **5,921** |

Not every 8-word origin makes a story: many are "from the Pinyin romanization of…" or "from the surname…".

**Recognisable places are the real limit.** Countries, capitals and US states with an 8+ word origin come to about 500 names, including some historical and variant names. Another 3,014 entries are cities, of mixed fame. A year of daily items looks reachable, but nobody has checked a list of 365.

### Wikipedia (longer sources)
Articles whose wikitext has a heading of exactly "Etymology" or "Toponymy", from CirrusSearch:

| Infobox | Etymology | Toponymy |
|---|---|---|
| Settlement | 11,969 | 1,866 |
| UK place | 1,059 | 1,092 |
| River | 953 | 1,057 |
| Mountain | 772 | 163 |
| Islands | 325 | 47 |

That is about 19,300 hits; an article with both headings counts twice. In a random sample of 40, 32 sections had 25+ words and 28 had 50+.

Query: `hastemplate:"Infobox river" insource:"Etymology" insource:/==+ *Etymology *==+/`

### Wikidata P138 ("named after")
Items that also have an English Wikipedia article. Categories overlap, and some Wikidata queries timed out.

| Type | P138 + English article |
|---|---|
| Administrative region | 15,983 |
| Settlement | 7,741 |
| City (subset) | 1,170 |
| Island | 875 |
| Lake | 580 |
| River | 392 |
| Country (broad class) | 142 |
| Mountain | timed out (3,130 with P138, with or without an article) |

```sparql
SELECT (COUNT(DISTINCT ?p) AS ?c) WHERE {
  ?p wdt:P138 ?n .
  ?p wdt:P31/wdt:P279* wd:Q486972 .   # settlement; Q515 city, Q56061 admin region, Q4022 river,
                                      # Q8502 mountain, Q23442 island, Q23397 lake, Q6256 country
  ?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> .
}
```

P138 gives one link ("named after X"), not a story. It suits puzzle data and cross-checks, not text.

### OpenStreetMap
`name:etymology:wikidata` is on 2,062,480 objects, but 2,002,971 of them are also tagged `highway`. It describes **street names**, not towns or rivers, so it is not a source for this site. (Source: taginfo key statistics and combinations.)

**Source choice:** Wiktionary first, because the extraction already exists, and Wikipedia sections for depth. Both are CC BY-SA, so stories need attribution and the same licence. Wikipedia should be credited per article.

## 2. Sample stories

All 20 are in [place-names-samples.md](place-names-samples.md), each with a verdict.

| Group | Good | Thin | Reject |
|---|---|---|---|
| 10 famous places (hand-picked) | 10 | 0 | 0 |
| 10 random places (first in each sample with 25+ source words) | 4 | 2 | 4 |

**How they were made:** the unchanged `buildRewritePrompt`, answered by a Sonnet subagent in Claude Code. The planned API run failed with "credit balance is too low". One agent wrote all 20 rather than 20 separate calls, so expect some difference from the real pipeline. The verdicts are one reviewer's (Claude's) reading against the source text.

**What needs to change in the prompt and checks:**
- **The checker is too weak.** All 20 passed `parseRewriteResponse`, including Pavillon River, whose source never explains its name. Places need a "does the source actually explain the name?" gate before writing.
- **`lineage` doesn't fit.** It must end in "English", so 9 of 20 came out as just "English", including Odense and Nandyal. Replace it with the original language and the literal meaning.
- **`related` is often empty** ("the facts support no related English word"). Replace it with places that share an element, such as *-vík* or *-worth*.
- **Clues need new rules.** Clue 2 asks for a modern meaning, which a place doesn't have.
- **Folk etymology and politics.** Many place names are disputed or colonial. The prompt needs explicit hedging and wording rules, and a person should check the early items.

### Cost
| | Input tokens | Output tokens | Cost |
|---|---|---|---|
| Curio, measured (`docs/handover/architecture.md`) | ~923 | ~452 | ~$0.0064 |
| Places, estimated | ~1,200 | ~450 | **~$0.007** |

At Sonnet 5's $2 / $10 per million tokens. The place input is scaled from Curio's by assumption, not measured. If one story in five is rejected, that is about $0.009 per kept story, or a few dollars for 365. Fact checks and clue rewrites would add to this.

## 3. Reuse map

| Curio part | Verdict | What changes |
|---|---|---|
| Daily item (`lib/words.ts`, `lib/day.ts`) | Small change | Same shared daily schedule; new entry type with country, coordinates and place type |
| Story page (`app/story/[slug]`, `StoryView`) | Small change | Replace lineage and related; add a map |
| Map (`lib/languages/mapDots.ts`, `mapGeometry.ts`) | Probably reusable | Already draws a dot map for language pages; needs a single-place marker |
| Email digest (`lib/email.ts`, `digestSend.ts`) | Small change | Copy, sender and domain; sending and unsubscribe logic carry over |
| Signup, accounts, favourites | As-is | Needs its own Redis database and secrets |
| Puzzle (`lib/puzzle.ts`, `puzzleGuess.ts`) | Partly | Clue flow carries over; typed answers need alternative names (Mumbai / Bombay); a map guess is a new build |
| Bluesky / Threads / Instagram posts | Small change | Copy, hashtags and image cards; new accounts, set up by Sam |
| Traffic counter (`lib/traffic.ts`) | As-is, with a fix | Fix bot counting first (#29) |
| Content pipeline (`scripts/`) | Changes | New selection step, prompt, gate and checks |
| dig (`lib/dig`) | Doesn't fit | Built on word categories |

**Effort drivers:** 12 non-test files use the `WORDS` list directly, and over 100 lines outside it mention Curio by name. For the test, one page inside this repo is cheaper than a second site. If the test passes, a separate repo copied from Curio is simpler than making this one multi-brand.

## 4. Distribution

| Channel | Evidence | Who does it |
|---|---|---|
| Daily geography players | MapTap has [22,281 US ratings](https://apps.apple.com/us/app/maptap-gg/id6755205355) (2026-12-28), about 13 months after release | Sam posts; Claude prepares |
| r/Toponymy | About 3,200 members, from an undated [third-party mirror](https://r-weld.vercel.app/r/Toponymy). Small but exact fit | Sam |
| r/etymologymaps, r/geography | Good fit; sizes and posting rules not checked | Sam |
| Local pride ("why is my town called that?") | Plausible, untested. Town and county groups | Sam, one place at a time |
| Search | Don't count on it: Curio got 9 Google impressions in 28 days | Automatic |

**Competition:** no daily place-name-origin product found. The nearest are a $1.99 [dictionary app](https://apps.apple.com/us/app/-/id1195042256) with 0 US ratings and the Catalan [Toponymic Wordle](https://www.icgc.cat/en/Tools-and-viewers/Apps/Toponymic-Wordle). An empty niche can also mean low demand. MapTap already tells a short story per location and could add name origins.

### Domain shortlist
No registration record on 2026-12-28 (registry RDAP lookup). Price, trademarks and social handles not checked. Nothing bought.

1. `placenameday.com`: says what it is and that it is daily
2. `placeorigins.com`: clearest for search
3. `placenamed.com`: short, works as a brand
4. `placecurio.com`: ties to Curio
5. `namedafter.day`: playful

## 5. If it goes ahead

1. Sam: agree to post the test, and top up API credit (#21).
2. Claude: list 30 famous places, checked against two sources each.
3. Claude: new prompt and "is the name explained?" gate; measure the real cost.
4. Claude: one playable page with finish and return counts, bots filtered.
5. Sam: post it. Read the result 14 days later.
