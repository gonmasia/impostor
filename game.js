// Límites y claves de almacenamiento
const MIN_PLAYERS = 4;
const MAX_PLAYERS = 20;
const MIN_CUSTOM_WORDS = 10;
const STORAGE_KEYS = {
    history: 'impostorGameHistory',
    stats: 'impostorPlayerStats',
    session: 'impostorSession',
    names: 'impostorLastPlayers'
};

// Campos de `game` que se guardan para retomar la partida tras una recarga
const SESSION_FIELDS = [
    'players', 'impostorCount', 'category', 'secretWord', 'currentRound',
    'currentPlayerIndex', 'starterIndex', 'roundClosed', 'usedWords', 'customWordsList',
    'recentImpostors', 'previousImpostors', 'sessionRounds', 'sessionScores'
];

/** Escapa texto ingresado por el usuario antes de insertarlo como HTML. */
function escapeHtml(text) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(text).replace(/[&<>"']/g, char => entities[char]);
}

/** Lee JSON de localStorage; devuelve `fallback` si falta, está corrupto o es de otro tipo. */
function readStorage(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        const valid = value && typeof value === 'object' && Array.isArray(value) === Array.isArray(fallback);
        return valid ? value : fallback;
    } catch (error) {
        console.warn(`No se pudo leer ${key}`, error);
        return fallback;
    }
}

/** Guarda JSON en localStorage; si no hay espacio o está bloqueado, el juego sigue igual. */
function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn(`No se pudo guardar ${key}`, error);
    }
}

/** Diccionario sin prototipo, para que un nombre como "constructor" sea una clave más. */
function toDictionary(source = {}) {
    return Object.assign(Object.create(null), source);
}

/** Separa palabras por comas o renglones y descarta vacías y repetidas. */
function parseCustomWords(text) {
    const words = new Map();
    text.split(/[,;\n]+/).map(w => w.trim()).filter(Boolean).forEach(word => {
        const key = word.toLowerCase();
        if (!words.has(key)) words.set(key, word);
    });
    return [...words.values()];
}

/** Devuelve el mensaje de error de la configuración, o null si es válida. */
function validateCounts(playerCount, impostorCount) {
    if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
        return `La cantidad de jugadores va de ${MIN_PLAYERS} a ${MAX_PLAYERS}`;
    }
    if (!Number.isInteger(impostorCount) || impostorCount < 1) {
        return 'Tiene que haber al menos 1 impostor';
    }
    const maxImpostors = Math.floor(playerCount / 2);
    if (impostorCount > maxImpostors) {
        return `Máximo ${maxImpostors} impostores para ${playerCount} jugadores`;
    }
    return null;
}

// Estado del juego
const game = {
    players: [],
    impostorIndexes: [],
    impostorCount: 1,
    recentImpostors: [],
    previousImpostors: [],
    secretWord: '',
    category: '',
    currentRound: 0,
    currentPlayerIndex: 0,
    roundClosed: false,
    usedWords: [],
    customWordsList: [],
    editablePlayers: [],
    darkMode: false,
    soundEnabled: true,
    _audioContext: null,
    _wordSoundPlayed: false,

    // Session management
    sessionActive: false,
    sessionRounds: [],
    sessionScores: toDictionary(),
    starterIndex: 0,
    draftNames: [],
    statsReturnScreen: 'screen-final',
    _wakeLock: null,
    _overlayTimer: null,

    // Shared AudioContext (fix memory leak - one instance reused)
    getAudioContext() {
        if (!this._audioContext) {
            this._audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this._audioContext.state === 'suspended') {
            this._audioContext.resume();
        }
        return this._audioContext;
    },

    // Sound effects using Web Audio API
    playSound(type) {
        if (!this.soundEnabled) return;

        try {
            const audioContext = this.getAudioContext();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            switch(type) {
                case 'click':
                    oscillator.frequency.value = 800;
                    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.1);
                    break;
                case 'reveal':
                    oscillator.frequency.value = 600;
                    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.3);
                    break;
                case 'success':
                    oscillator.frequency.value = 523.25;
                    gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
                    oscillator.start(audioContext.currentTime);
                    oscillator.frequency.exponentialRampToValueAtTime(783.99, audioContext.currentTime + 0.2);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);
                    oscillator.stop(audioContext.currentTime + 0.4);
                    break;
                case 'celebration':
                    oscillator.frequency.value = 523.25;
                    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
                    oscillator.start(audioContext.currentTime);
                    oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.15);
                    oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.3);
                    oscillator.frequency.setValueAtTime(1046.5, audioContext.currentTime + 0.45);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.7);
                    oscillator.stop(audioContext.currentTime + 0.7);
                    break;
            }
        } catch (e) {
            // Audio not supported, fail silently
        }
    },

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        localStorage.setItem('impostorSound', this.soundEnabled ? 'on' : 'off');
        const soundIcon = document.getElementById('soundIcon');
        if (soundIcon) {
            soundIcon.textContent = this.soundEnabled ? '🔊' : '🔇';
        }
    },

    loadSoundPreference() {
        const savedSound = localStorage.getItem('impostorSound');
        if (savedSound === 'off') {
            this.soundEnabled = false;
            const soundIcon = document.getElementById('soundIcon');
            if (soundIcon) {
                soundIcon.textContent = '🔇';
            }
        }
    },

    // --- Toast / Modal / Celebration system ---

    showToast(message, type = 'info', duration = 3000) {
        const existing = document.querySelector('.game-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `game-toast toast-${type}`;
        toast.setAttribute('role', 'alert');
        toast.textContent = message;
        document.body.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add('visible'));

        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },

    showModal(title, body, actions) {
        const overlay = document.getElementById('gameOverlay');
        clearTimeout(this._overlayTimer);
        overlay.innerHTML = `
            <div class="modal-box" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
                <h3>${title}</h3>
                <div class="modal-body">${body}</div>
                <div class="modal-actions" id="modalActions"></div>
            </div>
        `;
        overlay.style.display = 'flex';
        requestAnimationFrame(() => overlay.classList.add('visible'));

        const actionsDiv = document.getElementById('modalActions');
        actions.forEach(action => {
            const btn = document.createElement('button');
            btn.className = action.class || 'btn-modal';
            btn.textContent = action.label;
            btn.addEventListener('click', () => {
                this.closeOverlay();
                if (action.onClick) action.onClick();
            });
            actionsDiv.appendChild(btn);
        });
        overlay.querySelector('.modal-box').focus();
    },

    showCelebration(round) {
        this.playSound('celebration');
        const overlay = document.getElementById('gameOverlay');
        clearTimeout(this._overlayTimer);
        const isImpostor = round.winner === 'impostor';
        const icon = isImpostor ? '🎭' : '👥';
        const text = isImpostor ? '¡Ganó el Impostor!' : '¡Ganó el Grupo!';
        const cls = isImpostor ? 'celebration-impostor' : 'celebration-group';

        overlay.innerHTML = `
            <div class="celebration-box ${cls}" role="dialog" aria-modal="true" aria-label="${text}">
                <div class="celebration-icon">${icon}</div>
                <h2 class="celebration-title">${text}</h2>
                ${this.roundRevealHTML(round)}
                <button class="btn-celebration" id="closeCelebration">CONTINUAR</button>
            </div>
        `;
        overlay.style.display = 'flex';
        requestAnimationFrame(() => overlay.classList.add('visible'));

        const closeBtn = document.getElementById('closeCelebration');
        closeBtn.addEventListener('click', () => this.closeOverlay());
        closeBtn.focus();
    },

    /** HTML con la palabra y los impostores de una ronda ya cerrada. */
    roundRevealHTML(round) {
        const label = round.impostors.length > 1 ? 'Impostores' : 'Impostor';
        return `
            <div class="round-reveal">
                <p>La palabra era <strong>${escapeHtml(round.word)}</strong></p>
                <p>${label}: <strong>${round.impostors.map(escapeHtml).join(', ')}</strong></p>
            </div>
        `;
    },

    closeOverlay() {
        const overlay = document.getElementById('gameOverlay');
        overlay.classList.remove('visible');
        clearTimeout(this._overlayTimer);
        this._overlayTimer = setTimeout(() => {
            overlay.style.display = 'none';
            overlay.innerHTML = '';
        }, 300);
    },

    // --- Theme ---

    toggleTheme() {
        this.darkMode = !this.darkMode;
        document.body.classList.toggle('light-mode');
        const themeIcon = document.getElementById('themeIcon');
        themeIcon.textContent = this.darkMode ? '☀️' : '🌙';
        localStorage.setItem('impostorTheme', this.darkMode ? 'light' : 'dark');
    },

    loadTheme() {
        const savedTheme = localStorage.getItem('impostorTheme');
        if (savedTheme === 'light') {
            this.darkMode = true;
            document.body.classList.add('light-mode');
            document.getElementById('themeIcon').textContent = '☀️';
        }
    },

    // --- History & Stats ---

    saveGameToHistory(winner, impostorGuessedWord = false) {
        const gameData = {
            id: Date.now(),
            date: new Date().toISOString(),
            players: this.players.map(p => ({
                name: p.name,
                isImpostor: p.isImpostor
            })),
            word: this.secretWord,
            category: this.category,
            winner: winner,
            impostorGuessedWord: impostorGuessedWord,
            impostorCount: this.impostorCount
        };

        const history = this.loadGameHistory();
        history.unshift(gameData);
        if (history.length > 50) history.splice(50);
        writeStorage(STORAGE_KEYS.history, history);
        this.updatePlayerStats(gameData);
    },

    updatePlayerStats(gameData) {
        const stats = this.loadPlayerStats();

        gameData.players.forEach(player => {
            if (!stats[player.name]) {
                stats[player.name] = {
                    gamesPlayed: 0,
                    gamesAsImpostor: 0,
                    wins: 0,
                    losses: 0
                };
            }

            stats[player.name].gamesPlayed++;

            if (player.isImpostor) {
                stats[player.name].gamesAsImpostor++;
                if (gameData.winner === 'impostor') {
                    stats[player.name].wins++;
                } else {
                    stats[player.name].losses++;
                }
            } else {
                if (gameData.winner === 'group') {
                    stats[player.name].wins++;
                } else {
                    stats[player.name].losses++;
                }
            }
        });

        writeStorage(STORAGE_KEYS.stats, stats);
    },

    loadGameHistory() {
        return readStorage(STORAGE_KEYS.history, []);
    },

    loadPlayerStats() {
        return toDictionary(readStorage(STORAGE_KEYS.stats, {}));
    },

    clearStats() {
        this.showModal('Borrar estadísticas', '<p>Se borran el historial y las estadísticas de todos los jugadores en este dispositivo. No se puede deshacer.</p>', [
            {
                label: 'BORRAR',
                class: 'btn-modal btn-modal-danger',
                onClick: () => {
                    localStorage.removeItem(STORAGE_KEYS.history);
                    localStorage.removeItem(STORAGE_KEYS.stats);
                    this.renderStats();
                    this.showToast('Estadísticas borradas', 'success');
                }
            },
            { label: 'CANCELAR', class: 'btn-modal btn-modal-cancel' }
        ]);
    },

    // --- Sesión guardada ---

    saveSession() {
        const session = {};
        SESSION_FIELDS.forEach(field => { session[field] = this[field]; });
        writeStorage(STORAGE_KEYS.session, session);
    },

    clearSession() {
        localStorage.removeItem(STORAGE_KEYS.session);
    },

    /** Si quedó una partida a medias (recarga, app cerrada), ofrece retomarla. */
    offerSavedSession() {
        const saved = readStorage(STORAGE_KEYS.session, {});
        const complete = SESSION_FIELDS.every(field => saved[field] !== undefined && saved[field] !== null);
        if (!complete || !Array.isArray(saved.players) || saved.players.length < MIN_PLAYERS) return;

        const names = saved.players.map(p => escapeHtml(p.name)).join(', ');
        this.showModal('Partida en curso', `<p>Ronda ${Number(saved.currentRound)} con ${names}.</p>`, [
            { label: 'CONTINUAR PARTIDA', onClick: () => this.resumeSession(saved) },
            { label: 'DESCARTAR', class: 'btn-modal btn-modal-cancel', onClick: () => this.clearSession() }
        ]);
    },

    resumeSession(saved) {
        SESSION_FIELDS.forEach(field => { this[field] = saved[field]; });
        this.sessionScores = toDictionary(saved.sessionScores);
        this.sessionActive = true;
        this.keepScreenAwake();

        if (this.currentPlayerIndex >= this.players.length) {
            this.showFinalScreen();
        } else {
            this.updateRevealScreen();
            this.showScreen('screen-reveal');
        }
    },

    /** Evita que la pantalla se apague mientras el celular pasa de mano en mano. */
    async keepScreenAwake() {
        if (!('wakeLock' in navigator) || !this.sessionActive) return;
        if (this._wakeLock && !this._wakeLock.released) return;
        try {
            this._wakeLock = await navigator.wakeLock.request('screen');
        } catch (error) {
            console.warn('No se pudo mantener la pantalla encendida', error);
        }
    },

    releaseScreen() {
        if (this._wakeLock) this._wakeLock.release();
        this._wakeLock = null;
    },

    // --- Instructions ---

    toggleInstructions() {
        const content = document.getElementById('instructionsContent');
        const arrow = document.getElementById('instructionsArrow');
        content.classList.toggle('collapsed');
        arrow.classList.toggle('open');
        this.playSound('click');
    },

    // --- Impostor suggestion ---

    suggestedImpostorCount(playerCount) {
        if (playerCount <= 5) return 1;
        if (playerCount <= 8) return 2;
        if (playerCount <= 12) return 3;
        return Math.floor(playerCount * 0.25);
    },

    /** Actualiza el botón "Sugerido" y el máximo de impostores de un formulario. */
    renderImpostorSuggestion(playerCount, badgeId, inputId) {
        const badge = document.getElementById(badgeId);
        const valid = playerCount >= MIN_PLAYERS && playerCount <= MAX_PLAYERS;
        badge.style.display = valid ? '' : 'none';
        if (!valid) return;

        const suggested = this.suggestedImpostorCount(playerCount);
        const input = document.getElementById(inputId);
        input.max = Math.floor(playerCount / 2);
        badge.textContent = `Usar sugerido: ${suggested}`;
        badge.onclick = () => {
            input.value = suggested;
            this.playSound('click');
        };
    },

    updateImpostorSuggestion() {
        const playerCount = Number(document.getElementById('playerCount').value);
        this.renderImpostorSuggestion(playerCount, 'impostorSuggestion', 'impostorCount');
    },

    /** Suma o resta uno a un campo numérico, respetando su mínimo y máximo. */
    stepInput(inputId, delta) {
        const input = document.getElementById(inputId);
        const clamp = (el, value) => Math.min(Number(el.max), Math.max(Number(el.min), value));
        input.value = clamp(input, (Number(input.value) || 0) + delta);

        if (inputId === 'playerCount') {
            this.updateImpostorSuggestion();
            const impostors = document.getElementById('impostorCount');
            impostors.value = clamp(impostors, Number(impostors.value));
        }
        this.playSound('click');
    },

    // --- Category change ---

    handleCategoryChange() {
        const category = document.getElementById('category').value;
        const customSection = document.getElementById('customWordsSection');
        customSection.style.display = category === 'personalizada' ? 'block' : 'none';
    },

    /** Carga las palabras personalizadas de un campo; avisa y devuelve false si no alcanzan. */
    readCustomWords(inputId) {
        const words = parseCustomWords(document.getElementById(inputId).value);
        if (words.length < MIN_CUSTOM_WORDS) {
            this.showToast(`Hay ${words.length} palabras distintas. Necesitás al menos ${MIN_CUSTOM_WORDS}.`, 'error');
            return false;
        }
        this.customWordsList = words;
        return true;
    },

    // --- Name entry ---

    goToNameEntry() {
        this.playSound('click');
        const playerCount = Number(document.getElementById('playerCount').value);
        const impostorCount = Number(document.getElementById('impostorCount').value);

        const error = validateCounts(playerCount, impostorCount);
        if (error) {
            this.showToast(error, 'error');
            return;
        }

        this.playerCount = playerCount;
        this.impostorCount = impostorCount;
        this.category = document.getElementById('category').value;

        if (this.category === 'personalizada' && !this.readCustomWords('customWords')) return;

        const nameInputsDiv = document.getElementById('nameInputs');
        nameInputsDiv.innerHTML = '';

        for (let i = 1; i <= playerCount; i++) {
            const inputGroup = document.createElement('div');
            inputGroup.className = 'name-input-group';
            inputGroup.innerHTML = `
                <label for="playerName${i}">Jugador ${i}</label>
                <input type="text" id="playerName${i}" placeholder="Jugador ${i}" maxlength="20"
                    autocomplete="off" autocapitalize="words" enterkeyhint="${i < playerCount ? 'next' : 'done'}">
            `;
            nameInputsDiv.appendChild(inputGroup);

            const input = inputGroup.querySelector('input');
            input.value = this.draftNames[i - 1] || '';
            input.addEventListener('keydown', e => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                const next = document.getElementById(`playerName${i + 1}`);
                if (next) next.focus();
                else input.blur();
            });
        }

        this.showScreen('screen-names');

    },

    /** Recuerda los nombres escritos; los genéricos ("Jugador 3") quedan vacíos. */
    rememberNames(names) {
        this.draftNames = names.map(name => /^Jugador \d+$/.test(name) ? '' : name);
        writeStorage(STORAGE_KEYS.names, this.draftNames);
    },

    readNameInputs() {
        return [...document.querySelectorAll('#nameInputs input')].map(input => input.value.trim());
    },

    /** Precarga la configuración inicial con el grupo de la última vez. */
    loadLastPlayers() {
        this.draftNames = readStorage(STORAGE_KEYS.names, []).map(String);
        if (this.draftNames.length >= MIN_PLAYERS && this.draftNames.length <= MAX_PLAYERS) {
            document.getElementById('playerCount').value = this.draftNames.length;
        }
    },

    backToStart() {
        this.rememberNames(this.readNameInputs());
        this.showScreen('screen-start');
    },

    // --- Start game ---

    startGame() {
        const typed = this.readNameInputs();
        const names = typed.map((name, i) => name || `Jugador ${i + 1}`);
        const lower = names.map(name => name.toLowerCase());
        const repeated = lower.findIndex((name, i) => lower.indexOf(name) !== i);
        if (repeated !== -1) {
            this.showToast(`"${names[repeated]}" está repetido: usá nombres distintos`, 'error');
            document.getElementById(`playerName${repeated + 1}`).focus();
            return;
        }

        this.playSound('success');
        this.rememberNames(typed);

        if (!this.sessionActive) {
            this.sessionActive = true;
            this.sessionRounds = [];
            this.sessionScores = toDictionary();
            this.recentImpostors = [];
            this.previousImpostors = [];
            this.currentRound = 1;
        }

        this.dealRound(names);
    },

    /** Reparte roles y palabra entre los jugadores dados y arranca la revelación. */
    dealRound(names) {
        this.players = names.map((name, index) => ({ id: index + 1, name, isImpostor: false }));
        this.roundClosed = false;
        this.selectImpostors();
        this.selectSecretWord();
        this.starterIndex = this.pickStarter();
        this.currentPlayerIndex = 0;
        this.saveSession();
        this.keepScreenAwake();

        document.getElementById('winnerSection').classList.remove('winner-visible');
        this.showScreen('screen-reveal');
        this.updateRevealScreen();
    },

    // --- Algorithms ---

    selectImpostors() {
        this.players.forEach(p => p.isImpostor = false);
        this.impostorIndexes = [];

        // Peso reducido si fue impostor en la ronda anterior (0.15) o hace dos rondas (0.5),
        // por nombre para que siga funcionando si se editan los jugadores entre rondas
        const weights = this.players.map(p => {
            if (this.recentImpostors.includes(p.name)) return 0.15;
            if (this.previousImpostors.includes(p.name)) return 0.5;
            return 1.0;
        });

        for (let i = 0; i < this.impostorCount; i++) {
            let random = Math.random() * weights.reduce((s, w) => s + w, 0);
            for (let j = 0; j < weights.length; j++) {
                if (weights[j] === 0) continue;
                random -= weights[j];
                if (random <= 0) {
                    this.impostorIndexes.push(j);
                    this.players[j].isImpostor = true;
                    weights[j] = 0;
                    break;
                }
            }
        }
        this.previousImpostors = [...this.recentImpostors];
        this.recentImpostors = this.players.filter(p => p.isImpostor).map(p => p.name);
    },

    selectSecretWord() {
        let words;

        if (this.category === 'personalizada') {
            words = this.customWordsList;
        } else if (this.category === 'aleatorio') {
            const categories = Object.keys(wordDatabase);
            const randomCategory = categories[Math.floor(Math.random() * categories.length)];
            words = wordDatabase[randomCategory];
        } else {
            words = wordDatabase[this.category];
        }

        let available = words.filter(w => !this.usedWords.includes(w));
        if (available.length === 0) {
            this.usedWords = [];
            available = [...words];
        }

        const word = available[Math.floor(Math.random() * available.length)];
        this.usedWords.push(word);
        this.secretWord = word;
    },

    // --- Reveal flow ---

    updateRevealScreen() {
        const player = this.players[this.currentPlayerIndex];
        const total = this.players.length;
        const current = this.currentPlayerIndex + 1;

        document.getElementById('currentPlayerName').textContent = player.name;
        document.getElementById('revealProgress').textContent = `Jugador ${current} de ${total}`;

        // Progress bar
        const progressBar = document.getElementById('revealProgressBar');
        if (progressBar) {
            progressBar.style.width = `${(current / total) * 100}%`;
        }

        // Round context
        const roundCtx = document.getElementById('revealRoundContext');
        if (roundCtx && this.sessionActive) {
            roundCtx.textContent = `Ronda ${this.currentRound}`;
            roundCtx.style.display = 'inline-block';
        }
    },

    revealWord() {
        const player = this.players[this.currentPlayerIndex];
        const wordDisplay = document.getElementById('wordDisplay');
        const btn = document.getElementById('nextPlayerBtn');
        const isLast = this.currentPlayerIndex === this.players.length - 1;

        // Las dos tarjetas comparten estructura, color, tamaño y sonido:
        // cualquier diferencia visible o audible delataría el rol a los que están cerca
        const title = player.isImpostor ? 'TU ROL' : 'TU PALABRA';
        const main = player.isImpostor ? 'IMPOSTOR' : escapeHtml(this.secretWord);
        const hint = player.isImpostor
            ? 'Escuchá las pistas, disimulá e intentá adivinar la palabra.'
            : 'Da una pista que ayude al grupo sin regalarle la palabra al impostor.';
        const cardHTML = `
            <div class="word-card crewmate">
                <p class="word-card-title">${title}</p>
                <div class="secret-word">${main}</div>
                <p class="word-card-hint">${hint}</p>
            </div>
        `;

        wordDisplay.innerHTML = `
            <p class="hold-hint"><strong>${escapeHtml(player.name)}</strong>, tu rol se muestra solo mientras presionás</p>
            <div class="hold-area" id="holdArea" role="button" tabindex="0" aria-label="Mantené presionado para ver tu rol">
                <div class="hold-placeholder" id="holdPlaceholder">
                    <span class="hold-lock">🔒</span>
                    <span class="hold-text">MANTENÉ PRESIONADO<br>PARA VER TU ROL</span>
                </div>
                <div class="hold-card" id="holdCard" style="display: none;">${cardHTML}</div>
            </div>
            <p class="warning hold-warning">Al soltar se oculta: así podés pasar el celular tranquilo</p>
        `;

        if (btn) {
            btn.textContent = isLast ? '🎭 ¡A JUGAR!' : 'SIGUIENTE JUGADOR';
            btn.disabled = true;
        }

        this._wordSoundPlayed = false;
        this.setupHoldToReveal();
        this.showScreen('screen-word');
    },

    setupHoldToReveal() {
        const holdArea = document.getElementById('holdArea');
        const placeholder = document.getElementById('holdPlaceholder');
        const card = document.getElementById('holdCard');
        const btn = document.getElementById('nextPlayerBtn');

        const show = (e) => {
            e.preventDefault();
            placeholder.style.display = 'none';
            card.style.display = 'block';
            if (!this._wordSoundPlayed) {
                this.playSound('reveal');
                this._wordSoundPlayed = true;
            }
            if (btn) btn.disabled = false;
        };
        const hide = () => {
            card.style.display = 'none';
            placeholder.style.display = 'flex';
        };

        holdArea.addEventListener('pointerdown', show);
        holdArea.addEventListener('pointerup', hide);
        holdArea.addEventListener('pointerleave', hide);
        holdArea.addEventListener('pointercancel', hide);
        holdArea.addEventListener('contextmenu', e => e.preventDefault());

        // Teclado: mantener Espacio o Enter
        holdArea.addEventListener('keydown', e => {
            if (e.key === ' ' || e.key === 'Enter') show(e);
        });
        holdArea.addEventListener('keyup', hide);
        holdArea.addEventListener('blur', hide);
    },

    nextPlayer() {
        this.currentPlayerIndex++;
        this.saveSession();

        if (this.currentPlayerIndex >= this.players.length) {
            this.showFinalScreen();
        } else {
            this.showScreen('screen-reveal');
            this.updateRevealScreen();
        }
    },

    // --- Final screen ---

    showFinalScreen() {
        const playOrder = this.generatePlayOrder();
        const orderListHTML = playOrder.map((player, index) => {
            return `<div class="player-order-item">
                        <span class="order-number">${index + 1}</span>
                        <span class="player-name">${escapeHtml(player.name)}</span>
                    </div>`;
        }).join('');

        document.getElementById('playOrderList').innerHTML = orderListHTML;

        if (this.sessionActive) {
            document.getElementById('sessionInfo').style.display = 'flex';
            document.getElementById('currentRoundNumber').textContent = this.currentRound;
            document.getElementById('totalRoundsPlayed').textContent = this.sessionRounds.length;
        }

        this.updateFinalScreenState();
        this.renderScoreboard();
        this.showScreen('screen-final');
    },

    pickStarter() {
        // El impostor puede arrancar, con peso 0.5 contra 1.0 del resto: arrancar sin pistas
        // le cuesta más, pero si casi nunca le tocara, arrancar primero probaría inocencia.
        const weights = this.players.map(p => p.isImpostor ? 0.5 : 1.0);
        let random = Math.random() * weights.reduce((s, w) => s + w, 0);
        for (let i = 0; i < weights.length; i++) {
            random -= weights[i];
            if (random <= 0) return i;
        }
        return 0;
    },

    /** Mantiene el orden de la lista, empezando por el jugador sorteado para la ronda. */
    generatePlayOrder() {
        return [...this.players.slice(this.starterIndex), ...this.players.slice(0, this.starterIndex)];
    },

    updateFinalScreenState() {
        const declareBtn = document.getElementById('declareWinnerBtn');
        const newRoundBtn = document.getElementById('newRoundBtn');
        const result = document.getElementById('roundResult');

        declareBtn.style.display = this.roundClosed ? 'none' : '';
        result.style.display = this.roundClosed ? 'block' : 'none';
        // Con la ronda cerrada, el paso siguiente es jugar otra
        newRoundBtn.className = this.roundClosed ? 'btn-primary' : 'btn-secondary';

        if (this.roundClosed) {
            const round = this.sessionRounds[this.sessionRounds.length - 1];
            const text = round.winner === 'impostor' ? '🎭 Ganó el Impostor' : '👥 Ganó el Grupo';
            result.innerHTML = text + this.roundRevealHTML(round);
        } else {
            result.innerHTML = '';
        }
    },

    renderScoreboard() {
        const board = document.getElementById('scoreboard');
        const entries = Object.entries(this.sessionScores);

        if (!this.sessionActive || entries.length === 0) {
            board.style.display = 'none';
            board.innerHTML = '';
            return;
        }

        entries.sort((a, b) => b[1] - a[1]);
        const maxScore = entries[0][1];
        board.style.display = 'block';
        board.innerHTML = `
            <h3>🏆 Puntaje de la sesión</h3>
            <div class="scoreboard-list">
                ${entries.map(([name, points]) => `
                    <div class="scoreboard-item ${points === maxScore && maxScore > 0 ? 'leader' : ''}">
                        <span class="scoreboard-name">${escapeHtml(name)}</span>
                        <span class="scoreboard-points">${points}</span>
                    </div>
                `).join('')}
            </div>
        `;
    },

    // --- New round ---

    playAgain() {
        this.playSound('click');
        if (this.roundClosed) {
            this.openNewRound();
            return;
        }
        this.showModal('Falta declarar el ganador', `<p>La ronda ${this.currentRound} todavía no suma puntos para nadie.</p>`, [
            {
                label: 'DECLARAR GANADOR',
                onClick: () => {
                    const section = document.getElementById('winnerSection');
                    section.classList.add('winner-visible');
                    section.scrollIntoView({ block: 'center' });
                }
            },
            {
                label: 'SEGUIR SIN PUNTOS',
                class: 'btn-modal btn-modal-cancel',
                onClick: () => this.openNewRound()
            }
        ]);
    },

    openNewRound() {
        document.getElementById('nextRoundNumber').textContent = this.currentRound + 1;
        document.getElementById('impostorCountRound').value = this.impostorCount;
        document.getElementById('categoryRound').value = this.category;
        document.getElementById('customWordsRound').value = this.customWordsList.join(', ');
        document.getElementById('customWordsSectionRound').style.display =
            this.category === 'personalizada' ? 'block' : 'none';

        this.editablePlayers = this.players.map(p => p.name);
        this.renderPlayerEditor();
        this.updateImpostorSuggestionRound();

        this.showScreen('screen-new-round');
    },

    updateImpostorSuggestionRound() {
        this.renderImpostorSuggestion(this.editablePlayers.length, 'impostorSuggestionRound', 'impostorCountRound');
    },

    // --- Player editing between rounds ---

    renderPlayerEditor() {
        const list = document.getElementById('playerEditList');
        document.getElementById('playerEditCount').textContent = this.editablePlayers.length;
        list.innerHTML = this.editablePlayers.map((name, index) => `
            <div class="player-edit-item">
                <span class="player-name">${escapeHtml(name)}</span>
                <button class="btn-remove-player" onclick="game.removePlayer(${index})" aria-label="Quitar a ${escapeHtml(name)}">✕</button>
            </div>
        `).join('');
    },

    removePlayer(index) {
        if (this.editablePlayers.length <= MIN_PLAYERS) {
            this.showToast(`Se necesitan mínimo ${MIN_PLAYERS} jugadores`, 'error');
            return;
        }
        this.playSound('click');
        this.editablePlayers.splice(index, 1);
        this.renderPlayerEditor();
        this.updateImpostorSuggestionRound();
    },

    addPlayer() {
        const input = document.getElementById('newPlayerName');
        const name = input.value.trim();

        if (!name) {
            this.showToast('Escribí el nombre del jugador', 'error');
            return;
        }
        if (this.editablePlayers.length >= MAX_PLAYERS) {
            this.showToast(`Máximo ${MAX_PLAYERS} jugadores`, 'error');
            return;
        }
        if (this.editablePlayers.some(n => n.toLowerCase() === name.toLowerCase())) {
            this.showToast('Ya hay un jugador con ese nombre', 'error');
            return;
        }

        this.playSound('click');
        this.editablePlayers.push(name);
        input.value = '';
        this.renderPlayerEditor();
        this.updateImpostorSuggestionRound();
    },

    handleCategoryChangeRound() {
        const category = document.getElementById('categoryRound').value;
        const customSection = document.getElementById('customWordsSectionRound');
        customSection.style.display = category === 'personalizada' ? 'block' : 'none';
        this.playSound('click');
    },

    startNewRound() {
        const impostorCount = Number(document.getElementById('impostorCountRound').value);
        const category = document.getElementById('categoryRound').value;

        const error = validateCounts(this.editablePlayers.length, impostorCount);
        if (error) {
            this.showToast(error, 'error');
            return;
        }
        if (category === 'personalizada' && !this.readCustomWords('customWordsRound')) return;

        this.playSound('success');
        this.impostorCount = impostorCount;
        this.category = category;
        this.currentRound++;
        this.rememberNames(this.editablePlayers);
        this.dealRound(this.editablePlayers);
    },

    // --- End game with confirmation + summary ---

    endGame() {
        const roundsPlayed = this.sessionRounds.length;
        let summaryHTML = '<p>¿Seguro que querés terminar la sesión?</p>';

        if (roundsPlayed > 0) {
            const groupWins = this.sessionRounds.filter(r => r.winner === 'group').length;
            const impostorWins = this.sessionRounds.filter(r => r.winner === 'impostor').length;
            summaryHTML = `
                <div class="end-summary">
                    <p style="margin-bottom: 15px;">Resumen de la sesión:</p>
                    <div class="end-summary-stats">
                        <div class="end-stat"><span class="end-stat-value">${roundsPlayed}</span><span class="end-stat-label">Rondas</span></div>
                        <div class="end-stat"><span class="end-stat-value">${groupWins}</span><span class="end-stat-label">👥 Grupo</span></div>
                        <div class="end-stat"><span class="end-stat-value">${impostorWins}</span><span class="end-stat-label">🎭 Impostor</span></div>
                    </div>
                </div>
            `;
        }

        this.showModal('Terminar Sesión', summaryHTML, [
            {
                label: 'TERMINAR',
                class: 'btn-modal btn-modal-danger',
                onClick: () => {
                    this.sessionActive = false;
                    this.sessionRounds = [];
                    this.sessionScores = toDictionary();
                    this.currentRound = 0;
                    this.roundClosed = false;
                    this.players = [];
                    this.editablePlayers = [];
                    this.secretWord = '';
                    this.category = '';
                    this.currentPlayerIndex = 0;
                    this.usedWords = [];
                    this.recentImpostors = [];
                    this.previousImpostors = [];
                    this.clearSession();
                    this.releaseScreen();
                    this.loadLastPlayers();
                    this.updateImpostorSuggestion();
                    this.showScreen('screen-start');
                }
            },
            {
                label: 'CANCELAR',
                class: 'btn-modal btn-modal-cancel',
                onClick: () => {}
            }
        ]);
    },

    // --- Winner ---

    toggleWinnerSection() {
        const winnerSection = document.getElementById('winnerSection');
        winnerSection.classList.toggle('winner-visible');
        this.playSound('click');
    },

    /**
     * Cierra la ronda y reparte puntos: +1 a cada uno del grupo si gana, +2 a cada impostor
     * si no lo descubren, +1 si lo descubren pero adivina la palabra.
     * @param {'group'|'impostor'} winner Bando ganador.
     * @param {boolean} impostorGuessedWord Si el impostor ganó adivinando la palabra.
     */
    declareWinner(winner, impostorGuessedWord = false) {
        if (this.roundClosed) return;
        this.roundClosed = true;

        const roundData = {
            roundNumber: this.currentRound,
            word: this.secretWord,
            category: this.category,
            winner: winner,
            impostorGuessedWord: impostorGuessedWord,
            impostors: this.players.filter(p => p.isImpostor).map(p => p.name),
            timestamp: new Date()
        };
        this.sessionRounds.push(roundData);

        const points = winner === 'impostor' && !impostorGuessedWord ? 2 : 1;
        this.players.forEach(p => {
            const won = (winner === 'impostor') === p.isImpostor;
            this.sessionScores[p.name] = (this.sessionScores[p.name] || 0) + (won ? points : 0);
        });

        this.saveGameToHistory(winner, impostorGuessedWord);
        this.saveSession();

        // Cerrar la ronda en la pantalla final
        document.getElementById('winnerSection').classList.remove('winner-visible');
        document.getElementById('totalRoundsPlayed').textContent = this.sessionRounds.length;
        this.updateFinalScreenState();
        this.renderScoreboard();

        this.showCelebration(roundData);
    },

    // --- Stats ---

    viewStats() {
        this.statsReturnScreen = document.querySelector('.screen.active').id;
        this.renderStats();
        this.showStatsTab(this.sessionActive ? 'session' : 'history');
        this.showScreen('screen-stats');
    },

    backFromStats() {
        this.showScreen(this.statsReturnScreen);
    },

    backToFinal() {
        this.showScreen('screen-final');
    },

    showStatsTab(tab) {
        document.querySelectorAll('.stats-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.querySelectorAll('.stats-content').forEach(content => {
            content.classList.toggle('active', content.id === `stats-${tab}`);
        });
    },

    /** Nombre visible de una temática a partir de su clave interna. */
    categoryLabel(category) {
        const option = [...document.getElementById('category').options].find(o => o.value === category);
        return option ? option.textContent : escapeHtml(category);
    },

    renderStats() {
        this.renderSessionRounds();
        this.renderGameHistory();
        this.renderPlayerStats();
    },

    renderSessionRounds() {
        const roundsList = document.getElementById('sessionRoundsList');

        if (!this.sessionActive || this.sessionRounds.length === 0) {
            roundsList.innerHTML = '<p style="text-align: center; padding: 40px; opacity: 0.7;">No hay rondas en esta sesión aún.<br><br>Declará un ganador después de cada ronda para verlas aquí.</p>';
            return;
        }

        const groupWins = this.sessionRounds.filter(r => r.winner === 'group').length;
        const impostorWins = this.sessionRounds.filter(r => r.winner === 'impostor').length;

        let html = `
            <div class="session-summary">
                <h3>📊 Resumen de la Sesión</h3>
                <div style="display: flex; gap: 15px; justify-content: center; margin-top: 10px;">
                    <div class="session-stat">
                        <div class="stat-value">${this.sessionRounds.length}</div>
                        <div class="stat-label">Rondas</div>
                    </div>
                    <div class="session-stat">
                        <div class="stat-value">${groupWins}</div>
                        <div class="stat-label">👥 Grupo</div>
                    </div>
                    <div class="session-stat">
                        <div class="stat-value">${impostorWins}</div>
                        <div class="stat-label">🎭 Impostor</div>
                    </div>
                </div>
            </div>
        `;

        const scoreEntries = Object.entries(this.sessionScores).sort((a, b) => b[1] - a[1]);
        if (scoreEntries.length > 0) {
            html += `
                <div class="scoreboard" style="display: block;">
                    <h3>🏆 Puntaje individual</h3>
                    <div class="scoreboard-list">
                        ${scoreEntries.map(([name, points]) => `
                            <div class="scoreboard-item">
                                <span class="scoreboard-name">${escapeHtml(name)}</span>
                                <span class="scoreboard-points">${points}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        html += `<h4 style="margin: 20px 0 10px 0; text-align: center; opacity: 0.8;">Historial de Rondas</h4>`;

        html += this.sessionRounds.map(round => {
            const winnerText = round.winner === 'impostor' ? '🎭 Impostor' : '👥 Grupo';
            const winClass = round.winner === 'impostor' ? 'impostor-win' : 'group-win';
            return `
                <div class="session-round-item ${winClass}">
                    <div class="round-header">
                        <span style="font-weight: bold;">Ronda ${round.roundNumber}</span>
                        <span style="opacity: 0.8;">${this.categoryLabel(round.category)}</span>
                    </div>
                    <div class="round-word">${escapeHtml(round.word)}</div>
                    <div class="round-winner">Ganó: ${winnerText}</div>
                    <div style="font-size: 0.85rem; opacity: 0.7; margin-top: 5px;">
                        Impostores: ${round.impostors.map(escapeHtml).join(', ')}
                    </div>
                </div>
            `;
        }).join('');

        roundsList.innerHTML = html;
    },

    renderGameHistory() {
        const history = this.loadGameHistory();
        const historyList = document.getElementById('gameHistoryList');

        if (history.length === 0) {
            historyList.innerHTML = '<p style="text-align: center; padding: 40px; opacity: 0.7;">No hay partidas jugadas aún</p>';
            return;
        }

        historyList.innerHTML = history.map(g => {
            const date = new Date(g.date);
            const dateStr = date.toLocaleDateString('es-AR', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
            const winnerText = g.winner === 'impostor' ? '🎭 Ganó el Impostor' : '👥 Ganó el Grupo';
            const winClass = g.winner === 'impostor' ? 'impostor-win' : 'group-win';
            return `
                <div class="history-item ${winClass}">
                    <div class="history-date">${dateStr}</div>
                    <div class="history-word">Palabra: ${escapeHtml(g.word)}</div>
                    <div style="font-size: 0.9rem; opacity: 0.8;">Temática: ${this.categoryLabel(g.category)}</div>
                    <div class="history-winner">${winnerText}</div>
                    <div style="font-size: 0.85rem; opacity: 0.7; margin-top: 5px;">
                        ${g.players.length} jugadores, ${g.impostorCount} impostor${g.impostorCount > 1 ? 'es' : ''}
                    </div>
                </div>
            `;
        }).join('');
    },

    renderPlayerStats() {
        const stats = this.loadPlayerStats();
        const statsList = document.getElementById('playerStatsList');

        const players = Object.keys(stats);
        if (players.length === 0) {
            statsList.innerHTML = '<p style="text-align: center; padding: 40px; opacity: 0.7;">No hay estadísticas de jugadores aún</p>';
            return;
        }

        players.sort((a, b) => {
            const winRateA = stats[a].gamesPlayed > 0 ? (stats[a].wins / stats[a].gamesPlayed) : 0;
            const winRateB = stats[b].gamesPlayed > 0 ? (stats[b].wins / stats[b].gamesPlayed) : 0;
            return winRateB - winRateA;
        });

        statsList.innerHTML = players.map((playerName, index) => {
            const stat = stats[playerName];
            const winRate = stat.gamesPlayed > 0 ? Math.round((stat.wins / stat.gamesPlayed) * 100) : 0;
            return `
                <div class="player-stat-card">
                    <div class="player-stat-name">${index + 1}. ${escapeHtml(playerName)}</div>
                    <div class="player-stat-grid">
                        <div class="stat-item">
                            <div class="stat-value">${stat.gamesPlayed}</div>
                            <div class="stat-label">Partidas</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value">${winRate}%</div>
                            <div class="stat-label">Victorias</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value">${stat.wins}</div>
                            <div class="stat-label">Ganadas</div>
                        </div>
                        <div class="stat-item">
                            <div class="stat-value">${stat.gamesAsImpostor}</div>
                            <div class="stat-label">Como Impostor</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
        window.scrollTo(0, 0);
    }
};

// Inicializar
window.addEventListener('load', () => {
    // Una sola lista de temáticas en el HTML, compartida por las dos pantallas
    document.getElementById('categoryRound').innerHTML = document.getElementById('category').innerHTML;

    game.loadTheme();
    game.loadSoundPreference();
    game.loadLastPlayers();
    game.updateImpostorSuggestion();
    game.showScreen('screen-start');
    game.offerSavedSession();
});

// El sistema libera el bloqueo de pantalla al salir de la app: se pide de nuevo al volver
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') game.keepScreenAwake();
});
