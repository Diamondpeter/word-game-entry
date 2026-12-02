# Wordforge — a chain-smith word game

[![make.fun bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![make.fun rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Diamondpeter/word-game-entry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![make.fun reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Diamondpeter/word-game-entry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=makefun)

**Wordforge** is an original browser word game built for the make.fun bounty
"Build a Word Game People Want to Play". No install, no network — open
`game/index.html` in desktop Chrome and play.

## The twist

Every word you forge must **begin with the last letter of the word before
it**. Forge CAT, then your next word must start with T — TRY, TOP, TIDE.
Each word in the chain multiplies your score, so a long chain is worth far
more than the same words played apart. Break the chain and the multiplier
resets.

## How to play

- **Goal:** reach the round's target score before the 90-second timer runs out.
  Three rounds, rising targets: 150, 300, 500.
- **Forge a word:** click letters on the 5×5 grid in an unbroken adjacent
  path (up, down, sideways or diagonal — no letter twice), or just type the
  word on your keyboard and press **Enter**. Words need at least 3 letters
  and must be real words.
- **The forge:** forged letters melt away and fresh letters drop in from
  above. Score is word length squared, times your chain multiplier.
- **Tools:** **Shuffle** reshuffles the board (−10 points), **Hint** lights
  up a word you could forge (−15 points).
- **Controls:** mouse/touch to pick letters, keyboard to type, **Enter** to
  forge, **Backspace** to undo a letter, **Esc** to clear the pick.

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly in Chrome.

## Entry

- Bounty: https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01
- `main.ts` hands the game in: it copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
