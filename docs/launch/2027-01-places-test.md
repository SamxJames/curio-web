# Place-names test: posting and reading it

Page: `https://curioword.com/places`. Issue #33. Why: `docs/siblings/place-names-spike.md`.

**The question:** do people who like geography want a daily place-name game enough to come back?

**The gate:** in the 14 days starting on the day you first post,
- at least **200** people finish their first game, and
- at least **15%** of them play again on a later day.

Both, and we plan the site. Posted and missed either, and we stop. If a post was removed or barely seen, that is a failed launch, not an answer about the game.

## Before you post
1. Play today's game on your own phone. Do this **before** posting day, so your own plays fall outside the 14 days.
2. Read the community's rules that day. **Nobody has checked these rules**: Claude can't read Reddit.
3. If self-promotion is limited, message the moderators first. A removed post can't be repeated.
4. Post when you can answer replies for three or four hours.
5. Check today's place. The first three are Reykjavík (4 Jan), Venezuela (5 Jan) and Chicago (6 Jan). Days change at midnight UTC.

Space the posts two or three days apart. Keep the links as written: they are how visits are credited.

## Post 1: a daily-games community (for example r/DailyWordGames)
**Title:** I made a daily game where you guess a place from what its name means

> Each day you get what a place's name literally means, and you guess the place. "Little Venice" is Venezuela, for example.
>
> Three clues, one place a day, the same for everyone. Free, no sign-up, no ads.
>
> https://curioword.com/places?utm_source=reddit
>
> It's a two-week test to see if it's worth building properly. Was the first clue too easy, too hard, or about right?

The example uses up Venezuela, so don't post this on 5 January.

## Post 2: a geography community (for example r/geography)
**Title:** Idaho might mean nothing at all. What's your favourite place-name origin?

> Congress was told that Idaho was a Shoshone word for "gem of the mountains". Then it learned the name was quite possibly made up, dropped it for what became Colorado, and used it two years later for a different territory anyway.
>
> I've been collecting stories like this for a small daily game where you guess the place from what its name means: https://curioword.com/places?utm_source=reddit
>
> What's the best one you know?

If links aren't allowed in posts, leave the link out and only share it if someone asks. This post gives away one of the 30 answers.

## Post 3: a place-name or etymology community (for example r/Toponymy)
Ask the moderators first. This group will notice mistakes.

**Title:** A daily place-name etymology game: corrections welcome

> I'm testing a daily game built on place-name origins. Each answer comes with a short story and its sources, and I've tried to say so where the origin is disputed.
>
> https://curioword.com/places?utm_source=reddit
>
> If you spot something wrong or over-confident, please tell me.

## If someone asks "is this AI?"
Answer honestly, in your own words. The facts: AI wrote the stories from Wikipedia and Wiktionary, and a second AI pass checked them against those sources. Every answer links to its sources. Only say you have read them all yourself if you have.

## Reading the result
```
npm run places:report -- <date of your first post>
```
Read it on day 15.
- **Views include bots.** Plays and finishes need a real tap or guess, so use those.
- **The return rate reads slightly low.** People who first played on day 13 or 14 have had little time to come back, and some browsers clear saved data. If it lands just under 15%, look again a week later before deciding.
- After 30 days the places start again from the first one.
