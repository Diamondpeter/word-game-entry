/* Wordforge game state: rounds, timer, chain rule, scoring and feedback.
   Pure logic — no DOM here, so the rules are easy to test on their own. */
const ROUND_TIME = 90;
const ROUND_TARGETS = [150, 300, 500];
const MIN_WORD = 3;

function makeGame(rng) {
  return {
    rng,
    screen: "start", // start | playing | roundEnd | gameOver
    round: 1,
    score: 0,
    roundScore: 0,
    timeLeft: ROUND_TIME,
    chain: 0,          // consecutive forged words; multiplier is chain (min 1)
    bestChain: 0,
    lastLetter: null,  // required first letter of the next word, or null
    letters: newBoard(rng),
    picked: [],        // cell indexes currently selected, in order
    forgedWords: [],
    longestWord: null,
    message: "",
    messageKind: "",
    timerId: null,
  };
}

function pickedWord(game) {
  return game.picked.map((i) => game.letters[i]).join("");
}

// The chain multiplier: the next word scores times (words forged in a row + 1),
// so the first word is x1, the second x2, and so on.
function chainMultiplier(game) {
  return game.chain + 1;
}

// Check a word against every rule and say why it fails, or null when it
// forges cleanly. Order matches the rules as the player reads them.
function forgeError(game, word) {
  if (word.length < MIN_WORD) return `Too short — words need at least ${MIN_WORD} letters.`;
  if (!WORDS.has(word.toLowerCase())) return `"${word}" is not in the word list.`;
  if (game.lastLetter && word[0] !== game.lastLetter) {
    return `Chain broken — this word must start with ${game.lastLetter}.`;
  }
  return null;
}

// Forge the currently picked word. Returns true when it forged.
function forgePicked(game) {
  const word = pickedWord(game);
  const error = forgeError(game, word);
  if (error) {
    game.message = error;
    game.messageKind = "bad";
    return false;
  }
  const mult = chainMultiplier(game);
  const points = word.length * word.length * mult;
  game.chain += 1;
  game.bestChain = Math.max(game.bestChain, game.chain);
  game.score += points;
  game.roundScore += points;
  game.forgedWords.push(word);
  if (!game.longestWord || word.length > game.longestWord.length) game.longestWord = word;
  game.lastLetter = word[word.length - 1];
  game.message = `+${points} — ${word} forged! Chain ×${game.chain}. Next word starts with ${game.lastLetter}.`;
  game.messageKind = "good";
  const fresh = meltAndRefill(game.letters, game.picked, game.rng);
  game.picked = [];
  game.freshCells = fresh;
  ensureChainPlayable(game);
  return true;
}

// A forged word must never dead-end the game: after the refill, the board
// must hold at least one word starting with the chain's required letter.
// If it does not, reshuffle free of charge; if the board still offers none
// after several tries, the chain resets and any word starts fresh.
function ensureChainPlayable(game) {
  if (!game.lastLetter) return;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (findHintWord(game.letters, game.lastLetter)) return;
    game.letters = newBoard(game.rng);
    game.message += " Board reshuffled — no chain word was possible.";
  }
  game.chain = 0;
  game.lastLetter = null;
  game.message += " No chain word on this board — chain reset, any word starts fresh.";
}

function shuffleBoard(game) {
  if (game.score < 10) return false;
  game.score -= 10;
  game.roundScore = Math.max(0, game.roundScore - 10);
  game.letters = newBoard(game.rng);
  game.picked = [];
  game.message = "Board shuffled (−10 points).";
  game.messageKind = "";
  return true;
}

function hintWord(game) {
  if (game.score < 15) return null;
  const hint = findHintWord(game.letters, game.lastLetter);
  if (!hint) return null;
  game.score -= 15;
  game.roundScore = Math.max(0, game.roundScore - 15);
  game.message = `Hint: try ${hint.word} (−15 points).`;
  game.messageKind = "";
  return hint;
}

function startRound(game) {
  game.roundScore = 0;
  game.timeLeft = ROUND_TIME;
  game.chain = 0;
  game.lastLetter = null;
  game.picked = [];
  game.message = game.round === 1
    ? "First word is free — any word starts your chain."
    : `Round ${game.round}: target ${ROUND_TARGETS[game.round - 1]} points.`;
  game.messageKind = "";
  game.screen = "playing";
}

function endRound(game, won) {
  game.screen = won ? "roundEnd" : "gameOver";
  return won;
}

function roundTarget(game) {
  return ROUND_TARGETS[game.round - 1];
}

function roundWon(game) {
  return game.roundScore >= roundTarget(game);
}
