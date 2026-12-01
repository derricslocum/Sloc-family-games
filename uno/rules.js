/* UNO-style rules engine (pure, no DOM). apply(state, seat, action) returns a new state or throws. */
(function (root) {
  'use strict';

  const COLORS = ['red', 'yellow', 'green', 'blue'];
  const HAND_SIZE = 7, WIN_SCORE = 500;
  const clone = o => JSON.parse(JSON.stringify(o));
  const fail = msg => { throw new Error(msg); };
  const need = (cond, msg) => { if (!cond) fail(msg || 'Not allowed right now'); };
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const PALETTE = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#a85cf9', '#ff8fab'];

  function buildDeck() {
    const deck = [];
    let id = 0;
    for (const c of COLORS) {
      deck.push({id: id++, c, v: '0'});
      for (let n = 1; n <= 9; n++) { deck.push({id: id++, c, v: String(n)}); deck.push({id: id++, c, v: String(n)}); }
      for (const a of ['skip', 'reverse', 'draw2']) { deck.push({id: id++, c, v: a}); deck.push({id: id++, c, v: a}); }
    }
    for (let k = 0; k < 4; k++) { deck.push({id: id++, c: 'wild', v: 'wild'}); deck.push({id: id++, c: 'wild', v: 'wild4'}); }
    return deck; // 108 cards
  }
  const cardPoints = card => /^\d$/.test(card.v) ? Number(card.v) : (card.c === 'wild' ? 50 : 20);
  const symbolOf = card => card.v;

  // ---------- lobby ----------
  function create() { return {version: 0, phase: 'lobby', lobby: [], players: [], log: [], score: []}; }
  function lobbyJoin(s, id, name) {
    s = clone(s);
    need(s.phase === 'lobby', 'The game has already started');
    if (s.lobby.some(p => p.id === id)) return s;
    need(s.lobby.length < 6, 'The room is full (6 players)');
    s.lobby.push({id, name});
    return s;
  }
  function lobbyLeave(s, id) {
    s = clone(s);
    if (s.phase === 'lobby') s.lobby = s.lobby.filter(p => p.id !== id);
    return s;
  }
  function start(s) {
    s = clone(s);
    need(s.phase === 'lobby', 'Already started');
    need(s.lobby.length >= 2, 'Need at least 2 players to start');
    const players = s.lobby.map((p, i) => ({id: p.id, name: p.name, color: PALETTE[i]}));
    const next = {version: 0, phase: 'play', players, log: [], score: players.map(() => 0),
      dealer: 0, dir: 1, turn: 0, step: 'turn', color: 'red', topValue: '0', hands: [], deck: [], discard: [],
      roundOver: null, drawn: null, winnerOfGame: null, lobby: []};
    newRound(next);
    return next;
  }
  function log(s, msg) { s.log.push(msg); if (s.log.length > 60) s.log.shift(); }

  // ---------- deck helpers ----------
  function drawCards(s, seat, n) {
    for (let k = 0; k < n; k++) {
      if (s.deck.length === 0) {
        const top = s.discard.pop();
        s.deck = shuffle(s.discard);
        s.discard = top ? [top] : [];
        if (s.deck.length === 0) return;
      }
      s.hands[seat].push(s.deck.pop());
    }
  }
  function newRound(s) {
    const n = s.players.length;
    s.deck = shuffle(buildDeck());
    s.discard = [];
    s.hands = Array.from({length: n}, () => []);
    for (let r = 0; r < HAND_SIZE; r++) for (let i = 0; i < n; i++) s.hands[i].push(s.deck.pop());
    let top;
    do { if (top) s.deck.unshift(top); top = s.deck.pop(); } while (top.v === 'wild4');
    s.discard.push(top);
    s.roundOver = null; s.drawn = null; s.step = 'turn';
    s.dir = 1; s.turn = s.dealer;
    s.color = top.c === 'wild' ? COLORS[Math.floor(Math.random() * 4)] : top.c;
    s.topValue = symbolOf(top);
    // The first card takes effect before anyone plays; the seat after the dealer starts
    const d = s.dealer;
    if (top.v === 'skip') s.turn = seatAt(s, d, 2);
    else if (top.v === 'reverse') { s.dir = -1; s.turn = n === 2 ? seatAt(s, d, 2) : seatAt(s, d, 1); }
    else if (top.v === 'draw2') { drawCards(s, seatAt(s, d, 1), 2); s.turn = seatAt(s, d, 2); }
    else s.turn = seatAt(s, d, 1);
    log(s, `New round. First card: ${describe(top)}`);
  }
  function seatAt(s, from, k) { const n = s.players.length; return (((from + s.dir * k) % n) + n) % n; }
  function advance(s, k) { s.turn = seatAt(s, s.turn, k); }
  function describe(card) {
    const names = {skip: 'Skip', reverse: 'Reverse', draw2: 'Draw Two', wild: 'Wild', wild4: 'Wild Draw Four'};
    return `${card.c === 'wild' ? '' : card.c + ' '}${names[card.v] || card.v}`.trim();
  }
  function canPlay(s, card) {
    if (card.c === 'wild') return true;
    return card.c === s.color || card.v === s.topValue;
  }

  function applyEffect(s, card) {
    const n = s.players.length;
    switch (card.v) {
      case 'skip': advance(s, 2); break;
      case 'reverse': s.dir = -s.dir; advance(s, n === 2 ? 2 : 1); break;
      case 'draw2': { const t = seatAt(s, s.turn, 1); drawCards(s, t, 2); log(s, `${s.players[t].name} draws 2`); advance(s, 2); break; }
      case 'wild4': { const t = seatAt(s, s.turn, 1); drawCards(s, t, 4); log(s, `${s.players[t].name} draws 4`); advance(s, 2); break; }
      default: advance(s, 1);
    }
  }

  function scoreRound(s, winner) {
    let pts = 0;
    s.hands.forEach((h, i) => { if (i !== winner) h.forEach(c => { pts += cardPoints(c); }); });
    s.score[winner] += pts;
    s.roundOver = {winner, points: pts};
    log(s, `${s.players[winner].name} went out and scored ${pts}`);
    const top = s.score.findIndex(x => x >= WIN_SCORE);
    if (top >= 0) {
      const best = s.score.indexOf(Math.max(...s.score));
      s.phase = 'over'; s.winnerOfGame = best;
      log(s, `${s.players[best].name} wins the game!`);
    }
  }

  function apply(state, seat, action) {
    const s = clone(state);
    const type = action.type;
    if (type === 'nextRound') {
      need(s.roundOver && s.phase === 'play', 'The round is not over');
      s.dealer = (s.dealer + 1) % s.players.length;
      newRound(s);
      s.version = (s.version || 0) + 1;
      return s;
    }
    need(s.phase === 'play', 'The game is not in progress');
    need(!s.roundOver, 'The round is over. Start the next round.');
    need(seat === s.turn, 'It is not your turn');
    const hand = s.hands[seat];
    if (type === 'draw') {
      need(s.step === 'turn', 'You already drew this turn');
      drawCards(s, seat, 1);
      const idx = hand.length - 1, card = hand[idx];
      log(s, `${s.players[seat].name} drew a card`);
      if (canPlay(s, card)) { s.step = 'drew'; s.drawn = idx; }
      else advance(s, 1);
    } else if (type === 'pass') {
      need(s.step === 'drew', 'Nothing to pass on');
      s.step = 'turn'; s.drawn = null; advance(s, 1);
      log(s, `${s.players[seat].name} passed`);
    } else if (type === 'play') {
      const i = action.idx;
      need(i >= 0 && i < hand.length, 'That card is not in your hand');
      need(s.step === 'turn' || (s.step === 'drew' && i === s.drawn), 'You can only play the card you just drew');
      const card = hand[i];
      need(canPlay(s, card), "That card doesn't match the color or number");
      let color = null;
      if (card.c === 'wild') {
        need(COLORS.includes(action.color), 'Choose a color for your wild card');
        color = action.color;
      }
      hand.splice(i, 1);
      s.discard.push(card);
      s.topValue = symbolOf(card);
      s.color = card.c === 'wild' ? color : card.c;
      s.step = 'turn'; s.drawn = null;
      log(s, `${s.players[seat].name} played ${describe(card)}${card.c === 'wild' ? ' (' + color + ')' : ''}`);
      if (hand.length === 0) { scoreRound(s, seat); }
      else {
        if (hand.length === 1) log(s, `${s.players[seat].name} says UNO!`);
        applyEffect(s, card);
      }
    } else fail('Unknown action');
    s.version = (s.version || 0) + 1;
    return s;
  }

  const api = {COLORS, WIN_SCORE, HAND_SIZE, PALETTE, buildDeck, create, lobbyJoin, lobbyLeave, start, apply, canPlay, cardPoints, describe};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UnoRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
