import './styles/workshop.css';
import {
  BOARD_WIDTH,
  BOARD_HEIGHT,
  PART_CATEGORIES,
  getPartDef,
  getPartsByCategory,
} from './parts/catalog.js';
import { Simulation } from './engine/Simulation.js';
import { WorkshopRenderer } from './renderer/WorkshopRenderer.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { CHAPTERS, LEVELS, SANDBOX_PRESETS } from './levels/levels.js';

const STORAGE_KEY = 'contraption_lab_progress_v1';
const CHANNELS = [null, 'A', 'B', 'C'];
const SPEEDS = [1, 2, 0.5];

class ContraptionLabApp {
  constructor() {
    this.canvas = document.getElementById('workshop-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.renderer = new WorkshopRenderer();
    this.sound = new SoundEngine();

    // App mode & simulation state
    this.gameMode = 'campaign'; // 'campaign' | 'sandbox'
    this.runState = 'edit'; // 'edit' | 'run'
    this.currentLevelIdx = 0;
    this.sandboxCategory = 'balls';
    this.parts = []; // editable + fixed parts on workbench
    this.sim = null;
    this.speedIdx = 0; // 1x, 2x, 0.5x
    this.showTrails = true;
    this.showHintBanner = false;
    this.showBlueprintHint = false;
    this.victoryShown = false;

    // Editor interaction state
    this.selectedId = null;
    this.hoveredId = null;
    this.dragMode = null; // 'move' | 'rotate' | 'from_tray'
    this.dragOffset = { x: 0, y: 0 };
    this.dragGhost = null;
    this.undoStack = [];
    this.redoStack = [];
    this._nextUid = 1;

    // Timing
    this._startPerf = performance.now();
    this._lastFrame = performance.now();
    this._simAccumulator = 0;

    // Progress
    this.progress = this._loadProgress();

    // DOM elements
    this.els = {
      btnCampaign: document.getElementById('btn-mode-campaign'),
      btnSandbox: document.getElementById('btn-mode-sandbox'),
      btnLevelSelect: document.getElementById('btn-level-select'),
      levelPillLabel: document.getElementById('level-pill-label'),
      btnPlayToggle: document.getElementById('btn-play-toggle'),
      playIcon: document.getElementById('play-icon'),
      playLabel: document.getElementById('play-label'),
      btnSpeed: document.getElementById('btn-speed'),
      btnUndo: document.getElementById('btn-undo'),
      btnRedo: document.getElementById('btn-redo'),
      btnHint: document.getElementById('btn-hint'),
      btnTrails: document.getElementById('btn-trails'),
      btnMute: document.getElementById('btn-mute'),
      modeBadge: document.getElementById('mode-badge'),
      goalText: document.getElementById('goal-text'),
      starHud: document.getElementById('star-hud'),
      starCount: document.getElementById('star-count'),
      timerReadout: document.getElementById('timer-readout'),
      hintBanner: document.getElementById('hint-banner'),
      hintMessage: document.getElementById('hint-message'),
      btnToggleBlueprint: document.getElementById('btn-toggle-blueprint'),
      btnCloseHint: document.getElementById('btn-close-hint'),
      partControls: document.getElementById('part-controls'),
      selectedPartName: document.getElementById('selected-part-name'),
      btnRotLeft: document.getElementById('btn-rot-left'),
      btnRotRight: document.getElementById('btn-rot-right'),
      btnFlip: document.getElementById('btn-flip'),
      btnChannel: document.getElementById('btn-channel'),
      btnDelete: document.getElementById('btn-delete'),
      victoryOverlay: document.getElementById('victory-overlay'),
      victoryTitle: document.getElementById('victory-title'),
      victoryStars: document.getElementById('victory-stars'),
      victoryTime: document.getElementById('victory-time'),
      victoryParts: document.getElementById('victory-parts'),
      victoryStarText: document.getElementById('victory-star-text'),
      btnVictoryReplay: document.getElementById('btn-victory-replay'),
      btnVictoryNext: document.getElementById('btn-victory-next'),
      drawerTitle: document.getElementById('drawer-title'),
      btnClearParts: document.getElementById('btn-clear-parts'),
      sandboxControls: document.getElementById('sandbox-controls'),
      presetSelect: document.getElementById('preset-select'),
      btnShareMachine: document.getElementById('btn-share-machine'),
      categoryTabs: document.getElementById('category-tabs'),
      partsList: document.getElementById('parts-list'),
      inspectorName: document.getElementById('inspector-name'),
      inspectorDesc: document.getElementById('inspector-desc'),
      levelModal: document.getElementById('level-modal'),
      btnCloseLevels: document.getElementById('btn-close-levels'),
      levelChaptersGrid: document.getElementById('level-chapters-grid'),
      campaignProgressBadge: document.getElementById('campaign-progress-badge'),
      toast: document.getElementById('toast'),
    };

    this._setupCanvasResolution();
    this._initSandboxPresets();
    this._bindEvents();
    this._syncMuteIcon();

    // Check if URL has a shared Sandbox contraption hash (#machine=...)
    if (!this._tryLoadFromHash()) {
      this.loadCampaignLevel(0);
    }

    this._startLoop();
  }

  _loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { solved: {} }; // solved[levelId] = { stars, totalStars, bestParts }
  }

  _saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // ignore
    }
  }

  _setupCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = BOARD_WIDTH * dpr;
    this.canvas.height = BOARD_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _initSandboxPresets() {
    this.els.presetSelect.innerHTML = '<option value="">Load a showcase machine…</option>';
    for (const preset of SANDBOX_PRESETS) {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = preset.name;
      this.els.presetSelect.appendChild(opt);
    }

    this.els.categoryTabs.innerHTML = '';
    for (const cat of PART_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = `cat-tab ${cat.id === this.sandboxCategory ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.dataset.cat = cat.id;
      btn.addEventListener('click', () => {
        this.sandboxCategory = cat.id;
        this._renderCategoryTabs();
        this._renderPartsBin();
      });
      this.els.categoryTabs.appendChild(btn);
    }
  }

  _renderCategoryTabs() {
    for (const btn of this.els.categoryTabs.querySelectorAll('.cat-tab')) {
      btn.classList.toggle('active', btn.dataset.cat === this.sandboxCategory);
    }
  }

  // =========================================================================
  // LEVEL & MODE LOADING
  // =========================================================================
  get currentLevel() {
    return LEVELS[this.currentLevelIdx];
  }

  loadCampaignLevel(idx) {
    this.stopSimulation();
    this.gameMode = 'campaign';
    this.currentLevelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const lvl = this.currentLevel;

    this.parts = lvl.fixedParts.map((p) => ({
      ...p,
      angle: p.angle || 0,
      flipped: Boolean(p.flipped),
      locked: true,
      meta: p.meta ? { ...p.meta } : {},
    }));
    this.selectedId = null;
    this.hoveredId = null;
    this.showHintBanner = false;
    this.showBlueprintHint = false;
    this.undoStack = [];
    this.redoStack = [];
    this._updateUndoButtons();

    this.els.btnCampaign.classList.add('active');
    this.els.btnSandbox.classList.remove('active');
    this.els.btnCampaign.setAttribute('aria-selected', 'true');
    this.els.btnSandbox.setAttribute('aria-selected', 'false');
    this.els.btnLevelSelect.classList.remove('hidden');
    this.els.btnHint.classList.remove('hidden');
    this.els.sandboxControls.classList.add('hidden');
    this.els.drawerTitle.textContent = 'Level Parts';
    this.els.btnClearParts.textContent = 'Reset Parts';
    this.els.levelPillLabel.textContent = `Level ${lvl.id} · ${lvl.title}`;
    this.els.goalText.textContent = lvl.goalText;

    const totalStars = this.parts.filter((p) => p.type === 'star_coin').length;
    this.els.starHud.classList.toggle('hidden', totalStars === 0);
    this.els.starCount.textContent = `0 / ${totalStars}`;

    this._syncHintUI();
    this._syncSelectedControls();
    this._renderPartsBin();
    this._setInspector(
      'Click or drag any part',
      'Place parts onto the drafting board, rotate them with the brass knob or mouse wheel, then hit RUN MACHINE!'
    );
    this._closeVictory();
  }

  enterSandboxMode(presetParts = null, bannerText = null) {
    this.stopSimulation();
    this.gameMode = 'sandbox';
    this.selectedId = null;
    this.hoveredId = null;
    this.showHintBanner = false;
    this.showBlueprintHint = false;
    this.undoStack = [];
    this.redoStack = [];
    this._updateUndoButtons();

    if (presetParts) {
      this.parts = presetParts.map((p) => ({
        ...p,
        id: p.id || `sb_${this._nextUid++}`,
        angle: p.angle || 0,
        flipped: Boolean(p.flipped),
        locked: false,
        meta: p.meta ? { ...p.meta } : {},
      }));
    } else if (this.parts.length === 0 || this.parts.some((p) => p.locked)) {
      // Load the showcase Rube Goldberg Symphony by default so Sandbox feels immediately alive!
      const defPreset = SANDBOX_PRESETS[0];
      this.parts = defPreset.parts.map((p) => ({
        ...p,
        id: `sb_${this._nextUid++}`,
        angle: p.angle || 0,
        flipped: Boolean(p.flipped),
        locked: false,
        meta: {},
      }));
      this.els.presetSelect.value = defPreset.id;
    }

    this.els.btnCampaign.classList.remove('active');
    this.els.btnSandbox.classList.add('active');
    this.els.btnCampaign.setAttribute('aria-selected', 'false');
    this.els.btnSandbox.setAttribute('aria-selected', 'true');
    this.els.btnLevelSelect.classList.add('hidden');
    this.els.btnHint.classList.add('hidden');
    this.els.sandboxControls.classList.remove('hidden');
    this.els.drawerTitle.textContent = 'Workshop Catalog';
    this.els.btnClearParts.textContent = 'Clear Board';
    this.els.goalText.textContent =
      bannerText || 'Freebuild Sandbox — Invent any contraption, hit RUN MACHINE, or share a link!';

    const totalStars = this.parts.filter((p) => p.type === 'star_coin').length;
    this.els.starHud.classList.toggle('hidden', totalStars === 0);
    this.els.starCount.textContent = `0 / ${totalStars}`;

    this._syncHintUI();
    this._syncSelectedControls();
    this._renderCategoryTabs();
    this._renderPartsBin();
    this._setInspector(
      'Workshop Catalog',
      'Pick any category above, drag unlimited parts onto the board, or load a Showcase Machine!'
    );
    this._closeVictory();
  }

  // =========================================================================
  // SIMULATION CONTROL
  // =========================================================================
  togglePlay() {
    this.sound.unlock();
    if (this.runState === 'edit') {
      this.startSimulation();
    } else {
      this.stopSimulation();
    }
  }

  startSimulation() {
    this.runState = 'run';
    this.selectedId = null;
    this.victoryShown = false;
    this._simAccumulator = 0;
    const goal = this.gameMode === 'campaign' ? this.currentLevel.goal : null;
    this.sim = new Simulation(this.parts, goal);

    this.els.btnPlayToggle.classList.add('running');
    this.els.playIcon.textContent = '■';
    this.els.playLabel.textContent = 'STOP & EDIT';
    this.els.modeBadge.textContent = 'RUNNING';
    this.els.modeBadge.className = 'status-tag run';
    this.els.hintBanner.classList.add('hidden');
    this._syncSelectedControls();
    this._closeVictory();
    this.sound.play('place');
  }

  stopSimulation() {
    this.runState = 'edit';
    this.sim = null;
    this.victoryShown = false;
    this.els.btnPlayToggle.classList.remove('running');
    this.els.playIcon.textContent = '▶';
    this.els.playLabel.textContent = 'RUN MACHINE';
    this.els.modeBadge.textContent = 'BUILD';
    this.els.modeBadge.className = 'status-tag edit';
    this.els.timerReadout.textContent = '0.0s';

    const totalStars = this.parts.filter((p) => p.type === 'star_coin').length;
    this.els.starCount.textContent = `0 / ${totalStars}`;
    this._syncHintUI();
    this._closeVictory();
  }

  _handleVictory() {
    this.victoryShown = true;
    const lvl = this.currentLevel;
    const starsEarned = this.sim.stats.starsCollected.size;
    const totalStars = this.sim.stats.totalStars;
    const playerPartsCount = this.parts.filter((p) => !p.locked).length;
    const runSec = (this.sim.winTick / 60).toFixed(1);

    // Save best progress
    const prev = this.progress.solved[lvl.id];
    this.progress.solved[lvl.id] = {
      stars: Math.max(prev?.stars || 0, starsEarned),
      totalStars,
      bestParts: prev ? Math.min(prev.bestParts, playerPartsCount) : playerPartsCount,
    };
    this._saveProgress();

    this.els.modeBadge.textContent = 'SOLVED!';
    this.els.modeBadge.className = 'status-tag won';

    this.els.victoryTitle.textContent = `${lvl.title} Solved!`;
    const filled = totalStars > 0 ? '★'.repeat(starsEarned) + '☆'.repeat(Math.max(0, totalStars - starsEarned)) : '★★★';
    this.els.victoryStars.textContent = filled;
    this.els.victoryTime.textContent = `${runSec}s`;
    this.els.victoryParts.textContent = `${playerPartsCount} / ${lvl.par} Par`;
    this.els.victoryStarText.textContent = `${starsEarned} / ${totalStars}`;

    const hasNext = this.currentLevelIdx < LEVELS.length - 1;
    this.els.btnVictoryNext.textContent = hasNext ? 'Next Puzzle →' : 'Open Sandbox ⚙';

    // Show modal after a brief 550ms beat so the player enjoys the confetti burst!
    setTimeout(() => {
      if (this.runState === 'run' && this.sim && this.sim.won) {
        this.els.victoryOverlay.classList.remove('hidden');
      }
    }, 550);
  }

  _closeVictory() {
    this.els.victoryOverlay.classList.add('hidden');
  }

  // =========================================================================
  // PARTS BIN & INVENTORY MANAGEMENT
  // =========================================================================
  _getRemainingCount(type) {
    if (this.gameMode === 'sandbox') return Infinity;
    const entry = this.currentLevel.toolbox.find((t) => t.type === type);
    if (!entry) return 0;
    const placed = this.parts.filter((p) => !p.locked && p.type === type).length;
    return Math.max(0, entry.count - placed);
  }

  _renderPartsBin() {
    const list = this.els.partsList;
    list.innerHTML = '';

    const items =
      this.gameMode === 'campaign'
        ? this.currentLevel.toolbox.map((t) => ({
            def: getPartDef(t.type),
            remaining: this._getRemainingCount(t.type),
          }))
        : getPartsByCategory(this.sandboxCategory).map((def) => ({
            def,
            remaining: Infinity,
          }));

    for (const { def, remaining } of items) {
      if (!def) continue;
      const card = document.createElement('div');
      card.className = `part-card ${remaining === 0 ? 'depleted' : ''}`;
      card.dataset.partType = def.type;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', remaining === 0 ? '-1' : '0');
      card.setAttribute('aria-label', `${def.name}: ${def.description}`);

      const countBadge = document.createElement('span');
      countBadge.className = `part-card-count ${remaining === Infinity ? 'infinite' : ''}`;
      countBadge.textContent = remaining === Infinity ? '∞' : `×${remaining}`;
      card.appendChild(countBadge);

      const iconCanvas = document.createElement('canvas');
      this.renderer.renderIcon(iconCanvas, def.type);
      card.appendChild(iconCanvas);

      const label = document.createElement('span');
      label.className = 'part-card-label';
      label.textContent = def.name;
      card.appendChild(label);

      card.addEventListener('mouseenter', () => {
        this._setInspector(def.name, def.description);
      });

      card.addEventListener('pointerdown', (ev) => {
        if (remaining === 0) return;
        this.sound.unlock();
        if (this.runState === 'run') this.stopSimulation();

        ev.preventDefault();
        const startX = ev.clientX;
        const startY = ev.clientY;
        let startedDrag = false;

        const onMove = (moveEv) => {
          const dist = Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY);
          if (!startedDrag && dist > 6) {
            startedDrag = true;
            this.dragMode = 'from_tray';
          }
          if (startedDrag) {
            const pt = this._clientToBoard(moveEv.clientX, moveEv.clientY);
            this.dragGhost = {
              id: 'ghost',
              type: def.type,
              x: this._snap(pt.x, moveEv.shiftKey),
              y: this._snap(pt.y, moveEv.shiftKey),
              angle: 0,
              flipped: false,
            };
          }
        };

        const onUp = (upEv) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);

          if (startedDrag && this.dragGhost) {
            const pt = this._clientToBoard(upEv.clientX, upEv.clientY);
            if (pt.x >= 10 && pt.x <= BOARD_WIDTH - 10 && pt.y >= 10 && pt.y <= BOARD_HEIGHT - 10) {
              this._spawnPlayerPart(def.type, this._snap(pt.x, upEv.shiftKey), this._snap(pt.y, upEv.shiftKey));
            }
          } else {
            // Simple click in tray spawns part neatly near center of workbench!
            const jitter = ((this._nextUid * 37) % 100) - 50;
            this._spawnPlayerPart(def.type, this._snap(BOARD_WIDTH / 2 + jitter, false), this._snap(BOARD_HEIGHT / 2 - 20, false));
          }
          this.dragMode = null;
          this.dragGhost = null;
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      list.appendChild(card);
    }
  }

  _setInspector(title, desc) {
    this.els.inspectorName.textContent = title;
    this.els.inspectorDesc.textContent = desc;
  }

  // =========================================================================
  // EDITOR MUTATIONS + UNDO / REDO
  // =========================================================================
  _pushUndo() {
    const snapshot = JSON.stringify(this.parts);
    this.undoStack.push(snapshot);
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
    this._updateUndoButtons();
  }

  undo() {
    if (this.runState === 'run') this.stopSimulation();
    if (this.undoStack.length === 0) return;
    this.redoStack.push(JSON.stringify(this.parts));
    this.parts = JSON.parse(this.undoStack.pop());
    this.selectedId = null;
    this._updateUndoButtons();
    this._syncSelectedControls();
    this._renderPartsBin();
    this.sound.play('pickup');
  }

  redo() {
    if (this.runState === 'run') this.stopSimulation();
    if (this.redoStack.length === 0) return;
    this.undoStack.push(JSON.stringify(this.parts));
    this.parts = JSON.parse(this.redoStack.pop());
    this.selectedId = null;
    this._updateUndoButtons();
    this._syncSelectedControls();
    this._renderPartsBin();
    this.sound.play('place');
  }

  _updateUndoButtons() {
    this.els.btnUndo.disabled = this.undoStack.length === 0;
    this.els.btnRedo.disabled = this.redoStack.length === 0;
  }

  _spawnPlayerPart(type, x, y) {
    if (this._getRemainingCount(type) <= 0) return null;
    this._pushUndo();
    const def = getPartDef(type);
    const part = {
      id: `u_${this._nextUid++}`,
      type,
      x: Math.max(30, Math.min(BOARD_WIDTH - 30, x)),
      y: Math.max(30, Math.min(BOARD_HEIGHT - 30, y)),
      angle: 0,
      flipped: false,
      locked: false,
      channel: def.tags?.includes('wired') && this.gameMode === 'sandbox' ? 'A' : null,
      meta: {},
    };
    this.parts.push(part);
    this.selectedId = part.id;
    this.sound.play('place');
    this._syncSelectedControls();
    this._renderPartsBin();
    this._setInspector(def.name, def.description);
    return part;
  }

  _getSelectedPart() {
    if (!this.selectedId) return null;
    return this.parts.find((p) => p.id === this.selectedId && !p.locked) || null;
  }

  rotateSelected(deltaRad) {
    const part = this._getSelectedPart();
    if (!part) return;
    const def = getPartDef(part.type);
    if (!def?.rotatable) return;
    this._pushUndo();
    part.angle = (part.angle || 0) + deltaRad;
    this.sound.play('rotate');
  }

  flipSelected() {
    const part = this._getSelectedPart();
    if (!part) return;
    const def = getPartDef(part.type);
    if (!def?.flippable) return;
    this._pushUndo();
    if (part.type === 'wood_ramp' || part.type === 'short_ramp') {
      part.angle = -(part.angle || 0);
    } else {
      part.flipped = !part.flipped;
    }
    this.sound.play('rotate');
  }

  cycleSelectedChannel() {
    const part = this._getSelectedPart();
    if (!part) return;
    this._pushUndo();
    const idx = CHANNELS.indexOf(part.channel || null);
    part.channel = CHANNELS[(idx + 1) % CHANNELS.length];
    this.sound.play('switch');
    this._syncSelectedControls();
  }

  deleteSelected() {
    const part = this._getSelectedPart();
    if (!part) return;
    this._pushUndo();
    this.parts = this.parts.filter((p) => p.id !== part.id);
    this.selectedId = null;
    this.sound.play('pickup');
    this._syncSelectedControls();
    this._renderPartsBin();
  }

  clearPlayerParts() {
    if (this.runState === 'run') this.stopSimulation();
    const hasMovable = this.parts.some((p) => !p.locked);
    if (!hasMovable) return;
    this._pushUndo();
    this.parts = this.parts.filter((p) => p.locked);
    this.selectedId = null;
    this.sound.play('pickup');
    this._syncSelectedControls();
    this._renderPartsBin();
  }

  _syncSelectedControls() {
    const part = this.runState === 'edit' ? this._getSelectedPart() : null;
    if (!part) {
      this.els.partControls.classList.add('hidden');
      return;
    }
    const def = getPartDef(part.type);
    this.els.partControls.classList.remove('hidden');
    this.els.selectedPartName.textContent = def.name;
    this.els.btnRotLeft.classList.toggle('hidden', !def.rotatable);
    this.els.btnRotRight.classList.toggle('hidden', !def.rotatable);
    this.els.btnFlip.classList.toggle('hidden', !def.flippable);

    const canWire = this.gameMode === 'sandbox' && def.tags?.includes('wired');
    this.els.btnChannel.classList.toggle('hidden', !canWire);
    if (canWire) {
      this.els.btnChannel.textContent = `⚡ Ch: ${part.channel || '—'}`;
    }
  }

  // =========================================================================
  // CANVAS HIT TESTING & POINTER INTERACTION
  // =========================================================================
  _clientToBoard(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_WIDTH,
      y: ((clientY - rect.top) / rect.height) * BOARD_HEIGHT,
    };
  }

  _snap(val, freeOverride) {
    if (freeOverride) return Math.round(val);
    return Math.round(val / 5) * 5;
  }

  _hitTestPart(bx, by) {
    // Search top-most first (player parts prioritized over fixed structures)
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      const def = getPartDef(p.type);
      if (!def) continue;
      if (def.shape === 'circle') {
        if (Math.hypot(bx - p.x, by - p.y) <= def.radius + 8) return p;
      } else {
        const dx = bx - p.x;
        const dy = by - p.y;
        const cos = Math.cos(-(p.angle || 0));
        const sin = Math.sin(-(p.angle || 0));
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const hw = (def.width || 60) * 0.5 + 8;
        const hh = (def.height || 30) * 0.5 + 8;
        if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return p;
      }
    }
    return null;
  }

  _bindEvents() {
    // Mode buttons
    this.els.btnCampaign.addEventListener('click', () => this.loadCampaignLevel(this.currentLevelIdx));
    this.els.btnSandbox.addEventListener('click', () => this.enterSandboxMode());

    // Play / Stop / Speed
    this.els.btnPlayToggle.addEventListener('click', () => this.togglePlay());
    this.els.btnSpeed.addEventListener('click', () => {
      this.speedIdx = (this.speedIdx + 1) % SPEEDS.length;
      const spd = SPEEDS[this.speedIdx];
      this.els.btnSpeed.textContent = `${spd}×`;
      this.els.btnSpeed.classList.toggle('active', spd !== 1);
    });

    // Undo / Redo / Hint / Trails / Mute
    this.els.btnUndo.addEventListener('click', () => this.undo());
    this.els.btnRedo.addEventListener('click', () => this.redo());
    this.els.btnHint.addEventListener('click', () => {
      if (this.gameMode !== 'campaign') return;
      this.showHintBanner = !this.showHintBanner;
      if (!this.showHintBanner) this.showBlueprintHint = false;
      this._syncHintUI();
    });
    this.els.btnToggleBlueprint.addEventListener('click', () => {
      this.showBlueprintHint = !this.showBlueprintHint;
      this._syncHintUI();
    });
    this.els.btnCloseHint.addEventListener('click', () => {
      this.showHintBanner = false;
      this.showBlueprintHint = false;
      this._syncHintUI();
    });
    this.els.btnTrails.addEventListener('click', () => {
      this.showTrails = !this.showTrails;
      this.els.btnTrails.classList.toggle('active', this.showTrails);
    });
    this.els.btnMute.addEventListener('click', () => {
      this.sound.toggleMute();
      this._syncMuteIcon();
    });

    // Part control bar
    this.els.btnRotLeft.addEventListener('click', () => this.rotateSelected(-Math.PI / 12));
    this.els.btnRotRight.addEventListener('click', () => this.rotateSelected(Math.PI / 12));
    this.els.btnFlip.addEventListener('click', () => this.flipSelected());
    this.els.btnChannel.addEventListener('click', () => this.cycleSelectedChannel());
    this.els.btnDelete.addEventListener('click', () => this.deleteSelected());
    this.els.btnClearParts.addEventListener('click', () => this.clearPlayerParts());

    // Victory modal buttons
    this.els.btnVictoryReplay.addEventListener('click', () => this.stopSimulation());
    this.els.btnVictoryNext.addEventListener('click', () => {
      if (this.currentLevelIdx < LEVELS.length - 1) {
        this.loadCampaignLevel(this.currentLevelIdx + 1);
      } else {
        this.enterSandboxMode();
      }
    });

    // Level selector modal
    this.els.btnLevelSelect.addEventListener('click', () => this._openLevelModal());
    this.els.btnCloseLevels.addEventListener('click', () => this.els.levelModal.classList.add('hidden'));
    this.els.levelModal.addEventListener('click', (e) => {
      if (e.target === this.els.levelModal) this.els.levelModal.classList.add('hidden');
    });

    // Sandbox presets & share link
    this.els.presetSelect.addEventListener('change', (e) => {
      const preset = SANDBOX_PRESETS.find((p) => p.id === e.target.value);
      if (!preset) return;
      this.enterSandboxMode(preset.parts, `${preset.name} — Hit RUN MACHINE to watch, or drag parts to remix!`);
      this._showToast(`Loaded "${preset.name}"!`);
    });
    this.els.btnShareMachine.addEventListener('click', () => this._shareSandboxMachine());

    // Canvas pointer interactions
    this.canvas.addEventListener('pointerdown', (ev) => this._onCanvasPointerDown(ev));
    window.addEventListener('pointermove', (ev) => this._onCanvasPointerMove(ev));
    window.addEventListener('pointerup', () => this._onCanvasPointerUp());

    // Mouse wheel rotation on selected part
    this.canvas.addEventListener(
      'wheel',
      (ev) => {
        if (this.runState !== 'edit') return;
        const part = this._getSelectedPart();
        if (!part) return;
        const def = getPartDef(part.type);
        if (!def?.rotatable) return;
        ev.preventDefault();
        const step = ev.shiftKey ? 0.03 : Math.PI / 24;
        part.angle = (part.angle || 0) + (ev.deltaY > 0 ? step : -step);
        this.sound.play('rotate');
      },
      { passive: false }
    );

    // Keyboard shortcuts
    window.addEventListener('keydown', (ev) => {
      if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT' || ev.target.tagName === 'TEXTAREA') {
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        this.togglePlay();
      } else if (ev.key === 'Escape') {
        this.els.levelModal.classList.add('hidden');
        this.selectedId = null;
        this._syncSelectedControls();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) this.redo();
        else this.undo();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') {
        ev.preventDefault();
        this.redo();
      } else if (this.runState === 'edit') {
        const k = ev.key.toLowerCase();
        if (k === 'q') this.rotateSelected(-Math.PI / 18);
        else if (k === 'e' || k === 'r') this.rotateSelected(Math.PI / 18);
        else if (k === 'f') this.flipSelected();
        else if (ev.key === 'Delete' || ev.key === 'Backspace') {
          if (this._getSelectedPart()) {
            ev.preventDefault();
            this.deleteSelected();
          }
        }
      }
    });

    window.addEventListener('resize', () => this._setupCanvasResolution());
  }

  _onCanvasPointerDown(ev) {
    this.sound.unlock();
    if (this.runState !== 'edit') return;

    const pt = this._clientToBoard(ev.clientX, ev.clientY);

    // 1. Check draggable brass rotation handle on currently selected part first
    const sel = this._getSelectedPart();
    if (sel) {
      const handle = this.renderer.getRotateHandleWorldPos(sel);
      if (handle && Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 15) {
        this._pushUndo();
        this.dragMode = 'rotate';
        this.canvas.style.cursor = 'grabbing';
        return;
      }
    }

    // 2. Hit test parts on board
    const hit = this._hitTestPart(pt.x, pt.y);
    if (hit) {
      const def = getPartDef(hit.type);
      this._setInspector(def.name, def.description);
      if (!hit.locked) {
        this._pushUndo();
        this.selectedId = hit.id;
        this.dragMode = 'move';
        this.dragOffset = { x: pt.x - hit.x, y: pt.y - hit.y };
        this.canvas.style.cursor = 'grabbing';
        this.sound.play('pickup');
        this._syncSelectedControls();
      } else {
        this.selectedId = null;
        this._syncSelectedControls();
      }
    } else {
      this.selectedId = null;
      this._syncSelectedControls();
    }
  }

  _onCanvasPointerMove(ev) {
    if (this.runState !== 'edit') return;
    const pt = this._clientToBoard(ev.clientX, ev.clientY);

    if (this.dragMode === 'move') {
      const part = this._getSelectedPart();
      if (part) {
        part.x = Math.max(24, Math.min(BOARD_WIDTH - 24, this._snap(pt.x - this.dragOffset.x, ev.shiftKey)));
        part.y = Math.max(24, Math.min(BOARD_HEIGHT - 24, this._snap(pt.y - this.dragOffset.y, ev.shiftKey)));
      }
      return;
    }

    if (this.dragMode === 'rotate') {
      const part = this._getSelectedPart();
      if (part) {
        // Angle such that local up (0, -1) points toward cursor
        const raw = Math.atan2(pt.x - part.x, -(pt.y - part.y));
        part.angle = ev.shiftKey ? raw : Math.round(raw / (Math.PI / 36)) * (Math.PI / 36);
      }
      return;
    }

    // Idle hover cursor & tooltip feedback
    const sel = this._getSelectedPart();
    if (sel) {
      const handle = this.renderer.getRotateHandleWorldPos(sel);
      if (handle && Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 15) {
        this.canvas.style.cursor = 'grab';
        return;
      }
    }

    const hit = this._hitTestPart(pt.x, pt.y);
    this.hoveredId = hit ? hit.id : null;
    if (hit) {
      this.canvas.style.cursor = hit.locked ? 'not-allowed' : 'move';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  _onCanvasPointerUp() {
    if (this.dragMode === 'move' || this.dragMode === 'rotate') {
      this.sound.play('place');
    }
    this.dragMode = null;
    this.canvas.style.cursor = 'default';
  }

  // =========================================================================
  // UI HELPERS (HINTS, LEVEL MODAL, SHARE LINK, TOAST)
  // =========================================================================
  _syncHintUI() {
    if (this.gameMode !== 'campaign' || !this.showHintBanner || this.runState === 'run') {
      this.els.hintBanner.classList.add('hidden');
      this.els.btnHint.classList.toggle('active', this.showHintBanner);
      return;
    }
    this.els.hintBanner.classList.remove('hidden');
    this.els.btnHint.classList.add('active');
    this.els.hintMessage.textContent = this.currentLevel.hint;
    this.els.btnToggleBlueprint.textContent = this.showBlueprintHint ? 'Hide Blueprint' : 'Show Blueprint';
  }

  _syncMuteIcon() {
    this.els.btnMute.textContent = this.sound.muted ? '🔇' : '🔊';
    this.els.btnMute.classList.toggle('active', !this.sound.muted);
  }

  _openLevelModal() {
    const grid = this.els.levelChaptersGrid;
    grid.innerHTML = '';

    const solvedCount = Object.keys(this.progress.solved).length;
    this.els.campaignProgressBadge.textContent = `${solvedCount} / ${LEVELS.length} Solved`;

    for (const ch of CHAPTERS) {
      const block = document.createElement('div');
      block.className = 'chapter-block';
      const h3 = document.createElement('h3');
      h3.innerHTML = `${ch.name} <span>${ch.subtitle}</span>`;
      block.appendChild(h3);

      const cards = document.createElement('div');
      cards.className = 'chapter-levels-grid';

      for (const lvl of LEVELS.filter((l) => l.chapter === ch.id)) {
        const rec = this.progress.solved[lvl.id];
        const totalStars = lvl.fixedParts.filter((p) => p.type === 'star_coin').length;
        const starsStr = rec
          ? '★'.repeat(rec.stars) + '☆'.repeat(Math.max(0, totalStars - rec.stars))
          : '☆'.repeat(totalStars);

        const card = document.createElement('button');
        card.className = `level-card ${lvl.id === this.currentLevel.id ? 'current' : ''} ${rec ? 'solved' : ''}`;
        card.innerHTML = `
          <div class="level-card-top">
            <span>LEVEL ${lvl.id}</span>
            <span class="level-card-stars">${starsStr}</span>
          </div>
          <div class="level-card-title">${lvl.title}</div>
          <div class="level-card-goal">${lvl.goalText}</div>
        `;
        card.addEventListener('click', () => {
          this.loadCampaignLevel(lvl.id - 1);
          this.els.levelModal.classList.add('hidden');
        });
        cards.appendChild(card);
      }

      block.appendChild(cards);
      grid.appendChild(block);
    }

    this.els.levelModal.classList.remove('hidden');
  }

  _shareSandboxMachine() {
    const compact = this.parts.map((p) => ({
      t: p.type,
      x: Math.round(p.x),
      y: Math.round(p.y),
      a: Number((p.angle || 0).toFixed(3)),
      f: p.flipped ? 1 : 0,
      c: p.channel || undefined,
    }));
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    const url = `${window.location.origin}${window.location.pathname}#machine=${encoded}`;
    window.history.replaceState(null, '', `#machine=${encoded}`);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => this._showToast('Shareable contraption link copied to clipboard!'),
        () => this._showToast('Contraption saved to page URL — copy from address bar!')
      );
    } else {
      this._showToast('Contraption saved to page URL — copy from address bar!');
    }
  }

  _tryLoadFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#machine=')) return false;
    try {
      const encoded = hash.slice('#machine='.length);
      const arr = JSON.parse(decodeURIComponent(escape(atob(encoded))));
      if (!Array.isArray(arr)) return false;
      const parts = arr.map((it, i) => ({
        id: `sh_${i + 1}`,
        type: it.t,
        x: it.x,
        y: it.y,
        angle: it.a || 0,
        flipped: Boolean(it.f),
        channel: it.c || null,
        locked: false,
      }));
      this.enterSandboxMode(parts, 'Loaded shared contraption! Hit RUN MACHINE to test it or remix!');
      return true;
    } catch {
      return false;
    }
  }

  _showToast(msg) {
    clearTimeout(this._toastTimer);
    this.els.toast.textContent = msg;
    this.els.toast.classList.remove('hidden');
    this._toastTimer = setTimeout(() => {
      this.els.toast.classList.add('hidden');
    }, 2800);
  }

  // =========================================================================
  // MAIN ANIMATION & FIXED-TIMESTEP LOOP
  // =========================================================================
  _startLoop() {
    const frame = (now) => {
      const dtMs = Math.min(50, now - this._lastFrame);
      this._lastFrame = now;
      const timeSec = (now - this._startPerf) / 1000;

      if (this.runState === 'run' && this.sim) {
        const speed = SPEEDS[this.speedIdx];
        this._simAccumulator += dtMs * speed;
        const stepMs = 1000 / 60;
        let steps = 0;
        while (this._simAccumulator >= stepMs && steps < 4) {
          this.sim.step();
          this._simAccumulator -= stepMs;
          steps++;
        }

        // Play synthesized SFX events emitted by physics engine
        const events = this.sim.consumeEvents();
        for (const ev of events) {
          this.sound.play(ev.kind, ev);
        }

        // Update HUD readouts
        this.els.timerReadout.textContent = `${this.sim.elapsedSec.toFixed(1)}s`;
        if (this.sim.stats.totalStars > 0) {
          this.els.starCount.textContent = `${this.sim.stats.starsCollected.size} / ${this.sim.stats.totalStars}`;
        }

        if (this.sim.won && !this.victoryShown) {
          this._handleVictory();
        }
      }

      // Render drafting board
      this.renderer.render(this.ctx, {
        mode: this.runState,
        parts: this.parts,
        sim: this.sim,
        timeSec,
        selectedId: this.selectedId,
        hoveredId: this.hoveredId,
        showBlueprintHint: this.showBlueprintHint,
        hintParts: this.gameMode === 'campaign' ? this.currentLevel.solution : [],
        showTrails: this.showTrails,
        showSnapDots: true,
        dragGhost: this.dragGhost,
      });

      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__contraptionLab = new ContraptionLabApp();
});
