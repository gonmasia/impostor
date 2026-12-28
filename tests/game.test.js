const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = process.env.IMPOSTOR_ROOT || path.join(__dirname, '..');
const NAMES = ['Ana', 'Beto', 'Caro', 'Dani'];

/** Abre la app en un DOM simulado, con el localStorage indicado. */
function openApp(storage = {}) {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
    const code = scripts.map(file => fs.readFileSync(path.join(ROOT, file), 'utf8')).join('\n');

    // VirtualConsole vacía: silencia los avisos esperados
    const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, ''), {
        runScripts: 'outside-only', url: 'http://localhost/',
        pretendToBeVisual: true, virtualConsole: new VirtualConsole()
    });
    const { window } = dom;
    Object.entries(storage).forEach(([key, value]) => window.localStorage.setItem(key, value));
    window.localStorage.setItem('impostorSound', 'off');
    window.eval(`${code};window.game = game; window.wordDatabase = wordDatabase;`);
    window.dispatchEvent(new window.Event('load'));

    const $ = id => window.document.getElementById(id);
    return {
        window, $, game: window.game,
        screen: () => window.document.querySelector('.screen.active').id,
        toast: () => window.document.querySelector('.game-toast')?.textContent,
        clickModal: label => [...window.document.querySelectorAll('#gameOverlay button')]
            .find(b => b.textContent === label).click()
    };
}

/** Completa la configuración y arranca la partida. */
function start(app, names = NAMES, impostors = 1) {
    app.$('playerCount').value = names.length;
    app.$('impostorCount').value = impostors;
    app.game.goToNameEntry();
    names.forEach((name, i) => { app.$(`playerName${i + 1}`).value = name; });
    app.game.startGame();
}

/** Arranca la partida y la lleva a la pantalla final con el último jugador como impostor. */
function startAtFinal(app, names = NAMES) {
    start(app, names);
    app.game.players.forEach((p, i) => { p.isImpostor = i === names.length - 1; });
    names.forEach(() => app.game.nextPlayer());
}

for (const [field, value] of [
    ['playerCount', ''], ['playerCount', '3'], ['playerCount', '21'], ['playerCount', '5.5'],
    ['impostorCount', ''], ['impostorCount', '0'], ['impostorCount', '4']
]) {
    test(`rechaza ${field}="${value}"`, () => {
        const app = openApp();
        app.$(field).value = value;
        app.game.goToNameEntry();
        assert.equal(app.screen(), 'screen-start');
        assert.ok(app.toast());
    });
}

test('rechaza nombres repetidos', () => {
    const app = openApp();
    start(app, ['Ana', 'ana', 'Caro', 'Dani']);
    assert.equal(app.screen(), 'screen-names');
    assert.match(app.toast(), /repetido/);
});

test('los nombres vacíos quedan como "Jugador N"', () => {
    const app = openApp();
    start(app, ['Ana', '', 'Caro', 'Dani']);
    assert.equal(app.game.players[1].name, 'Jugador 2');
});

test('volver a la configuración conserva los nombres', () => {
    const app = openApp();
    app.game.goToNameEntry();
    app.$('playerName1').value = 'Ana';
    app.game.backToStart();
    app.game.goToNameEntry();
    assert.equal(app.$('playerName1').value, 'Ana');
});

test('entrar y salir de nueva ronda no cambia el número de ronda', () => {
    const app = openApp();
    startAtFinal(app);
    app.game.declareWinner('group');
    app.game.playAgain();
    app.game.backToFinal();
    app.game.playAgain();
    assert.equal(app.game.currentRound, 1);
    app.game.startNewRound();
    assert.equal(app.game.currentRound, 2);
});

test('avisa si se pasa de ronda sin declarar ganador', () => {
    const app = openApp();
    startAtFinal(app);
    app.game.playAgain();
    assert.equal(app.screen(), 'screen-final');
    app.clickModal('SEGUIR SIN PUNTOS');
    assert.equal(app.screen(), 'screen-new-round');
});

test('el panel de ganador arranca cerrado en cada ronda', () => {
    const app = openApp();
    startAtFinal(app);
    app.game.toggleWinnerSection();
    app.game.openNewRound();
    app.game.startNewRound();
    assert.equal(app.$('winnerSection').classList.contains('winner-visible'), false);
});

test('un historial corrupto no impide cerrar la ronda', () => {
    const app = openApp({ impostorGameHistory: '{x', impostorPlayerStats: '[]' });
    startAtFinal(app);
    app.game.declareWinner('group');
    assert.equal(app.game.sessionScores.Ana, 1);
    assert.equal(app.$('roundResult').style.display, 'block');
});

test('los nombres y palabras no se interpretan como HTML', () => {
    const app = openApp();
    startAtFinal(app, ['<img src=x>', 'Beto', 'Caro', '<img src=y>']);
    app.game.secretWord = '<img src=z>';
    app.game.declareWinner('group');
    app.game.viewStats();
    app.game.backFromStats();
    app.game.playAgain();
    assert.equal(app.window.document.querySelectorAll('img').length, 0);
});

test('un nombre como "constructor" suma puntos igual', () => {
    const app = openApp();
    startAtFinal(app, ['constructor', '__proto__', 'Caro', 'Dani']);
    app.game.declareWinner('group');
    const stats = app.game.loadPlayerStats();
    for (const name of ['constructor', '__proto__']) {
        assert.equal(app.game.sessionScores[name], 1);
        assert.equal(stats[name].wins, 1);
    }
});

test('palabras personalizadas: acepta renglones y descarta repetidas', () => {
    const app = openApp();
    app.$('category').value = 'personalizada';
    app.$('customWords').value = Array(10).fill('sol').join(',');
    app.game.goToNameEntry();
    assert.equal(app.screen(), 'screen-start');
    app.$('customWords').value = [...'abcdefghij'].join('\n');
    app.game.goToNameEntry();
    assert.equal(app.screen(), 'screen-names');
});

for (const [name, args, scores] of [
    ['gana el grupo', ['group'], [1, 1, 1, 0]],
    ['no descubren al impostor', ['impostor'], [0, 0, 0, 2]],
    ['el impostor adivina', ['impostor', true], [0, 0, 0, 1]]
]) {
    test(`puntaje: ${name}`, () => {
        const app = openApp();
        startAtFinal(app);
        app.game.declareWinner(...args);
        assert.deepEqual(NAMES.map(n => app.game.sessionScores[n]), scores);
    });
}

test('al cerrar la ronda se muestran la palabra y el impostor', () => {
    const app = openApp();
    startAtFinal(app);
    app.game.declareWinner('group');
    assert.ok(app.$('roundResult').textContent.includes(app.game.secretWord));
    assert.match(app.$('roundResult').textContent, /Dani/);
});

test('retoma la partida durante la revelación', () => {
    const before = openApp();
    start(before);
    before.game.nextPlayer();
    const after = openApp({ ...before.window.localStorage });
    after.clickModal('CONTINUAR PARTIDA');
    assert.equal(after.screen(), 'screen-reveal');
    assert.equal(after.$('currentPlayerName').textContent, 'Beto');
    assert.equal(after.game.secretWord, before.game.secretWord);
});

test('retoma la partida con la ronda cerrada, el orden y el puntaje', () => {
    const before = openApp();
    startAtFinal(before);
    before.game.declareWinner('group');
    const after = openApp({ ...before.window.localStorage });
    after.clickModal('CONTINUAR PARTIDA');
    assert.equal(after.screen(), 'screen-final');
    assert.equal(after.$('playOrderList').textContent, before.$('playOrderList').textContent);
    assert.equal(after.$('roundResult').textContent, before.$('roundResult').textContent);
    assert.equal(after.game.sessionScores.Ana, 1);
});

test('terminar la sesión borra la partida guardada y recuerda los nombres', () => {
    const app = openApp();
    startAtFinal(app);
    app.game.endGame();
    app.clickModal('TERMINAR');
    const next = openApp({ ...app.window.localStorage });
    assert.equal(next.$('gameOverlay').style.display, 'none');
    assert.equal(next.$('playerCount').value, '4');
    next.game.goToNameEntry();
    assert.equal(next.$('playerName1').value, 'Ana');
});

test('siempre se sortea la cantidad de impostores pedida', () => {
    const app = openApp();
    start(app, [...NAMES, 'Eva', 'Fer'], 3);
    for (let i = 0; i < 500; i++) {
        app.game.selectImpostors();
        assert.equal(app.game.players.filter(p => p.isImpostor).length, 3);
    }
});

test('cada temática tiene al menos 20 palabras, sin repetir, y figura en los dos selectores', () => {
    const app = openApp();
    for (const [category, words] of Object.entries(app.window.wordDatabase)) {
        assert.ok(words.length >= 20, category);
        assert.equal(new Set(words).size, words.length, category);
        for (const id of ['category', 'categoryRound']) {
            assert.ok([...app.$(id).options].some(o => o.value === category), `${category} en ${id}`);
        }
    }
});

test('el service worker cachea todos los archivos que usa la página', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const files = [...html.matchAll(/(?:src|href)="([^":]+\.\w+)"/g)].map(m => m[1]);
    files.forEach(file => {
        assert.ok(fs.existsSync(path.join(ROOT, file)), file);
        assert.ok(sw.includes(`'./${file}'`), file);
    });
});
