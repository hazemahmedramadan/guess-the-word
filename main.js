const WORD_BANK = {
  tech: [
    "python",
    "java",
    "ruby",
    "html",
    "css",
    "object",
    "array",
    "string",
    "number",
    "loop",
    "react",
    "node",
    "script",
    "server",
    "docker",
    "github",
  ],
  nature: [
    "garden",
    "forest",
    "ocean",
    "river",
    "planet",
    "desert",
    "island",
    "flower",
    "mountain",
    "breeze",
    "cloud",
    "stone",
  ],
  everyday: [
    "coffee",
    "window",
    "pencil",
    "mirror",
    "pocket",
    "market",
    "dinner",
    "travel",
    "music",
    "friend",
    "camera",
    "pillow",
  ],
};

const KEYBOARD_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["enter", "z", "x", "c", "v", "b", "n", "m", "backspace"],
];

const STATS_KEY = "guess_the_word_stats_v1";
const MAX_TRIES = 5;
const MAX_HINTS = 2;

let secretWord = "";
let currentCategory = "all";
let currentTry = 1;
let hintsLeft = MAX_HINTS;
let isGameOver = false;
let keyStates = {};

// DOM elements
const inputsContainer = document.querySelector(".inputs");
const keyboardContainer = document.getElementById("keyboard");
const checkBtn = document.querySelector(".check");
const hintBtn = document.querySelector(".hint");
const hintCountEl = document.getElementById("hint-count");
const categorySelect = document.getElementById("category-select");
const categoryBadge = document.getElementById("category-badge");
const newGameBtn = document.getElementById("new-game-btn");
const toastContainer = document.getElementById("toast-container");

const messageContainer = document.querySelector(".message-container");
const modalIcon = document.getElementById("modal-icon");
const modalTitle = document.getElementById("modal-title");
const modalSubtitle = document.getElementById("modal-subtitle");
const playAgainBtn = document.querySelector(".play-again");

const streakCountEl = document.getElementById("streak-count");
const winsCountEl = document.getElementById("wins-count");
const statPlayedEl = document.getElementById("stat-played");
const statWinrateEl = document.getElementById("stat-winrate");
const statStreakEl = document.getElementById("stat-streak");
const statBestEl = document.getElementById("stat-best");

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage errors
  }
  return { played: 0, wins: 0, streak: 0, bestStreak: 0 };
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

function renderStats() {
  const stats = loadStats();
  const winrate = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  streakCountEl.textContent = stats.streak;
  winsCountEl.textContent = stats.wins;
  statPlayedEl.textContent = stats.played;
  statWinrateEl.textContent = `${winrate}%`;
  statStreakEl.textContent = stats.streak;
  statBestEl.textContent = stats.bestStreak;
}

function showToast(text) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = text;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 2200);
}

function pickRandomWord(category) {
  const categories = category === "all" ? Object.keys(WORD_BANK) : [category];
  const chosenCat = categories[Math.floor(Math.random() * categories.length)];
  const list = WORD_BANK[chosenCat].filter((w) => w.length <= 8);
  const word = list[Math.floor(Math.random() * list.length)].toLowerCase();
  return { word, category: chosenCat };
}

function getRowInputs(rowNum = currentTry) {
  return Array.from(document.querySelectorAll(`.try-${rowNum} input`));
}

function focusFirstEditableInRow(rowNum) {
  const editable = getRowInputs(rowNum).find((input) => !input.disabled);
  if (editable) editable.focus();
}

function createGrid() {
  inputsContainer.innerHTML = "";

  for (let i = 1; i <= MAX_TRIES; i++) {
    const row = document.createElement("div");
    row.classList.add("try", `try-${i}`);
    row.innerHTML = `<span>Try ${i}</span>`;

    if (i === 1) {
      row.classList.add("active-row");
    } else {
      row.classList.add("disabled");
    }

    for (let j = 0; j < secretWord.length; j++) {
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 1;
      input.autocomplete = "off";
      input.id = `try_${i}_letter_${j + 1}`;
      input.setAttribute("aria-label", `Try ${i} Letter ${j + 1}`);
      if (i !== 1) input.disabled = true;

      attachInputHandlers(input, i, j);
      row.appendChild(input);
    }

    inputsContainer.appendChild(row);
  }

  focusFirstEditableInRow(1);
}

function attachInputHandlers(input, rowNum, colIndex) {
  input.addEventListener("input", () => {
    const cleaned = input.value.replace(/[^a-zA-Z]/g, "").toLowerCase();
    if (input.value !== "" && cleaned === "") {
      showToast("Letters A–Z only");
    }
    input.value = cleaned.slice(0, 1);
    input.classList.toggle("filled", input.value !== "");

    if (input.value !== "") {
      moveToNextEditable(rowNum, colIndex);
    }
  });

  input.addEventListener("keydown", (event) => {
    if (isGameOver) return;
    const rowInputs = getRowInputs(rowNum);

    if (event.key === "Enter") {
      event.preventDefault();
      checkWord();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      for (let idx = colIndex - 1; idx >= 0; idx--) {
        if (!rowInputs[idx].disabled) {
          rowInputs[idx].focus();
          break;
        }
      }
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      for (let idx = colIndex + 1; idx < rowInputs.length; idx++) {
        if (!rowInputs[idx].disabled) {
          rowInputs[idx].focus();
          break;
        }
      }
    } else if (event.key === "Backspace") {
      event.preventDefault();
      if (input.value !== "") {
        input.value = "";
        input.classList.remove("filled");
      } else {
        for (let idx = colIndex - 1; idx >= 0; idx--) {
          if (!rowInputs[idx].disabled) {
            rowInputs[idx].value = "";
            rowInputs[idx].classList.remove("filled");
            rowInputs[idx].focus();
            break;
          }
        }
      }
    }
  });
}

function moveToNextEditable(rowNum, fromIndex) {
  const rowInputs = getRowInputs(rowNum);
  for (let idx = fromIndex + 1; idx < rowInputs.length; idx++) {
    if (!rowInputs[idx].disabled && rowInputs[idx].value === "") {
      rowInputs[idx].focus();
      return;
    }
  }
  for (let idx = fromIndex + 1; idx < rowInputs.length; idx++) {
    if (!rowInputs[idx].disabled) {
      rowInputs[idx].focus();
      return;
    }
  }
}

function createKeyboard() {
  keyboardContainer.innerHTML = "";
  KEYBOARD_ROWS.forEach((rowKeys) => {
    const rowEl = document.createElement("div");
    rowEl.className = "kb-row";

    rowKeys.forEach((key) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kb-key";
      btn.dataset.key = key;

      if (key === "enter") {
        btn.textContent = "Enter";
        btn.classList.add("wide");
      } else if (key === "backspace") {
        btn.textContent = "⌫";
        btn.classList.add("wide");
      } else {
        btn.textContent = key;
      }

      btn.addEventListener("click", () => handleVirtualKey(key));
      rowEl.appendChild(btn);
    });

    keyboardContainer.appendChild(rowEl);
  });
}

function handleVirtualKey(key) {
  if (isGameOver) return;
  const rowInputs = getRowInputs(currentTry);

  if (key === "enter") {
    checkWord();
    return;
  }

  if (key === "backspace") {
    const activeEl = document.activeElement;
    const activeIdx = rowInputs.indexOf(activeEl);
    if (activeIdx !== -1 && !rowInputs[activeIdx].disabled && rowInputs[activeIdx].value !== "") {
      rowInputs[activeIdx].value = "";
      rowInputs[activeIdx].classList.remove("filled");
      return;
    }
    for (let idx = rowInputs.length - 1; idx >= 0; idx--) {
      if (!rowInputs[idx].disabled && rowInputs[idx].value !== "") {
        rowInputs[idx].value = "";
        rowInputs[idx].classList.remove("filled");
        rowInputs[idx].focus();
        break;
      }
    }
    return;
  }

  const targetInput =
    rowInputs.includes(document.activeElement) &&
    !document.activeElement.disabled &&
    document.activeElement.value === ""
      ? document.activeElement
      : rowInputs.find((inp) => !inp.disabled && inp.value === "");

  if (targetInput) {
    const colIdx = rowInputs.indexOf(targetInput);
    targetInput.value = key;
    targetInput.classList.add("filled");
    moveToNextEditable(currentTry, colIdx);
  }
}

function updateKeyState(letter, newState) {
  const priority = { "in-place": 3, "not-in-place": 2, wrong: 1 };
  const current = keyStates[letter];
  if (!current || priority[newState] > priority[current]) {
    keyStates[letter] = newState;
    const keyBtn = keyboardContainer.querySelector(`.kb-key[data-key="${letter}"]`);
    if (keyBtn) {
      keyBtn.classList.remove("in-place", "not-in-place", "wrong");
      keyBtn.classList.add(newState);
    }
  }
}

function checkWord() {
  if (isGameOver) return;

  const rowEl = document.querySelector(`.try-${currentTry}`);
  const rowInputs = getRowInputs(currentTry);
  const guess = rowInputs.map((inp) => inp.value.toLowerCase());

  if (guess.some((ch) => ch === "")) {
    rowEl.classList.remove("shake");
    void rowEl.offsetWidth; // trigger reflow for animation replay
    rowEl.classList.add("shake");
    showToast("Fill in all letters first!");
    return;
  }

  // Two-pass evaluation for accurate duplicate letter handling
  const remainingCounts = {};
  const statuses = new Array(secretWord.length).fill("wrong");

  for (let i = 0; i < secretWord.length; i++) {
    const targetChar = secretWord[i];
    if (guess[i] === targetChar) {
      statuses[i] = "in-place";
    } else {
      remainingCounts[targetChar] = (remainingCounts[targetChar] || 0) + 1;
    }
  }

  for (let i = 0; i < secretWord.length; i++) {
    if (statuses[i] === "in-place") continue;
    const gChar = guess[i];
    if (remainingCounts[gChar] > 0) {
      statuses[i] = "not-in-place";
      remainingCounts[gChar]--;
    }
  }

  rowInputs.forEach((input, idx) => {
    input.classList.remove("filled");
    input.classList.add(statuses[idx]);
    input.disabled = true;
    updateKeyState(guess[idx], statuses[idx]);
  });

  rowEl.classList.remove("active-row");
  rowEl.classList.add("disabled");

  const won = statuses.every((s) => s === "in-place");

  if (won) {
    finishGame(true);
    return;
  }

  currentTry++;
  if (currentTry > MAX_TRIES) {
    finishGame(false);
  } else {
    const nextRow = document.querySelector(`.try-${currentTry}`);
    nextRow.classList.remove("disabled");
    nextRow.classList.add("active-row");
    getRowInputs(currentTry).forEach((inp) => {
      inp.disabled = false;
    });
    focusFirstEditableInRow(currentTry);
  }
}

function finishGame(won) {
  isGameOver = true;
  checkBtn.disabled = true;
  hintBtn.disabled = true;

  const stats = loadStats();
  stats.played += 1;
  if (won) {
    stats.wins += 1;
    stats.streak += 1;
    if (stats.streak > stats.bestStreak) {
      stats.bestStreak = stats.streak;
    }
  } else {
    stats.streak = 0;
  }
  saveStats(stats);
  renderStats();

  modalIcon.textContent = won ? "🎉" : "😅";
  modalTitle.textContent = won
    ? "Congratulations! You nailed it!"
    : "Out of Tries!";
  modalSubtitle.innerHTML = won
    ? `You guessed <span>${secretWord}</span> in ${currentTry} ${currentTry === 1 ? "try" : "tries"}.`
    : `The secret word was: <span>${secretWord}</span>`;

  messageContainer.classList.add("show");
}

function useHint() {
  if (isGameOver || hintsLeft <= 0) return;

  const rowInputs = getRowInputs(currentTry);
  const emptyInputs = rowInputs.filter((inp) => !inp.disabled && inp.value === "");

  if (emptyInputs.length === 0) {
    showToast("No empty boxes in this row!");
    return;
  }

  const chosenInput = emptyInputs[Math.floor(Math.random() * emptyInputs.length)];
  const colIndex = rowInputs.indexOf(chosenInput);

  chosenInput.value = secretWord[colIndex];
  chosenInput.classList.add("hint");
  chosenInput.disabled = true;

  hintsLeft--;
  hintCountEl.textContent = hintsLeft;

  if (hintsLeft === 0) {
    hintBtn.disabled = true;
    hintBtn.classList.add("disabled");
  }

  focusFirstEditableInRow(currentTry);
}

function initGame() {
  const picked = pickRandomWord(currentCategory);
  secretWord = picked.word;
  categoryBadge.textContent = picked.category;

  currentTry = 1;
  hintsLeft = MAX_HINTS;
  isGameOver = false;
  keyStates = {};

  hintCountEl.textContent = hintsLeft;
  checkBtn.disabled = false;
  hintBtn.disabled = false;
  hintBtn.classList.remove("disabled");
  messageContainer.classList.remove("show");

  createGrid();
  createKeyboard();
  renderStats();
}

// Event Listeners
checkBtn.addEventListener("click", checkWord);
hintBtn.addEventListener("click", useHint);
playAgainBtn.addEventListener("click", initGame);
newGameBtn.addEventListener("click", initGame);

categorySelect.addEventListener("change", (e) => {
  currentCategory = e.target.value;
  initGame();
});

window.addEventListener("DOMContentLoaded", initGame);
