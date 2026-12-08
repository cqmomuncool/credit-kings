'use strict';
/* CREDIT KINGS — game.js
   Section 1: Config & card data
   Section 2: Game engine (rules only, no screen code)
   Section 3: UI (screens, rendering, buttons)            */

/* ========== 1. CONFIG & CARD DATA ========== */
const CONFIG = { START: 600, MIN: 300, MAX: 850, WIN: 750, HAND: 3, MIN_PLAYERS: 2, MAX_PLAYERS: 4 };
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const POINTS = { A:30, '2':5, '3':5, '4':5, '5':10, '6':10, '7':10, '8':15, '9':15, '10':15, J:20, Q:20, K:25 };
// One financial action per rank, in RANKS order.
const TITLES = {
  hearts: ['Paid off a loan early','Paid a bill on time','Set up autopay','Checked your credit report',
           'Lowered card utilization','Built an emergency fund','Won a report dispute','Kept an old account open',
           'Saved a raise','Paid a card in full','Added a healthy credit mix','12 months of perfect payments',
           'Limit raised, no new debt'],
  spades: ['Defaulted on a loan','Paid a bill late','Opened too many new cards','Ignored your credit report',
           'Used half your credit limit','Took a payday loan','Maxed out a credit card','Closed your oldest account',
           'Co-signed a risky loan','Missed a payment by 30 days','Account sent to collections','Car repossessed',
           'Foreclosure on your home']
};

/* ========== 2. GAME ENGINE ========== */
let G = null; // the whole game state lives here

function buildDeck() {
  const deck = [];
  for (const suit of ['hearts', 'spades']) {
    RANKS.forEach((rank, i) => {
      const pts = POINTS[rank];
      deck.push({ id: rank + suit[0], rank, suit, value: suit === 'hearts' ? pts : -pts, title: TITLES[suit][i] });
    });
  }
  return deck; // 26 cards
}

function shuffle(a) { // Fisher-Yates
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newGame(names) {
  G = { players: names.map(n => ({ name: n, score: CONFIG.START, hand: [] })),
        deck: shuffle(buildDeck()), discard: [], current: 0, phase: 'privacy',
        history: [], turn: 1, winner: null };
  for (let r = 0; r < CONFIG.HAND; r++) G.players.forEach(p => p.hand.push(G.deck.pop()));
}

function drawCard() {
  if (G.deck.length === 0) { G.deck = shuffle(G.discard); G.discard = []; } // reshuffle when empty
  const card = G.deck.pop();
  G.players[G.current].hand.push(card);
  return card;
}

function playCard(cardId) {
  const p = G.players[G.current];
  const card = p.hand.splice(p.hand.findIndex(c => c.id === cardId), 1)[0];
  const before = p.score;
  p.score = Math.max(CONFIG.MIN, Math.min(CONFIG.MAX, before + card.value)); // clamp 300–850
  G.discard.push(card);
  G.history.push({ turn: G.turn, name: p.name, card, before, after: p.score });
  if (p.score >= CONFIG.WIN) G.winner = G.current;
  return { card, before, after: p.score, delta: p.score - before };
}

function nextPlayer() { G.current = (G.current + 1) % G.players.length; G.turn++; }

/* ========== 3. UI ========== */
const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const sym = s => (s === 'hearts' ? '♥' : '♠');
const fmt = v => (v > 0 ? '+' : '−') + Math.abs(v);

let setupCount = 2, setupNames = ['', '', '', ''], lastNames = [], selected = null, introTimer = null;

function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }

function cardHTML(c, extra = '', style = '') {
  const s = sym(c.suit);
  return `<div class="card ${c.suit} ${extra}" data-id="${c.id}" style="${style}">
    <div class="corner tl"><b>${c.rank}</b><i>${s}</i></div><div class="pip">${s}</div>
    <div class="val">${fmt(c.value)}</div>
    <div class="corner br"><b>${c.rank}</b><i>${s}</i></div></div>`;
}
const backHTML = (extra = '', style = '') => `<div class="card back ${extra}" style="${style}"></div>`;

/* --- Home & setup --- */
function renderFan() {
  const demo = [{rank:'K',suit:'spades',value:-25,id:'x1'},{rank:'A',suit:'hearts',value:30,id:'x2'},{rank:'Q',suit:'hearts',value:20,id:'x3'}];
  $('fan').innerHTML = demo.map(c => cardHTML(c)).join('');
}

function renderSetup() {
  $('count-seg').innerHTML = '';
  for (let n = CONFIG.MIN_PLAYERS; n <= CONFIG.MAX_PLAYERS; n++) {
    const b = document.createElement('button');
    b.textContent = n; b.className = n === setupCount ? 'on' : '';
    b.onclick = () => { setupCount = n; renderSetup(); };
    $('count-seg').appendChild(b);
  }
  $('name-fields').innerHTML = '';
  for (let i = 0; i < setupCount; i++) {
    const inp = document.createElement('input');
    inp.maxLength = 12; inp.placeholder = `Player ${i + 1}`; inp.value = setupNames[i];
    inp.autocomplete = 'off'; inp.autocapitalize = 'words';
    inp.oninput = () => { setupNames[i] = inp.value; };
    $('name-fields').appendChild(inp);
  }
}

function startNewGame(names) {
  lastNames = names;
  newGame(names);
  playIntro();
}

/* --- Shuffle & deal intro --- */
function playIntro() {
  clearTimeout(introTimer);
  show('shuffle');
  const n = G.players.length;
  $('shuffle-text').textContent = 'Shuffling…';
  const stack = $('deckstack');
  stack.className = 'deckstack riffle';
  stack.innerHTML = [0,1,2,3,4].map(() => backHTML()).join('');
  introTimer = setTimeout(() => {
    $('shuffle-text').textContent = 'Dealing…';
    stack.className = 'deckstack';
    stack.innerHTML = '';
    for (let i = 0; i < n * CONFIG.HAND; i++) {
      const ang = (i % n) / n * 2 * Math.PI - Math.PI / 2;
      stack.insertAdjacentHTML('beforeend', backHTML('fly',
        `--i:${i};--dx:${Math.round(Math.cos(ang) * 150)}px;--dy:${Math.round(Math.sin(ang) * 150)}px`));
    }
    introTimer = setTimeout(showPrivacy, 600 + n * CONFIG.HAND * 90 + 200);
  }, 1100);
}

/* --- Privacy screen --- */
function showPrivacy() {
  const p = G.players[G.current];
  $('privacy-name').textContent = p.name;
  $('privacy-score').textContent = `Credit score ${p.score}`;
  show('privacy');
}

/* --- Turn --- */
function renderScoreboard(bump = -1) {
  $('scoreboard').innerHTML = G.players.map((p, i) => {
    const pct = Math.round((p.score - CONFIG.MIN) / (CONFIG.MAX - CONFIG.MIN) * 100);
    return `<div class="chip ${i === G.current ? 'on' : ''} ${i === bump ? 'bump' : ''}"><b>${esc(p.name)}</b>
      <span>${p.score}</span><div class="bar"><i style="width:${pct}%"></i></div></div>`;
  }).join('');
}

function renderTable(pop = false) {
  $('deck').innerHTML = backHTML() + backHTML() + backHTML();
  $('deck-count').textContent = `Deck · ${G.deck.length}`;
  const top = G.discard[G.discard.length - 1];
  $('played').innerHTML = top ? cardHTML(top, pop ? 'pop' : '') : '<div class="card empty"></div>';
}

function renderHand(newId = null, dealAll = false) {
  const hand = G.players[G.current].hand;
  $('hand').innerHTML = hand.map((c, i) =>
    cardHTML(c, dealAll ? 'deal' : (c.id === newId ? 'drawn' : ''), `--i:${i}`)).join('');
}

function setMsg(html) { $('message').innerHTML = html; }

function updateAction() {
  const b = $('btn-action');
  $('deck').classList.toggle('ready', G.phase === 'draw');
  b.disabled = false;
  if (G.phase === 'draw') b.textContent = 'Draw Card';
  else if (G.phase === 'play') { b.textContent = 'Play Card'; b.disabled = !selected; }
  else b.textContent = G.winner !== null ? 'See Winner' : 'Pass Phone';
}

function startTurn() {
  const p = G.players[G.current];
  G.phase = 'draw'; selected = null;
  show('game');
  renderScoreboard(); renderTable(); renderHand(null, true);
  $('banner').innerHTML = `${esc(p.name)}'s turn<small>First to ${CONFIG.WIN} wins</small>`;
  setMsg('Tap the deck to draw a card.');
  updateAction();
}

function onDraw() {
  const c = drawCard();
  G.phase = 'play';
  renderHand(c.id); renderTable();
  setMsg('Choose a card to play.');
  updateAction();
}

function onSelect(el) {
  if (G.phase !== 'play') return;
  selected = el.dataset.id;
  document.querySelectorAll('#hand .card').forEach(c => c.classList.toggle('sel', c === el));
  const card = G.players[G.current].hand.find(c => c.id === selected);
  setMsg(`${esc(card.title)}<br><b>${fmt(card.value)} points</b>`);
  updateAction();
}

function onPlay() {
  const r = playCard(selected);
  const idx = G.current;
  G.phase = 'resolve'; selected = null;
  $('hand').innerHTML = '<div class="hidden-note">Hand hidden — pass the phone</div>';
  renderScoreboard(idx); renderTable(true);
  const capped = r.delta !== r.card.value ? ' (limit reached)' : '';
  setMsg(`${esc(r.card.title)}<br><b>${fmt(r.card.value)}${capped}</b> · Score ${r.before} → <b>${r.after}</b>`);
  updateAction();
}

function onAction() {
  if (G.phase === 'draw') onDraw();
  else if (G.phase === 'play' && selected) onPlay();
  else if (G.phase === 'resolve') {
    if (G.winner !== null) return showWinner();
    nextPlayer(); showPrivacy();
  }
}

/* --- Winner & history --- */
function showWinner() {
  const w = G.players[G.winner];
  $('winner-name').textContent = w.name;
  $('winner-score').textContent = `Credit score ${w.score}`;
  $('standings').innerHTML = [...G.players].sort((a, b) => b.score - a.score)
    .map(p => `<div><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join('');
  show('winner');
}

function renderHistory() {
  $('history-list').innerHTML = G && G.history.length
    ? [...G.history].reverse().map(h => `<div class="h-item"><small>Turn ${h.turn}</small><br>
        <b>${esc(h.name)}</b> played <span class="${h.card.suit === 'hearts' ? 'red' : ''}">${h.card.rank}${sym(h.card.suit)}</span>
        — ${esc(h.card.title)}<br>${fmt(h.card.value)} · ${h.before} → ${h.after}</div>`).join('')
    : '<p class="muted">No cards played yet.</p>';
}

/* --- Wiring --- */
$('btn-new').onclick = () => { renderSetup(); show('setup'); };
$('btn-setup-back').onclick = () => show('home');
$('btn-start').onclick = () => startNewGame(
  Array.from({ length: setupCount }, (_, i) => setupNames[i].trim() || `Player ${i + 1}`));
$('btn-ready').onclick = startTurn;
$('btn-action').onclick = onAction;
$('deck').onclick = () => { if (G.phase === 'draw') onDraw(); };
$('hand').onclick = e => { const c = e.target.closest('.card'); if (c) onSelect(c); };
$('btn-restart').onclick = () => { if (confirm('Restart the game with the same players?')) startNewGame(lastNames); };
$('btn-again').onclick = () => startNewGame(lastNames);
$('btn-menu').onclick = () => show('home');
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
  if (b.dataset.open === 'history') renderHistory();
  $(b.dataset.open).classList.add('open');
});
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('open'));
document.querySelectorAll('.modal').forEach(m => m.onclick = e => { if (e.target === m) m.classList.remove('open'); });

renderFan();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
