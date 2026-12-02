/* Wordforge front end: renders the board, handles mouse and keyboard input,
   runs the round timer, and switches screens. Also serves deterministic
   screenshot states through ?shot=start|play|end&seed=N. */
(function () {
  "use strict";
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  const seed = Number(params.get("seed") || "7");
  const rng = makeRng(shot ? seed : (Date.now() % 2147483647));

  const game = makeGame(rng);
  const $ = (id) => document.getElementById(id);
  const boardEl = $("board");

  // ---- rendering ----
  function renderBoard() {
    boardEl.innerHTML = "";
    game.letters.forEach((ch, i) => {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.textContent = ch;
      tile.dataset.index = String(i);
      tile.setAttribute("role", "gridcell");
      if (game.picked.includes(i)) tile.classList.add("picked");
      if (game.freshCells && game.freshCells.includes(i)) tile.classList.add("drop");
      if (game.hintCells && game.hintCells.includes(i)) tile.classList.add("hint");
      tile.addEventListener("click", () => onTileClick(i));
      boardEl.appendChild(tile);
    });
    game.freshCells = [];
  }

  function renderHud() {
    $("hud-round").textContent = `${game.round} / 3`;
    $("hud-score").textContent = String(game.score);
    $("hud-target").textContent = String(roundTarget(game));
    $("hud-chain").textContent = `×${chainMultiplier(game)}`;
    $("hud-time").textContent = String(game.timeLeft);
    document.querySelector(".hud-box.timer").classList.toggle("low", game.timeLeft <= 10);
    const banner = $("chain-banner");
    banner.textContent = game.lastLetter
      ? `Chain ×${game.chain} — your next word must start with ${game.lastLetter}.`
      : "First word is free — any word starts your chain.";
  }

  function renderTray() {
    const word = pickedWord(game);
    $("picked-word").textContent = word;
    const info = $("picked-info");
    if (!word) { info.textContent = ""; return; }
    const error = forgeError(game, word);
    if (word.length < 3) {
      info.textContent = `${word.length} letters — keep going, words need 3 or more.`;
    } else if (error) {
      info.textContent = error;
    } else {
      const pts = word.length * word.length * chainMultiplier(game);
      info.textContent = `${word} is good for +${pts} points. Press Enter to forge.`;
    }
  }

  function renderFeedback() {
    const fb = $("feedback");
    fb.textContent = game.message;
    fb.className = `feedback ${game.messageKind}`;
  }

  function renderLog() {
    $("words-log").innerHTML = game.forgedWords.length
      ? "Forged: " + game.forgedWords.slice(-8).map((w) => `<b>${w}</b>`).join(" → ")
      : "";
  }

  function renderAll() {
    renderBoard();
    renderHud();
    renderTray();
    renderFeedback();
    renderLog();
    $("forge-btn").disabled = game.picked.length === 0;
    $("shuffle-btn").disabled = game.score < 10;
    $("hint-btn").disabled = game.score < 15;
  }

  function showScreen(name) {
    $("start-screen").classList.toggle("hidden", name !== "start");
    $("game-screen").classList.toggle("hidden", name !== "playing");
    $("end-screen").classList.toggle("hidden", name !== "roundEnd" && name !== "gameOver");
  }

  // ---- input: mouse picking ----
  function onTileClick(i) {
    if (game.screen !== "playing") return;
    game.hintCells = [];
    const at = game.picked.indexOf(i);
    if (at !== -1) {
      // Clicking a picked tile trims the pick back to it (last tile = undo).
      game.picked = game.picked.slice(0, at);
    } else if (game.picked.length === 0 || isAdjacent(game.picked[game.picked.length - 1], i)) {
      game.picked.push(i);
    } else {
      // A far tile starts a fresh pick from that tile.
      game.picked = [i];
    }
    game.message = "";
    renderAll();
  }

  // ---- input: keyboard typing ----
  function onKeyDown(ev) {
    if (game.screen === "start" && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      startGame();
      return;
    }
    if (game.screen !== "playing") return;
    if (/^[a-zA-Z]$/.test(ev.key)) {
      const typed = pickedWord(game) + ev.key.toUpperCase();
      const path = traceWord(game.letters, typed);
      if (path) {
        game.picked = path;
        game.hintCells = [];
        game.message = "";
      } else {
        game.message = `No path for "${typed}" on this board.`;
        game.messageKind = "bad";
      }
      renderAll();
    } else if (ev.key === "Backspace") {
      ev.preventDefault();
      game.picked = game.picked.slice(0, -1);
      renderAll();
    } else if (ev.key === "Escape") {
      game.picked = [];
      game.hintCells = [];
      game.message = "";
      renderAll();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      forgeNow();
    }
  }

  function forgeNow() {
    if (game.screen !== "playing" || game.picked.length === 0) return;
    const ok = forgePicked(game);
    if (!ok) {
      boardEl.classList.remove("shake");
      void boardEl.offsetWidth; // restart the shake animation
      boardEl.classList.add("shake");
    } else if (roundWon(game)) {
      stopTimer();
      showEnd(true);
      return;
    }
    renderAll();
  }

  // ---- timer and rounds ----
  function startTimer() {
    stopTimer();
    game.timerId = setInterval(() => {
      game.timeLeft -= 1;
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        stopTimer();
        renderHud();
        showEnd(roundWon(game));
      } else {
        renderHud();
      }
    }, 1000);
  }

  function stopTimer() {
    if (game.timerId !== null) { clearInterval(game.timerId); game.timerId = null; }
  }

  function startGame() {
    game.round = 1;
    game.score = 0;
    game.forgedWords = [];
    game.bestChain = 0;
    game.longestWord = null;
    game.letters = newBoard(game.rng);
    startRound(game);
    showScreen("playing");
    renderAll();
    startTimer();
  }

  function showEnd(won) {
    game.screen = won ? "roundEnd" : "gameOver";
    const title = $("end-title");
    const text = $("end-text");
    if (won && game.round < 3) {
      title.textContent = `Round ${game.round} complete!`;
      text.textContent = `You beat the target of ${roundTarget(game)} with ${game.roundScore} points ` +
        `in round ${game.round}. The next round raises the target to ${ROUND_TARGETS[game.round]}.`;
      $("next-btn").classList.remove("hidden");
      $("again-btn").classList.add("hidden");
    } else if (won) {
      title.textContent = "You forged them all!";
      text.textContent = `All three rounds cleared. You are a true Wordsmith — ` +
        `the forge is yours. Final score ${game.score}.`;
      $("next-btn").classList.add("hidden");
      $("again-btn").classList.remove("hidden");
    } else {
      title.textContent = "Time's up — the forge cools";
      text.textContent = `Round ${game.round} needed ${roundTarget(game)} points and you ` +
        `reached ${game.roundScore}. The chain breaks here, but the forge remembers ` +
        `your best chain of ${game.bestChain}.`;
      $("next-btn").classList.add("hidden");
      $("again-btn").classList.remove("hidden");
    }
    $("stat-score").textContent = String(game.score);
    $("stat-words").textContent = String(game.forgedWords.length);
    $("stat-chain").textContent = String(game.bestChain);
    $("stat-longest").textContent = game.longestWord || "—";
    showScreen(game.screen);
  }

  // ---- buttons ----
  $("start-btn").addEventListener("click", startGame);
  $("forge-btn").addEventListener("click", forgeNow);
  $("clear-btn").addEventListener("click", () => {
    game.picked = [];
    game.hintCells = [];
    game.message = "";
    renderAll();
  });
  $("shuffle-btn").addEventListener("click", () => {
    if (shuffleBoard(game)) renderAll();
  });
  $("hint-btn").addEventListener("click", () => {
    const hint = hintWord(game);
    if (hint) {
      game.hintCells = hint.path;
      game.picked = [];
    }
    renderAll();
  });
  $("next-btn").addEventListener("click", () => {
    game.round += 1;
    game.letters = newBoard(game.rng);
    startRound(game);
    showScreen("playing");
    renderAll();
    startTimer();
  });
  $("again-btn").addEventListener("click", startGame);
  document.addEventListener("keydown", onKeyDown);

  // Best score, kept on this machine only.
  try {
    const best = Number(localStorage.getItem("wordforge-best") || "0");
    if (best > 0) $("best-line").textContent = `Your best score on this machine: ${best}.`;
    const saveBest = () => {
      try {
        if (game.score > best) localStorage.setItem("wordforge-best", String(game.score));
      } catch (e) { /* storage unavailable: the game still plays */ }
    };
    const origShowEnd = showEnd;
    showEnd = (won) => { saveBest(); origShowEnd(won); };
  } catch (e) { /* storage unavailable: the game still plays */ }

  // ---- deterministic screenshot states (?shot=...) ----
  function applyShot() {
    if (shot === "start") {
      showScreen("start");
      return;
    }
    if (shot === "play") {
      // A mid-game moment: round 2, a chain of 2, and a word mid-pick.
      game.round = 2;
      game.score = 86;
      game.roundScore = 86;
      game.chain = 2;
      game.bestChain = 2;
      game.lastLetter = "T";
      game.timeLeft = 47;
      game.forgedWords = ["CAT", "TRY"];
      game.letters = newBoard(makeRng(seed));
      // Pick a real forgeable word starting with T, if the board has one.
      const hint = findHintWord(game.letters, "T");
      if (hint) {
        game.picked = hint.path;
        game.message = `${hint.word} is good for +${hint.word.length * hint.word.length * chainMultiplier(game)} points. Press Enter to forge.`;
        game.messageKind = "";
      }
      game.screen = "playing";
      showScreen("playing");
      renderAll();
      return;
    }
    if (shot === "end") {
      game.round = 3;
      game.score = 412;
      game.roundScore = 412;
      game.chain = 6;
      game.bestChain = 6;
      game.lastLetter = "E";
      game.timeLeft = 0;
      game.forgedWords = ["CAT", "TRY", "YARN", "NOTE", "EAST", "TIDE", "EEL", "LAMP", "PINE", "EARN", "NEST", "TAP", "POT", "TREE"];
      game.longestWord = "YARN";
      showEnd(true);
      return;
    }
    showScreen("start");
  }

  renderBoard();
  renderHud();
  applyShot();
})();
