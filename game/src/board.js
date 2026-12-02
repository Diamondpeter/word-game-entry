/* Wordforge board: a 5x5 letter grid with weighted letters, adjacency rules,
   path tracing for typed words, and gravity refill when letters melt. */
const BOARD_SIZE = 5;

// Weighted letter bag: common letters show up more often, so real words are
// findable. Vowels are kept plentiful on purpose.
const LETTER_BAG =
  "EEEEEEEEEEEE" + "AAAAAAAAA" + "IIIIIIIII" + "OOOOOOOO" + "NNNNNN" +
  "RRRRRR" + "TTTTTT" + "LLLL" + "SSSS" + "UUUU" + "DDDD" + "GGGG" +
  "BB" + "CC" + "MM" + "PP" + "FF" + "HH" + "WW" + "YY" + "VV" +
  "K" + "J" + "X" + "Q" + "Z";
const VOWELS = new Set(["A", "E", "I", "O", "U"]);

// Small deterministic RNG (mulberry32) so screenshot states are repeatable.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

// Build a fresh board. Keeps at least 6 vowels so words stay possible.
function newBoard(rng) {
  let letters;
  for (let attempt = 0; attempt < 40; attempt++) {
    letters = [];
    for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) letters.push(randomLetter(rng));
    const vowels = letters.filter((ch) => VOWELS.has(ch)).length;
    if (vowels >= 6) break;
  }
  return letters;
}

function indexOf(row, col) { return row * BOARD_SIZE + col; }
function rowOf(i) { return Math.floor(i / BOARD_SIZE); }
function colOf(i) { return i % BOARD_SIZE; }

// Two cells are neighbours when they touch, including diagonally.
function isAdjacent(a, b) {
  return Math.abs(rowOf(a) - rowOf(b)) <= 1 && Math.abs(colOf(a) - colOf(b)) <= 1 && a !== b;
}

// Trace a typed word on the board: find an adjacent path spelling it.
// Returns an array of cell indexes, or null when no path exists.
function traceWord(letters, word) {
  const upper = word.toUpperCase();
  function dfsFrom(cell, pos, used) {
    if (letters[cell] !== upper[pos]) return null;
    if (pos === upper.length - 1) return [cell];
    const next = new Set(used);
    next.add(cell);
    for (let n = 0; n < letters.length; n++) {
      if (next.has(n) || !isAdjacent(cell, n)) continue;
      const rest = dfsFrom(n, pos + 1, next);
      if (rest) return [cell, ...rest];
    }
    return null;
  }
  for (let cell = 0; cell < letters.length; cell++) {
    const path = dfsFrom(cell, 0, new Set());
    if (path) return path;
  }
  return null;
}

// Melt the forged cells away and drop fresh letters in from above, column
// by column. Returns the list of cells that received a new letter.
function meltAndRefill(letters, forgedCells, rng) {
  const forged = new Set(forgedCells);
  const fresh = [];
  for (let col = 0; col < BOARD_SIZE; col++) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row--) {
      const i = indexOf(row, col);
      if (!forged.has(i)) kept.push(letters[i]);
    }
    let row = BOARD_SIZE - 1;
    for (const ch of kept) { letters[indexOf(row, col)] = ch; row--; }
    while (row >= 0) {
      letters[indexOf(row, col)] = randomLetter(rng);
      fresh.push(indexOf(row, col));
      row--;
    }
  }
  return fresh;
}

// Find any forgeable word on the board (for the Hint button). Prefers longer
// words. `firstLetter` is the chain rule's required first letter, or null.
function findHintWord(letters, firstLetter) {
  const candidates = [];
  for (const word of WORDS) {
    if (word.length < 3 || word.length > 7) continue;
    if (firstLetter && word[0].toUpperCase() !== firstLetter) continue;
    const path = traceWord(letters, word);
    if (path) candidates.push({ word: word.toUpperCase(), path });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.word.length - a.word.length);
  return candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
}
