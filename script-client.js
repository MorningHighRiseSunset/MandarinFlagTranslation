// Inline SVG icons
const ICON_SPEAKER = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';

// Client script: auto-detect-as-you-type with optional manual override
// Localized UI strings
const i18n = {
    en: {
        placeholder: "Type a word or phrase...",
        button: "Translate",
        help: "Use short phrases for best results",
        errorServer: "Cannot reach translation server. Make sure it is running.",
        detectedPrefix: "Detected:",
        translatingTo: "Translating to:",
        manualMode: "Manual mode",
        manualSourceLabel: "I speak:",
        manualTargetLabel: "Translate to:",
        autoOption: "Auto-detect"
    },
    es: {
        placeholder: "Escriba una palabra o frase...",
        button: "Traducir",
        help: "Use frases cortas para mejores resultados",
        errorServer: "No se puede acceder al servidor de traducción. Asegúrate de que esté en ejecución.",
        detectedPrefix: "Detectado:",
        translatingTo: "Traduciendo a:",
        manualMode: "Modo manual",
        manualSourceLabel: "Hablo:",
        manualTargetLabel: "Traducir a:",
        autoOption: "Detección automática"
    },
    zh: {
        placeholder: "输入单词或短语...",
        button: "翻译",
        help: "使用简短的短语以获得最佳效果",
        errorServer: "无法连接翻译服务器。请确保它正在运行。",
        detectedPrefix: "检测到:",
        translatingTo: "翻译为:",
        manualMode: "手动模式",
        manualSourceLabel: "我说:",
        manualTargetLabel: "翻译成:",
        autoOption: "自动检测"
    }
};

// Friendly names for language codes
const codeToFriendly = { en: 'English', es: 'Spanish', fr: 'French', hi: 'Hindi', zh: 'Mandarin', vi: 'Vietnamese' };

// Alphabet keywords in different languages
const alphabetKeywords = {
    english: ['alphabet', 'abc', 'letters', 'a b c'],
    mandarin: ['pinyin', 'alphabet', '字母', 'zhuyin', 'initials', 'letters']
};

// Mandarin pinyin initials (the "alphabet" of Mandarin sounds)
const mandarinInitials = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w'];

// Manual options (values map to server mapping expectations)
const manualOptions = [
    { key: '', label_en: i18n.en.autoOption, label_es: i18n.es.autoOption, label_zh: i18n.zh.autoOption },
    { key: 'english', label_en: 'English', label_es: 'Inglés', label_zh: '英语' },
    { key: 'mandarin', label_en: 'Mandarin (中文)', label_es: 'Mandarín', label_zh: '中文' },
    { key: 'spanish', label_en: 'Spanish (Español)', label_es: 'Español', label_zh: '西班牙语' },
    { key: 'french', label_en: 'French (Français)', label_es: 'Francés', label_zh: '法语' },
    { key: 'hindi', label_en: 'Hindi (हिंदी)', label_es: 'Hindi', label_zh: '印地语' },
    { key: 'vietnamese', label_en: 'Vietnamese (Tiếng Việt)', label_es: 'Vietnamita', label_zh: '越南语' }
];

let detectTimer = null;
const DEBOUNCE_MS = 1500; // Increased from 600ms to avoid interrupting the user mid-word

// Map language codes to speech synthesis language tags
const codeToSpeechLang = {
    en: 'en-US',
    es: 'es-ES',
    fr: 'fr-FR',
    hi: 'hi-IN',
    zh: 'zh-CN',
    vi: 'vi-VN'
};

// Track the last translation and language for manual playback (for iPhone TTS workaround)
let lastTranslation = { text: '', langCode: '' };

function speakText(text, langCode) {
    // Store for manual playback fallback
    lastTranslation = { text, langCode };

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = codeToSpeechLang[langCode] || 'zh-CN';
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;
}

// Try to unlock the audio stack on browsers (especially iOS) by resuming
// an AudioContext and playing a very short silent buffer in the same
// user gesture that triggered the translation.
let __unlockAudioContext = null;
async function unlockAudioOnGesture() {
    try {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        if (!__unlockAudioContext) __unlockAudioContext = new C();
        if (__unlockAudioContext.state === 'suspended' && typeof __unlockAudioContext.resume === 'function') {
            await __unlockAudioContext.resume();
        }
        // Play a real short tone to ensure audio device is fully unlocked on iOS
        const buffer = __unlockAudioContext.createBuffer(1, __unlockAudioContext.sampleRate * 0.05, __unlockAudioContext.sampleRate);
        const data = buffer.getChannelData(0);
        const freq = 440;
        for (let i = 0; i < buffer.length; i++) {
            data[i] = Math.sin((i / buffer.length) * freq * 2 * Math.PI) * 0.001;
        }
        const src = __unlockAudioContext.createBufferSource();
        src.buffer = buffer;
        src.connect(__unlockAudioContext.destination);
        src.start(0);
    } catch (err) {
        // audio unlock failed
    }
}

function setBusy(busy) {
  const input = document.getElementById('input');
  if (input) input.disabled = !!busy;
}

function clearOutputAnimated(el) {
    const letters = Array.from(el.querySelectorAll('.letter'));
    if (letters.length === 0) {
        el.textContent = '';
        return;
    }
    let index = 0;
    const interval = setInterval(() => {
        if (index < letters.length) {
            letters[index].classList.add('pop-out');
            index++;
        } else {
            clearInterval(interval);
            el.textContent = '';
        }
    }, 35);
}

function typeOutputAnimated(el, text) {
    el.innerHTML = '';
    const chars = text.split('');
    chars.forEach((char, index) => {
        const span = document.createElement('span');
        span.className = 'letter';
        span.textContent = char;
        el.appendChild(span);
        setTimeout(() => {
            span.classList.add('pop-in');
        }, index * 28);
    });
}

function localizeUI() {
    // Use page language to choose locale (default to en)
    const pageLang = (document.documentElement.lang || 'en').slice(0,2).toLowerCase();
    return i18n[pageLang] ? i18n[pageLang] : i18n.en;
}

function optionLabel(opt, locale) {
    if (locale === i18n.es) return opt.label_es || opt.label_en;
    if (locale === i18n.zh) return opt.label_zh || opt.label_en;
    return opt.label_en || opt.label_es;
}

function populateManualSelects() {
    const locale = localizeUI();
    const src = document.getElementById('manualSource');
    const tgt = document.getElementById('manualTarget');
    if (!src || !tgt) return;
    src.innerHTML = '';
    tgt.innerHTML = '';
    manualOptions.forEach(opt => {
        const o1 = document.createElement('option');
        o1.value = opt.key;
        o1.textContent = optionLabel(opt, locale);
        src.appendChild(o1);

        const o2 = document.createElement('option');
        o2.value = opt.key === '' ? 'mandarin' : opt.key; // default target options should include mandarin first
        o2.textContent = optionLabel(opt, locale);
        tgt.appendChild(o2);
    });
}

async function startTranslate() {
    const input = document.getElementById('input');
    const output = document.getElementById('output');
    const detectLabel = document.getElementById('detectedInfo');
    if (!input || !output) return;
    const text = input.value.trim();
    if (!text) return;

    // Check if this is an alphabet request
    if (isAlphabetRequest(text)) {
        displayAlphabet();
        if (detectLabel) {
            detectLabel.textContent = 'Pinyin Initials / 拼音声母';
        }
        return;
    }

    setBusy(true);
    try {
        // Build payload depending on manual mode
        const manualToggle = document.getElementById('manualToggle');
        const manualSource = document.getElementById('manualSource');
        const manualTarget = document.getElementById('manualTarget');

        const payload = { text };
        if (manualToggle && manualToggle.checked) {
            if (manualSource && manualSource.value) payload.source = manualSource.value;
            if (manualTarget && manualTarget.value) payload.target = manualTarget.value;
        }

        const response = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            let serverMsg = 'HTTP ' + response.status;
            try {
                const errJson = await response.json();
                if (errJson && errJson.error) serverMsg = errJson.error;
            } catch (_) { /* non-JSON error body */ }
            const err = new Error(serverMsg);
            err.serverError = serverMsg;
            throw err;
        }
        const data = await response.json();

        if (data.error) {
            output.textContent = 'Error: ' + data.error;
        } else {
            const result = data.result || '';
            typeOutputAnimated(output, result);

            // Show play button for manual TTS
            const playBtn = document.getElementById('playBtn');
            if (playBtn) playBtn.style.display = 'inline-block';

            // Determine source/target codes for deciding whether to speak
            const manualToggleEl = document.getElementById('manualToggle');
            const manualSourceEl = document.getElementById('manualSource');
            const manualTargetEl = document.getElementById('manualTarget');

            // Map manual-select keys to short codes
            const manualKeyToCode = {
                english: 'en',
                mandarin: 'zh',
                spanish: 'es',
                french: 'fr',
                hindi: 'hi',
                vietnamese: 'vi'
            };

            const detectedSource = data.detectedSource || null;
            const usedTarget = data.targetUsed || null;

            const effectiveSource = detectedSource || (manualToggleEl && manualToggleEl.checked && manualSourceEl && manualSourceEl.value ? manualKeyToCode[manualSourceEl.value] : null);
            const effectiveTarget = usedTarget || (manualToggleEl && manualToggleEl.checked && manualTargetEl && manualTargetEl.value ? manualKeyToCode[manualTargetEl.value] : null);

            // TTS disabled - only play when user clicks Play button
            // Store translation for manual playback
            if ((effectiveSource === 'en' && effectiveTarget === 'zh') || (effectiveSource === 'zh' && effectiveTarget === 'en')) {
                lastTranslation = { text: result, langCode: effectiveTarget || 'zh' };
            }

            // Update detection/target display
            if (detectLabel) {
                if (manualToggleEl && manualToggleEl.checked) {
                    const s = manualSourceEl && manualSourceEl.value ? manualSourceEl.value : localeString('autoOption');
                    const t = manualTargetEl && manualTargetEl.value ? manualTargetEl.value : '—';
                    detectLabel.textContent = `Manual: ${friendlyNameFromManualKey(s)} → ${friendlyNameFromManualKey(t)}`;
                } else {
                    const det = data.detectedSource || null;
                    const targ = data.targetUsed || null;
                    const detectedName = det ? (codeToFriendly[det] || det) : '—';
                    const targetName = targ ? (codeToFriendly[targ] || targ) : '—';
                    const locale = localizeUI();
                    detectLabel.textContent = `${locale.detectedPrefix} ${detectedName} → ${locale.translatingTo} ${targetName}`;
                }
            }
        }
    } catch (error) {
        const locale = localizeUI();
        if (error && error.serverError) {
            output.textContent = 'Error: ' + error.serverError;
        } else {
            output.textContent = locale.errorServer;
        }
    } finally {
        setBusy(false);
    }
}

// Debounced detection-only call: updates detected language / target display but
// does not render or speak the translation.
async function startDetect() {
    const input = document.getElementById('input');
    const detectLabel = document.getElementById('detectedInfo');
    if (!input || !detectLabel) return;
    const text = input.value.trim();
    if (!text) {
        detectLabel.textContent = 'Detected: — → Translating to: —';
        return;
    }

    try {
        const payload = { text };
        const response = await fetch('/api/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) return; // leave detection UI unchanged on error
        const data = await response.json();
        const det = data.detectedSource || null;
        const targ = data.targetUsed || null;
        const detectedName = det ? (codeToFriendly[det] || det) : '—';
        const targetName = targ ? (codeToFriendly[targ] || targ) : '—';
        const locale = localizeUI();
        detectLabel.textContent = `${locale.detectedPrefix} ${detectedName} → ${locale.translatingTo} ${targetName}`;
    } catch (e) {
        // ignore silently; detection is best-effort
    }
}

function friendlyNameFromManualKey(key) {
    if (!key) return localizeUI().autoOption || 'Auto';
    const m = manualOptions.find(o => o.key === key);
    if (!m) return key;
    return optionLabel(m, localizeUI());
}

function localeString(k) {
    const l = localizeUI();
    return l[k] || k;
}

// Check if text contains alphabet keywords in any language
function isAlphabetRequest(text) {
    const lowerText = text.toLowerCase().trim();
    for (const lang in alphabetKeywords) {
        for (const keyword of alphabetKeywords[lang]) {
            if (lowerText.includes(keyword.toLowerCase())) {
                return true;
            }
        }
    }
    return false;
}

// Display pinyin initials with speaker buttons
function displayAlphabet() {
    const output = document.getElementById('output');
    if (!output) return;

    output.innerHTML = '';

    const alphabetContainer = document.createElement('div');
    alphabetContainer.className = 'alphabet-container';

    const headerRow = document.createElement('div');
    headerRow.className = 'alphabet-header';
    headerRow.innerHTML = `
        <div class="alphabet-col">Pinyin Initial</div>
        <div class="alphabet-col">拼音声母</div>
        <div class="alphabet-col">Sound</div>
    `;
    alphabetContainer.appendChild(headerRow);

    mandarinInitials.forEach(initial => {
        const row = document.createElement('div');
        row.className = 'alphabet-row';

        row.innerHTML = `
            <div class="alphabet-col">${initial}</div>
            <div class="alphabet-col">${initial}</div>
            <div class="alphabet-col">
                <button class="alphabet-speak-btn" data-letter="${initial}" data-lang="zh" aria-label="Hear ${initial}">${ICON_SPEAKER}</button>
            </div>
        `;
        alphabetContainer.appendChild(row);
    });

    output.appendChild(alphabetContainer);

    // Add event listeners for speaker buttons
    const speakButtons = output.querySelectorAll('.alphabet-speak-btn');
    speakButtons.forEach(btn => {
        btn.addEventListener('click', async function(e) {
            e.preventDefault();
            await unlockAudioOnGesture();
            const letter = this.getAttribute('data-letter');
            const lang = this.getAttribute('data-lang');
            speakText(letter, lang);
        });
    });

    // Hide the play button since alphabet has its own speakers
    const playBtn = document.getElementById('playBtn');
    if (playBtn) playBtn.style.display = 'none';
}

// Initialize UI
document.addEventListener('DOMContentLoaded', function() {
  const form = document.getElementById('translateForm');
  const input = document.getElementById('input');
  const output = document.getElementById('output');
  const detectedInfo = document.getElementById('detectedInfo');
  const manualToggle = document.getElementById('manualToggle');
  const manualControls = document.getElementById('manualControls');
  const manualSource = document.getElementById('manualSource');
  const manualTarget = document.getElementById('manualTarget');

  // Localize placeholder/button/help
  const locale = localizeUI();
  if (input) input.placeholder = locale.placeholder;

  const help = document.querySelector('.help');
  if (help) help.textContent = locale.help;
  const manualToggleLabel = document.getElementById('manualToggleLabel');
  if (manualToggleLabel) manualToggleLabel.textContent = locale.manualMode;
  const srcLabel = document.querySelector('label[for="manualSource"]');
  const tgtLabel = document.querySelector('label[for="manualTarget"]');
  if (srcLabel) srcLabel.textContent = locale.manualSourceLabel;
  if (tgtLabel) tgtLabel.textContent = locale.manualTargetLabel;
  populateManualSelects();

    // Hide manual controls initially
    if (manualControls) manualControls.style.display = 'none';

    // Submit handler
    if (form) {
        form.addEventListener('submit', async function(e) {
            e.preventDefault();
            await unlockAudioOnGesture();
            await startTranslate();
        });
    }

    // Debounced input -> only run detection (do NOT perform full translation).
    // Full translation + TTS require pressing Submit (Enter/Go or Translate button).
    if (input) {
        input.addEventListener('input', function() {
            if (output && output.textContent.trim()) clearOutputAnimated(output);
            if (detectTimer) clearTimeout(detectTimer);
            detectTimer = setTimeout(() => startDetect(), DEBOUNCE_MS);
        });
    }

    // Manual toggle
    if (manualToggle) {
        manualToggle.addEventListener('change', function() {
            const manualOn = manualToggle.checked;
            if (manualControls) manualControls.style.display = manualOn ? 'flex' : 'none';
            // re-run translate to respect manual mode change
            startTranslate();
        });
    }

    // Play button: manual TTS trigger
    const playBtn = document.getElementById('playBtn');
    if (playBtn) {
        playBtn.addEventListener('click', async function(e) {
            e.preventDefault();
            await unlockAudioOnGesture();
            if (lastTranslation.text && lastTranslation.langCode) {
                speakText(lastTranslation.text, lastTranslation.langCode);
            }
        });
    }

});
