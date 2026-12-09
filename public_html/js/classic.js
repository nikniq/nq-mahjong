/*
 * NQ Mahjong: four-player classic mahjong (Hong Kong style, simplified) against three computer players.
 *
 * Tiles: ids 0-135 are the 136 suit/honour tiles (kind = id >> 2), 136-143 the flowers and seasons.
 * Kinds: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds E S W N, 31-33 dragons red green white.
 * Seats: player 0 is you (bottom); turns pass 0 → 1 (right) → 2 (top) → 3 (left).
 */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const N = 34;
    const MIN_FAAN = 1;
    const LIMIT = 10;
    const WINDS = ['East', 'South', 'West', 'North'];
    const WIND_CH = '東南西北';
    const SUITS = ['Dots', 'Bamboo', 'Characters'];
    const DRAGONS = ['Red dragon', 'Green dragon', 'White dragon'];
    const NAMES = ['You', 'Mei', 'Kenji', 'Rosa'];

    const kindOf = (id) => (id >= 136 ? -1 : id >> 2);
    const isBonus = (id) => id >= 136;
    const isHonor = (k) => k >= 27;
    const isTerminal = (k) => k >= 27 || k % 9 === 0 || k % 9 === 8;
    const suitOf = (k) => (k < 27 ? Math.floor(k / 9) : 3);
    const tileName = (k) => (k < 27 ? (k % 9 + 1) + ' of ' + SUITS[suitOf(k)] : k < 31 ? WINDS[k - 27] + ' wind' : DRAGONS[k - 31]);

    function face(id) {
        if (isBonus(id)) { const b = id - 136; return { suit: b < 4 ? 'flower' : 'season', n: b % 4 }; }
        const k = kindOf(id);
        if (k < 27) return { suit: ['dot', 'bam', 'chr'][suitOf(k)], n: k % 9 + 1 };
        if (k < 31) return { suit: 'wind', n: k - 27 };
        return { suit: 'drag', n: k - 31 };
    }

    function counts(ids) {
        const c = new Array(N).fill(0);
        for (const id of ids) if (!isBonus(id)) c[kindOf(id)]++;
        return c;
    }

    function shuffle(a) {
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    /* ---------- hand analysis ---------- */

    const shantenCache = new Map();

    /**
     * Tiles away from a ready hand (0 = ready, -1 = complete) for concealed counts c with m exposed melds.
     * Considers the standard shape and, for fully concealed hands, seven pairs and thirteen orphans.
     */
    function shanten(c, m) {
        const key = c.join('') + m;
        let s = shantenCache.get(key);
        if (s !== undefined) return s;
        s = shantenRegular(c, m);
        if (m === 0) s = Math.min(s, shantenPairs(c), shantenOrphans(c));
        if (shantenCache.size > 200000) shantenCache.clear();
        shantenCache.set(key, s);
        return s;
    }

    function shantenRegular(c, m) {
        const need = 4 - m;
        let best = 8;
        const rec = (i, sets, part, pair) => {
            while (i < N && c[i] === 0) i++;
            if (i >= N) {
                const s = 8 - 2 * (sets + m) - Math.min(part, need - sets) - pair;
                if (s < best) best = s;
                return;
            }
            const seq = i < 27 && i % 9 <= 6;
            if (c[i] >= 3) { c[i] -= 3; rec(i, sets + 1, part, pair); c[i] += 3; }
            if (seq && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, sets + 1, part, pair); c[i]++; c[i + 1]++; c[i + 2]++; }
            if (!pair && c[i] >= 2) { c[i] -= 2; rec(i, sets, part, 1); c[i] += 2; }
            if (sets + part < need) {
                if (c[i] >= 2) { c[i] -= 2; rec(i, sets, part + 1, pair); c[i] += 2; }
                if (i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; rec(i, sets, part + 1, pair); c[i]++; c[i + 1]++; }
                if (seq && c[i + 2]) { c[i]--; c[i + 2]--; rec(i, sets, part + 1, pair); c[i]++; c[i + 2]++; }
            }
            c[i]--; rec(i, sets, part, pair); c[i]++;
        };
        rec(0, 0, 0, 0);
        return best;
    }

    function shantenPairs(c) {
        let pairs = 0, kinds = 0;
        for (const n of c) { if (n >= 2) pairs++; if (n >= 1) kinds++; }
        return 6 - pairs + Math.max(0, 7 - kinds);
    }

    function shantenOrphans(c) {
        let kinds = 0, pair = 0;
        for (let k = 0; k < N; k++) if (isTerminal(k) && c[k]) { kinds++; if (c[k] >= 2) pair = 1; }
        return 13 - kinds - pair;
    }

    /** Every way to split concealed counts c into sets plus one pair. */
    function decompositions(c) {
        const out = [], sets = [];
        for (let p = 0; p < N; p++) {
            if (c[p] < 2) continue;
            c[p] -= 2;
            const rec = (i) => {
                while (i < N && c[i] === 0) i++;
                if (i >= N) { out.push({ pair: p, sets: sets.slice() }); return; }
                if (c[i] >= 3) { c[i] -= 3; sets.push({ type: 'pung', k: i }); rec(i); sets.pop(); c[i] += 3; }
                if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
                    c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ type: 'chow', k: i }); rec(i); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
                }
            };
            rec(0);
            c[p] += 2;
        }
        return out;
    }

    /* ---------- scoring ---------- */

    /**
     * Best faan for player P's complete hand (P.hand already holds the winning tile).
     * Returns null when the hand isn't complete.
     */
    function scoreHand(P, ctx) {
        const c = counts(P.hand);
        const m = P.melds.length;
        if (shanten(c, m) !== -1) return null;

        const seat = P.seat, prev = S.prevWind;
        const common = [];
        if (ctx.self) common.push(['Self-drawn', 1]);
        if (P.melds.every((x) => x.concealed)) common.push(['Concealed hand', 1]);
        if (ctx.afterKong) common.push(['Win on a kong replacement', 1]);
        if (ctx.lastTile) common.push(['Win on the last tile', 1]);
        const own = P.bonus.filter((id) => (id - 136) % 4 === seat).length;
        if (own) common.push(['Own flower / season', own]);
        if (!P.bonus.length) common.push(['No flowers or seasons', 1]);

        // Suit make-up across the whole hand, melds included.
        const all = c.slice();
        for (const x of P.melds) for (const id of x.tiles) all[kindOf(id)]++;
        const suits = new Set(), honors = all.slice(27).some(Boolean);
        for (let k = 0; k < 27; k++) if (all[k]) suits.add(suitOf(k));
        const flush = [];
        if (!suits.size) flush.push(['All honours', LIMIT]);
        else if (suits.size === 1 && !honors) flush.push(['Pure one suit', 7]);
        else if (suits.size === 1) flush.push(['Mixed one suit', 3]);

        const options = [];
        if (m === 0 && shantenOrphans(c) === -1) options.push([['Thirteen orphans', LIMIT]]);
        if (m === 0 && c.filter((n) => n === 2).length === 7) options.push([['Seven pairs', 4]].concat(flush));

        for (const d of decompositions(c.slice())) {
            const sets = d.sets.concat(P.melds.map((x) => ({ type: x.type === 'chow' ? 'chow' : 'pung', k: x.kind })));
            if (sets.length !== 4) continue;
            const items = flush.slice();
            const pungs = sets.filter((x) => x.type === 'pung');
            if (pungs.length === 4) items.push(['All pungs', 3]);
            const valuePair = d.pair >= 31 || d.pair === 27 + seat || d.pair === 27 + prev;
            if (!pungs.length && !valuePair) items.push(['All chows', 1]);
            const dragonPungs = pungs.filter((x) => x.k >= 31).length;
            if (dragonPungs === 3) items.push(['Great three dragons', 8]);
            else if (dragonPungs === 2 && d.pair >= 31) items.push(['Small three dragons', 5]);
            else if (dragonPungs) items.push(['Dragon pung', dragonPungs]);
            if (pungs.some((x) => x.k === 27 + seat)) items.push(['Seat wind pung', 1]);
            if (pungs.some((x) => x.k === 27 + prev)) items.push(['Round wind pung', 1]);
            options.push(items);
        }
        if (!options.length) return null;

        let best = null;
        for (const items of options) {
            const list = common.concat(items);
            const faan = Math.min(LIMIT, list.reduce((a, [, f]) => a + f, 0));
            if (!best || faan > best.faan) best = { faan, items: list };
        }
        return best;
    }

    const unit = (faan) => 2 ** Math.min(faan, LIMIT);

    /* ---------- play money ---------- */

    const CFG = window.NQ4 || { coins: { start: 10000, daily: 1000, faanCap: 6, tables: {}, user: null }, urls: {} };
    const COINS = CFG.coins;
    const fmt = (n) => n.toLocaleString('en-US');
    const LOCAL_WALLET = 'nq.coins';
    const wallet = { balance: 0, canClaim: false };

    function loadWallet() {
        if (COINS.user) { Object.assign(wallet, COINS.user); return; }
        let w = null;
        try { w = JSON.parse(localStorage.getItem(LOCAL_WALLET)); } catch (e) { /* private mode */ }
        w = w || { balance: COINS.start, claimed: '' };
        wallet.balance = w.balance;
        wallet.canClaim = w.claimed !== new Date().toISOString().slice(0, 10);
    }

    function saveLocalWallet(claimedToday) {
        if (COINS.user) return;
        try {
            const old = JSON.parse(localStorage.getItem(LOCAL_WALLET) || '{}');
            localStorage.setItem(LOCAL_WALLET, JSON.stringify({ balance: wallet.balance, claimed: claimedToday ? new Date().toISOString().slice(0, 10) : (old.claimed || '') }));
        } catch (e) { /* private mode */ }
    }

    /** Mirrors App\Support\Coins::amount on the server. */
    function coinAmount(table, role, faan, self) {
        const unit = COINS.tables[table] ? COINS.tables[table].unit : 0;
        const pts = 2 ** Math.max(0, Math.min(faan, COINS.faanCap));
        return { win: unit * pts * (self ? 6 : 4), discarder: -unit * pts * 4, paid_self_draw: -unit * pts * 2, forfeit: -unit * 16 }[role] || 0;
    }

    function myRole(r) {
        if (!r || r.draw) return 'none';
        if (r.winner === 0) return 'win';
        if (r.self) return 'paid_self_draw';
        return r.from === 0 ? 'discarder' : 'none';
    }

    function post(url, body) {
        return fetch(url, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content },
            body: JSON.stringify(body || {}),
        }).then((res) => res.json().then((data) => ({ ok: res.ok, data })));
    }

    /** What to report for a finished hand at a coin table (null at the practice table). */
    function coinClaim(r) {
        if (!COINS.tables[S.table]) return null;
        return { table: S.table, role: myRole(r), faan: r && r.score ? r.score.faan : 0, self: !!(r && r.self) };
    }

    /** Settle coins for one reported hand. Returns your change. */
    async function payCoins(c) {
        let amount = coinAmount(c.table, c.role, c.faan, c.self);
        if (!amount) return 0;
        if (COINS.user) {
            try {
                const res = await post(CFG.urls.hand, c);
                if (res.ok) { amount = res.data.amount; wallet.balance = res.data.balance; }
                else toast('Could not save coins: ' + (res.data.message || 'try again'));
            } catch (e) { toast('Offline: coins not saved.'); }
        } else {
            const before = wallet.balance;
            wallet.balance = Math.max(0, before + amount);
            amount = wallet.balance - before;
            saveLocalWallet(false);
        }
        renderWallet();
        return amount;
    }

    /** Leaving a coin-table hand part-way costs a flat forfeit, so quitting never beats losing. */
    function forfeitCost() {
        return midHand() && COINS.tables[S.table] ? -coinAmount(S.table, 'forfeit', 0, false) : 0;
    }

    async function confirmLeave(what) {
        const cost = forfeitCost();
        if (!S || !S.handNo) return true;
        if (!window.confirm(cost ? what + ' You\'ll forfeit ' + fmt(cost) + ' coins for leaving this hand.' : what)) return false;
        if (cost) await payCoins({ table: S.table, role: 'forfeit', faan: 0, self: false });
        clearSave();
        return true;
    }

    async function claimDaily() {
        if (!wallet.canClaim) return toast('Daily bonus already claimed. Come back tomorrow!');
        if (COINS.user) {
            const res = await post(CFG.urls.daily);
            wallet.canClaim = false;
            if (res.ok) { wallet.balance = res.data.balance; toast('+' + fmt(res.data.amount) + ' coins. See you tomorrow!'); }
            else toast(res.data.message || 'Could not claim the bonus.');
        } else {
            wallet.balance += COINS.daily;
            wallet.canClaim = false;
            saveLocalWallet(true);
            toast('+' + fmt(COINS.daily) + ' coins. Sign up to keep them on your account!');
        }
        renderWallet();
    }

    function renderWallet() {
        $('mj-coins').textContent = fmt(wallet.balance);
        $('mj-daily').hidden = !wallet.canClaim;
        const sel = $('mj-table-select');
        for (const opt of sel.options) {
            const t = COINS.tables[opt.value];
            opt.disabled = !!t && wallet.balance < t.min;
        }
        if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) sel.value = 'bamboo';
    }

    /* ---------- game state ---------- */

    let S = null;
    const speed = () => (prefs.fast ? 220 : 650);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    function newGame(rounds) {
        const old = S;
        S = {
            rounds,
            table: $('mj-table-select').value,                    // 1 = East round only, 2 = East + South
            prevWind: 0,
            dealer: 0,
            dealerMoves: 0,            // times the deal has passed on; every 4 the round wind advances
            handNo: 0,
            players: NAMES.map((name, i) => ({ name, human: i === 0, points: 0, hand: [], melds: [], bonus: [], pond: [], seat: 0 })),
        };
        playLoop();
    }

    function remaining() { return S.back - S.front; }

    function drawTile(P, fromBack) {
        for (;;) {
            if (remaining() <= 0) return null;
            const id = fromBack ? S.wall[--S.back] : S.wall[S.front++];
            if (!isBonus(id)) { P.hand.push(id); return id; }
            P.bonus.push(id);
            log(P.name + ' set aside a ' + (id - 136 < 4 ? 'flower' : 'season') + ' and drew a replacement.');
            fromBack = true;
        }
    }

    function visibleCounts() {
        const v = new Array(N).fill(0);
        for (const P of S.players) {
            for (const d of P.pond) v[kindOf(d.id)]++;
            for (const x of P.melds) for (const id of x.tiles) v[kindOf(id)]++;
        }
        return v;
    }

    /* ---------- computer players ---------- */

    function ukeire(c, m, s, seen) {
        let n = 0;
        for (let k = 0; k < N; k++) {
            const left = 4 - c[k] - seen[k];
            if (left <= 0) continue;
            c[k]++;
            if (shanten(c, m) < s) n += left;
            c[k]--;
        }
        return n;
    }

    /** Best tile to throw from P's hand, by shanten, then tile acceptance, then safety. */
    function chooseDiscard(P) {
        const c = counts(P.hand), m = P.melds.length, seen = visibleCounts();
        const danger = S.players.some((o) => o !== P && o.melds.length >= 3);
        const safe = new Set();
        for (const o of S.players) for (const d of o.pond) safe.add(kindOf(d.id));
        let best = null;
        for (let k = 0; k < N; k++) {
            if (!c[k]) continue;
            c[k]--;
            const s = shanten(c, m);
            const uk = ukeire(c, m, s, seen);
            c[k]++;
            const isolated = isHonor(k) ? c[k] === 1 : c[k] === 1 && !c[k - 1] && !c[k + 1] && !(k % 9 >= 2 && c[k - 2]) && !(k % 9 <= 6 && c[k + 2]);
            const score = s * 10000 - uk * 10 - (isolated ? 3 : 0) - (isTerminal(k) ? 1 : 0) + (danger && !safe.has(k) ? 25 : 0);
            if (!best || score < best.score) best = { k, s, score };
        }
        return P.hand.find((id) => kindOf(id) === best.k);
    }

    /** Best shanten P could reach by removing `take` kinds and adding a meld, then discarding. */
    function shantenAfterClaim(P, take) {
        const c = counts(P.hand);
        for (const k of take) c[k]--;
        const m = P.melds.length + 1;
        let best = 9;
        for (let k = 0; k < N; k++) if (c[k]) { c[k]--; best = Math.min(best, shanten(c, m)); c[k]++; }
        return best;
    }

    function aiClaim(P, opts, k) {
        if (opts.win) return { type: 'win' };
        const now = shanten(counts(P.hand), P.melds.length);
        const valuable = k >= 31 || k === 27 + P.seat || k === 27 + S.prevWind;
        if (opts.kong) {
            const c = counts(P.hand); c[k] -= 3;
            if (shanten(c, P.melds.length + 1) <= now) return { type: 'kong' };
        }
        if (opts.pung) {
            const after = shantenAfterClaim(P, [k, k]);
            if (after < now || (valuable && after <= now)) return { type: 'pung' };
        }
        for (const ch of opts.chows) {
            const take = ch.filter((x) => x !== k);
            const after = shantenAfterClaim(P, take);
            if (after < now && after <= 2) return { type: 'chow', chow: ch };
        }
        return null;
    }

    /* ---------- options ---------- */

    function selfKongs(P) {
        const c = counts(P.hand), out = [];
        for (let k = 0; k < N; k++) if (c[k] === 4) out.push({ k, added: false });
        for (const x of P.melds) if (x.type === 'pung' && c[x.kind]) out.push({ k: x.kind, added: true });
        return out;
    }

    function claimOptions(q, id, from) {
        const P = S.players[q], k = kindOf(id), c = counts(P.hand);
        const opts = { win: null, kong: c[k] === 3 && remaining() > 0, pung: c[k] >= 2, chows: [] };
        P.hand.push(id);
        const sc = scoreHand(P, { self: false, lastTile: remaining() === 0 });
        P.hand.pop();
        if (sc && sc.faan >= MIN_FAAN) opts.win = sc;
        if (q === (from + 1) % 4 && k < 27) {
            const r = k % 9;
            if (r >= 2 && c[k - 2] && c[k - 1]) opts.chows.push([k - 2, k - 1, k]);
            if (r >= 1 && r <= 7 && c[k - 1] && c[k + 1]) opts.chows.push([k - 1, k, k + 1]);
            if (r <= 6 && c[k + 1] && c[k + 2]) opts.chows.push([k, k + 1, k + 2]);
        }
        opts.any = !!(opts.win || opts.kong || opts.pung || opts.chows.length);
        return opts;
    }

    function takeKind(P, k) {
        const i = P.hand.findIndex((id) => kindOf(id) === k);
        return P.hand.splice(i, 1)[0];
    }

    /* ---------- the hand ---------- */

    /* ---------- save & resume ---------- */

    const SAVE_KEY = 'nq.classic.save';

    /** Snapshot the game at a safe point so a reload carries on from here. */
    function checkpoint(pos) {
        S.resume = pos;
        try {
            const copy = Object.assign({}, S, { token: null, log: [] });
            localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, S: copy }));
        } catch (e) { /* private mode */ }
    }

    function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

    function loadSave() {
        try {
            const d = JSON.parse(localStorage.getItem(SAVE_KEY));
            if (d && d.v === 1 && d.S && d.S.resume && Array.isArray(d.S.wall)) return d.S;
        } catch (e) { /* corrupt */ }
        return null;
    }

    /** True while a hand is actually being played (not between hands). */
    const midHand = () => !!(S && S.resume && !S.resume.next);

    async function playLoop(resume) {
        const token = (S.token = {});
        let pos = resume && !resume.next ? resume : null;
        if (resume && resume.next && resume.coins) {
            const amt = await payCoins(resume.coins);
            if (amt) toast('Last hand settled: ' + (amt > 0 ? '+' : '−') + fmt(Math.abs(amt)) + ' coins');
        }
        for (;;) {
            const result = await playHand(token, pos);
            pos = null;
            if (S.token !== token) return;
            const over = settle(result);
            const coins = coinClaim(result);
            checkpoint({ next: true, coins });
            if (result) result.coins = coins ? await payCoins(coins) : null;
            if (S.token !== token) return;
            if (over) clearSave(); else checkpoint({ next: true });
            sfx[result && !result.draw ? (result.winner === 0 ? 'win' : 'lose') : 'lose']();
            await showHandResult(result, over);
            if (S.token !== token) return;
            if (over) { showGameOver(); return; }
        }
    }

    async function playHand(token, resume) {
        let cur, needDraw, afterKong, claimFor = null;
        if (resume) {
            ({ cur, needDraw, afterKong } = resume);
            claimFor = resume.claim || null;
            S.log = [];
            log('Welcome back: hand ' + S.handNo + ' resumed.');
        } else {
            S.handNo++;
            S.wall = shuffle(Array.from({ length: 144 }, (_, i) => i));
            S.front = 0; S.back = S.wall.length;
            S.last = null; S.drawn = null; S.log = [];
            S.players.forEach((P, i) => {
                Object.assign(P, { hand: [], melds: [], bonus: [], pond: [], seat: (i - S.dealer + 4) % 4 });
            });
            for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) drawTile(S.players[(S.dealer + i) % 4], false);
            log('Hand ' + S.handNo + '. ' + S.players[S.dealer].name + (S.dealer === 0 ? ' are' : ' is') + ' the dealer (East).');
            cur = S.dealer; needDraw = true; afterKong = false;
        }
        render();

        for (;;) {
            if (S.token !== token) return null;
            if (!claimFor) {
                checkpoint({ cur, needDraw, afterKong });
                const P = S.players[cur];
                if (needDraw) {
                    const id = drawTile(P, afterKong);
                    if (id === null) return { draw: true };
                    S.drawn = P.human ? id : null;
                }
                S.turn = cur;
                render();

                const act = P.human
                    ? await humanTurn(P, { canWin: needDraw, afterKong })
                    : await aiTurn(P, { canWin: needDraw, afterKong });
                if (S.token !== token) return null;

                if (act.type === 'win') return { winner: cur, self: true, score: act.score };
                if (act.type === 'kong') {
                    const tile = takeKind(P, act.k);
                    if (act.added) {
                        const meld = P.melds.find((x) => x.type === 'pung' && x.kind === act.k);
                        meld.type = 'kong'; meld.tiles.push(tile);
                    } else {
                        const tiles = [tile, takeKind(P, act.k), takeKind(P, act.k), takeKind(P, act.k)];
                        P.melds.push({ type: 'kong', kind: act.k, tiles, concealed: true });
                    }
                    log(P.name + ' declared a kong of ' + tileName(act.k) + '.');
                    sfx.call();
                    needDraw = true; afterKong = true;
                    continue;
                }

                // Discard.
                P.hand.splice(P.hand.indexOf(act.id), 1);
                P.hand.sort((a, b) => a - b);
                P.pond.push({ id: act.id });
                S.last = { id: act.id, from: cur };
                S.drawn = null;
                afterKong = false;
                log(P.name + ' discarded ' + tileName(kindOf(act.id)) + '.');
                sfx.discard();
                render();
                claimFor = { from: cur, id: act.id };
                checkpoint({ cur, needDraw: false, afterKong: false, claim: claimFor });
                await sleep(speed() / 2);
                if (S.token !== token) return null;
            }

            const { from, id } = claimFor;
            claimFor = null;
            const D = S.players[from];
            const claim = await resolveClaims(from, id, token);
            if (S.token !== token) return null;
            if (claim) {
                const Q = S.players[claim.p];
                if (claim.type === 'win') {
                    Q.hand.push(id);
                    return { winner: claim.p, self: false, from, score: claim.score };
                }
                D.pond[D.pond.length - 1].claimed = true;
                const k = kindOf(id);
                let tiles;
                if (claim.type === 'chow') tiles = claim.chow.map((x) => (x === k ? id : takeKind(Q, x)));
                else tiles = [id].concat(Array.from({ length: claim.type === 'kong' ? 3 : 2 }, () => takeKind(Q, k)));
                Q.melds.push({ type: claim.type, kind: claim.type === 'chow' ? claim.chow[0] : k, tiles, concealed: false });
                log(Q.name + ' called ' + claim.type + '!');
                flash(claim.p, claim.type);
                sfx.call();
                S.last = null;
                cur = claim.p;
                needDraw = claim.type === 'kong';
                afterKong = needDraw;
                continue;
            }
            cur = (from + 1) % 4;
            needDraw = true;
        }
    }

    async function aiTurn(P, ctx) {
        status(P.name + ' is thinking…');
        await sleep(speed());
        status('');
        if (ctx.canWin) {
            const sc = scoreHand(P, { self: true, afterKong: ctx.afterKong, lastTile: remaining() === 0 });
            if (sc && sc.faan >= MIN_FAAN) return { type: 'win', score: sc };
        }
        const discard = chooseDiscard(P);
        const s = shanten(counts(P.hand.filter((id) => id !== discard)), P.melds.length);
        for (const kg of selfKongs(P)) {
            if (remaining() <= 0) break;
            const c = counts(P.hand);
            c[kg.k] -= kg.added ? 1 : 4;
            if (shanten(c, P.melds.length + (kg.added ? 0 : 1)) <= s) return { type: 'kong', k: kg.k, added: kg.added };
        }
        return { type: 'discard', id: discard };
    }

    async function resolveClaims(from, id, token) {
        const decisions = [];
        for (let d = 1; d < 4; d++) {
            const q = (from + d) % 4, P = S.players[q];
            const opts = claimOptions(q, id, from);
            if (!opts.any) continue;
            const choice = P.human ? await humanClaim(opts, id) : aiClaim(P, opts, kindOf(id));
            if (S.token !== token) return null;
            if (choice) decisions.push(Object.assign({ p: q, order: d }, choice, choice.type === 'win' ? { score: opts.win } : {}));
        }
        const rank = { win: 0, kong: 1, pung: 1, chow: 2 };
        decisions.sort((a, b) => rank[a.type] - rank[b.type] || a.order - b.order);
        return decisions[0] || null;
    }

    /* ---------- settling up ---------- */

    function settle(r) {
        if (!r) return false;
        r.deltas = [0, 0, 0, 0];
        if (!r.draw) {
            const u = unit(r.score.faan);
            if (r.self) {
                for (let i = 0; i < 4; i++) if (i !== r.winner) { r.deltas[i] -= 2 * u; r.deltas[r.winner] += 2 * u; }
            } else {
                r.deltas[r.from] -= 4 * u; r.deltas[r.winner] += 4 * u;
            }
            S.players.forEach((P, i) => { P.points += r.deltas[i]; });
            recordStats(r);
        }
        // The deal stays with a winning dealer, and on a drawn hand.
        if (!r.draw && r.winner !== S.dealer) {
            S.dealer = (S.dealer + 1) % 4;
            S.dealerMoves++;
            if (S.dealerMoves % 4 === 0) S.prevWind++;
        }
        return S.prevWind >= S.rounds || S.handNo >= 16 * S.rounds;
    }

    function recordStats(r) {
        try {
            const st = JSON.parse(localStorage.getItem('nq.classic.stats') || '{}');
            st.hands = (st.hands || 0) + 1;
            if (r.winner === 0) { st.wins = (st.wins || 0) + 1; st.bestFaan = Math.max(st.bestFaan || 0, r.score.faan); }
            localStorage.setItem('nq.classic.stats', JSON.stringify(st));
        } catch (e) { /* private mode */ }
    }

    /* ---------- you ---------- */

    let pending = null;   // the human's current decision: { kind: 'turn' | 'claim', resolve, keys }
    let armed = null;     // tile raised for a two-step discard
    let using = [];       // hand tiles a hovered claim button would use

    function humanTurn(P, ctx) {
        const sc = ctx.canWin ? scoreHand(P, { self: true, afterKong: ctx.afterKong, lastTile: remaining() === 0 }) : null;
        const kongs = remaining() > 0 ? selfKongs(P) : [];
        const buttons = [];
        if (sc && sc.faan >= MIN_FAAN) buttons.push({ label: 'Mahjong! (' + sc.faan + ' faan)', value: { type: 'win', score: sc }, cls: 'btn-gold', key: 'w' });
        for (const kg of kongs) buttons.push({ label: 'Kong ' + tileName(kg.k), value: { type: 'kong', k: kg.k, added: kg.added }, key: 'k', uses: [kg.k] });
        armed = null;
        status(buttons.length ? 'Declare, or pick a tile to discard.' : 'Your turn: ' + (prefs.confirm ? 'tap a tile, then tap it again to discard.' : 'pick a tile to discard.'));
        sfx.turn();
        return new Promise((resolve) => {
            pending = { kind: 'turn', resolve };
            actions(buttons, resolve);
            render();
        });
    }

    function humanClaim(opts, id) {
        const k = kindOf(id);
        // Players can switch off chow prompts; wins, pungs and kongs always ask.
        if (!prefs.chows && !opts.win && !opts.kong && !opts.pung) return Promise.resolve(null);
        const buttons = [];
        if (opts.win) buttons.push({ label: 'Mahjong! (' + opts.win.faan + ' faan)', value: { type: 'win' }, cls: 'btn-gold', key: 'w' });
        if (opts.kong) buttons.push({ label: 'Kong', value: { type: 'kong' }, key: 'k', uses: [k] });
        if (opts.pung) buttons.push({ label: 'Pung', value: { type: 'pung' }, key: 'p', uses: [k] });
        opts.chows.forEach((ch, i) => buttons.push({
            label: 'Chow ' + ch.map((x) => x % 9 + 1).join('-'), value: { type: 'chow', chow: ch }, key: i ? String(i + 1) : 'c',
            uses: ch.filter((x) => x !== k),
        }));
        buttons.push({ label: 'Pass', value: null, key: ' ' });
        statusHtml('Claim ' + tileHtml(id, 'mini') + ' ' + tileName(k) + '?');
        sfx.ping();
        return new Promise((resolve) => {
            pending = { kind: 'claim', resolve };
            actions(buttons, resolve);
            // Show what the first real option would use straight away.
            const first = buttons.find((b) => b.uses);
            using = first ? first.uses : [];
            render();
        });
    }

    const KEY_HINT = { ' ': 'Space', w: 'W', k: 'K', p: 'P', c: 'C', 2: '2', 3: '3' };

    function actions(buttons, resolve) {
        const bar = $('mj-actions');
        pending.keys = {};
        bar.replaceChildren(...buttons.map((btn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn ' + (btn.cls || '');
            b.innerHTML = btn.label.replace(/[<>&]/g, '') + (btn.key && KEY_HINT[btn.key] ? ' <kbd>' + KEY_HINT[btn.key] + '</kbd>' : '');
            const go = () => { finish(); resolve(btn.value); };
            b.addEventListener('click', go);
            if (btn.uses) {
                b.addEventListener('mouseenter', () => { using = btn.uses; render(); });
                b.addEventListener('focus', () => { using = btn.uses; render(); });
            }
            if (btn.key) pending.keys[btn.key] = go;
            return b;
        }));
    }

    function finish() {
        pending = null;
        armed = null;
        using = [];
        $('mj-actions').replaceChildren();
        status('');
        suggestion = null;
    }

    function discard(id) {
        const resolve = pending.resolve;
        finish();
        resolve({ type: 'discard', id });
    }

    function onHandClick(e) {
        const t = e.target.closest('[data-id]');
        if (!t || !pending || pending.kind !== 'turn') return;
        const id = +t.dataset.id;
        if (prefs.confirm && armed !== id) {
            armed = id;
            sfx.click();
            status('Tap ' + tileName(kindOf(id)) + ' again to discard it.');
            return render();
        }
        discard(id);
    }

    /** Your hand in display order: sorted, newest draw last. */
    function handOrder() {
        const me = S.players[0];
        const sorted = me.hand.filter((id) => id !== S.drawn).sort((a, b) => a - b);
        return S.drawn !== null && me.hand.includes(S.drawn) ? sorted.concat(S.drawn) : sorted;
    }

    function onKey(e) {
        if (e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || !pending) return;
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (pending.kind === 'claim') {
            const fn = pending.keys[key] || (key === 'Escape' ? pending.keys[' '] : null);
            if (fn) { e.preventDefault(); fn(); }
            return;
        }
        if (pending.keys[key]) { e.preventDefault(); return pending.keys[key](); }
        const order = handOrder();
        if (key === 'ArrowLeft' || key === 'ArrowRight') {
            e.preventDefault();
            const i = order.indexOf(armed);
            armed = order[i < 0 ? (key === 'ArrowLeft' ? order.length - 1 : 0) : (i + (key === 'ArrowLeft' ? -1 : 1) + order.length) % order.length];
            sfx.click();
            status('Enter discards ' + tileName(kindOf(armed)) + '.');
            render();
        } else if ((key === 'Enter' || key === ' ') && armed !== null) {
            e.preventDefault();
            discard(armed);
        } else if (key === 'h') {
            suggest();
        } else if (key === 'Escape') {
            armed = null; render();
        }
    }

    let suggestion = null;
    function suggest() {
        if (!pending || pending.kind !== 'turn') return toast('Hints are for your turn.');
        suggestion = chooseDiscard(S.players[0]);
        armed = suggestion;
        render();
        toast('Suggested discard: ' + tileName(kindOf(suggestion)) + (prefs.confirm ? '. Tap it again to throw it.' : ''));
    }

    /* ---------- settings & sound ---------- */

    const PREFS_KEY = 'nq.classic.prefs';
    const prefs = Object.assign({
        sound: true,
        fast: false,
        chows: true,
        confirm: window.matchMedia && window.matchMedia('(pointer: coarse)').matches,
    }, (() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { return {}; } })());
    const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

    let audio = null;
    function tone(freq, start, dur, type, gain) {
        if (!prefs.sound) return;
        try {
            audio = audio || new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state === 'suspended') audio.resume();
            const t0 = audio.currentTime + start, osc = audio.createOscillator(), g = audio.createGain();
            osc.type = type || 'sine';
            osc.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g).connect(audio.destination);
            osc.start(t0); osc.stop(t0 + dur + 0.02);
        } catch (e) { /* no audio */ }
    }
    const sfx = {
        click: () => tone(900, 0, 0.05, 'triangle', 0.04),
        discard: () => { tone(220, 0, 0.08, 'square', 0.03); tone(140, 0.02, 0.1, 'triangle', 0.05); },
        turn: () => tone(660, 0, 0.12, 'sine', 0.05),
        ping: () => { tone(740, 0, 0.1, 'sine', 0.05); tone(990, 0.08, 0.12, 'sine', 0.04); },
        call: () => { tone(392, 0, 0.18, 'triangle', 0.07); tone(523, 0, 0.18, 'triangle', 0.06); tone(659, 0.05, 0.22, 'triangle', 0.05); },
        win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, 'triangle', 0.07)),
        lose: () => { tone(330, 0, 0.25, 'sine', 0.05); tone(262, 0.18, 0.35, 'sine', 0.05); },
    };

    /** Tiles that would complete your hand right now (shown when you're one away). */
    function waits(P) {
        const c = counts(P.hand), m = P.melds.length;
        if (P.hand.length !== 13 - 3 * m || shanten(c, m) !== 0) return [];
        const out = [];
        for (let k = 0; k < N; k++) { if (c[k] >= 4) continue; c[k]++; if (shanten(c, m) === -1) out.push(k); c[k]--; }
        return out;
    }

    /* ---------- rendering ---------- */

    const tileHtml = (id, cls) => `<span class="mj-tile ${cls || ''}" data-id="${id}" title="${isBonus(id) ? (id - 136 < 4 ? 'Flower' : 'Season') : tileName(kindOf(id))}">${window.NQTiles.art(face(id))}</span>`;
    const backHtml = () => '<span class="mj-tile mj-back"></span>';

    function meldHtml(x) {
        return '<span class="mj-meld">' + x.tiles.map((id, i) => (x.concealed && (i === 0 || i === 3) ? backHtml() : tileHtml(id))).join('') + '</span>';
    }

    function render() {
        if (!S || !S.wall) return;
        const POS = ['bottom', 'right', 'top', 'left'];
        S.players.forEach((P, i) => {
            const area = $('mj-p' + i);
            area.classList.toggle('turn', S.turn === i);
            area.querySelector('.mj-name').innerHTML = '<span class="mj-wind" title="Seat wind">' + WIND_CH[P.seat] + '</span> ' + P.name
                + (S.dealer === i ? ' <span class="mj-dealer" title="Dealer">D</span>' : '') + ' <span class="mj-pts">' + P.points + '</span>';
            area.querySelector('.mj-melds').innerHTML = P.melds.map(meldHtml).join('') + P.bonus.map((id) => tileHtml(id, 'mj-bonus')).join('');
            if (!P.human) area.querySelector('.mj-hidden').innerHTML = P.hand.map(backHtml).join('');
            $('mj-pond' + i).innerHTML = P.pond.map((d, j) => tileHtml(d.id, (d.claimed ? 'claimed ' : '') + (S.last && S.last.from === i && j === P.pond.length - 1 ? 'last' : ''))).join('');
            area.dataset.pos = POS[i];
        });

        const me = S.players[0];
        // Highlight the tiles a claim would use: every tile of the kind for a pung/kong, one of each for a chow.
        const order = handOrder(), drawnLast = S.drawn !== null && me.hand.includes(S.drawn);
        const use = new Set(), want = using.length > 1 ? using.slice() : null;
        for (const id of order) {
            const k = kindOf(id);
            if (!want) { if (using.length && k === using[0]) use.add(id); continue; }
            const i = want.indexOf(k);
            if (i >= 0) { use.add(id); want.splice(i, 1); }
        }
        const cls = (id) => [id === suggestion ? 'suggest' : '', id === armed ? 'armed' : '', use.has(id) ? 'use' : ''].join(' ');
        $('mj-hand').innerHTML = order.map((id, i) => (drawnLast && i === order.length - 1 ? '<span class="mj-gap"></span>' : '') + tileHtml(id, cls(id) + (id === S.drawn ? ' drawn' : ''))).join('');
        $('mj-hand').classList.toggle('active', !!(pending && pending.kind === 'turn'));

        $('mj-wall').textContent = remaining();
        $('mj-round').textContent = WINDS[Math.min(S.prevWind, 3)] + ' round · hand ' + S.handNo;
        $('mj-round-wind').textContent = WIND_CH[Math.min(S.prevWind, 3)];

        const w = waits(me);
        $('mj-waits').hidden = !w.length;
        if (w.length) $('mj-waits').innerHTML = 'Ready! Waiting on ' + w.map((k) => tileHtml(k * 4, 'mini')).join('');
    }

    function status(msg) { $('mj-status').textContent = msg; }
    function statusHtml(html) { $('mj-status').innerHTML = html; }

    function log(msg) {
        S.log.push(msg);
        $('mj-log').textContent = msg;
    }

    function flash(p, type) {
        const el = $('mj-p' + p).querySelector('.mj-call');
        el.textContent = type.toUpperCase() + '!';
        el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    }

    let toastTimer = 0;
    function toast(msg) {
        const t = $('mj-toast');
        t.textContent = msg; t.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
    }

    function showHandResult(r, over) {
        const d = $('mj-result');
        let html;
        if (!r || r.draw) {
            html = '<h2>Drawn hand</h2><p class="muted">The wall ran out with no winner. The dealer deals again.</p>';
        } else {
            const W = S.players[r.winner];
            html = '<h2>' + (r.winner === 0 ? 'You win!' : W.name + ' wins') + '</h2>'
                + '<p class="muted">' + (r.self ? 'Self-drawn' : 'On ' + S.players[r.from].name + '\'s discard') + ' · ' + r.score.faan + ' faan</p>'
                + '<div class="mj-result-hand">' + W.melds.map(meldHtml).join('') + '<span class="mj-meld">' + W.hand.slice().sort((a, b) => a - b).map((id) => tileHtml(id)).join('') + '</span></div>'
                + '<dl class="breakdown">' + r.score.items.map(([k, f]) => '<div><dt>' + k + '</dt><dd>' + f + '</dd></div>').join('')
                + '<div><dt><strong>Total</strong> (max ' + LIMIT + ')</dt><dd><strong>' + r.score.faan + '</strong></dd></div></dl>';
        }
        if (r && r.coins !== null && r.coins !== undefined) {
            const t = COINS.tables[S.table];
            html += '<p class="mj-coin-line ' + (r.coins > 0 ? 'up' : r.coins < 0 ? 'down' : '') + '">🪙 '
                + (r.coins > 0 ? '+' + fmt(r.coins) + ' coins' : r.coins < 0 ? '−' + fmt(-r.coins) + ' coins' : 'No change')
                + ' <small>' + t.name + ' · ' + fmt(t.unit) + ' per point · balance ' + fmt(wallet.balance) + '</small></p>';
            if (!COINS.user && r.coins > 0) html += '<p class="muted center"><a href="' + CFG.urls.register + '">Sign up</a> to bank your coins and join the coin leaderboard.</p>';
            if (wallet.balance === 0) html += '<p class="muted center">Out of coins! ' + (wallet.canClaim ? 'Grab your daily bonus.' : 'Your daily bonus is back tomorrow, or switch to the Practice table.') + '</p>';
        }
        html += '<table class="table mj-scores"><tbody>' + S.players.map((P, i) => '<tr><td>' + P.name + '</td><td class="num">'
            + (r && r.deltas && r.deltas[i] ? (r.deltas[i] > 0 ? '+' : '') + r.deltas[i] : '') + '</td><td class="num"><strong>' + P.points + '</strong></td></tr>').join('') + '</tbody></table>';
        $('mj-result-body').innerHTML = html;
        $('mj-next').textContent = over ? 'See final scores' : 'Next hand';
        d.showModal();
        return new Promise((resolve) => { $('mj-next').onclick = () => { d.close(); resolve(); }; });
    }

    function showGameOver() {
        const ranked = S.players.slice().sort((a, b) => b.points - a.points);
        const youFirst = ranked[0].human;
        $('mj-result-body').innerHTML = '<h2>' + (youFirst ? '🏆 You won the game!' : ranked[0].name + ' wins the game') + '</h2>'
            + '<table class="table mj-scores"><tbody>' + ranked.map((P, i) => '<tr><td>' + (i + 1) + '. ' + P.name + '</td><td class="num"><strong>' + P.points + '</strong></td></tr>').join('') + '</tbody></table>';
        $('mj-next').textContent = 'New game';
        $('mj-next').onclick = () => { $('mj-result').close(); newGame(S.rounds); };
        $('mj-result').showModal();
    }

    /* ---------- wiring ---------- */

    $('mj-hand').addEventListener('click', onHandClick);
    $('mj-daily').addEventListener('click', claimDaily);
    $('mj-table-select').addEventListener('change', async () => {
        if (S && !(await confirmLeave('Switch tables? This game ends and a new one starts.'))) { $('mj-table-select').value = S.table; return; }
        finish();
        newGame(+$('mj-rounds').value || 1);
    });
    $('mj-suggest').addEventListener('click', suggest);
    $('mj-new').addEventListener('click', async () => {
        if (S && !(await confirmLeave('Abandon this game and start a new one?'))) return;
        finish();
        newGame(+$('mj-rounds').value || 1);
    });
    for (const [id, key, after] of [['mj-fast', 'fast'], ['mj-sound', 'sound'], ['mj-chows', 'chows'], ['mj-confirm', 'confirm', () => { armed = null; render(); }]]) {
        const box = $(id);
        box.checked = !!prefs[key];
        box.addEventListener('change', () => { prefs[key] = box.checked; savePrefs(); if (after) after(); });
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', (e) => { const m = $('mj-menu'); if (m.open && !m.contains(e.target)) m.open = false; });
    $('mj-help-btn').addEventListener('click', () => $('mj-help').showModal());
    $('mj-help-close').addEventListener('click', () => $('mj-help').close());
    window.addEventListener('resize', render);

    let seen = false;
    try { seen = !!localStorage.getItem('nq.classic.help'); localStorage.setItem('nq.classic.help', '1'); } catch (e) { /* ignore */ }
    loadWallet();
    try { const t = localStorage.getItem('nq.classic.table'); if (t) $('mj-table-select').value = t; } catch (e) { /* ignore */ }
    $('mj-table-select').addEventListener('change', () => { try { localStorage.setItem('nq.classic.table', $('mj-table-select').value); } catch (e) { /* ignore */ } });
    renderWallet();
    const saved = loadSave();
    if (saved) {
        S = saved;
        $('mj-table-select').value = S.table;
        $('mj-rounds').value = String(S.rounds);
        render();
        playLoop(S.resume);
    } else {
        newGame(1);
    }
    if (!seen) $('mj-help').showModal();

    // Exposed for tests in the browser console.
    window.NQClassic = { shanten, counts, scoreHand, decompositions, coinAmount, wallet, state: () => S };
})();
