/**
 *------
 * BGA framework: Gregory Isabelli & Emmanuel Colin & BoardGameArena
 * Tanimos implementation : © Jeff Mlakar
 *
 * This code has been produced on the BGA studio platform for use on http://boardgamearena.com.
 * See http://en.boardgamearena.com/#!doc/Studio for more information.
 * -----
 *
 * Game.js: the interface. It draws the table from gamedatas, lets the active player choose,
 * and plays the server's notifications. The server decides everything (see modules/php).
 *
 * Files: geo.js (exact geometry and rules, twin of modules/php/Geo), render.js (SVG drawing),
 * boardview.js (the pannable, zoomable, rotatable table), bot.js (move suggestions for testing).
 */
import * as G from './geo.js';
import * as Rn from './render.js';
import { BoardView } from './boardview.js';
import * as Bot from './bot.js';

const PREF_STYLE = 100;       // 1 black and white, 2 colour
const PREF_WHEEL = 101;       // 1 the wheel zooms the table, 2 the wheel scrolls the page
const ORIGIN = [0, 0, 0, 0];

/** One class per server state: they only forward to the Game object, which owns the DOM. */
class PlacePiece {
    constructor(game, bga) { this.game = game; this.bga = bga; }
    onEnteringState(args, isCurrentPlayerActive) { this.game.enterPlace(args, isCurrentPlayerActive); }
    onLeavingState() { this.game.leaveTurnState(); }
}
class DraftPiece {
    constructor(game, bga) { this.game = game; this.bga = bga; }
    onEnteringState(args, isCurrentPlayerActive) { this.game.enterDraft(args, isCurrentPlayerActive); }
    onLeavingState() { this.game.leaveTurnState(); }
}

class ChooseRefill {
    constructor(game, bga) { this.game = game; this.bga = bga; }
    onEnteringState(args, isCurrentPlayerActive) { this.game.enterRefill(args, isCurrentPlayerActive); }
    onLeavingState() { this.game.leaveRefill(); }
}

export class Game {
    /** @param {Bga} bga */
    constructor(bga) {
        this.bga = bga;
        this.bga.states.register('PlacePiece', new PlacePiece(this, bga));
        this.bga.states.register('DraftPiece', new DraftPiece(this, bga));
        this.bga.states.register('ChooseRefill', new ChooseRefill(this, bga));
        // exposed for tests and for driving the game from the browser console
        this.geo = G;
        this.bot = Bot;
        window.tanimos = this;
    }

    // =========================================================================================
    // Setup
    // =========================================================================================

    setup(gamedatas) {
        this.gamedatas = gamedatas;
        this.pieceNames = {
            S: _('small triangle'), M: _('medium triangle'), L: _('large triangle'), Q: _('square'), P: _('parallelogram'),
        };
        this.kindNames = { exact: _('exact'), outline: _('outline'), mirror: _('mirror') };
        this.cardLabels = { outline: _('Outline'), exact: _('Exact'), mirror: _('Mirror') };
        this.goals = {};
        for (const id in gamedatas.goalDefs) this.goals[id] = Rn.goalFromServer(id, gamedatas.goalDefs[id]);
        this.mode = null;          // what the current player may do now: 'place' | 'discard' | 'draft' | null
        this.sel = null;           // the shape being placed
        this.oriByType = {};       // remembered orientation per shape type
        this.candCache = {};
        this.oriCache = {};
        this.goalRot = {};         // goal id -> how its owner has turned the card (0..7)
        for (const id in gamedatas.goalRot || {}) this.goalRot[id] = Number(gamedatas.goalRot[id]) || 0;

        const me = this.bga.players.getCurrentPlayerId();
        this.myId = this.bga.players.isCurrentPlayerSpectator() ? null : me;
        const all = Object.values(gamedatas.players).sort((a, b) => a.no - b.no);
        // seat order starting with the viewer
        const start = Math.max(0, all.findIndex((p) => Number(p.id) === Number(this.myId)));
        this.players = all.slice(start).concat(all.slice(0, start));
        this.playerByNo = {};
        for (const p of all) this.playerByNo[p.no] = p;

        this.buildDom(all);
        this.board = new G.Board();
        for (const p of gamedatas.board) this.addBoardPiece(p, false);
        if (gamedatas.board.length) this.view.markLast(gamedatas.board[gamedatas.board.length - 1].id);
        for (const p of gamedatas.offer) this.offerSlot(p.arg).appendChild(this.pieceEl(p));
        for (const p of all) {
            for (const pc of p.cache) this.cacheEl(p.id).appendChild(this.pieceEl(pc));
            for (const id of p.goals) this.goalsEl(p.id).appendChild(this.goalEl(id, p.id));
            for (const s of p.scored) this.scoredEl(p.id).appendChild(this.scoredGoalEl(s));
            this.track.setScore(p.no, Number(p.score) || 0);
            this.updatePanel(p.id);
        }
        this.setDeckCount(gamedatas.deckCount);
        this.setBag(gamedatas.bag);

        this.applyStylePref();
        this.bga.userPreferences.onChange = (id) => { if (Number(id) === PREF_STYLE) this.applyStylePref(); };
        // capture phase: the site itself listens to Enter (it opens the chat)
        document.addEventListener('keydown', (e) => this.onKey(e), true);
        // the SVG has no size until it is laid out
        requestAnimationFrame(() => this.view.fit());
        setTimeout(() => this.view.fit(), 400);

        this.bga.notifications.setupPromiseNotifications();
    }

    buildDom(all) {
        const area = this.bga.gameArea.getElement();
        area.insertAdjacentHTML('beforeend', `
            <div id="tnm-root" class="tnm-root">
              <div class="tnm-bar" id="tnm-bar">
                <div class="tnm-box tnm-offer">
                  <div class="tnm-box-title">${_('Shapes to take')}</div>
                  <div class="tnm-offer-slots" id="tnm-offer">
                    <div class="tnm-slot" id="tnm-offer-1" data-slot="1"></div>
                    <div class="tnm-slot" id="tnm-offer-2" data-slot="2"></div>
                    <div class="tnm-slot" id="tnm-offer-3" data-slot="3"></div>
                  </div>
                  <div class="tnm-bag" id="tnm-bag"></div>
                </div>
              </div>
              <div class="tnm-top">
                <div class="tnm-board-wrap" id="tnm-board-wrap">
                  <div class="tnm-controls" id="tnm-controls">
                    <button type="button" data-act="in" title="${_('Zoom in')}">+</button>
                    <button type="button" data-act="out" title="${_('Zoom out')}">&minus;</button>
                    <button type="button" data-act="ccw" title="${_('Turn the table to the left')}">&#x21BA;</button>
                    <button type="button" data-act="cw" title="${_('Turn the table to the right')}">&#x21BB;</button>
                    <button type="button" data-act="fit" title="${_('Show the whole table')}">&#x26F6;</button>
                    <button type="button" data-act="style" class="tnm-style-btn" title="${_('Switch between colour and black and white')}"><span></span></button>
                  </div>
                  <div class="tnm-piece-controls" id="tnm-piece-controls" hidden>
                    <button type="button" data-act="ccw" title="${_('Turn left (key: Shift+R)')}">&#x21BA;</button>
                    <button type="button" data-act="cw" title="${_('Turn right (key: R)')}">&#x21BB;</button>
                    <button type="button" data-act="flip" title="${_('Flip over (key: F)')}">&#x21C4;</button>
                    <button type="button" data-act="ok" class="tnm-pctl-ok" title="${_('Confirm (key: Enter)')}">&#x2713;</button>
                    <button type="button" data-act="cancel" class="tnm-pctl-cancel" title="${_('Cancel (key: Esc)')}">&#x2715;</button>
                  </div>
                </div>
                <div class="tnm-side">
                  <div class="tnm-box tnm-trackbox">
                    <div class="tnm-box-title">${_('Score')}</div>
                    <div id="tnm-track"></div>
                    <div class="tnm-deck" id="tnm-deck"></div>
                  </div>
                </div>
              </div>
              <div class="tnm-players" id="tnm-players"></div>
            </div>`);
        this.root = document.getElementById('tnm-root');

        this.view = new BoardView(document.getElementById('tnm-board-wrap'), {
            onClick: (w) => this.onBoardClick(w),
            onHover: (w) => this.onBoardHover(w),
            wheelZooms: () => this.bga.userPreferences.get(PREF_WHEEL) != 2,
            onViewChange: () => this.placePieceControls(),
            hitGhost: (w) => this.hitGhost(w),
            onGhostDrag: (w, from) => this.onGhostDrag(w, from),
            onGhostDrop: (w, from) => { if (!this.sel) return; this.onGhostDrag(w, from); this.dropAt(this.sel.target); },
            onGhostClick: (w) => this.pickUp(w),
        });
        // the controls around the shape being placed
        this.pieceControls = document.getElementById('tnm-piece-controls');
        this.pieceControls.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b || b.disabled) return;
            ({ ccw: () => this.rotateSelection(-1), cw: () => this.rotateSelection(1), flip: () => this.flipSelection(), ok: () => this.confirmPlacement(), cancel: () => this.cancelSelection() })[b.dataset.act]();
        });
        document.getElementById('tnm-controls').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            ({ in: () => this.view.zoomBy(1.25), out: () => this.view.zoomBy(0.8), ccw: () => this.view.rotateBy(-1), cw: () => this.view.rotateBy(1), fit: () => this.view.fit(this.sel && this.sel.pending ? [this.sel.pending] : []), style: () => this.toggleStyle() })[b.dataset.act]();
        });

        const target = Number(this.gamedatas.target);
        this.track = Rn.scoreTrack(target + 3, target, all.map((p) => ({ no: p.no, color: p.color })));
        document.getElementById('tnm-track').appendChild(this.track.el);

        // the viewer's own shapes and cards sit above the table, next to the offer; the others below
        for (const p of this.players) {
            const mine = Number(p.id) === Number(this.myId);
            document.getElementById(mine ? 'tnm-bar' : 'tnm-players').insertAdjacentHTML('beforeend', `
                <div class="tnm-player${Number(p.id) === Number(this.myId) ? ' tnm-player-me' : ''}" id="tnm-player-${p.id}" style="--tnm-pcolor:#${p.color}">
                  <div class="tnm-player-head">
                    <span class="tnm-marker" id="tnm-marker-${p.id}"></span>
                    <span class="tnm-name" style="color:#${p.color}">${p.name}</span>
                  </div>
                  <div class="tnm-zone"><div class="tnm-zone-title">${_('Shapes')}</div><div class="tnm-cache" id="tnm-cache-${p.id}"></div></div>
                  <div class="tnm-zone"><div class="tnm-zone-title">${_('Goal cards')}</div><div class="tnm-goals" id="tnm-goals-${p.id}"></div></div>
                  <div class="tnm-zone tnm-zone-scored"><div class="tnm-zone-title">${_('Completed')}</div><div class="tnm-scored" id="tnm-scored-${p.id}"></div></div>
                </div>`);
            document.getElementById(`tnm-marker-${p.id}`).appendChild(Rn.markerSvg(p.no, p.color));
            this.bga.playerPanels.getElement(Number(p.id)).insertAdjacentHTML('beforeend', `
                <div class="tnm-panel"><span class="tnm-marker" id="tnm-panel-marker-${p.id}"></span>
                <span>${_('Goal cards completed:')} <b id="tnm-panel-goals-${p.id}">0</b></span></div>`);
            document.getElementById(`tnm-panel-marker-${p.id}`).appendChild(Rn.markerSvg(p.no, p.color));
        }
        // one listener for every shape outside the table
        this.root.addEventListener('click', (e) => {
            const turn = e.target.closest('.tnm-card-rot button');
            if (turn) { this.turnGoal(Number(turn.closest('.tnm-goal-slot').dataset.goal), Number(turn.dataset.dir)); return; }
            const pc = e.target.closest('.tnm-pc');
            if (pc && this.root.contains(pc)) this.onPieceClick(pc);
        });
    }

    /** The switch on the table between colour and black and white (same as the preference in the menu). */
    toggleStyle() {
        this.bga.userPreferences.set(PREF_STYLE, this.bga.userPreferences.get(PREF_STYLE) == 2 ? 1 : 2);
        this.applyStylePref();
    }

    applyStylePref() {
        // on <html>, so that tooltips and status bar buttons (outside the game area) follow too
        document.documentElement.classList.toggle('tnm-style-colour', this.bga.userPreferences.get(PREF_STYLE) == 2);
    }

    // =========================================================================================
    // Elements
    // =========================================================================================

    cacheEl(playerId) { return document.getElementById(`tnm-cache-${playerId}`); }
    goalsEl(playerId) { return document.getElementById(`tnm-goals-${playerId}`); }
    scoredEl(playerId) { return document.getElementById(`tnm-scored-${playerId}`); }
    offerSlot(slot) { return document.getElementById(`tnm-offer-${slot}`); }
    playerIdOfNo(no) { return Number(this.playerByNo[no].id); }

    /** A shape outside the table (in a cache or on offer). */
    pieceEl(piece) {
        const el = document.createElement('div');
        el.className = 'tnm-pc';
        el.id = `tnm-pc-${piece.id}`;
        el.dataset.id = piece.id;
        el.dataset.type = piece.t;
        el.title = this.pieceNames[piece.t];
        el.appendChild(Rn.pieceIcon(piece.t));
        return el;
    }

    /** A goal card in a player's hand; the viewer's own cards get buttons to turn them. */
    goalEl(goalId, playerId = null) {
        const goal = this.goals[goalId];
        const card = Rn.goalCard(goal, this.cardLabels);
        card.id = `tnm-goal-${goalId}`;
        // the card lies in a place of its own, in which the whole card turns like a card on a table
        const el = document.createElement('div');
        el.className = 'tnm-goal-slot';
        el.dataset.goal = goalId;
        el.appendChild(card);
        if (playerId !== null && this.myId !== null && Number(playerId) === Number(this.myId)) {
            el.insertAdjacentHTML('beforeend', `<div class="tnm-card-rot">
                <button type="button" data-dir="-1" title="${_('Turn this card to the left')}">&#x21BA;</button>
                <button type="button" data-dir="1" title="${_('Turn this card to the right')}">&#x21BB;</button></div>`);
        }
        this.showGoalRot(card, this.goalRot[goalId] || 0, 0);
        this.bga.gameui.addTooltipHtml(card.id, this.goalTooltip(goal));
        return el;
    }
    /** Turn the card element; `from` is its previous step, so that it turns the short way round. */
    showGoalRot(card, rot, from) {
        const turns = Number(card.dataset.turns || 0) + ((((rot - from) % 8) + 12) % 8) - 4;
        card.dataset.turns = turns;
        card.dataset.rot = rot % 4;
        card.style.rotate = `${45 * turns}deg`;
    }

    /** Turn one of my goal cards: shown at once, and sent to the server so that everyone sees it. */
    turnGoal(goalId, dir) {
        const rot = ((((this.goalRot[goalId] || 0) + dir) % 8) + 8) % 8;
        this.setGoalRot(goalId, rot);
        // quick clicks: one request at a time, and only the latest position of each card is sent
        this.rotWant = this.rotWant || {};
        this.rotWant[goalId] = rot;
        if (!this.rotBusy) this.sendGoalRots();
    }
    async sendGoalRots() {
        this.rotBusy = true;
        try {
            for (let ids = Object.keys(this.rotWant); ids.length; ids = Object.keys(this.rotWant)) {
                const goalId = Number(ids[0]), rot = this.rotWant[goalId];
                delete this.rotWant[goalId];
                await this.bga.actions.performAction('actRotateGoal', { goalId, rot }, { checkAction: false, checkPossibleActions: false, lock: false });
            }
        } catch (e) {
            this.rotWant = {};   // e.g. the card was just scored: nothing to turn any more
        }
        this.rotBusy = false;
    }
    setGoalRot(goalId, rot) {
        const from = this.goalRot[goalId] || 0;
        if (from === rot) return;
        this.goalRot[goalId] = rot;
        const el = document.getElementById(`tnm-goal-${goalId}`);
        if (el && !el.classList.contains('tnm-card-small')) this.showGoalRot(el, rot, from);
    }

    goalTooltip(goal, scored = null) {
        const big = Rn.goalCard(goal, this.cardLabels);
        big.classList.add('tnm-card-big');
        const wrap = document.createElement('div');
        wrap.className = 'tnm-tooltip';
        wrap.appendChild(big);
        const line = (label, pts, text) => `<div><b>${label}: ${pts}</b> &ndash; ${text}</div>`;
        wrap.insertAdjacentHTML('beforeend', `<div class="tnm-tooltip-text">
            ${scored ? `<div class="tnm-tooltip-scored">${_('Completed')}: <b>${this.kindNames[scored.kind]}, +${scored.points}</b></div>` : ''}
            <div>${_('You score this card when the shape YOU place completes its figure somewhere on the table, turned any way.')}</div>
            ${line(this.cardLabels.exact, goal.exact, _('the same shapes in the same arrangement'))}
            ${line(this.cardLabels.outline, goal.outline, _('the same silhouette made of other shapes'))}
            ${line(this.cardLabels.mirror, goal.mirror, _('the mirror image of the figure or of its silhouette'))}
          </div>`);
        return wrap.outerHTML;
    }

    scoredGoalEl(s) {
        const el = Rn.goalCard(this.goals[s.id], this.cardLabels, { small: true });
        el.id = `tnm-goal-${s.id}`;
        el.insertAdjacentHTML('beforeend', `<div class="tnm-card-badge">+${s.points}</div>`);
        this.bga.gameui.addTooltipHtml(el.id, this.goalTooltip(this.goals[s.id], s));
        return el;
    }

    updatePanel(playerId) {
        const n = this.scoredEl(playerId).children.length;
        const el = document.getElementById(`tnm-panel-goals-${playerId}`);
        if (el) el.textContent = n;
    }

    setDeckCount(n) {
        document.getElementById('tnm-deck').textContent = _('Goal cards left: ${n}').replace('${n}', n);
    }

    /** Contents of the bag (table option "Bag"): { S: n, ... } or null when there is no bag. */
    setBag(counts) {
        const el = document.getElementById('tnm-bag');
        el.replaceChildren();
        if (!counts) return;
        const total = G.TYPES.reduce((a, t) => a + Number(counts[t] || 0), 0);
        el.insertAdjacentHTML('beforeend', `<span class="tnm-bag-title">${total ? _('In the bag:') : _('The bag is empty: it is refilled at the next draw')}</span>`);
        for (const t of G.TYPES) {
            if (!Number(counts[t])) continue;
            const item = document.createElement('span');
            item.className = 'tnm-bag-item';
            item.title = this.pieceNames[t];
            item.appendChild(Rn.pieceIcon(t));
            item.insertAdjacentHTML('beforeend', `<b>${counts[t]}</b>`);
            el.appendChild(item);
        }
    }

    addBoardPiece(p, animate) {
        const shape = G.makePiece(p.t, p.ori, p.pos, p.id);
        this.board.add(shape);
        this.view.addPiece(shape, { animate });
        return shape;
    }

    // =========================================================================================
    // States
    // =========================================================================================

    isMyTurn() { return this.bga.players.isCurrentPlayerActive(); }

    enterPlace(args, active) {
        this.placeArgs = args || { placeable: {}, stuck: false };
        this.mode = active ? (this.placeArgs.stuck ? 'discard' : 'place') : null;
        this.sel = null;
        if (active) {
            for (const el of this.cacheEl(this.myId).querySelectorAll('.tnm-pc')) {
                const ok = this.mode === 'discard' || this.placeArgs.placeable[el.dataset.id];
                el.classList.toggle('tnm-selectable', !!ok);
                el.classList.toggle('tnm-unplaceable', !ok);
            }
        }
        this.refreshStatus();
    }

    enterDraft(args, active) {
        this.draftArgs = args || { chooseReplacement: true, setup: false, supplyMode: 1 };
        this.mode = active ? 'draft' : null;
        this.draftSlot = null;
        if (active) for (const el of document.querySelectorAll('#tnm-offer .tnm-pc')) el.classList.add('tnm-selectable');
        this.refreshStatus();
    }

    /** Table option "Draw two, offer one": the two drawn shapes wait in the empty place of the offer. */
    enterRefill(args, active) {
        this.refillArgs = args || { slot: 0, types: [] };
        this.mode = active ? 'refill' : null;
        const slot = this.offerSlot(this.refillArgs.slot);
        if (slot) {
            slot.querySelectorAll('.tnm-candidates').forEach((e) => e.remove());
            const box = document.createElement('div');
            box.className = 'tnm-candidates';
            this.refillArgs.types.forEach((t, i) => {
                const c = document.createElement('div');
                c.className = 'tnm-candidate' + (active ? ' tnm-selectable' : '');
                c.title = this.pieceNames[t];
                c.dataset.choice = i;
                c.appendChild(Rn.pieceIcon(t));
                if (active) c.addEventListener('click', () => this.chooseRefill(i));
                box.appendChild(c);
            });
            slot.appendChild(box);
        }
        this.refreshStatus();
    }
    leaveRefill() {
        this.mode = null;
        this.root.querySelectorAll('.tnm-candidates').forEach((e) => e.remove());
    }
    chooseRefill(choice) {
        if (this.mode !== 'refill') return;
        this.bga.actions.performAction('actRefill', { choice });
    }

    leaveTurnState() {
        this.mode = null;
        this.sel = null;
        this.draftSlot = null;
        this.view.setGhost(null);
        this.placePieceControls();
        for (const el of this.root.querySelectorAll('.tnm-selectable, .tnm-selected, .tnm-unplaceable')) el.classList.remove('tnm-selectable', 'tnm-selected', 'tnm-unplaceable');
    }

    /** Title and buttons of the status bar for the current step. */
    refreshStatus() {
        const sb = this.bga.statusBar;
        sb.removeActionButtons();
        const state = this.bga.states.getCurrentMainStateName();
        if (state === 'PlacePiece') {
            if (this.mode === 'discard') {
                sb.setTitle(_('None of your shapes fits on the table: ${you} must discard one'));
                if (this.sel) {
                    sb.addActionButton(_('Discard the ${shape}').replace('${shape}', this.pieceNames[this.sel.t]), () => this.bga.actions.performAction('actDiscard', { pieceId: this.sel.id }), { color: 'alert' });
                    sb.addActionButton(_('Cancel'), () => this.cancelSelection(), { color: 'secondary' });
                }
            } else if (this.mode === 'place') {
                if (!this.sel) {
                    sb.setTitle(_('${you} must choose one of your shapes and place it on the table'));
                } else {
                    const hint = this.sel.locked ? this.goalHint() : null;
                    if (hint) sb.setTitle(_('Place the ${shape} here? It completes a goal card: +${points}'), { shape: this.pieceNames[this.sel.t], points: hint });
                    else if (this.sel.locked) sb.setTitle(_('Place the ${shape} here?'), { shape: this.pieceNames[this.sel.t] });
                    else if (this.sel.dropped) sb.setTitle(_('The ${shape} does not fit there: turn it, drag it, or click another place'), { shape: this.pieceNames[this.sel.t] });
                    else sb.setTitle(_('${you} must put the ${shape} against a shape on the table: click where it should go'), { shape: this.pieceNames[this.sel.t] });
                    sb.addActionButton('&#x21BA;', () => this.rotateSelection(-1), { color: 'secondary', title: _('Turn left (key: Shift+R)') });
                    sb.addActionButton('&#x21BB;', () => this.rotateSelection(1), { color: 'secondary', title: _('Turn right (key: R)') });
                    if (this.sel.t === 'P') sb.addActionButton(_('Flip'), () => this.flipSelection(), { color: 'secondary', title: _('Flip over (key: F)') });
                    sb.addActionButton(_('Confirm'), () => this.confirmPlacement(), { disabled: !this.sel.locked, id: 'tnm-confirm' });
                    sb.addActionButton(_('Cancel'), () => this.cancelSelection(), { color: 'secondary' });
                }
            } else {
                sb.setTitle(_('${actplayer} must place a shape'));
            }
        } else if (state === 'DraftPiece') {
            if (this.mode !== 'draft') {
                sb.setTitle(_('${actplayer} must take a shape'));
            } else if (this.draftSlot === null) {
                sb.setTitle(this.draftArgs.setup ? _('${you} must take a shape to fill your cache') : _('${you} must take a new shape'));
            } else if (this.draftArgs.chooseReplacement) {
                sb.setTitle(_('${you} must choose the shape that takes its place'));
                for (const t of G.TYPES) {
                    const b = sb.addActionButton('', () => this.bga.actions.performAction('actDraft', { slot: this.draftSlot, replacement: t }), { color: 'secondary', title: this.pieceNames[t], classes: 'tnm-btn-piece' });
                    b.appendChild(Rn.pieceIcon(t));
                }
                sb.addActionButton(_('Cancel'), () => this.cancelSelection(), { color: 'secondary' });
            } else {
                sb.setTitle({
                    3: _('Take this shape? You will then choose which of two random shapes goes on offer'),
                    4: _('Take this shape? A shape drawn from the bag will take its place'),
                }[this.draftArgs.supplyMode] || _('Take this shape? A random shape will take its place'));
                sb.addActionButton(_('Confirm'), () => this.bga.actions.performAction('actDraft', { slot: this.draftSlot, replacement: 'X' }));
                sb.addActionButton(_('Cancel'), () => this.cancelSelection(), { color: 'secondary' });
            }
        } else if (state === 'ChooseRefill') {
            if (this.mode !== 'refill') {
                sb.setTitle(_('${actplayer} must choose which shape goes on offer'));
            } else {
                sb.setTitle(_('${you} must choose which of these two shapes goes on offer'));
                this.refillArgs.types.forEach((t, i) => {
                    const b = sb.addActionButton('', () => this.chooseRefill(i), { color: 'secondary', title: this.pieceNames[t], classes: 'tnm-btn-piece' });
                    b.appendChild(Rn.pieceIcon(t));
                });
            }
        }
    }

    // =========================================================================================
    // Choosing and placing a shape
    // =========================================================================================

    onPieceClick(el) {
        const slotEl = el.closest('.tnm-slot');
        if (slotEl) {
            if (this.mode !== 'draft') return;
            for (const o of document.querySelectorAll('#tnm-offer .tnm-pc')) o.classList.toggle('tnm-selected', o === el);
            this.draftSlot = Number(slotEl.dataset.slot);
            this.refreshStatus();
            return;
        }
        if (this.myId === null || !this.cacheEl(this.myId).contains(el)) return;
        if (this.mode !== 'place' && this.mode !== 'discard') return;
        if (this.mode === 'place' && !this.placeArgs.placeable[el.dataset.id]) {
            this.bga.dialogs.showMessage(_('This shape cannot be placed anywhere at the moment'), 'info');
            return;
        }
        for (const o of this.cacheEl(this.myId).querySelectorAll('.tnm-pc')) o.classList.toggle('tnm-selected', o === el);
        const t = el.dataset.type;
        // dropped: the shape has been set down on the table (at `anchor`), where it fits (locked) or not
        this.sel = { id: Number(el.dataset.id), t, ori: this.oriByType[t] || 0, pending: null, locked: false, target: null, dropped: false, anchor: null };
        if (this.mode === 'place') {
            const ok = this.allowedOris();
            if (ok.length && !ok.includes(this.sel.ori)) this.sel.ori = ok[0];
        }
        if (this.mode === 'place' && this.board.isEmpty()) {
            // first shape of the game: anywhere, so it simply goes in the middle
            this.sel.pending = G.makePiece(t, this.sel.ori, ORIGIN);
            this.sel.locked = true;
            this.sel.dropped = true;
            this.sel.anchor = { x: this.sel.pending.cx, y: this.sel.pending.cy };
            this.view.fit([this.sel.pending]);
        }
        this.updateGhost();
        this.refreshStatus();
    }

    cancelSelection() {
        this.sel = null;
        this.draftSlot = null;
        this.view.setGhost(null);
        this.placePieceControls();
        for (const el of this.root.querySelectorAll('.tnm-selected')) el.classList.remove('tnm-selected');
        this.refreshStatus();
    }

    /** Legal placements of the selected shape in its current orientation (cached per table state). */
    candidates() {
        const k = this.board.version + '|' + this.sel.t + '|' + this.sel.ori;
        if (this.candCache.key !== k) this.candCache = { key: k, list: this.board.placementsFor(this.sel.t, this.sel.ori) };
        return this.candCache.list;
    }

    /** The legal placement nearest to a point of the table, if it is close enough. */
    findSnap(w) {
        let best = null, bd = Infinity;
        for (const c of this.candidates()) {
            const d = Math.hypot(c.cx - w.x, c.cy - w.y);
            if (d < bd) { bd = d; best = c; }
        }
        const reach = Math.max(1.6, 75 / this.view.view.scale);
        return best && (bd <= reach || this.board.isEmpty()) ? best : null;
    }

    /**
     * Orientations the selected shape may be turned to: those that look different and in which it
     * fits somewhere on the table now. The others can never line up their dots with anything.
     */
    allowedOris() {
        const k = this.board.version + '|' + this.sel.t;
        if (this.oriCache.key !== k) {
            const all = G.distinctOrientations(this.sel.t);
            this.oriCache = { key: k, list: this.board.isEmpty() ? all : all.filter((o) => this.board.placementsFor(this.sel.t, o).length > 0) };
        }
        return this.oriCache.list;
    }

    /** Is this point of the table on the shape that was set down? (Then a press there moves the shape.) */
    hitGhost(w) {
        const s = this.sel, pts = this.ghostPts;
        if (this.mode !== 'place' || !s || !s.dropped || !pts || this.board.isEmpty()) return false;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > w.y) !== (yj > w.y) && w.x < ((xj - xi) * (w.y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }
    /** Dragging the shape that was set down: it follows the pointer, held where it was grabbed. */
    onGhostDrag(w, from) {
        const s = this.sel;
        if (!s) return;
        if (!this.grab) {
            const c = s.locked && s.pending ? { x: s.pending.cx, y: s.pending.cy } : s.anchor;
            this.grab = { dx: c.x - from.x, dy: c.y - from.y };
            s.dropped = false; s.locked = false;
            this.refreshStatus();
        }
        s.target = { x: w.x + this.grab.dx, y: w.y + this.grab.dy };
        this.updateGhost();
    }
    /** A click on the shape that was set down picks it up again: it follows the pointer until the next click. */
    pickUp(w) {
        const s = this.sel;
        if (!s) return;
        s.dropped = false; s.locked = false; s.target = w;
        this.updateGhost();
        this.refreshStatus();
    }

    onBoardHover(w) {
        this.view.svg.style.cursor = this.hitGhost(w) ? 'move' : '';
        // once set down, the shape stays where it is until it is dragged, picked up or set down elsewhere
        if (this.mode !== 'place' || !this.sel || this.sel.dropped) return;
        this.sel.target = w;
        this.updateGhost();
    }

    onBoardClick(w) {
        if (this.mode !== 'place') return;
        if (!this.sel) {
            if (this.isMyTurn()) this.bga.dialogs.showMessage(_('First choose one of your shapes'), 'info');
            return;
        }
        if (this.board.isEmpty()) return;   // the first shape of the game stays in the middle
        this.dropAt(w);
    }

    /** Set the shape down at a point of the table, whether it fits or not: the controls appear around it. */
    dropAt(w) {
        this.grab = null;
        const snap = this.findSnap(w);
        this.sel.target = w;
        this.sel.anchor = w;
        this.sel.dropped = true;
        this.sel.pending = snap;
        this.sel.locked = !!snap;
        this.updateGhost();
        this.refreshStatus();
    }

    updateGhost(keep = false) {
        const s = this.sel;
        this.ghostPts = null;
        if (!s || this.mode !== 'place') { this.view.setGhost(null); this.placePieceControls(); return; }
        const at = s.dropped ? s.anchor : s.target;
        if (s.locked && s.pending) {
            this.view.setGhost(s.pending, 'locked');
            this.ghostPts = s.pending.fv;
        } else if (!at) {
            this.view.setGhost(null);
        } else {
            const snap = s.dropped ? null : this.findSnap(at);
            s.pending = snap;
            if (snap) {
                this.view.setGhost(snap, 'snap');
            } else {
                const base = G.makePiece(s.t, s.ori, ORIGIN), dx = at.x - base.cx, dy = at.y - base.cy;
                this.view.setGhost(base, 'free', { x: dx, y: dy });
                this.ghostPts = base.fv.map(([x, y]) => [x + dx, y + dy]);
            }
        }
        this.placePieceControls(keep);
    }

    /** Put the turn / flip / confirm buttons next to the shape that was set down (or hide them). */
    placePieceControls(keep = false) {
        const el = this.pieceControls, s = this.sel;
        if (!el) return;
        if (!s || this.mode !== 'place' || !s.dropped || !this.ghostPts) { el.hidden = true; return; }
        const oris = this.allowedOris(), same = oris.filter((o) => (o >= 8) === (s.ori >= 8));
        const set = (act, show, enabled) => { const b = el.querySelector(`[data-act="${act}"]`); b.hidden = !show; b.disabled = !enabled; };
        set('ccw', true, same.length > 1);
        set('cw', true, same.length > 1);
        set('flip', s.t === 'P', oris.some((o) => (o >= 8) !== (s.ori >= 8)));
        set('ok', true, s.locked);
        set('cancel', true, true);
        el.hidden = false;
        const b = this.view.screenBox(this.ghostPts), cw = el.offsetWidth, ch = el.offsetHeight, gap = 10;
        const hits = (r, q) => Math.max(0, Math.min(r.x1, q.x1) - Math.max(r.x0, q.x0)) * Math.max(0, Math.min(r.y1, q.y1) - Math.max(r.y0, q.y0));
        const rect = (left, top) => ({ x0: left, y0: top, x1: left + cw, y1: top + ch });
        // after a turn the buttons stay under the pointer, unless the shape now covers them
        if (keep && el.dataset.at) {
            const [left, top] = el.dataset.at.split(',').map(Number);
            if (!hits(rect(left, top), { x0: b.x0 - 4, y0: b.y0 - 4, x1: b.x1 + 4, y1: b.y1 + 4 })) return;
        }
        // below, above, right or left of the shape: where they hide the least of the shapes on the table
        const mx = (b.x0 + b.x1) / 2 - cw / 2, my = (b.y0 + b.y1) / 2 - ch / 2;
        const others = this.board.pieces.map((pc) => this.view.screenBox(pc.fv));
        let best = null;
        for (const [l, t] of [[mx, b.y1 + gap], [mx, b.y0 - gap - ch], [b.x1 + gap, my], [b.x0 - gap - cw, my]]) {
            const left = Math.max(4, Math.min(b.w - cw - 4, l)), top = Math.max(4, Math.min(b.h - ch - 4, t));
            const r = rect(left, top);
            // being pushed back over the shape itself (at the edge of the table) is worst
            const cost = 4 * hits(r, b) + others.reduce((n, o) => n + hits(r, o), 0);
            if (!best || cost < best.cost - 1) best = { left, top, cost };
        }
        el.style.left = `${best.left}px`;
        el.style.top = `${best.top}px`;
        el.dataset.at = `${best.left},${best.top}`;
    }

    setOrientation(ori) {
        const s = this.sel;
        if (!s || this.mode !== 'place') return;
        s.ori = ori;
        this.oriByType[s.t] = ori;
        if (this.board.isEmpty()) {
            s.pending = G.makePiece(s.t, ori, ORIGIN);
            s.locked = true;
        } else if (s.dropped) {
            // the shape stays where it was set down, and snaps there if it fits in its new orientation
            s.pending = this.findSnap(s.anchor);
            s.locked = !!s.pending;
        }
        this.updateGhost(true);
        this.refreshStatus();
    }
    /** Turn to the next orientation, in that direction, in which the shape fits somewhere. */
    rotateSelection(dir) {
        const s = this.sel;
        if (!s || this.mode !== 'place') return;
        const ok = this.allowedOris(), flip = s.ori >= 8 ? 8 : 0;
        for (let i = 1; i < 8; i++) {
            const o = ((((s.ori % 8) + dir * i) % 8) + 8) % 8 + flip;
            if (ok.includes(o)) { this.setOrientation(o); return; }
        }
    }
    /** Flip over (parallelogram): the mirrored orientation nearest to the current one that fits somewhere. */
    flipSelection() {
        const s = this.sel;
        if (!s || this.mode !== 'place') return;
        const ok = this.allowedOris(), flip = s.ori >= 8 ? 0 : 8;
        for (const d of [0, 1, -1, 2, -2, 3, -3, 4]) {
            const o = ((((s.ori % 8) + d) % 8) + 8) % 8 + flip;
            if (ok.includes(o)) { this.setOrientation(o); return; }
        }
    }

    /** Points the pending placement would score with my goal cards (0 if none). Display only. */
    goalHint() {
        const s = this.sel;
        if (!s || !s.pending || this.myId === null) return 0;
        const tmp = new G.Board([...this.board.pieces, s.pending]);
        let total = 0;
        for (const card of this.goalsEl(this.myId).querySelectorAll('.tnm-card')) {
            const r = G.detectGoal(tmp, s.pending, this.goals[card.dataset.goal]);
            if (r) total += r.points;
        }
        return total;
    }

    confirmPlacement() {
        const s = this.sel;
        if (!s || !s.locked || !s.pending) return;
        const [p0, p1, p2, p3] = s.pending.pos;
        this.bga.actions.performAction('actPlace', { pieceId: s.id, ori: s.pending.ori, p0, p1, p2, p3 });
    }

    onKey(e) {
        if (this.mode !== 'place' || !this.sel) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'r') this.rotateSelection(1);
        else if (e.key === 'R') this.rotateSelection(-1);
        else if (e.key === 'f' || e.key === 'F') { if (this.sel.t === 'P') this.flipSelection(); }
        else if (e.key === 'Enter' || e.key === ' ') this.confirmPlacement();
        else if (e.key === 'Escape') this.cancelSelection();
        else return;
        e.preventDefault();
        e.stopPropagation();
    }

    // =========================================================================================
    // Testing aid: `await tanimos.botAction()` in the console plays the viewer's turn with the bot
    // through the normal actions (the server validates as usual). Not used by the interface.
    // =========================================================================================

    botAction() {
        if (!this.isMyTurn()) return Promise.resolve('not my turn');
        const rnd = (n) => Math.floor(Math.random() * n);
        const cacheEls = [...this.cacheEl(this.myId).querySelectorAll('.tnm-pc')];
        const cache = cacheEls.map((el) => el.dataset.type);
        const goals = [...this.goalsEl(this.myId).querySelectorAll('.tnm-card')].map((c) => this.goals[c.dataset.goal]);
        const state = this.bga.states.getCurrentMainStateName();
        if (state === 'DraftPiece') {
            const offer = [1, 2, 3].map((slot) => ({ slot, t: this.offerSlot(slot).querySelector('.tnm-pc').dataset.type }));
            const d = Bot.chooseDraft(this.board, cache, goals, offer, rnd);
            return this.bga.actions.performAction('actDraft', { slot: d.slot, replacement: this.draftArgs.chooseReplacement ? d.replacement : 'X' });
        }
        if (state === 'ChooseRefill') {
            const need = Bot.neededTypes(this.board, cache, goals);
            const rank = (t) => (need.includes(t) ? need.indexOf(t) : 99);
            const [a, b] = this.refillArgs.types;
            return this.bga.actions.performAction('actRefill', { choice: rank(b) < rank(a) ? 1 : 0 });
        }
        if (state === 'PlacePiece') {
            const m = Bot.chooseMove(this.board, cache, goals, rnd);
            if (!m) return this.bga.actions.performAction('actDiscard', { pieceId: Number(cacheEls[0].dataset.id) });
            const el = cacheEls.find((e) => e.dataset.type === m.t);
            const [p0, p1, p2, p3] = m.pos;
            return this.bga.actions.performAction('actPlace', { pieceId: Number(el.dataset.id), ori: m.ori, p0, p1, p2, p3 });
        }
        return Promise.resolve('nothing to do in ' + state);
    }

    // =========================================================================================
    // Notifications (the method name is "notif_" + the name sent by the server)
    // =========================================================================================

    /** Time for an animation to be seen; nothing when a replay is fast-forwarding. */
    pause(ms) {
        const ui = this.bga.gameui;
        if (typeof ui.bgaAnimationsActive === 'function' && !ui.bgaAnimationsActive()) return Promise.resolve();
        return ui.wait(ms);
    }

    async notif_piecePlaced(args) {
        const el = document.getElementById(`tnm-pc-${args.piece.id}`);
        if (el) el.remove();
        const shape = this.addBoardPiece(args.piece, true);
        this.view.markLast(shape.id);
        this.view.ensureVisible(shape);
        await this.pause(450);
    }

    async notif_goalRotated(args) {
        // my own cards already show what I did (and may be ahead of this message)
        if (this.myId !== null && this.playerIdOfNo(args.playerNo) === Number(this.myId)) return;
        this.setGoalRot(Number(args.goalId), Number(args.rot));
    }

    async notif_goalCompleted(args) {
        const playerId = this.playerIdOfNo(args.playerNo);
        this.view.celebrate(args.pieceIds, `+${args.points}`);
        const card = document.getElementById(`tnm-goal-${args.goalId}`);
        if (card) card.classList.add('tnm-card-won');
        await this.pause(1500);
        if (card) { this.bga.gameui.removeTooltip(card.id); (card.closest('.tnm-goal-slot') || card).remove(); }
        this.scoredEl(playerId).appendChild(this.scoredGoalEl({ id: args.goalId, kind: args.kind, points: args.points }));
        if (args.newGoal) {
            const fresh = this.goalEl(args.newGoal, playerId);
            fresh.classList.add('tnm-card-new');
            this.goalsEl(playerId).appendChild(fresh);
            setTimeout(() => fresh.classList.remove('tnm-card-new'), 1200);
        }
        this.setDeckCount(args.deckCount);
        this.bga.playerPanels.getScoreCounter(playerId).toValue(args.score);
        this.track.setScore(args.playerNo, args.score);
        this.updatePanel(playerId);
        await this.pause(500);
    }

    async notif_pieceDrafted(args) {
        const playerId = this.playerIdOfNo(args.playerNo);
        const el = document.getElementById(`tnm-pc-${args.pieceId}`);
        if (el) {
            el.classList.remove('tnm-selectable', 'tnm-selected');
            el.classList.add('tnm-pc-new');
            this.cacheEl(playerId).appendChild(el);
            setTimeout(() => el.classList.remove('tnm-pc-new'), 900);
        }
        const fresh = this.pieceEl(args.newPiece);
        fresh.classList.add('tnm-pc-new');
        this.offerSlot(args.slot).appendChild(fresh);
        setTimeout(() => fresh.classList.remove('tnm-pc-new'), 900);
        if (args.bag !== undefined) this.setBag(args.bag);
        await this.pause(400);
    }

    async notif_pieceTaken(args) {
        const el = document.getElementById(`tnm-pc-${args.pieceId}`);
        if (el) {
            el.classList.remove('tnm-selectable', 'tnm-selected');
            el.classList.add('tnm-pc-new');
            this.cacheEl(this.playerIdOfNo(args.playerNo)).appendChild(el);
            setTimeout(() => el.classList.remove('tnm-pc-new'), 900);
        }
        await this.pause(400);
    }

    async notif_offerRefilled(args) {
        const slot = this.offerSlot(args.slot);
        slot.querySelectorAll('.tnm-candidates').forEach((e) => e.remove());
        const fresh = this.pieceEl(args.newPiece);
        fresh.classList.add('tnm-pc-new');
        slot.appendChild(fresh);
        setTimeout(() => fresh.classList.remove('tnm-pc-new'), 900);
        await this.pause(400);
    }

    async notif_pieceDiscarded(args) {
        const el = document.getElementById(`tnm-pc-${args.pieceId}`);
        if (el) el.remove();
        await this.pause(300);
    }
}
