/* Property Tycoon: pure rules engine. No DOM, no network.
   apply(state, seat, action) returns a NEW state or throws Error(message). */
(function (root) {
  'use strict';

  const START_MONEY = 1500, GO_PAY = 200, JAIL_FEE = 50, JAIL_POS = 10;
  const TOKENS = ['🎩', '🚗', '🐶', '🛳️', '🎸', '🐧'];
  const COLOR_HEX = {brown:'#8b5a2b', light:'#8fd3f4', pink:'#e56bb0', orange:'#f2953b',
                     red:'#e04b4b', yellow:'#f4d03f', green:'#3fa35b', dark:'#2d4fb0'};

  // t: go | prop | rr | util | chance | chest | tax | jail | free | gojail
  const BOARD = [
    {t:'go', name:'Start'},
    {t:'prop', name:'Mediterranean Avenue', g:'brown', price:60, rent:[2,10,30,90,160,250], hc:50},
    {t:'chest', name:'Community Chest'},
    {t:'prop', name:'Baltic Avenue', g:'brown', price:60, rent:[4,20,60,180,320,450], hc:50},
    {t:'tax', name:'Income Tax', amt:200},
    {t:'rr', name:'Reading Railroad', price:200},
    {t:'prop', name:'Oriental Avenue', g:'light', price:100, rent:[6,30,90,270,400,550], hc:50},
    {t:'chance', name:'Chance'},
    {t:'prop', name:'Vermont Avenue', g:'light', price:100, rent:[6,30,90,270,400,550], hc:50},
    {t:'prop', name:'Connecticut Avenue', g:'light', price:120, rent:[8,40,100,300,450,600], hc:50},
    {t:'jail', name:'Jail'},
    {t:'prop', name:'St. Charles Place', g:'pink', price:140, rent:[10,50,150,450,625,750], hc:100},
    {t:'util', name:'Electric Company', price:150},
    {t:'prop', name:'States Avenue', g:'pink', price:140, rent:[10,50,150,450,625,750], hc:100},
    {t:'prop', name:'Virginia Avenue', g:'pink', price:160, rent:[12,60,180,500,700,900], hc:100},
    {t:'rr', name:'Pennsylvania Railroad', price:200},
    {t:'prop', name:'St. James Place', g:'orange', price:180, rent:[14,70,200,550,750,950], hc:100},
    {t:'chest', name:'Community Chest'},
    {t:'prop', name:'Tennessee Avenue', g:'orange', price:180, rent:[14,70,200,550,750,950], hc:100},
    {t:'prop', name:'New York Avenue', g:'orange', price:200, rent:[16,80,220,600,800,1000], hc:100},
    {t:'free', name:'Free Parking'},
    {t:'prop', name:'Kentucky Avenue', g:'red', price:220, rent:[18,90,250,700,875,1050], hc:150},
    {t:'chance', name:'Chance'},
    {t:'prop', name:'Indiana Avenue', g:'red', price:220, rent:[18,90,250,700,875,1050], hc:150},
    {t:'prop', name:'Illinois Avenue', g:'red', price:240, rent:[20,100,300,750,925,1100], hc:150},
    {t:'rr', name:'B&O Railroad', price:200},
    {t:'prop', name:'Atlantic Avenue', g:'yellow', price:260, rent:[22,110,330,800,975,1150], hc:150},
    {t:'prop', name:'Ventnor Avenue', g:'yellow', price:260, rent:[22,110,330,800,975,1150], hc:150},
    {t:'util', name:'Water Works', price:150},
    {t:'prop', name:'Marvin Gardens', g:'yellow', price:280, rent:[24,120,360,850,1025,1200], hc:150},
    {t:'gojail', name:'Go to Jail'},
    {t:'prop', name:'Pacific Avenue', g:'green', price:300, rent:[26,130,390,900,1100,1275], hc:200},
    {t:'prop', name:'North Carolina Avenue', g:'green', price:300, rent:[26,130,390,900,1100,1275], hc:200},
    {t:'chest', name:'Community Chest'},
    {t:'prop', name:'Pennsylvania Avenue', g:'green', price:320, rent:[28,150,450,1000,1200,1400], hc:200},
    {t:'rr', name:'Short Line', price:200},
    {t:'chance', name:'Chance'},
    {t:'prop', name:'Park Place', g:'dark', price:350, rent:[35,175,500,1100,1300,1500], hc:200},
    {t:'tax', name:'Luxury Tax', amt:100},
    {t:'prop', name:'Boardwalk', g:'dark', price:400, rent:[50,200,600,1400,1700,2000], hc:200},
  ];

  const GROUPS = {};
  BOARD.forEach((sq, i) => { if (sq.g) (GROUPS[sq.g] = GROUPS[sq.g] || []).push(i); });
  const RR = [5, 15, 25, 35], UT = [12, 28];

  const CHANCE = [
    {t:'goto', pos:0, text:'Advance to Start and collect $200.'},
    {t:'goto', pos:39, text:'Advance to Boardwalk.'},
    {t:'goto', pos:24, text:'Advance to Illinois Avenue.'},
    {t:'goto', pos:11, text:'Advance to St. Charles Place.'},
    {t:'nearest', kind:'rr', text:'Advance to the nearest station. Pay double rent.'},
    {t:'nearest', kind:'rr', text:'Advance to the nearest station. Pay double rent.'},
    {t:'nearest', kind:'util', text:'Advance to the nearest utility. Pay 10 times the dice roll.'},
    {t:'money', amt:50, text:'Dividend: collect $50.'},
    {t:'money', amt:150, text:'Loan matures: collect $150.'},
    {t:'money', amt:-15, text:'Pay a $15 fee.'},
    {t:'back', n:3, text:'Go back 3 spaces.'},
    {t:'jail', text:'Go directly to Jail.'},
    {t:'getout', text:'Get out of Jail Free. Keep until used.'},
    {t:'repairs', house:25, hotel:100, text:'Pay for repairs: $25 per house, $100 per hotel.'},
    {t:'eachPays', amt:50, text:'Elected chairman: pay each player $50.'},
    {t:'money', amt:-100, text:'Pay a $100 penalty.'},
  ];
  const CHEST = [
    {t:'goto', pos:0, text:'Advance to Start and collect $200.'},
    {t:'money', amt:200, text:'Bank error in your favor: collect $200.'},
    {t:'money', amt:-50, text:'Pay a $50 bill.'},
    {t:'money', amt:50, text:'Sale of stock: collect $50.'},
    {t:'money', amt:100, text:'Holiday fund matures: collect $100.'},
    {t:'money', amt:-100, text:'Pay a $100 medical bill.'},
    {t:'money', amt:20, text:'Tax refund: collect $20.'},
    {t:'money', amt:-10, text:'Pay a $10 fine.'},
    {t:'jail', text:'Go directly to Jail.'},
    {t:'getout', text:'Get out of Jail Free. Keep until used.'},
    {t:'repairs', house:40, hotel:115, text:'Pay for repairs: $40 per house, $115 per hotel.'},
    {t:'eachGives', amt:10, text:'Birthday: each player pays you $10.'},
    {t:'money', amt:-150, text:'School tax: pay $150.'},
    {t:'goto', pos:39, text:'Advance to Boardwalk.'},
    {t:'money', amt:25, text:'Consultancy fee: collect $25.'},
    {t:'money', amt:10, text:'Beauty contest prize: collect $10.'},
  ];

  // ---------- helpers ----------
  const clone = o => JSON.parse(JSON.stringify(o));
  const fail = msg => { throw new Error(msg); };
  const need = (cond, msg) => { if (!cond) fail(msg || 'Not allowed right now'); };
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rollDie = () => 1 + Math.floor(Math.random() * 6);
  const alive = s => s.players.map((p, i) => i).filter(i => !s.players[i].bankrupt);
  const nextAlive = (s, from) => {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) { const i = (from + k) % n; if (!s.players[i].bankrupt) return i; }
    return from;
  };
  const log = (s, msg) => { s.log.push(msg); if (s.log.length > 80) s.log.shift(); };
  const groupOwned = (s, owner, g) => GROUPS[g].every(i => s.props[i].owner === owner);
  const countOwned = (s, owner, t) => BOARD.reduce((n, sq, i) => n + (sq.t === t && s.props[i].owner === owner ? 1 : 0), 0);
  const isOwnable = i => ['prop', 'rr', 'util'].includes(BOARD[i].t);

  // ---------- lobby ----------
  function create() {
    return {version: 0, phase: 'lobby', lobby: [], players: [], log: []};
  }
  function lobbyJoin(s, id, name) {
    s = clone(s);
    need(s.phase === 'lobby', 'The game has already started');
    if (s.lobby.some(p => p.id === id)) return s;
    need(s.lobby.length < 6, 'The room is full (6 players)');
    s.lobby.push({id, name});
    s.version++;
    return s;
  }
  function lobbyLeave(s, id) {
    s = clone(s);
    if (s.phase === 'lobby') s.lobby = s.lobby.filter(p => p.id !== id);
    s.version++;
    return s;
  }
  function start(s) {
    s = clone(s);
    need(s.phase === 'lobby', 'Already started');
    need(s.lobby.length >= 2, 'Need at least 2 players to start');
    const order = shuffle(s.lobby);
    const next = newPlaying(order.map((p, i) => ({id: p.id, name: p.name, token: TOKENS[i]})));
    next.version = s.version + 1;
    return next;
  }
  function newPlaying(players) {
    return {
      version: 0, phase: 'play', log: [],
      players: players.map(p => ({id: p.id, name: p.name, token: p.token, money: START_MONEY, pos: 0,
        inJail: false, jailTurns: 0, jailCards: [], bankrupt: false})),
      props: Array.from({length: 40}, () => ({owner: -1, houses: 0, mort: false})),
      bank: {houses: 32, hotels: 12},
      turn: 0, step: 'roll', pendingRoll: false, doubles: 0, dice: null,
      debt: null, auction: null, trade: null, pendingBuy: null, winner: null,
      deck: {chance: shuffle(CHANCE.map((_, i) => i)), chest: shuffle(CHEST.map((_, i) => i))},
    };
  }

  // ---------- money and rent ----------
  function charge(s, payer, to, amt) {
    if (amt <= 0) return;
    const p = s.players[payer];
    if (p.money >= amt) {
      p.money -= amt;
      if (to >= 0) s.players[to].money += amt;
      log(s, `${p.name} paid $${amt}${to >= 0 ? ' to ' + s.players[to].name : ''}`);
    } else {
      s.debt = {from: payer, to, amount: amt};
      log(s, `${p.name} owes $${amt} and needs to raise cash`);
    }
  }
  function rentFor(s, pos, ctx) {
    const sq = BOARD[pos], pr = s.props[pos], ow = pr.owner;
    if (sq.t === 'prop') {
      if (pr.houses > 0) return sq.rent[pr.houses];
      return groupOwned(s, ow, sq.g) ? sq.rent[0] * 2 : sq.rent[0];
    }
    if (sq.t === 'rr') return [25, 50, 100, 200][countOwned(s, ow, 'rr') - 1] * (ctx.mult || 1);
    const mult = ctx.utilMult || (countOwned(s, ow, 'util') === 2 ? 10 : 4);
    return (ctx.dice || 0) * mult;
  }

  // ---------- movement and landing ----------
  function sendJail(s, i) {
    const p = s.players[i];
    p.pos = JAIL_POS; p.inJail = true; p.jailTurns = 0;
    s.doubles = 0; s.pendingRoll = false;
    log(s, `${p.name} went to Jail`);
  }
  function move(s, i, steps, ctx) {
    const p = s.players[i];
    const raw = p.pos + steps;
    if (steps > 0 && raw >= 40) { p.money += GO_PAY; log(s, `${p.name} passed Start and collected $200`); }
    p.pos = ((raw % 40) + 40) % 40;
    land(s, i, p.pos, ctx);
  }
  function land(s, i, pos, ctx) {
    const sq = BOARD[pos];
    log(s, `${s.players[i].name} landed on ${sq.name}`);
    if (isOwnable(pos)) {
      const pr = s.props[pos];
      if (pr.owner === -1) { s.pendingBuy = pos; return; }
      if (pr.owner === i || pr.mort) return;
      charge(s, i, pr.owner, rentFor(s, pos, ctx));
      return;
    }
    if (sq.t === 'tax') charge(s, i, -1, sq.amt);
    else if (sq.t === 'chance') drawCard(s, i, 'chance', ctx);
    else if (sq.t === 'chest') drawCard(s, i, 'chest', ctx);
    else if (sq.t === 'gojail') sendJail(s, i);
  }
  function drawCard(s, i, kind, ctx) {
    const deck = s.deck[kind];
    const id = deck.shift();
    const card = (kind === 'chance' ? CHANCE : CHEST)[id];
    const p = s.players[i];
    log(s, `${p.name} drew: "${card.text}"`);
    switch (card.t) {
      case 'goto': deck.push(id); move(s, i, (card.pos - p.pos + 40) % 40, ctx); break;
      case 'back': deck.push(id); move(s, i, -card.n, ctx); break;
      case 'money': deck.push(id);
        if (card.amt > 0) p.money += card.amt; else charge(s, i, -1, -card.amt);
        break;
      case 'jail': deck.push(id); sendJail(s, i); break;
      case 'getout': p.jailCards.push({deck: kind, id}); break;
      case 'repairs': {
        deck.push(id);
        let cost = 0;
        s.props.forEach((pr, j) => { if (pr.owner === i) cost += pr.houses === 5 ? card.hotel : pr.houses * card.house; });
        charge(s, i, -1, cost);
        break;
      }
      case 'eachPays': deck.push(id);
        alive(s).filter(j => j !== i).forEach(j => charge(s, i, j, card.amt));
        break;
      case 'eachGives': deck.push(id);
        alive(s).filter(j => j !== i).forEach(j => charge(s, j, i, card.amt));
        break;
      case 'nearest': {
        deck.push(id);
        const list = card.kind === 'rr' ? RR : UT;
        let target = list.find(x => x > p.pos);
        if (target === undefined) target = list[0];
        const c2 = card.kind === 'rr' ? {...ctx, mult: 2} : {...ctx, utilMult: 10};
        move(s, i, (target - p.pos + 40) % 40, c2);
        break;
      }
      default: deck.push(id);
    }
  }

  // ---------- turn flow ----------
  function nextStep(s) {
    if (s.phase === 'over') return;
    if (s.debt) s.step = 'debt';
    else if (s.pendingBuy !== null) s.step = 'buy';
    else if (s.auction) s.step = 'auction';
    else s.step = s.pendingRoll ? 'roll' : 'manage';
  }
  function advanceTurn(s) {
    s.turn = nextAlive(s, s.turn);
    s.doubles = 0; s.pendingRoll = false; s.pendingBuy = null; s.auction = null; s.debt = null;
    const np = s.players[s.turn];
    s.step = np.inJail ? 'jail' : 'roll';
    log(s, `${np.name}'s turn`);
  }
  function rollDice(s, seat) {
    const d1 = rollDie(), d2 = rollDie(), total = d1 + d2, dbl = d1 === d2;
    s.dice = [d1, d2];
    s.doubles = dbl ? s.doubles + 1 : 0;
    log(s, `${s.players[seat].name} rolled ${d1} + ${d2}${dbl ? ' (doubles)' : ''}`);
    if (s.doubles === 3) { sendJail(s, seat); s.doubles = 0; nextStep(s); return; }
    s.pendingRoll = dbl;
    move(s, seat, total, {dice: total});
    nextStep(s);
  }
  function jailRoll(s, seat) {
    const p = s.players[seat];
    const d1 = rollDie(), d2 = rollDie(), total = d1 + d2, dbl = d1 === d2;
    s.dice = [d1, d2];
    log(s, `${p.name} rolled ${d1} + ${d2} in Jail`);
    s.pendingRoll = false;
    if (dbl) {
      p.inJail = false; p.jailTurns = 0;
      move(s, seat, total, {dice: total});
    } else {
      p.jailTurns++;
      if (p.jailTurns >= 3) {
        p.inJail = false; p.jailTurns = 0;
        if (p.money >= JAIL_FEE) { charge(s, seat, -1, JAIL_FEE); move(s, seat, total, {dice: total}); }
        else { s.debt = {from: seat, to: -1, amount: JAIL_FEE}; log(s, `${p.name} must pay $50 to leave Jail`); }
      }
    }
    nextStep(s);
  }

  // ---------- auctions ----------
  function startAuction(s, idx) {
    const n = s.players.length, order = [];
    for (let k = 0; k < n; k++) { const j = (s.turn + k) % n; if (!s.players[j].bankrupt) order.push(j); }
    s.auction = {idx, active: order, actor: 0, high: -1, bid: 0};
    log(s, `Auction for ${BOARD[idx].name}`);
  }
  function finishAuction(s) {
    const a = s.auction;
    if (a.high >= 0 && a.bid > 0) {
      s.players[a.high].money -= a.bid;
      s.props[a.idx].owner = a.high;
      log(s, `${s.players[a.high].name} won ${BOARD[a.idx].name} for $${a.bid}`);
    } else log(s, `${BOARD[a.idx].name} went unsold`);
    s.auction = null;
    nextStep(s);
  }

  // ---------- buildings and mortgages ----------
  function buildHouse(s, seat, idx) {
    const pr = s.props[idx], sq = BOARD[idx], p = s.players[seat];
    need(sq.t === 'prop' && pr.owner === seat, 'You do not own this property');
    need(!pr.mort, 'Unmortgage this property first');
    need(groupOwned(s, seat, sq.g), 'You need the whole color group to build');
    const group = GROUPS[sq.g];
    need(group.every(j => !s.props[j].mort), 'Unmortgage the group first');
    need(pr.houses < 5, 'Already has a hotel');
    const minH = Math.min(...group.map(j => s.props[j].houses));
    need(pr.houses === minH, 'Build evenly across the group');
    need(p.money >= sq.hc, 'Not enough cash');
    if (pr.houses < 4) {
      need(s.bank.houses > 0, 'No houses left in the bank');
      s.bank.houses--; pr.houses++;
    } else {
      need(s.bank.hotels > 0, 'No hotels left in the bank');
      s.bank.hotels--; s.bank.houses += 4; pr.houses = 5;
    }
    p.money -= sq.hc;
    log(s, `${p.name} built on ${sq.name}`);
  }
  function sellHouse(s, seat, idx) {
    const pr = s.props[idx], sq = BOARD[idx], p = s.players[seat];
    need(sq.t === 'prop' && pr.owner === seat && pr.houses > 0, 'Nothing to sell here');
    const maxH = Math.max(...GROUPS[sq.g].map(j => s.props[j].houses));
    need(pr.houses === maxH, 'Sell evenly across the group');
    if (pr.houses === 5) {
      need(s.bank.houses >= 4, 'Not enough houses in the bank to break the hotel');
      s.bank.hotels++; s.bank.houses -= 4; pr.houses = 4;
    } else {
      s.bank.houses++; pr.houses--;
    }
    p.money += Math.floor(sq.hc / 2);
    log(s, `${p.name} sold a building on ${sq.name}`);
  }
  function mortgage(s, seat, idx) {
    const pr = s.props[idx], sq = BOARD[idx];
    need(isOwnable(idx) && pr.owner === seat, 'You do not own this property');
    need(!pr.mort, 'Already mortgaged');
    if (sq.t === 'prop') need(GROUPS[sq.g].every(j => s.props[j].houses === 0), 'Sell all buildings in the group first');
    pr.mort = true;
    s.players[seat].money += sq.price / 2;
    log(s, `${s.players[seat].name} mortgaged ${sq.name}`);
  }
  function unmortgage(s, seat, idx) {
    const pr = s.props[idx], sq = BOARD[idx], p = s.players[seat];
    need(pr.owner === seat && pr.mort, 'This property is not mortgaged');
    const cost = Math.ceil(sq.price / 2 * 1.1);
    need(p.money >= cost, 'Not enough cash to lift the mortgage');
    p.money -= cost; pr.mort = false;
    log(s, `${p.name} lifted the mortgage on ${sq.name}`);
  }

  // ---------- trades ----------
  function validateOffer(s, from, offer) {
    const p = s.players[from];
    need(offer.money >= 0 && offer.jail >= 0, 'Invalid amount');
    need(offer.money <= p.money, 'You do not have that much cash');
    need(offer.jail <= p.jailCards.length, 'You do not have that many Get Out of Jail cards');
    for (const i of offer.props) {
      need(isOwnable(i) && s.props[i].owner === from, 'You do not own every property in that trade');
      need(s.props[i].houses === 0, 'Sell buildings before trading those properties');
    }
  }
  function proposeTrade(s, seat, t) {
    need(!s.trade && !s.auction, 'Finish the current trade or auction first');
    need(t.to !== seat && t.to >= 0 && t.to < s.players.length && !s.players[t.to].bankrupt, 'Pick another player');
    const give = {money: t.give.money | 0, props: t.give.props || [], jail: t.give.jail | 0};
    const get = {money: t.get.money | 0, props: t.get.props || [], jail: t.get.jail | 0};
    validateOffer(s, seat, give);
    for (const i of get.props) need(isOwnable(i) && s.props[i].owner === t.to && s.props[i].houses === 0, 'That property is not available');
    need(get.money >= 0 && get.jail <= s.players[t.to].jailCards.length, 'Invalid request');
    s.trade = {from: seat, to: t.to, give, get};
    log(s, `${s.players[seat].name} offered a trade to ${s.players[t.to].name}`);
  }
  function acceptTrade(s, seat) {
    const tr = s.trade;
    need(tr && tr.to === seat, 'No trade offered to you');
    validateOffer(s, tr.from, tr.give);
    const to = s.players[seat], from = s.players[tr.from];
    need(tr.get.money <= to.money, 'You do not have that much cash');
    need(tr.get.jail <= to.jailCards.length, 'You do not have those Jail cards');
    for (const i of tr.get.props) need(s.props[i].owner === seat && s.props[i].houses === 0, 'Property is no longer available');
    from.money += tr.get.money - tr.give.money;
    to.money += tr.give.money - tr.get.money;
    tr.give.props.forEach(i => { s.props[i].owner = seat; });
    tr.get.props.forEach(i => { s.props[i].owner = tr.from; });
    for (let k = 0; k < tr.give.jail; k++) to.jailCards.push(from.jailCards.shift());
    for (let k = 0; k < tr.get.jail; k++) from.jailCards.push(to.jailCards.shift());
    log(s, `Trade completed between ${from.name} and ${to.name}`);
    s.trade = null;
  }

  // ---------- debt and bankruptcy ----------
  function liquidValue(s, seat) {
    let total = s.players[seat].money;
    s.props.forEach((pr, i) => {
      if (pr.owner !== seat) return;
      const sq = BOARD[i];
      const houses = pr.houses === 5 ? 5 : pr.houses;
      total += houses * sq.hc / 2;
      if (!pr.mort) total += sq.price / 2;
    });
    return total;
  }
  // True if the player could still sell a building or mortgage a property right now
  function canRaise(s, seat) {
    return s.props.some((pr, i) => {
      if (pr.owner !== seat) return false;
      const sq = BOARD[i];
      if (sq.t === 'prop' && pr.houses > 0) {
        const maxH = Math.max(...GROUPS[sq.g].map(j => s.props[j].houses));
        if (pr.houses === maxH && (pr.houses !== 5 || s.bank.houses >= 4)) return true;
      }
      if (!pr.mort && (sq.t !== 'prop' || GROUPS[sq.g].every(j => s.props[j].houses === 0))) return true;
      return false;
    });
  }
  function bankruptPlayer(s, seat, to) {
    const p = s.players[seat];
    if (to >= 0) {
      const c = s.players[to];
      c.money += Math.max(0, p.money);
      s.props.forEach(pr => { if (pr.owner === seat) pr.owner = to; });
      c.jailCards.push(...p.jailCards);
    } else {
      s.props.forEach((pr, i) => {
        if (pr.owner !== seat) return;
        if (pr.houses === 5) s.bank.hotels++;
        else s.bank.houses += pr.houses;
        pr.owner = -1; pr.houses = 0; pr.mort = false;
      });
      p.jailCards.forEach(c => s.deck[c.deck].push(c.id));
    }
    p.jailCards = []; p.money = 0; p.bankrupt = true; p.inJail = false;
    log(s, `${p.name} is bankrupt`);
    const left = alive(s);
    if (left.length === 1) { s.phase = 'over'; s.winner = left[0]; log(s, `${s.players[left[0]].name} wins the game!`); }
  }

  // ---------- main entry ----------
  function apply(state, seat, action) {
    const s = clone(state);
    need(s.phase === 'play', 'The game is not in progress');
    const cur = s.players[s.turn];
    const mine = seat === s.turn;
    const p = s.players[seat];
    const type = action.type;
    switch (type) {
      case 'roll':
        need(mine && s.step === 'roll', 'You cannot roll right now');
        rollDice(s, seat); break;
      case 'rollJail':
        need(mine && s.step === 'jail', 'You are not in Jail');
        jailRoll(s, seat); break;
      case 'payJail':
        need(mine && s.step === 'jail', 'You are not in Jail');
        need(p.money >= JAIL_FEE, 'Not enough cash');
        charge(s, seat, -1, JAIL_FEE);
        p.inJail = false; p.jailTurns = 0; s.step = 'roll';
        break;
      case 'useJailCard': {
        need(mine && s.step === 'jail', 'You are not in Jail');
        need(p.jailCards.length > 0, 'You have no Get Out of Jail card');
        const c = p.jailCards.shift();
        s.deck[c.deck].push(c.id);
        p.inJail = false; p.jailTurns = 0; s.step = 'roll';
        log(s, `${p.name} used a Get Out of Jail card`);
        break;
      }
      case 'buy': {
        need(mine && s.pendingBuy !== null, 'Nothing to buy here');
        const sq = BOARD[s.pendingBuy];
        need(p.money >= sq.price, 'Not enough cash to buy this');
        p.money -= sq.price;
        s.props[s.pendingBuy].owner = seat;
        log(s, `${p.name} bought ${sq.name} for $${sq.price}`);
        s.pendingBuy = null;
        nextStep(s); break;
      }
      case 'decline': {
        need(mine && s.pendingBuy !== null, 'Nothing to decline here');
        const idx = s.pendingBuy;
        s.pendingBuy = null;
        startAuction(s, idx);
        nextStep(s); break;
      }
      case 'bid': {
        const a = s.auction;
        need(a && a.active[a.actor] === seat, 'It is not your turn to bid');
        const amt = Math.floor(Number(action.amount));
        need(amt > a.bid, `Bid more than $${a.bid}`);
        need(amt <= p.money, 'Not enough cash');
        a.bid = amt; a.high = seat;
        a.actor = (a.actor + 1) % a.active.length;
        break;
      }
      case 'passBid': {
        const a = s.auction;
        need(a && a.active[a.actor] === seat, 'It is not your turn to bid');
        a.active.splice(a.actor, 1);
        if (a.active.length <= 1) finishAuction(s);
        else if (a.actor >= a.active.length) a.actor = 0;
        break;
      }
      case 'endTurn':
        need(mine && s.step === 'manage', 'You cannot end your turn yet');
        advanceTurn(s); break;
      case 'build':
        need(mine && !s.auction, 'Not your turn'); buildHouse(s, seat, action.idx); break;
      case 'sell':
        need(mine && !s.auction, 'Not your turn'); sellHouse(s, seat, action.idx); break;
      case 'mortgage':
        need(!s.auction, 'Not during an auction'); mortgage(s, seat, action.idx); break;
      case 'unmortgage':
        need(mine && !s.auction, 'Not your turn'); unmortgage(s, seat, action.idx); break;
      case 'proposeTrade':
        proposeTrade(s, seat, action.trade); break;
      case 'acceptTrade':
        acceptTrade(s, seat); break;
      case 'declineTrade':
        need(s.trade && s.trade.to === seat, 'No trade offered to you');
        s.trade = null; break;
      case 'cancelTrade':
        need(s.trade && s.trade.from === seat, 'You did not offer this trade');
        s.trade = null; break;
      case 'payDebt': {
        const d = s.debt;
        need(d && d.from === seat, 'You do not owe anything');
        need(p.money >= d.amount, 'Not enough cash yet. Sell or mortgage something first');
        p.money -= d.amount;
        if (d.to >= 0) s.players[d.to].money += d.amount;
        log(s, `${p.name} paid the $${d.amount} debt`);
        s.debt = null;
        nextStep(s); break;
      }
      case 'bankrupt': {
        const d = s.debt;
        need(d && d.from === seat, 'You do not owe anything');
        need(!canRaise(s, seat), 'You can still sell or mortgage something, so you cannot go bankrupt yet');
        bankruptPlayer(s, seat, d.to);
        s.debt = null;
        if (s.phase === 'play') {
          if (seat === s.turn) advanceTurn(s); else nextStep(s);
        }
        break;
      }
      default:
        fail('Unknown action');
    }
    s.version = (s.version || 0) + 1;
    return s;
  }

  const api = {BOARD, GROUPS, COLOR_HEX, TOKENS, START_MONEY, create, lobbyJoin, lobbyLeave, start, apply, rentFor, liquidValue};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PropertyRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
