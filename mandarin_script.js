import { verbs } from './mandarin_verbs.js';

// --- Inline SVG icons (crisp at any size, themeable via currentColor) ---
const ICON_SPEAKER = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
const ICON_INFO = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>';
const ICON_NEXT = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>';

// --- Needed definitions ---
const pronouns = ["I", "You", "He", "We", "You all", "They"];
const mandarinPronouns = ["我", "你", "他", "我们", "你们", "他们"];
const tenses = [
  "Present (Simple)", "Present (Continuous)", "Past (Simple)", "Past (Continuous)", "Future (Simple)", "Future (Continuous)"
];

// Short human-readable definitions for tense info popups
const tenseDefinitions = {
  "Present (Simple)": "Used for general truths or habitual actions (I do).",
  "Present (Continuous)": "Actions happening right now (I am doing).",
  "Past (Simple)": "Completed actions (I did).",
  "Past (Continuous)": "Actions that were ongoing in the past (I was doing).",
  "Future (Simple)": "Actions that will happen (I will do).",
  "Future (Continuous)": "Actions that will be ongoing (I will be doing)."
};

// --- Accent-insensitive normalization helper ---
function normalizeMandarin(str) {
  return str
    .normalize("NFD") // decompose accents
    .replace(/[\u0300-\u036f]/g, "") // remove accents
    .replace(/ç/g, "c") // treat ç as c for matching
    .replace(/Ç/g, "C");
}

// --- Practice lookup: Mandarin → English ---
function lookupMandarin(rawInput) {
  const input = rawInput.trim().toLowerCase();
  if (!input) return false;

  let found = null;
  // 1. Try to match full conjugated forms (now accent-insensitive)
  for (let verb of verbs) {
    for (let t of tenses) {
      if (!verb.conjugations[t]) continue;
      for (let i = 0; i < mandarinPronouns.length; ++i) {
        const fr = verb.conjugations[t][i];
        if (
          fr &&
          (
            normalizeMandarin(`${mandarinPronouns[i]} ${fr}`.toLowerCase()) === normalizeMandarin(input) ||
            normalizeMandarin(fr.toLowerCase()) === normalizeMandarin(input)
          )
        ) {
          found = {verb, tense: t, pronounIdx: i};
          break;
        }
      }
      if (found) break;
    }
    if (found) break;
  }

  // 2. If not found, try to match infinitive (e.g., "parler"), accent-insensitive
  if (!found) {
    for (let verb of verbs) {
      if (normalizeMandarin(verb.mandarin.toLowerCase()) === normalizeMandarin(input)) {
        found = {verb, tense: null, pronounIdx: null, isInfinitive: true};
        break;
      }
    }
  }

  if (!found) return false;

  // 3. If infinitive, show all tenses for all pronouns
  if (found.isInfinitive) {
    let meanings = Array.isArray(found.verb.english) ? found.verb.english : [found.verb.english];
    let meaningIdx = 0;

    const renderTable = (idx) => {
      let tabHtml = `<div id="meaningTabsFr" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">` +
        meanings.map((m, j) =>
          `<button class="meaning-tab${j === idx ? ' active' : ''}" data-meaning-idx="${j}">${m}</button>`
        ).join('') +
        `</div>`;

      let html = tabHtml;
      html += `<h3 class="result-title">English equivalents for <b>${found.verb.mandarin}</b> (all pronouns)</h3>`;
      html += `<table class="conj-table">
        <tr>
          <th>Pronoun</th>
          <th>Tense</th>
          <th>Mandarin</th>
          <th>English</th>
        </tr>`;
      for (let i = 0; i < mandarinPronouns.length; ++i) {
        for (let t of tenses) {
          let fr = found.verb.conjugations[t] ? found.verb.conjugations[t][i] : "(not available)";
          if (fr === "(not available)") continue;
          let eng = buildEnglishPhrase(found.verb, t, i, idx);
          html += `<tr>
            <td>${mandarinPronouns[i]}</td>
            <td>
              ${t}
              <button type="button" class="tense-info-btn" data-tense="${t}" title="What is ${t}?">${ICON_INFO}</button>
            </td>
            <td>
              ${fr}
              <button type="button" class="speak-btn" data-text="${fr}" title="Hear pronunciation">${ICON_SPEAKER}</button>
            </td>
            <td>
              ${eng}
              <button type="button" class="speak-btn-en" data-text="${eng}" title="Hear English pronunciation">${ICON_SPEAKER}</button>
            </td>
          </tr>`;
        }
      }
      html += `</table>`;
      practiceResults.innerHTML = html;

      if (meanings.length > 1) {
        document.querySelectorAll('.meaning-tab').forEach(btn => {
          btn.onclick = () => renderTable(parseInt(btn.getAttribute('data-meaning-idx')));
        });
      }
    };

    renderTable(meaningIdx);
    return true;
  }

  // Conjugated form: show all tenses for the matched pronoun
  let meanings = Array.isArray(found.verb.english) ? found.verb.english : [found.verb.english];
  let meaningIdx = 0;

  const renderTable = (idx) => {
    let tabHtml = '';
    if (meanings.length > 1) {
      tabHtml = `<div id="meaningTabsFr" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">` +
        meanings.map((m, j) =>
          `<button class="meaning-tab${j === idx ? ' active' : ''}" data-meaning-idx="${j}">${m}</button>`
        ).join('') +
        `</div>`;
    }

    let html = tabHtml;
    html += `<h3 class="result-title">English equivalents for <b>${found.verb.mandarin}</b> (${mandarinPronouns[found.pronounIdx]})</h3>`;
    html += `<table class="conj-table">
      <tr>
        <th>Tense</th>
        <th>English</th>
        <th>Mandarin</th>
      </tr>`;
    tenses.forEach(t => {
      let eng = buildEnglishPhrase(found.verb, t, found.pronounIdx, idx);
      let fr = found.verb.conjugations[t] ? found.verb.conjugations[t][found.pronounIdx] : "(not available)";
      if (fr === "(not available)") return;
      html += `<tr>
        <td>
          ${t}
          <button type="button" class="tense-info-btn" data-tense="${t}" title="What is ${t}?">${ICON_INFO}</button>
        </td>
        <td>
          ${eng}
          <button type="button" class="speak-btn-en" data-text="${eng}" title="Hear English pronunciation">${ICON_SPEAKER}</button>
        </td>
        <td>
          ${fr}
          <button type="button" class="speak-btn" data-text="${fr}" title="Hear pronunciation">${ICON_SPEAKER}</button>
        </td>
      </tr>`;
    });
    html += `</table>`;
    practiceResults.innerHTML = html;

    if (meanings.length > 1) {
      document.querySelectorAll('.meaning-tab').forEach(btn => {
        btn.onclick = () => renderTable(parseInt(btn.getAttribute('data-meaning-idx')));
      });
    }
  };

  renderTable(meaningIdx);
  return true;
}

// --- Practice lookup: English → Mandarin ---
function lookupEnglish(rawInput, meaningIdx = 0) {
  const input = rawInput.trim();
  if (!input) return false;

  // Always use parseEnglishPhrase to get the correct meaningIdx for the input
  const result = parseEnglishPhrase(input, meaningIdx);
  if (!result) return false;

  // Use allCandidates if present, otherwise just the single result
  let allCandidates = result.allCandidates || [result];
  let currentIdx = meaningIdx;
  let candidate = allCandidates[currentIdx] || allCandidates[0];

  let verb = candidate.verb;
  meaningIdx = candidate.meaningIdx || 0;
  const pronounIdx = (typeof candidate.pronounIdx === "number") ? candidate.pronounIdx : 0;
  const detectedTense = candidate.tense || "Present";

  let filteredTenses = tenses.filter(t => verb.conjugations[t]);

  // Tab UI for multiple meanings
  let tabHtml = '';
  if (allCandidates.length > 1) {
    tabHtml = `<div id="meaningTabs" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">` +
      allCandidates.map((c, idx) => {
        let label;
        if (Array.isArray(c.verb.english)) {
          const meaning = c.verb.english[c.meaningIdx];
          label = `${c.verb.mandarin} / ${meaning.replace(/^to /, '')}`;
        } else {
          label = `${c.verb.mandarin} / ${c.verb.english.replace(/^to /, '')}`;
        }
        return `<button class="meaning-tab${idx === currentIdx ? ' active' : ''}" data-meaning-idx="${idx}">${label}</button>`;
      }).join('') +
      `</div>`;
  }

  let html = tabHtml;
  const englishMeaning = Array.isArray(verb.english) ? verb.english[meaningIdx] : verb.english;
  html += `<h3 class="result-title">Mandarin conjugations for <b>${englishMeaning}</b> (${pronouns[pronounIdx]})`;
  if (detectedTense) html += ` <span class="tense-tag">[${detectedTense}]</span>`;
  html += `</h3>`;
  html += `<table class="conj-table">
    <tr>
      <th>Tense</th>
      <th>Mandarin</th>
      <th>English</th>
    </tr>`;
  filteredTenses.forEach(t => {
    let conjugation = verb.conjugations[t] ? verb.conjugations[t][pronounIdx] : "(not available)";
    if (conjugation === "(not available)") return;
    let english = buildEnglishPhrase(verb, t, pronounIdx, meaningIdx);
    let highlight = (detectedTense && t === detectedTense) ? ' class="row-highlight"' : '';
    html += `<tr${highlight}>
      <td>
        ${t}
        <button type="button" class="tense-info-btn" data-tense="${t}" title="What is ${t}?">${ICON_INFO}</button>
      </td>
      <td>
        ${conjugation}
        <button type="button" class="speak-btn" data-text="${mandarinPronouns[pronounIdx]} ${conjugation}" title="Hear pronunciation">${ICON_SPEAKER}</button>
      </td>
      <td>
        ${english}
        <button type="button" class="speak-btn-en" data-text="${english}" title="Hear English pronunciation">${ICON_SPEAKER}</button>
      </td>
    </tr>`;
  });
  html += `</table>`;
  practiceResults.innerHTML = html;

  // Tab click handler
  if (allCandidates.length > 1) {
    document.querySelectorAll('.meaning-tab').forEach(btn => {
      btn.onclick = () => lookupEnglish(lastPracticeInput, parseInt(btn.getAttribute('data-meaning-idx')));
    });
  }
  return true;
}

// --- Quiz Mode: Mandarin → English ---
let quizState = null;
let quizScore = { correct: 0, total: 0 };

function updateQuizScore() {
  const el = document.getElementById('quizScore');
  if (el) el.textContent = `Score: ${quizScore.correct}/${quizScore.total}`;
}

function quizConjugationTable() {
  let html = `<h4 class="result-title">All tenses for <b>${quizState.verb.english}</b> (${pronouns[quizState.pronounIdx]})</h4>`;
  html += `<table class="conj-table">
    <tr>
      <th>Tense</th>
      <th>Mandarin</th>
      <th>English</th>
    </tr>`;
  tenses.forEach(t => {
    const fr = quizState.verb.conjugations[t] ? quizState.verb.conjugations[t][quizState.pronounIdx] : "(not available)";
    if (fr === "(not available)") return;
    const en = buildEnglishPhrase(quizState.verb, t, quizState.pronounIdx);
    html += `<tr>
      <td>
        ${t}
        <button type="button" class="tense-info-btn" data-tense="${t}" title="What is ${t}?">${ICON_INFO}</button>
      </td>
      <td>
        ${fr}
        <button type="button" class="speak-btn" data-text="${mandarinPronouns[quizState.pronounIdx]} ${fr}" title="Hear pronunciation">${ICON_SPEAKER}</button>
      </td>
      <td>
        ${en}
        <button type="button" class="speak-btn-en" data-text="${en}" title="Hear English pronunciation">${ICON_SPEAKER}</button>
      </td>
    </tr>`;
  });
  html += `</table>`;
  return html;
}

function startQuiz() {
  // Pick a random verb, tense, and pronoun
  const verb = verbs[Math.floor(Math.random() * verbs.length)];
  const availableTenses = tenses.filter(t => verb.conjugations[t]);
  const tense = availableTenses[Math.floor(Math.random() * availableTenses.length)];
  const pronounIdx = Math.floor(Math.random() * pronouns.length);
  const mandarinZh = verb.conjugations[tense][pronounIdx];
  const english = buildEnglishPhrase(verb, tense, pronounIdx);

  quizState = { verb, tense, pronounIdx, mandarinZh, english };

  quizPrompt.innerHTML = `
    <div class="quiz-card">
      <div class="quiz-instruction">Translate this Mandarin phrase to English:</div>
      <div class="quiz-phrase">${mandarinPronouns[pronounIdx]} ${mandarinZh}</div>
      <div class="quiz-meta">Verb: <b>${verb.mandarin}</b> (${verb.english}) · Tense: <b>${tense}</b></div>
      <div class="quiz-score" id="quizScore"></div>
    </div>
  `;
  updateQuizScore();
  quizInput.style.display = '';
  quizInput.value = '';
  quizForm.querySelector('button[type="submit"]').style.display = '';
  quizFeedback.innerHTML = '';
  quizInput.focus();
}

function showQuizAnswer() {
  if (!quizState) return;
  quizFeedback.innerHTML = `
    <div class="quiz-feedback incorrect">Answer: <b>${quizState.english}</b></div>
    ${quizConjugationTable()}
    <div class="quiz-actions"><button type="button" class="btn-secondary quiz-next-btn">Next question ${ICON_NEXT}</button></div>`;
  quizInput.style.display = 'none';
  quizForm.querySelector('button[type="submit"]').style.display = 'none';
}

quizForm.onsubmit = e => {
  e.preventDefault();
  if (!quizState) return;
  const userAnswer = quizInput.value.trim().toLowerCase();
  const correctAnswer = quizState.english.toLowerCase();
  quizScore.total++;
  updateQuizScore();

  if (userAnswer === correctAnswer) {
    quizScore.correct++;
    updateQuizScore();
    quizFeedback.innerHTML = `
      <div class="quiz-feedback correct">Correct! Well done.</div>
      ${quizConjugationTable()}
      <div class="quiz-actions"><button type="button" class="btn-secondary quiz-next-btn">Next question ${ICON_NEXT}</button></div>`;
    quizInput.style.display = 'none';
    quizForm.querySelector('button[type="submit"]').style.display = 'none';
  } else {
    quizFeedback.innerHTML = `
      <div class="quiz-feedback incorrect">Incorrect — try again, or reveal the answer.</div>
      <div class="quiz-actions"><button type="button" class="btn-secondary show-answer-btn">Show answer</button></div>`;
  }
};

// --- Tense Info Popup Logic ---
document.addEventListener('click', function(e) {
  if (e.target.classList.contains('quiz-next-btn')) {
    startQuiz();
    return;
  }
  if (e.target.classList.contains('show-answer-btn')) {
    showQuizAnswer();
    return;
  }
  if (e.target.classList.contains('tense-info-btn')) {
    const tense = e.target.getAttribute('data-tense');
    const def = (typeof tenseDefinitions !== 'undefined' && tenseDefinitions[tense]) ? tenseDefinitions[tense] : "No definition available.";
    showTensePopup(tense, def, e.target);
    return;
  }

  // Speak Mandarin phrase (uses global speakText if available, falls back to Web Speech API)
  if (e.target.classList.contains('speak-btn')) {
    const txt = e.target.getAttribute('data-text') || '';
    if (!txt) return;
    if (typeof window.speakText === 'function') {
      window.speakText(txt, 'zh');
    } else {
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'zh-CN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
    return;
  }

  // Speak English phrase
  if (e.target.classList.contains('speak-btn-en')) {
    const txt = e.target.getAttribute('data-text') || '';
    if (!txt) return;
    if (typeof window.speakText === 'function') {
      window.speakText(txt, 'en');
    } else {
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'en-US';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
    return;
  }
});

function showTensePopup(tense, def, anchor) {
  let old = document.getElementById('tense-popup');
  if (old) old.remove();

  const popup = document.createElement('div');
  popup.id = 'tense-popup';
  popup.style.position = 'absolute';
  popup.style.background = '#fff';
  popup.style.border = '1px solid #DE2910';
  popup.style.borderRadius = '8px';
  popup.style.boxShadow = '0 4px 16px rgba(60,60,120,0.12)';
  popup.style.padding = '12px 18px';
  popup.style.zIndex = 1000;
  popup.style.maxWidth = '260px';
  popup.innerHTML = `<b>${tense}</b><br><span style="font-size:0.98em;">${def}</span>`;

  const rect = anchor.getBoundingClientRect();
  popup.style.left = (window.scrollX + rect.right + 8) + 'px';
  popup.style.top = (window.scrollY + rect.top - 8) + 'px';

  document.body.appendChild(popup);

  setTimeout(() => {
    document.addEventListener('mousedown', function handler(ev) {
      if (!popup.contains(ev.target)) {
        popup.remove();
        document.removeEventListener('mousedown', handler);
      }
    });
  }, 10);
}

// --- Helper: Parse English phrase to verb/tense/pronoun ---
function parseEnglishPhrase(phrase, meaningIdx = 0) {
  phrase = phrase.trim().toLowerCase();

  // Collect all possible matches (for ambiguous verbs)
  let candidates = [];
  for (let verb of verbs) {
    let meanings = Array.isArray(verb.english) ? verb.english : [verb.english];
    for (let idx = 0; idx < meanings.length; ++idx) {
      // Remove parenthetical notes for matching
      let meaningRaw = meanings[idx].toLowerCase();
      let meaningNoParen = meaningRaw.replace(/\s*\(.*?\)\s*/g, '').trim();
      let base = meaningRaw.replace(/^to /, '').split(',')[0].trim();

      // Try to match exact phrase for all tenses/pronouns
      for (let t of tenses) {
        if (!verb.conjugations[t]) continue;
        for (let i = 0; i < pronouns.length; ++i) {
          const eng = buildEnglishPhrase(verb, t, i, idx).toLowerCase();
          if (phrase === eng) {
            return { verb, tense: t, pronounIdx: i, meaningIdx: idx };
          }
        }
      }

      // Try to match base infinitive, or phrase matches meaning without parens
      if (
        phrase === meaningRaw ||
        phrase === meaningNoParen ||
        meaningRaw.startsWith(phrase) ||
        meaningNoParen.startsWith(phrase) ||
        phrase === base
      ) {
        candidates.push({ verb, tense: null, pronounIdx: null, meaningIdx: idx });
      }
    }
  }

  // If multiple candidates, return the first and attach all for tab UI
  if (candidates.length > 0) {
    let result = candidates[0];
    result.allCandidates = candidates;
    return result;
  }

  // Fallback: try to match verb and pronoun
  for (let verb of verbs) {
    let meanings = Array.isArray(verb.english) ? verb.english : [verb.english];
    for (let idx = 0; idx < meanings.length; ++idx) {
      let base = meanings[idx].replace(/^to /, '').split(',')[0].trim().toLowerCase();
      if (phrase.includes(base)) {
        for (let i = 0; i < pronouns.length; ++i) {
          if (phrase.includes(pronouns[i].toLowerCase())) {
            return { verb, pronounIdx: i, meaningIdx: idx };
          }
        }
        return { verb, pronounIdx: 0, meaningIdx: idx };
      }
    }
  }
  return null;
}

// --- Helper: Build English phrase for a verb/tense/pronoun ---
function buildEnglishPhrase(verb, tense, pronounIdx, meaningIdx = 0) {
  const pronoun = pronouns[pronounIdx];
  let meanings = Array.isArray(verb.english) ? verb.english : [verb.english];
  let meaning = meanings[meaningIdx];
  let base = meaning.replace(/^to /, '').split(',')[0].trim();

  // Remove parenthetical notes for matching irregulars
  let normalizedMeaning = meaning.replace(/\s*\(.*?\)\s*/g, '').toLowerCase();

  // Irregulars lookup (expand as needed)
const irregulars = {
  // Core irregular verbs
  "to be": { preterite: pronoun === "I" ? "was" : (["He", "She", "It"].includes(pronoun) ? "was" : "were"), pastPart: "been" },
  "to have": { preterite: "had", pastPart: "had" },
  "to do": { preterite: "did", pastPart: "done" },
  "to go": { preterite: "went", pastPart: "gone" },
  "to come": { preterite: "came", pastPart: "come" },
  "to take": { preterite: "took", pastPart: "taken" },
  "to make": { preterite: "made", pastPart: "made" },
  "to say": { preterite: "said", pastPart: "said" },
  "to see": { preterite: "saw", pastPart: "seen" },
  "to get": { preterite: "got", pastPart: "gotten" },
  "to know": { preterite: "knew", pastPart: "known" },
  "to think": { preterite: "thought", pastPart: "thought" },
  "to become": { preterite: "became", pastPart: "become" },
  "to begin": { preterite: "began", pastPart: "begun" },
  "to break": { preterite: "broke", pastPart: "broken" },
  "to bring": { preterite: "brought", pastPart: "brought" },
  "to buy": { preterite: "bought", pastPart: "bought" },
  "to choose": { preterite: "chose", pastPart: "chosen" },
  "to drink": { preterite: "drank", pastPart: "drunk" },
  "to drive": { preterite: "drove", pastPart: "driven" },
  "to eat": { preterite: "ate", pastPart: "eaten" },
  "to fall": { preterite: "fell", pastPart: "fallen" },
  "to feel": { preterite: "felt", pastPart: "felt" },
  "to find": { preterite: "found", pastPart: "found" },
  "to fly": { preterite: "flew", pastPart: "flown" },
  "to forget": { preterite: "forgot", pastPart: "forgotten" },
  "to give": { preterite: "gave", pastPart: "given" },
  "to grow": { preterite: "grew", pastPart: "grown" },
  "to hear": { preterite: "heard", pastPart: "heard" },
  "to hold": { preterite: "held", pastPart: "held" },
  "to keep": { preterite: "kept", pastPart: "kept" },
  "to leave": { preterite: "left", pastPart: "left" },
  "to let": { preterite: "let", pastPart: "let" },
  "to lose": { preterite: "lost", pastPart: "lost" },
  "to mean": { preterite: "meant", pastPart: "meant" },
  "to meet": { preterite: "met", pastPart: "met" },
  "to pay": { preterite: "paid", pastPart: "paid" },
  "to put": { preterite: "put", pastPart: "put" },
  "to read": { preterite: "read", pastPart: "read" },
  "to run": { preterite: "ran", pastPart: "run" },
  "to sell": { preterite: "sold", pastPart: "sold" },
  "to send": { preterite: "sent", pastPart: "sent" },
  "to set": { preterite: "set", pastPart: "set" },
  "to sit": { preterite: "sat", pastPart: "sat" },
  "to sleep": { preterite: "slept", pastPart: "slept" },
  "to speak": { preterite: "spoke", pastPart: "spoken" },
  "to spend": { preterite: "spent", pastPart: "spent" },
  "to stand": { preterite: "stood", pastPart: "stood" },
  "to swim": { preterite: "swam", pastPart: "swum" },
  "to teach": { preterite: "taught", pastPart: "taught" },
  "to tell": { preterite: "told", pastPart: "told" },
  "to understand": { preterite: "understood", pastPart: "understood" },
  "to wear": { preterite: "wore", pastPart: "worn" },
  "to win": { preterite: "won", pastPart: "won" },
  "to write": { preterite: "wrote", pastPart: "written" },
  "to lead": { preterite: "led", pastPart: "led" },
  "to lend": { preterite: "lent", pastPart: "lent" },
  "to tear": { preterite: "tore", pastPart: "torn" },

  // Multi-word verbs
  "to take off": { preterite: "took off", pastPart: "taken off" },
  "to sit down": { preterite: "sat down", pastPart: "sat down" },
  "to stand up": { preterite: "stood up", pastPart: "stood up" },
  "to wake up": { preterite: "woke up", pastPart: "woken up" },
  "to fall asleep": { preterite: "fell asleep", pastPart: "fallen asleep" },
  "to put to sleep": { preterite: "put to sleep", pastPart: "put to sleep" },
  "to come back": { preterite: "came back", pastPart: "come back" },
  "to take a risk": { preterite: "took a risk", pastPart: "taken a risk" },
  "to fall short": { preterite: "fell short", pastPart: "fallen short" },
  "to run over": { preterite: "ran over", pastPart: "run over" },
  "to point out": { preterite: "pointed out", pastPart: "pointed out" },

  // Regular verbs with spelling changes (double consonant)
  "to stab": { preterite: "stabbed", pastPart: "stabbed" },
  "to plan": { preterite: "planned", pastPart: "planned" },
  "to stop": { preterite: "stopped", pastPart: "stopped" },
  "to admit": { preterite: "admitted", pastPart: "admitted" },
  "to prefer": { preterite: "preferred", pastPart: "preferred" },
  "to travel": { preterite: "traveled", pastPart: "traveled" },
  "to control": { preterite: "controlled", pastPart: "controlled" },
  "to refer": { preterite: "referred", pastPart: "referred" },
  "to occur": { preterite: "occurred", pastPart: "occurred" },
  "to permit": { preterite: "permitted", pastPart: "permitted" },
  "to regret": { preterite: "regretted", pastPart: "regretted" },
  "to commit": { preterite: "committed", pastPart: "committed" },
  "to submit": { preterite: "submitted", pastPart: "submitted" },
  "to equip": { preterite: "equipped", pastPart: "equipped" },
  "to omit": { preterite: "omitted", pastPart: "omitted" },
  "to worship": { preterite: "worshipped", pastPart: "worshipped" },
  "to format": { preterite: "formatted", pastPart: "formatted" },
  "to target": { preterite: "targeted", pastPart: "targeted" },

  // New verbs added (regular forms)
  "to deserve": { preterite: "deserved", pastPart: "deserved" },
  "to sound": { preterite: "sounded", pastPart: "sounded" },
  "to trip": { preterite: "tripped", pastPart: "tripped" },
  "to stumble": { preterite: "stumbled", pastPart: "stumbled" },
  "to signal": { preterite: "signaled", pastPart: "signaled" },
  "to assume": { preterite: "assumed", pastPart: "assumed" },
  "to pretend": { preterite: "pretended", pastPart: "pretended" },
  "to convince": { preterite: "convinced", pastPart: "convinced" },
  "to catalog": { preterite: "cataloged", pastPart: "cataloged" },
  "to kill": { preterite: "killed", pastPart: "killed" },
  "to train": { preterite: "trained", pastPart: "trained" },
  "to maintain": { preterite: "maintained", pastPart: "maintained" },
  "to order": { preterite: "ordered", pastPart: "ordered" },
  "to torture": { preterite: "tortured", pastPart: "tortured" },
  "to saturate": { preterite: "saturated", pastPart: "saturated" },
  "to mortify": { preterite: "mortified", pastPart: "mortified" },
  "to guide": { preterite: "guided", pastPart: "guided" },
  "to heal": { preterite: "healed", pastPart: "healed" },
  "to cure": { preterite: "cured", pastPart: "cured" },
  "to hang": { preterite: "hung", pastPart: "hung" },

  // Other regular verbs
  "to return": { preterite: "returned", pastPart: "returned" },
  "to detach": { preterite: "detached", pastPart: "detached" },
  "to try": { preterite: "tried", pastPart: "tried" },
  "to test": { preterite: "tested", pastPart: "tested" },
  "to prove": { preterite: "proved", pastPart: "proven" },
  "to place": { preterite: "placed", pastPart: "placed" },
  "to position": { preterite: "positioned", pastPart: "positioned" },
  "to reach": { preterite: "reached", pastPart: "reached" },
  "to achieve": { preterite: "achieved", pastPart: "achieved" },
  "to attain": { preterite: "attained", pastPart: "attained" },
  "to straighten": { preterite: "straightened", pastPart: "straightened" },
  "to straighten up": { preterite: "straightened up", pastPart: "straightened up" },
  "to hinder": { preterite: "hindered", pastPart: "hindered" },
  "to obstruct": { preterite: "obstructed", pastPart: "obstructed" },
  "to get in the way": { preterite: "got in the way", pastPart: "gotten in the way" },
  "to roam": { preterite: "roamed", pastPart: "roamed" },
  "to stroll": { preterite: "strolled", pastPart: "strolled" },
  "to discover": { preterite: "discovered", pastPart: "discovered" },
  "to fail": { preterite: "failed", pastPart: "failed" },
  "to falter": { preterite: "faltered", pastPart: "faltered" },
  "to hesitate": { preterite: "hesitated", pastPart: "hesitated" },
  "to prioritize": { preterite: "prioritized", pastPart: "prioritized" },
  "to hit": { preterite: "hit", pastPart: "hit" },
  "to embark": { preterite: "embarked", pastPart: "embarked" },
  "to board": { preterite: "boarded", pastPart: "boarded" },
  "to influence": { preterite: "influenced", pastPart: "influenced" },
  "to affect": { preterite: "affected", pastPart: "affected" },
  "to demand": { preterite: "demanded", pastPart: "demanded" },
  "to require": { preterite: "required", pastPart: "required" }
};

  // Try to find irregular by normalized meaning (for multi-meaning verbs)
  let irregularKey = normalizedMeaning;
  // Also check for multi-word verbs (e.g., "fall asleep")
  if (!irregulars[irregularKey] && meaning.toLowerCase().startsWith("to ")) {
    let multiWordKey = meaning.toLowerCase();
    if (irregulars[multiWordKey]) irregularKey = multiWordKey;
  }
  // Improved regular verb past tense logic: double consonant if CVC and ends with single consonant (not w, x, y)
  function regularPast(base) {
    if (/([aeiou][^aeiouwxy])$/.test(base)) {
      return base + base.slice(-1) + "ed";
    }
    if (base.endsWith("e")) return base + "d";
    return base + "ed";
  }
  let preterite = regularPast(base);
  let pastPart = preterite;
  if (irregulars[irregularKey]) {
    preterite = irregulars[irregularKey].preterite;
    pastPart = irregulars[irregularKey].pastPart;
  }

  // Present 3rd person singular
  let present = base;
  if (pronoun === "He") {
    if (base.endsWith('y')) present = base.slice(0, -1) + "ies";
    else if (base.endsWith('o') || base.endsWith('ch') || base.endsWith('s') || base.endsWith('sh') || base.endsWith('x') || base.endsWith('z'))
      present = base + "es";
    else present = base + "s";
  }

  // Map Mandarin tenses to English equivalents
  switch (tense) {
    case "Present (Simple)":
      return `${pronoun} ${present}`;
    case "Present (Continuous)":
      return `${pronoun} am ${base}ing`;
    case "Past (Simple)":
      return `${pronoun} ${preterite}`;
    case "Past (Continuous)":
      return `${pronoun} was ${base}ing`;
    case "Future (Simple)":
      return `${pronoun} will ${base}`;
    case "Future (Continuous)":
      return `${pronoun} will be ${base}ing`;
    default:
      return `${pronoun} ${base}`;
  }
}

// --- Tab switching + smart practice lookup ---
const practiceForm = document.getElementById('practiceForm');
const practiceInput = document.getElementById('practiceInput');
const practiceResults = document.getElementById('practiceResults');
const quizForm = document.getElementById('quizForm');
const quizInput = document.getElementById('quizInput');
const quizFeedback = document.getElementById('quizFeedback');
const quizPrompt = document.getElementById('quizPrompt');
let lastPracticeInput = "";
let quizLoaded = false;

function looksEnglishInfinitive(s) {
  return /^to\s/i.test(s);
}

// --- Smart practice lookup: one box accepts English or Mandarin ---
if (practiceForm) {
  practiceForm.onsubmit = function(e) {
    e.preventDefault();
    const raw = practiceInput.value.trim();
    if (!raw) return;
    lastPracticeInput = raw;
    practiceResults.innerHTML = '<div class="lookup-loading">Looking up…</div>';

    // Mandarin lookup wins for bare pinyin or characters; inputs starting
    // with "to " are clearly English infinitives, so try English first there.
    let found;
    if (looksEnglishInfinitive(raw)) {
      found = lookupEnglish(raw) || lookupMandarin(raw);
    } else {
      found = lookupMandarin(raw) || lookupEnglish(raw);
    }

    if (!found) {
      practiceResults.innerHTML = `<div class="lookup-error"><strong>Could not find a matching verb.</strong><br>
        <small>This tool covers Mandarin verbs only — try a Mandarin verb like "吃" or an English phrase like "I eat". For other words, use the Translator tab.</small>
      </div>`;
    }
  };
}

document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab').forEach(b => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(p => {
      p.hidden = p.id !== 'tab-' + tab;
    });
    if (tab === 'quiz' && !quizLoaded) {
      quizLoaded = true;
      startQuiz();
    }
  });
});
