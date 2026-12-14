// =========================================================
// DICTIONARY APP JAVASCRIPT
// Powered by DictionaryAPI.dev (arycodes reference project)
// =========================================================

const API_BASE = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const STORAGE_KEY_RECENT = "arycodes_dict_recent";
const STORAGE_KEY_SAVED = "arycodes_dict_saved";

// State
let currentData = null;
let currentAudio = null;
let recentSearches = [];
let savedWords = [];

// DOM Elements
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search-btn");
const recentBar = document.getElementById("recent-bar");
const recentList = document.getElementById("recent-list");
const clearRecentBtn = document.getElementById("clear-recent-btn");

const stateStarter = document.getElementById("state-starter");
const stateLoading = document.getElementById("state-loading");
const stateError = document.getElementById("state-error");
const errorTitle = document.getElementById("error-title");
const errorDesc = document.getElementById("error-desc");
const wordCard = document.getElementById("word-card");

const resWord = document.getElementById("res-word");
const resPhonetic = document.getElementById("res-phonetic");
const audioBtn = document.getElementById("audio-btn");
const bookmarkBtn = document.getElementById("bookmark-btn");
const meaningsList = document.getElementById("meanings-list");
const sourceLink = document.getElementById("source-link");

const savedWordsBtn = document.getElementById("saved-words-btn");
const savedCount = document.getElementById("saved-count");
const savedDialog = document.getElementById("saved-dialog");
const savedList = document.getElementById("saved-list");
const closeSavedBtn = document.getElementById("close-saved-btn");

const exploreWotdBtn = document.getElementById("explore-wotd-btn");
const wotdWord = document.getElementById("wotd-word");

// =========================================================
// INITIALIZATION
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  loadStorage();
  renderRecentSearches();
  updateSavedCount();
  setupEventListeners();
});

function loadStorage() {
  try {
    const storedRecent = localStorage.getItem(STORAGE_KEY_RECENT);
    if (storedRecent) recentSearches = JSON.parse(storedRecent);

    const storedSaved = localStorage.getItem(STORAGE_KEY_SAVED);
    if (storedSaved) savedWords = JSON.parse(storedSaved);
  } catch (err) {
    console.warn("Storage loading failed:", err);
  }
}

function setupEventListeners() {
  // Input clearing
  searchInput.addEventListener("input", () => {
    clearSearchBtn.hidden = !searchInput.value.trim();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    searchInput.focus();
  });

  // Suggestion chips
  document.querySelectorAll(".chip-suggestion").forEach((btn) => {
    btn.addEventListener("click", () => {
      const word = btn.dataset.word;
      if (word) {
        searchInput.value = word;
        clearSearchBtn.hidden = false;
        fetchWord(word);
      }
    });
  });

  // Word of the day explore
  if (exploreWotdBtn && wotdWord) {
    exploreWotdBtn.addEventListener("click", () => {
      const word = wotdWord.textContent.trim();
      searchInput.value = word;
      clearSearchBtn.hidden = false;
      fetchWord(word);
    });
  }

  // Clear recent
  if (clearRecentBtn) {
    clearRecentBtn.addEventListener("click", () => {
      recentSearches = [];
      localStorage.removeItem(STORAGE_KEY_RECENT);
      renderRecentSearches();
    });
  }

  // Audio Playback
  if (audioBtn) {
    audioBtn.addEventListener("click", playPronunciation);
  }

  // Bookmark / Save word
  if (bookmarkBtn) {
    bookmarkBtn.addEventListener("click", toggleBookmarkCurrentWord);
  }

  // Saved Dialog
  if (savedWordsBtn && savedDialog) {
    savedWordsBtn.addEventListener("click", () => {
      renderSavedList();
      savedDialog.showModal();
    });
  }

  if (closeSavedBtn && savedDialog) {
    closeSavedBtn.addEventListener("click", () => {
      savedDialog.close();
    });
  }

  // Close dialog on backdrop click
  if (savedDialog) {
    savedDialog.addEventListener("click", (e) => {
      const rect = savedDialog.getBoundingClientRect();
      const inDialog =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;
      if (!inDialog) savedDialog.close();
    });
  }

  // Keyboard shortcut: slash "/" to focus search input
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });
}

// =========================================================
// SEARCH & FETCH WORD
// =========================================================
function handleSearch() {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) return;
  fetchWord(query);
}

async function fetchWord(word) {
  showState("loading");

  try {
    const url = `${API_BASE}${encodeURIComponent(word)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (response.ok && Array.isArray(data) && data.length > 0) {
      currentData = data[0];
      addToRecent(word);
      renderWordResult(data[0]);
      showState("result");
    } else {
      currentData = null;
      errorTitle.textContent = data.title || "No Definitions Found";
      errorDesc.textContent =
        data.message ||
        `We could not find definitions for "${word}". Please check your spelling or try another term.`;
      showState("error");
    }
  } catch (err) {
    console.error("API error:", err);
    currentData = null;
    errorTitle.textContent = "Unable to connect";
    errorDesc.textContent =
      "Please check your internet connection and try searching again.";
    showState("error");
  }
}

function showState(state) {
  stateStarter.hidden = state !== "starter";
  stateLoading.hidden = state !== "loading";
  stateError.hidden = state !== "error";
  wordCard.hidden = state !== "result";
}

// =========================================================
// RENDER WORD RESULT
// =========================================================
function renderWordResult(data) {
  // Word title & Phonetic
  resWord.textContent = data.word;

  // Find best phonetic text and audio
  let bestPhonetic = data.phonetic || "";
  let audioUrl = "";

  if (Array.isArray(data.phonetics)) {
    for (const p of data.phonetics) {
      if (!bestPhonetic && p.text) bestPhonetic = p.text;
      if (!audioUrl && p.audio && p.audio.trim()) {
        audioUrl = p.audio.trim();
      }
    }
  }

  resPhonetic.textContent = bestPhonetic || "";

  // Prepare Audio
  if (audioUrl) {
    if (!audioUrl.startsWith("http")) {
      audioUrl = "https:" + audioUrl;
    }
    currentAudio = new Audio(audioUrl);
  } else {
    currentAudio = null;
  }

  // Update Bookmark Icon State
  updateBookmarkButton();

  // Render Meanings
  meaningsList.innerHTML = "";

  if (Array.isArray(data.meanings)) {
    data.meanings.forEach((meaning) => {
      const pos = (meaning.partOfSpeech || "").toLowerCase();
      const block = document.createElement("section");
      block.className = "meaning-block";

      // Head
      const head = document.createElement("div");
      head.className = "meaning-head";
      head.innerHTML = `
        <span class="part-of-speech-pill ${escapeHtml(pos)}">${escapeHtml(pos)}</span>
      `;
      block.appendChild(head);

      // Definitions
      const defsList = document.createElement("ol");
      defsList.className = "definitions-list";

      (meaning.definitions || []).slice(0, 5).forEach((def, index) => {
        const item = document.createElement("li");
        item.className = "definition-item";
        item.innerHTML = `
          <span class="definition-num">${index + 1}</span>
          <div class="definition-content">
            <p class="definition-text">${escapeHtml(def.definition)}</p>
            ${def.example ? `<p class="definition-example">"${escapeHtml(def.example)}"</p>` : ""}
          </div>
        `;
        defsList.appendChild(item);
      });

      block.appendChild(defsList);

      // Synonyms
      const synonyms = (meaning.synonyms || []).slice(0, 6);
      if (synonyms.length > 0) {
        const synRow = document.createElement("div");
        synRow.className = "thesaurus-row";
        synRow.innerHTML = `
          <span class="thesaurus-label">Synonyms:</span>
          <div class="thesaurus-chips">
            ${synonyms
              .map(
                (s) =>
                  `<button type="button" class="chip-word" data-word="${escapeHtml(s)}">${escapeHtml(s)}</button>`
              )
              .join("")}
          </div>
        `;
        block.appendChild(synRow);
      }

      // Antonyms
      const antonyms = (meaning.antonyms || []).slice(0, 6);
      if (antonyms.length > 0) {
        const antRow = document.createElement("div");
        antRow.className = "thesaurus-row";
        antRow.innerHTML = `
          <span class="thesaurus-label">Antonyms:</span>
          <div class="thesaurus-chips">
            ${antonyms
              .map(
                (a) =>
                  `<button type="button" class="chip-word" data-word="${escapeHtml(a)}">${escapeHtml(a)}</button>`
              )
              .join("")}
          </div>
        `;
        block.appendChild(antRow);
      }

      meaningsList.appendChild(block);
    });
  }

  // Synonyms and antonyms click handler
  meaningsList.querySelectorAll(".chip-word").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextWord = btn.dataset.word;
      if (nextWord) {
        searchInput.value = nextWord;
        clearSearchBtn.hidden = false;
        fetchWord(nextWord);
      }
    });
  });

  // Source link
  const source =
    (data.sourceUrls && data.sourceUrls[0]) ||
    `https://en.wiktionary.org/wiki/${encodeURIComponent(data.word)}`;
  sourceLink.href = source;
  sourceLink.textContent = source;
}

// =========================================================
// AUDIO PRONUNCIATION
// =========================================================
function playPronunciation() {
  if (currentAudio) {
    audioBtn.classList.add("is-playing");
    currentAudio.currentTime = 0;
    currentAudio
      .play()
      .then(() => {
        currentAudio.onended = () => {
          audioBtn.classList.remove("is-playing");
        };
      })
      .catch(() => {
        fallbackSpeech();
      });
  } else {
    fallbackSpeech();
  }
}

function fallbackSpeech() {
  if (!currentData || !currentData.word) return;
  if ("speechSynthesis" in window) {
    audioBtn.classList.add("is-playing");
    const utterance = new SpeechSynthesisUtterance(currentData.word);
    utterance.lang = "en-US";
    utterance.onend = () => audioBtn.classList.remove("is-playing");
    utterance.onerror = () => audioBtn.classList.remove("is-playing");
    window.speechSynthesis.speak(utterance);
  }
}

// =========================================================
// RECENT SEARCHES
// =========================================================
function addToRecent(word) {
  const clean = word.toLowerCase().trim();
  recentSearches = recentSearches.filter((w) => w !== clean);
  recentSearches.unshift(clean);
  if (recentSearches.length > 8) {
    recentSearches = recentSearches.slice(0, 8);
  }
  localStorage.setItem(STORAGE_KEY_RECENT, JSON.stringify(recentSearches));
  renderRecentSearches();
}

function renderRecentSearches() {
  if (!recentList || !recentBar) return;
  if (recentSearches.length === 0) {
    recentBar.hidden = true;
    recentList.innerHTML = "";
    return;
  }

  recentBar.hidden = false;
  recentList.innerHTML = recentSearches
    .map(
      (w) =>
        `<button type="button" class="recent-chip" data-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`
    )
    .join("");

  recentList.querySelectorAll(".recent-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const word = btn.dataset.word;
      if (word) {
        searchInput.value = word;
        clearSearchBtn.hidden = false;
        fetchWord(word);
      }
    });
  });
}

// =========================================================
// BOOKMARKS / SAVED WORDS
// =========================================================
function isWordSaved(word) {
  if (!word) return false;
  const clean = word.toLowerCase().trim();
  return savedWords.some((w) => w.word.toLowerCase() === clean);
}

function updateBookmarkButton() {
  if (!bookmarkBtn || !currentData) return;
  const saved = isWordSaved(currentData.word);
  bookmarkBtn.classList.toggle("is-active", saved);
  bookmarkBtn.title = saved ? "Remove from saved words" : "Save word";
}

function toggleBookmarkCurrentWord() {
  if (!currentData || !currentData.word) return;
  const clean = currentData.word.toLowerCase().trim();

  if (isWordSaved(clean)) {
    savedWords = savedWords.filter((w) => w.word.toLowerCase() !== clean);
  } else {
    // Extract a brief definition
    let brief = "";
    if (
      currentData.meanings &&
      currentData.meanings[0] &&
      currentData.meanings[0].definitions &&
      currentData.meanings[0].definitions[0]
    ) {
      brief = currentData.meanings[0].definitions[0].definition;
    }

    savedWords.unshift({
      word: currentData.word,
      phonetic: currentData.phonetic || "",
      definition: brief,
    });
  }

  localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(savedWords));
  updateBookmarkButton();
  updateSavedCount();
}

function updateSavedCount() {
  if (savedCount) {
    savedCount.textContent = savedWords.length;
  }
}

function renderSavedList() {
  if (!savedList) return;

  if (savedWords.length === 0) {
    savedList.innerHTML = `<p class="saved-empty">No saved words yet. Click the bookmark icon on any word to save it here.</p>`;
    return;
  }

  savedList.innerHTML = savedWords
    .map(
      (item) => `
    <div class="saved-item">
      <button type="button" class="saved-item-btn" data-word="${escapeHtml(item.word)}">
        <strong>${escapeHtml(item.word)}</strong>
        ${item.phonetic ? `<span style="font-size:0.75rem; color:#64748b; font-weight:400; margin-left:0.35rem;">${escapeHtml(item.phonetic)}</span>` : ""}
      </button>
      <button type="button" class="saved-item-del" data-del-word="${escapeHtml(item.word)}" title="Delete saved word">&times;</button>
    </div>
  `
    )
    .join("");

  // Saved word lookup
  savedList.querySelectorAll(".saved-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const word = btn.dataset.word;
      if (word) {
        savedDialog.close();
        searchInput.value = word;
        clearSearchBtn.hidden = false;
        fetchWord(word);
      }
    });
  });

  // Saved word remove
  savedList.querySelectorAll(".saved-item-del").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const delWord = btn.dataset.delWord.toLowerCase();
      savedWords = savedWords.filter((w) => w.word.toLowerCase() !== delWord);
      localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(savedWords));
      updateSavedCount();
      updateBookmarkButton();
      renderSavedList();
    });
  });
}

// Utility: HTML escape
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
