import { BOARD_WIDTH, BOARD_HEIGHT, getPartDef } from '../parts/catalog.js';

/**
 * Hand-illustrated Canvas 2D Workshop Renderer for Contraption Lab.
 * Renders warm tactile mid-century inventor's workbench aesthetics, animated
 * gizmos, brass wiring links, blueprint hints, trails, particles, and UI handles.
 */
export class WorkshopRenderer {
  constructor() {
    this._paperPatternCanvas = this._createPaperTexture();
  }

  _createPaperTexture() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F6EFE0';
    ctx.fillRect(0, 0, 160, 160);

    // Subtle organic warm parchment paper fibers & speckles (no grid!)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const x = rand() * 160;
      const y = rand() * 160;
      const a = 0.018 + rand() * 0.025;
      ctx.fillStyle = rand() > 0.5 ? `rgba(138, 108, 72, ${a})` : `rgba(255, 250, 238, ${a * 1.4})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    for (let i = 0; i < 36; i++) {
      const x = rand() * 160;
      const y = rand() * 160;
      const len = 4 + rand() * 10;
      const ang = rand() * Math.PI;
      ctx.strokeStyle = 'rgba(150, 120, 82, 0.032)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    return c;
  }

  render(ctx, state) {
    const {
      mode, // 'edit' | 'run'
      parts, // array of part configs (edit mode)
      sim, // Simulation instance (run mode)
      timeSec,
      selectedId,
      hoveredId,
      showBlueprintHint,
      hintParts,
      showTrails,
      showSnapDots,
      dragGhost,
    } = state;

    ctx.save();

    // Screen micro-shake during cannon/popper blasts
    if (sim && sim.shakeTime > 0) {
      const mag = sim.shakeIntensity * (sim.shakeTime / 14);
      const sx = Math.sin(sim.tickCount * 1.9) * mag;
      const sy = Math.cos(sim.tickCount * 2.3) * mag;
      ctx.translate(sx, sy);
    }

    // 1. Tactile drafting board background
    this._drawWorkbenchBackground(ctx, mode === 'edit' && showSnapDots);

    // 2. Blueprint ghost hints (optional player toggle in Edit Mode)
    if (mode === 'edit' && showBlueprintHint && hintParts && hintParts.length > 0) {
      this._drawBlueprintHints(ctx, hintParts, timeSec);
    }

    // 3. Brass wiring connections between linked switches & devices
    const renderList = mode === 'run' && sim
      ? this._extractSimItems(sim)
      : parts.map((p) => this._editPartToRenderItem(p));

    this._drawChannelWires(ctx, renderList, mode === 'run', timeSec);

    // 4. Dotted physics arc trails (Run Mode)
    if (mode === 'run' && sim && showTrails) {
      this._drawTrails(ctx, sim);
    }

    // 5. Ambient force fields behind parts (wind cones, anti-grav beams, magnet arcs)
    for (const item of renderList) {
      if (!item.alive) continue;
      this._drawFieldEffects(ctx, item, timeSec, mode === 'run');
    }

    // 6. All contraption parts with soft drop shadows
    // Draw structures/gadgets first, then dynamic balls/props on top, then goals/stars
    const sorted = [...renderList].sort((a, b) => this._layerOrder(a.type) - this._layerOrder(b.type));
    for (const item of sorted) {
      if (!item.alive) continue;
      this._drawItem(ctx, item, timeSec, mode === 'run', item.id === hoveredId, item.id === selectedId);
    }

    // 7. Spawned projectiles (cannonballs)
    if (mode === 'run' && sim) {
      for (const proj of sim.projectiles) {
        if (!proj.alive) continue;
        this._drawCannonball(ctx, proj.body.position.x, proj.body.position.y, proj.body.angle);
      }
    }

    // 8. Confetti, sparks, smoke & burst particles
    if (mode === 'run' && sim) {
      this._drawParticles(ctx, sim.particles);
    }

    // 9. Edit-mode selection frame & draggable brass rotation handle
    if (mode === 'edit' && selectedId) {
      const sel = renderList.find((it) => it.id === selectedId);
      if (sel && !sel.locked) {
        this._drawSelectionOverlay(ctx, sel);
      }
    }

    // 10. Drag-from-tray ghost preview
    if (mode === 'edit' && dragGhost) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      this._drawItem(ctx, this._editPartToRenderItem(dragGhost), timeSec, false, false, false);
      ctx.restore();
    }

    // 11. Subtle inner brass workbench border accents
    this._drawCornerBrackets(ctx);

    ctx.restore();
  }

  _layerOrder(type) {
    if (['wood_ramp', 'short_ramp', 'wall_block', 'conveyor', 'trapdoor', 'gravity_pad'].includes(type)) return 1;
    if (['seesaw', 'bouncy_pad', 'pinball_bumper', 'fan', 'cannon', 'magnet', 'candle', 'spikes', 'switch_button', 'confetti_bomb'].includes(type)) return 2;
    if (['portal_orange', 'portal_teal', 'hoop', 'goal_bell', 'star_coin'].includes(type)) return 3;
    return 4; // dynamic balls, balloons, dominoes, pins, crates, rockets on top
  }

  _editPartToRenderItem(p) {
    return {
      id: p.id,
      type: p.type,
      def: getPartDef(p.type),
      x: p.x,
      y: p.y,
      angle: p.angle || 0,
      flipped: Boolean(p.flipped),
      locked: Boolean(p.locked),
      channel: p.channel || null,
      active: p.active !== undefined ? Boolean(p.active) : true,
      alive: true,
      animTimer: 0,
      flashTimer: 0,
      recoilTimer: 0,
      ringTimer: 0,
      netRipple: 0,
      triggered: false,
      ignited: false,
      openProgress: 0,
      pivotX: p.x,
      pivotY: p.y,
    };
  }

  _extractSimItems(sim) {
    const out = [];
    for (const ent of sim.entities.values()) {
      let x = ent.x;
      let y = ent.y;
      let angle = ent.angle;
      if (ent.mainBody && ent.type !== 'hoop') {
        x = ent.mainBody.position.x;
        y = ent.mainBody.position.y;
        angle = ent.mainBody.angle;
      }
      out.push({
        id: ent.id,
        type: ent.type,
        def: ent.def,
        x,
        y,
        angle,
        flipped: ent.flipped,
        locked: ent.locked,
        channel: ent.channel,
        active: ent.active,
        alive: ent.alive,
        animTimer: ent.animTimer,
        flashTimer: ent.flashTimer,
        recoilTimer: ent.recoilTimer,
        ringTimer: ent.ringTimer,
        netRipple: ent.netRipple,
        triggered: ent.triggered,
        ignited: ent.ignited,
        openProgress: ent.openProgress,
        pivotX: ent.x,
        pivotY: ent.y,
      });
    }
    return out;
  }

  _drawWorkbenchBackground(ctx, showSnapDots) {
    if (this._paperPatternCanvas) {
      const pat = ctx.createPattern(this._paperPatternCanvas, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    } else {
      ctx.fillStyle = '#F6EFE0';
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    }

    // Soft warm overhead drafting-lamp glow + gentle edge vignette
    const lamp = ctx.createRadialGradient(
      BOARD_WIDTH * 0.5,
      BOARD_HEIGHT * 0.32,
      40,
      BOARD_WIDTH * 0.5,
      BOARD_HEIGHT * 0.5,
      BOARD_WIDTH * 0.72
    );
    lamp.addColorStop(0, 'rgba(255, 250, 236, 0.42)');
    lamp.addColorStop(0.65, 'rgba(246, 239, 224, 0)');
    lamp.addColorStop(1, 'rgba(122, 92, 58, 0.14)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    // Optional subtle pegboard pinholes in Edit Mode (not a harsh grid)
    if (showSnapDots) {
      ctx.fillStyle = 'rgba(130, 102, 68, 0.17)';
      for (let x = 40; x < BOARD_WIDTH; x += 40) {
        for (let y = 40; y < BOARD_HEIGHT; y += 40) {
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle inset workbench margin rule
    ctx.strokeStyle = 'rgba(138, 106, 68, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, BOARD_WIDTH - 20, BOARD_HEIGHT - 20);
  }

  _drawCornerBrackets(ctx) {
    const corners = [
      [10, 10, 1, 1],
      [BOARD_WIDTH - 10, 10, -1, 1],
      [10, BOARD_HEIGHT - 10, 1, -1],
      [BOARD_WIDTH - 10, BOARD_HEIGHT - 10, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.save();
      ctx.strokeStyle = '#9E7334';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 18);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 18, cy);
      ctx.stroke();

      // Tiny brass corner rivet
      ctx.fillStyle = '#C9963B';
      ctx.beginPath();
      ctx.arc(cx + dx * 7, cy + dy * 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawBlueprintHints(ctx, hintParts, timeSec) {
    const pulse = 0.55 + Math.sin(timeSec * 3.5) * 0.2;
    for (const hp of hintParts) {
      const def = getPartDef(hp.type);
      if (!def) continue;
      ctx.save();
      ctx.translate(hp.x, hp.y);
      ctx.rotate(hp.angle || 0);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(30, 111, 120, 0.14)';
      ctx.strokeStyle = '#1E6F78';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);

      if (def.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, def.radius + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const w = def.width || 50;
        const h = def.height || 30;
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.rotate(-(hp.angle || 0));
      ctx.fillStyle = '#14535B';
      ctx.font = '700 10px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(def.name, 0, -(def.height ? def.height / 2 + 10 : (def.radius || 20) + 10));
      ctx.restore();
    }
  }

  _drawChannelWires(ctx, items, isRunning, timeSec) {
    const switches = items.filter((i) => i.type === 'switch_button' && i.channel);
    for (const sw of switches) {
      const targets = items.filter(
        (i) => i.id !== sw.id && i.channel === sw.channel && i.alive
      );
      for (const tgt of targets) {
        ctx.save();
        const midX = (sw.x + tgt.x) * 0.5;
        const midY = Math.max(sw.y, tgt.y) + 42;
        ctx.strokeStyle = sw.triggered
          ? 'rgba(201, 74, 56, 0.85)'
          : 'rgba(168, 118, 42, 0.52)';
        ctx.lineWidth = sw.triggered ? 3 : 2;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = isRunning ? -timeSec * 36 : 0;
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.quadraticCurveTo(midX, Math.min(BOARD_HEIGHT - 16, midY), tgt.x, tgt.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _drawTrails(ctx, sim) {
    for (const pts of sim.trails.values()) {
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length; i++) {
        const frac = i / pts.length;
        ctx.fillStyle = `rgba(180, 108, 44, ${frac * 0.45})`;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 1.5 + frac * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawFieldEffects(ctx, item, timeSec, isRunning) {
    // 1. Copper Fan animated wind cone
    if (item.type === 'fan' && item.active) {
      const dir = item.flipped ? -1 : 1;
      const range = item.def.windRange;
      const halfW = item.def.windWidth * 0.5;
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      ctx.scale(dir, 1);

      const grad = ctx.createLinearGradient(20, 0, range, 0);
      grad.addColorStop(0, 'rgba(30, 111, 120, 0.16)');
      grad.addColorStop(0.7, 'rgba(30, 111, 120, 0.06)');
      grad.addColorStop(1, 'rgba(30, 111, 120, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(22, -halfW * 0.85);
      ctx.lineTo(range, -halfW * 1.45);
      ctx.lineTo(range, halfW * 1.45);
      ctx.lineTo(22, halfW * 0.85);
      ctx.closePath();
      ctx.fill();

      // Animated wind ribbons
      ctx.strokeStyle = 'rgba(30, 111, 120, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let row = -1; row <= 1; row++) {
        const phase = (timeSec * (isRunning ? 2.8 : 1.4) + row * 0.37 + 10) % 1;
        const startX = 28 + phase * (range - 75);
        const len = 38 + (1 - phase) * 20;
        const yOff = row * 19 * (1 + phase * 0.4);
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.7;
        ctx.beginPath();
        ctx.moveTo(startX, yOff);
        ctx.quadraticCurveTo(startX + len * 0.5, yOff + Math.sin(timeSec * 6 + row) * 5, startX + len, yOff);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Electromagnet pulsing field arcs
    if (item.type === 'magnet' && item.active) {
      ctx.save();
      ctx.translate(item.x, item.y);
      const maxR = item.def.magnetRange * 0.65;
      for (let i = 0; i < 3; i++) {
        const p = (1 - ((timeSec * 0.65 + i / 3) % 1));
        const r = 28 + p * maxR;
        ctx.strokeStyle = `rgba(30, 111, 120, ${(1 - p) * 0.28})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Anti-Gravity Pad shimmering levitation beam
    if (item.type === 'gravity_pad' && item.active) {
      const range = item.def.gravRange;
      const halfW = item.def.width * 0.48;
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      const grad = ctx.createLinearGradient(0, -8, 0, -range);
      grad.addColorStop(0, 'rgba(30, 140, 145, 0.25)');
      grad.addColorStop(0.65, 'rgba(244, 201, 93, 0.12)');
      grad.addColorStop(1, 'rgba(30, 140, 145, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-halfW, -range, halfW * 2, range - 6);

      // Rising levitation bubbles & upward chevrons
      for (let i = 0; i < 6; i++) {
        const p = (timeSec * 0.7 + i * 0.17) % 1;
        const bx = Math.sin(i * 2.1 + timeSec * 2) * (halfW - 12);
        const by = -14 - p * (range - 20);
        ctx.fillStyle = `rgba(255, 248, 220, ${Math.sin(p * Math.PI) * 0.65})`;
        ctx.strokeStyle = `rgba(30, 130, 136, ${Math.sin(p * Math.PI) * 0.55})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Brass Gong expanding soundwaves when struck
    if (item.type === 'goal_bell' && item.ringTimer > 0) {
      ctx.save();
      ctx.translate(item.x, item.y);
      const p = 1 - item.ringTimer;
      for (let k = 0; k < 2; k++) {
        const r = 32 + (p + k * 0.18) * 75;
        ctx.strokeStyle = `rgba(224, 152, 36, ${Math.max(0, item.ringTimer - k * 0.2) * 0.7})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawItem(ctx, item, timeSec, isRunning, isHovered, isSelected) {
    ctx.save();

    // Seesaw fulcrum base sits stationary beneath rotating beam
    if (item.type === 'seesaw') {
      this._drawSeesawFulcrum(ctx, item.pivotX, item.pivotY);
    }

    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle || 0);

    // Subtle elevation shadow for tactile physical feel
    if (!['portal_orange', 'portal_teal', 'star_coin'].includes(item.type)) {
      ctx.shadowColor = 'rgba(54, 36, 18, 0.22)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 4;
    }

    this.drawPartGraphic(ctx, item, timeSec, isRunning);

    ctx.shadowColor = 'transparent';
    ctx.restore();

    // Subtle hover highlight / lock badge in Edit Mode
    if (!isRunning && isHovered && !isSelected) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle || 0);
      ctx.strokeStyle = item.locked ? 'rgba(138, 106, 68, 0.45)' : 'rgba(201, 74, 56, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      const def = item.def;
      if (def.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, def.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const w = def.width || 60;
        const h = def.height || 30;
        ctx.strokeRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
      }
      ctx.restore();

      if (item.locked) {
        ctx.save();
        ctx.fillStyle = 'rgba(61, 43, 31, 0.78)';
        ctx.beginPath();
        ctx.roundRect(item.x - 24, item.y - 36, 48, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#F6EFE0';
        ctx.font = '600 9px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FIXED', item.x, item.y - 25);
        ctx.restore();
      }
    }
  }

  _drawSeesawFulcrum(ctx, px, py) {
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = '#52443A';
    ctx.strokeStyle = '#2B211A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(-22, 34);
    ctx.lineTo(22, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base plate
    ctx.fillStyle = '#3B2F27';
    ctx.fillRect(-28, 32, 56, 6);
    ctx.restore();
  }

  drawPartGraphic(ctx, item, timeSec = 0, isRunning = false) {
    const { type, def } = item;

    switch (type) {
      case 'basketball': {
        const r = def.radius;
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, 2, 0, 0, r);
        g.addColorStop(0, '#F6A14A');
        g.addColorStop(0.65, '#D86320');
        g.addColorStop(1, '#983B10');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#3A1C0D';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
        ctx.stroke();
        // Basketball seams
        ctx.beginPath();
        ctx.moveTo(-r + 1, 0);
        ctx.lineTo(r - 1, 0);
        ctx.moveTo(0, -r + 1);
        ctx.lineTo(0, r - 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.72, 0, r * 0.72, -0.92, 0.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.72, 0, r * 0.72, Math.PI - 0.92, Math.PI + 0.92);
        ctx.stroke();
        break;
      }

      case 'bowling_ball': {
        const r = def.radius;
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 2, 0, 0, r);
        g.addColorStop(0, '#9E2B3B');
        g.addColorStop(0.55, '#59111E');
        g.addColorStop(1, '#22060B');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        // Specular shine
        ctx.fillStyle = 'rgba(255, 220, 225, 0.25)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.35, -r * 0.36, 5.5, 3, -0.6, 0, Math.PI * 2);
        ctx.fill();
        // 3 finger holes
        ctx.fillStyle = '#150306';
        [[-4, -6], [4, -6], [0, 2]].forEach(([hx, hy]) => {
          ctx.beginPath();
          ctx.arc(hx, hy, 2.7, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'tennis_ball': {
        const r = def.radius;
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1.5, 0, 0, r);
        g.addColorStop(0, '#E3F86A');
        g.addColorStop(0.7, '#B4CF2E');
        g.addColorStop(1, '#799116');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(255, 255, 245, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-r * 0.65, 0, r * 0.72, -0.85, 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.65, 0, r * 0.72, Math.PI - 0.85, Math.PI + 0.85);
        ctx.stroke();
        ctx.strokeStyle = '#5B6E0E';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'steel_ball': {
        const r = def.radius;
        const g = ctx.createRadialGradient(-r * 0.38, -r * 0.38, 1.5, 0, 0, r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.28, '#C8D1D8');
        g.addColorStop(0.75, '#68747E');
        g.addColorStop(1, '#313940');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#252B30';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        break;
      }

      case 'balloon': {
        const r = def.radius;
        // Waving string below balloon
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#7A634A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, r + 2);
        const sway = Math.sin(timeSec * 4 + item.x) * 4;
        ctx.quadraticCurveTo(sway, r + 14, -sway * 0.6, r + 26);
        ctx.stroke();

        // Balloon body
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, 2, 0, 0, r * 1.15);
        g.addColorStop(0, '#FF8B7B');
        g.addColorStop(0.55, '#D94B38');
        g.addColorStop(1, '#96271C');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, -1, r * 0.94, r * 1.04, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#751D14';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Carnival cream stripe
        ctx.strokeStyle = 'rgba(255, 244, 224, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, -1, r * 0.65, -0.9, 0.9);
        ctx.stroke();

        // Glossy specular oval
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.38, 4.5, 7.5, -0.45, 0, Math.PI * 2);
        ctx.fill();

        // Knot
        ctx.fillStyle = '#A82F22';
        ctx.beginPath();
        ctx.moveTo(-4, r + 2);
        ctx.lineTo(4, r + 2);
        ctx.lineTo(0, r - 3);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'domino': {
        const w = def.width;
        const h = def.height;
        ctx.fillStyle = '#FAF3E3';
        ctx.strokeStyle = '#3B2818';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Divider bar
        ctx.fillStyle = '#3B2818';
        ctx.fillRect(-w / 2 + 2, -1, w - 4, 2);
        // Pips
        [[-0, -14], [0, -7], [0, 8], [0, 15]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(px, py, 1.8, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'crate': {
        const w = def.width;
        const h = def.height;
        ctx.fillStyle = '#C99252';
        ctx.strokeStyle = '#5A3A1B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Inner recessed plank + diagonal cross-brace
        ctx.fillStyle = '#B57D40';
        ctx.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
        ctx.strokeStyle = '#6E4822';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, -h / 2 + 6);
        ctx.lineTo(w / 2 - 6, h / 2 - 6);
        ctx.moveTo(w / 2 - 6, -h / 2 + 6);
        ctx.lineTo(-w / 2 + 6, h / 2 - 6);
        ctx.stroke();
        // Corner nails
        ctx.fillStyle = '#3A2818';
        [[-15, -15], [15, -15], [-15, 15], [15, 15]].forEach(([nx, ny]) => {
          ctx.beginPath();
          ctx.arc(nx, ny, 1.6, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'bowling_pin': {
        const h = def.height;
        ctx.fillStyle = '#FDFBF7';
        ctx.strokeStyle = '#4B3C32';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, h / 2);
        ctx.quadraticCurveTo(-10, 8, -4.5, -6);
        ctx.quadraticCurveTo(-7.5, -16, 0, -h / 2);
        ctx.quadraticCurveTo(7.5, -16, 4.5, -6);
        ctx.quadraticCurveTo(10, 8, 6, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Classic twin red stripes on neck
        ctx.fillStyle = '#C94A38';
        ctx.fillRect(-5, -11, 10, 2.5);
        ctx.fillRect(-5, -6.5, 10, 2.5);
        break;
      }

      case 'wood_ramp':
      case 'short_ramp': {
        const w = def.width;
        const h = def.height;
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#D7A362');
        g.addColorStop(0.5, '#BC8242');
        g.addColorStop(1, '#8F5C2A');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#4E3117';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Subtle wood grain lines
        ctx.strokeStyle = 'rgba(78, 49, 23, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 12, -2);
        ctx.lineTo(w / 2 - 12, -2);
        ctx.moveTo(-w / 2 + 20, 3);
        ctx.lineTo(w / 2 - 18, 3);
        ctx.stroke();
        // Brass end rivets
        ctx.fillStyle = '#E5B95C';
        ctx.strokeStyle = '#6E4C1B';
        ctx.lineWidth = 1;
        [-w / 2 + 9, w / 2 - 9].forEach((rx) => {
          ctx.beginPath();
          ctx.arc(rx, 0, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'wall_block': {
        const w = def.width;
        const h = def.height;
        ctx.fillStyle = '#9E5341';
        ctx.strokeStyle = '#4A251B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Brick mortar lines
        ctx.strokeStyle = '#D7C4A9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 2, 0);
        ctx.lineTo(w / 2 - 2, 0);
        ctx.moveTo(0, -h / 2 + 2);
        ctx.lineTo(0, 0);
        ctx.moveTo(-w / 4, 0);
        ctx.lineTo(-w / 4, h / 2 - 2);
        ctx.moveTo(w / 4, 0);
        ctx.lineTo(w / 4, h / 2 - 2);
        ctx.stroke();
        break;
      }

      case 'bouncy_pad': {
        const w = def.width;
        const h = def.height;
        const squash = Math.sin((item.animTimer || 0) * Math.PI) * 5;
        ctx.shadowColor = 'transparent';
        // Base brass bar
        ctx.fillStyle = '#8F6B2E';
        ctx.strokeStyle = '#473313';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 4, h / 2 - 6, w - 8, 6, 2);
        ctx.fill();
        ctx.stroke();

        // 3 coiled zigzag brass springs
        ctx.strokeStyle = '#C9963B';
        ctx.lineWidth = 2.4;
        [-w * 0.3, 0, w * 0.3].forEach((sx) => {
          ctx.beginPath();
          ctx.moveTo(sx, h / 2 - 6);
          ctx.lineTo(sx - 5, 1 + squash * 0.5);
          ctx.lineTo(sx + 5, -3 + squash * 0.7);
          ctx.lineTo(sx, -h / 2 + 7 + squash);
          ctx.stroke();
        });

        // Red cushioned top pad
        const g = ctx.createLinearGradient(0, -h / 2 + squash, 0, -h / 2 + 10 + squash);
        g.addColorStop(0, '#E8634E');
        g.addColorStop(1, '#B33524');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#5E180F';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2 + squash, w, 10, 5);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'seesaw': {
        const w = def.width;
        const h = def.height;
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#E0A95B');
        g.addColorStop(1, '#9E682B');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#4A2E14';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        // Red launch stripes on ends
        ctx.fillStyle = '#C94A38';
        ctx.fillRect(-w / 2 + 6, -h / 2 + 2, 16, h - 4);
        ctx.fillRect(w / 2 - 22, -h / 2 + 2, 16, h - 4);
        // Central brass pivot axle
        ctx.fillStyle = '#F4C95D';
        ctx.strokeStyle = '#5A3E12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'conveyor': {
        const w = def.width;
        const h = def.height;
        const r = h / 2;
        const dir = item.flipped ? -1 : 1;
        // Charcoal belt capsule
        ctx.fillStyle = '#3B3632';
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, r);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Animated directional golden chevrons along belt
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 12, -h / 2 + 3, w - 24, h - 6, 4);
        ctx.clip();
        const offset = ((timeSec * (isRunning ? 52 : 20)) % 22) * dir;
        ctx.strokeStyle = '#F4C95D';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let cx = -w / 2 - 22; cx <= w / 2 + 22; cx += 22) {
          const px = cx + offset;
          ctx.beginPath();
          ctx.moveTo(px - 4 * dir, -5);
          ctx.lineTo(px + 3 * dir, 0);
          ctx.lineTo(px - 4 * dir, 5);
          ctx.stroke();
        }
        ctx.restore();

        // Twin spinning brass rollers on ends
        [-w / 2 + r, w / 2 - r].forEach((rx) => {
          ctx.save();
          ctx.translate(rx, 0);
          ctx.rotate(timeSec * (isRunning ? 5 : 2) * dir);
          ctx.fillStyle = '#D9A54A';
          ctx.strokeStyle = '#543A14';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-r + 5, 0);
          ctx.lineTo(r - 5, 0);
          ctx.moveTo(0, -r + 5);
          ctx.lineTo(0, r - 5);
          ctx.stroke();
          ctx.restore();
        });
        break;
      }

      case 'pinball_bumper': {
        const r = def.radius;
        const flash = item.flashTimer || 0;
        const scale = 1 + flash * 0.14;
        ctx.scale(scale, scale);

        // Outer chrome ring
        ctx.fillStyle = flash > 0.2 ? '#FFF3B0' : '#E0A83E';
        ctx.strokeStyle = '#5A3A10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Inner vermilion enamel dome
        ctx.fillStyle = flash > 0.2 ? '#F4C95D' : '#C94A38';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        // Center star emblem
        this._drawStarPath(ctx, 0, 0, 5, r * 0.44, r * 0.2);
        ctx.fillStyle = '#FFF7DF';
        ctx.fill();
        break;
      }

      case 'trapdoor': {
        const w = def.width;
        const h = def.height;
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#A86E34');
        g.addColorStop(1, '#6D431D');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#38220E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Brass strap bands
        ctx.fillStyle = '#D8A241';
        ctx.fillRect(-w / 2 + 12, -h / 2, 8, h);
        ctx.fillRect(w / 2 - 20, -h / 2, 8, h);
        // Hinge knuckle on hinge side
        const hx = item.flipped ? w / 2 - 3 : -w / 2 + 3;
        ctx.fillStyle = '#F4C95D';
        ctx.strokeStyle = '#4A320F';
        ctx.beginPath();
        ctx.arc(hx, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (item.channel) {
          this._drawChannelBadge(ctx, 0, 0, item.channel);
        }
        break;
      }

      case 'fan': {
        const w = def.width;
        const h = def.height;
        const dir = item.flipped ? -1 : 1;
        ctx.scale(dir, 1);

        // Copper shroud body
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, '#D4824E');
        g.addColorStop(0.55, '#AD582B');
        g.addColorStop(1, '#6E3315');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#3F1D0C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w * 0.85, h, 7);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Spinning blades peeking out the front grill
        const bladeSpan = Math.sin(timeSec * (isRunning ? 24 : 9)) * (h * 0.36);
        ctx.strokeStyle = '#332C28';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.36, -Math.abs(bladeSpan) - 4);
        ctx.lineTo(w * 0.36, Math.abs(bladeSpan) + 4);
        ctx.stroke();

        // Front brass safety cage bars
        ctx.strokeStyle = '#E5B95C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w * 0.25, -h / 2 + 4, 10, h - 8, 3);
        ctx.stroke();

        // Brass motor emblem
        ctx.fillStyle = '#F4C95D';
        ctx.beginPath();
        ctx.arc(-4, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'cannon': {
        const dir = item.flipped ? -1 : 1;
        const recoil = (item.recoilTimer || 0) * 9;
        ctx.scale(dir, 1);
        ctx.translate(-recoil, 0);

        // Cast-iron tapered cannon barrel
        const g = ctx.createLinearGradient(0, -16, 0, 16);
        g.addColorStop(0, '#5A5552');
        g.addColorStop(0.45, '#332F2D');
        g.addColorStop(1, '#1A1817');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#11100F';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-28, -14);
        ctx.lineTo(32, -10);
        ctx.lineTo(32, 10);
        ctx.lineTo(-28, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Brass barrel rings & muzzle lip
        ctx.fillStyle = '#D9A443';
        ctx.fillRect(-16, -13.5, 5, 27);
        ctx.fillRect(6, -12, 5, 24);
        ctx.fillRect(28, -12, 6, 24);

        // Wooden carriage wheel
        ctx.fillStyle = '#9B622F';
        ctx.strokeStyle = '#4A2C12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-10, 14, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F4C95D';
        ctx.beginPath();
        ctx.arc(-10, 14, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Fuse tail
        ctx.strokeStyle = '#C99B62';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-28, -4);
        ctx.quadraticCurveTo(-36, -12, -34, -18);
        ctx.stroke();

        if (item.channel) {
          ctx.scale(dir, 1);
          this._drawChannelBadge(ctx, 0, 0, item.channel);
        }
        break;
      }

      case 'rocket': {
        const w = def.width;
        const h = def.height;
        // Wooden stick tail
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#B88446';
        ctx.fillRect(-2, h / 2 - 4, 4, 14);

        // Swept crimson fins
        ctx.fillStyle = '#B53524';
        ctx.strokeStyle = '#59160E';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 2, 8);
        ctx.lineTo(-w / 2 - 7, 22);
        ctx.lineTo(-w / 2 + 4, 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w / 2 - 2, 8);
        ctx.lineTo(w / 2 + 7, 22);
        ctx.lineTo(w / 2 - 4, 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cream fuselage with red diagonal stripes
        ctx.fillStyle = '#FAF2E1';
        ctx.strokeStyle = '#4A2A1A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 2, -10, w - 4, 32, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#C94A38';
        ctx.fillRect(-w / 2 + 3, -2, w - 6, 7);
        ctx.fillRect(-w / 2 + 3, 10, w - 6, 6);

        // Pointed nosecone
        ctx.fillStyle = '#C94A38';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 1, -10);
        ctx.lineTo(0, -h / 2 - 4);
        ctx.lineTo(w / 2 - 1, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (item.channel) {
          this._drawChannelBadge(ctx, 0, 5, item.channel);
        }
        break;
      }

      case 'magnet': {
        // Classic red horseshoe electromagnet with steel poles
        ctx.lineWidth = 11;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = '#C94A38';
        ctx.beginPath();
        ctx.arc(0, -4, 16, Math.PI, 0, false);
        ctx.lineTo(16, 16);
        ctx.moveTo(-16, -4);
        ctx.lineTo(-16, 16);
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Chrome pole tips
        ctx.fillStyle = '#D7E0E6';
        ctx.strokeStyle = '#3C464E';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-21.5, 11, 11, 11);
        ctx.strokeRect(-21.5, 11, 11, 11);
        ctx.fillRect(10.5, 11, 11, 11);
        ctx.strokeRect(10.5, 11, 11, 11);

        // Copper coil wraps
        ctx.fillStyle = '#E5B04D';
        ctx.fillRect(-21, -2, 10, 6);
        ctx.fillRect(11, -2, 10, 6);
        break;
      }

      case 'candle': {
        // Brass saucer holder
        ctx.fillStyle = '#C9963B';
        ctx.strokeStyle = '#5A3E12';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-16, 18, 32, 8, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Cream wax pillar
        ctx.fillStyle = '#FAF2DE';
        ctx.strokeStyle = '#9B8768';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-8, -14, 16, 33, 3);
        ctx.fill();
        ctx.stroke();

        // Wick
        ctx.strokeStyle = '#2A221C';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(0, -19);
        ctx.stroke();

        // Animated flickering multi-layer flame!
        const flick = Math.sin(timeSec * 16 + item.x) * 2.2;
        const halo = ctx.createRadialGradient(0, -25, 2, 0, -25, 24);
        halo.addColorStop(0, 'rgba(255, 210, 90, 0.42)');
        halo.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, -25, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E87324';
        ctx.beginPath();
        ctx.moveTo(0, -37 + flick * 0.4);
        ctx.quadraticCurveTo(9, -25, 0, -17);
        ctx.quadraticCurveTo(-9, -25, 0, -37 + flick * 0.4);
        ctx.fill();

        ctx.fillStyle = '#FFE37A';
        ctx.beginPath();
        ctx.moveTo(flick * 0.3, -31);
        ctx.quadraticCurveTo(4.5, -24, 0, -19);
        ctx.quadraticCurveTo(-4.5, -24, flick * 0.3, -31);
        ctx.fill();
        break;
      }

      case 'spikes': {
        const w = def.width;
        const h = def.height;
        // Sharp copper tacks pointing along local -Y
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#D7E0E6';
        ctx.strokeStyle = '#3C464E';
        ctx.lineWidth = 1.3;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const tx = -w / 2 + 10 + (i / (count - 1)) * (w - 20);
          ctx.beginPath();
          ctx.moveTo(tx - 5, 1);
          ctx.lineTo(tx, -h / 2 - 5);
          ctx.lineTo(tx + 5, 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Brass mounting strip
        ctx.fillStyle = '#B88433';
        ctx.strokeStyle = '#4E3510';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-w / 2, 0, w, 9, 3);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'portal_orange':
      case 'portal_teal': {
        const isOrange = type === 'portal_orange';
        const mainColor = isOrange ? '#E07A2F' : '#1E8A91';
        const glowColor = isOrange ? 'rgba(224, 122, 47, 0.32)' : 'rgba(30, 138, 145, 0.32)';
        const coreColor = isOrange ? '#FFE3A8' : '#B8F2F0';
        const dir = item.flipped ? -1 : 1;
        const h = def.height;

        ctx.shadowColor = 'transparent';
        // Outer soft vortex glow
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, h * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling portal ring
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, h * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Animated inner core
        ctx.fillStyle = coreColor;
        ctx.globalAlpha = 0.65 + Math.sin(timeSec * 6) * 0.15;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.5, h * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Brass housing clamps top & bottom
        ctx.fillStyle = '#B68436';
        ctx.strokeStyle = '#4B3411';
        ctx.lineWidth = 1.4;
        [-h * 0.47, h * 0.47].forEach((cy) => {
          ctx.beginPath();
          ctx.roundRect(-8, cy - 4, 16, 8, 3);
          ctx.fill();
          ctx.stroke();
        });

        // Directional exit arrow indicator!
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const ax = 20 * dir;
        ctx.beginPath();
        ctx.moveTo(ax - 7 * dir, -6);
        ctx.lineTo(ax, 0);
        ctx.lineTo(ax - 7 * dir, 6);
        ctx.stroke();
        break;
      }

      case 'gravity_pad': {
        const w = def.width;
        const h = def.height;
        ctx.fillStyle = '#334E54';
        ctx.strokeStyle = '#1B2D31';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Glowing emitter strip on top
        ctx.fillStyle = '#56C5C7';
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 10, -h / 2 + 2, w - 20, 6, 3);
        ctx.fill();

        // Brass end-bolts
        ctx.fillStyle = '#E5B95C';
        [-w / 2 + 6, w / 2 - 6].forEach((bx) => {
          ctx.beginPath();
          ctx.arc(bx, 1, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }

      case 'confetti_bomb': {
        const w = def.width;
        const h = def.height;
        // Festive striped party popper drum
        ctx.fillStyle = '#C94A38';
        ctx.strokeStyle = '#541A12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2 + 4, w, h - 4, 5);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Gold band + star emblem
        ctx.fillStyle = '#F4C95D';
        ctx.fillRect(-w / 2 + 1, -4, w - 2, 12);
        this._drawStarPath(ctx, 0, 2, 5, 6.5, 3);
        ctx.fillStyle = '#C94A38';
        ctx.fill();

        // Sizzling top fuse
        ctx.strokeStyle = '#B89058';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -h / 2 + 4);
        ctx.quadraticCurveTo(6, -h / 2 - 6, 12, -h / 2 - 9);
        ctx.stroke();

        const spark = 2.5 + Math.sin(timeSec * 22) * 1.4;
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(12, -h / 2 - 9, spark, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'switch_button': {
        const w = def.width;
        const h = def.height;
        const pressed = item.triggered ? 5 : 0;

        // Red mushroom plunger cap
        ctx.fillStyle = item.triggered ? '#4F9D69' : '#D94B38';
        ctx.strokeStyle = '#4E170F';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w * 0.34, -h / 2 - 7 + pressed, w * 0.68, 12, 6);
        ctx.fill();
        ctx.stroke();

        // Riveted brass baseplate
        ctx.fillStyle = '#C6923B';
        ctx.strokeStyle = '#523812';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -2, w, h * 0.65, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        if (item.channel) {
          this._drawChannelBadge(ctx, 0, 4, item.channel);
        }
        break;
      }

      case 'hoop': {
        const w = def.width;
        const h = def.height;
        const ripple = Math.sin((item.netRipple || 0) * Math.PI * 4) * (item.netRipple || 0) * 5;
        ctx.shadowColor = 'transparent';

        // Back woven basket net
        ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, -h / 2 + 6);
        ctx.lineTo(w / 2 - 6, -h / 2 + 6);
        ctx.lineTo(w / 2 - 12 + ripple, h / 2 - 4);
        ctx.lineTo(-w / 2 + 12 + ripple, h / 2 - 4);
        ctx.closePath();
        ctx.fill();

        // Criss-cross diamond cord mesh
        ctx.strokeStyle = '#B89E7A';
        ctx.lineWidth = 1.5;
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 10, -h / 2 + 8);
          ctx.lineTo(i * 8 + 14 + ripple, h / 2 - 5);
          ctx.moveTo(i * 10, -h / 2 + 8);
          ctx.lineTo(i * 8 - 14 + ripple, h / 2 - 5);
          ctx.stroke();
        }

        // Basket outer wood/brass U-frame
        ctx.strokeStyle = '#C94A38';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, -h / 2 + 6);
        ctx.lineTo(-w / 2 + 9, h / 2 - 3);
        ctx.lineTo(w / 2 - 9, h / 2 - 3);
        ctx.lineTo(w / 2 - 4, -h / 2 + 6);
        ctx.stroke();

        // Brass top rim lip
        ctx.fillStyle = '#E09A2F';
        ctx.strokeStyle = '#5A3A10';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 2, -h / 2 + 2, w + 4, 8, 4);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'goal_bell': {
        const r = def.radius;
        const wob = Math.sin((item.ringTimer || 0) * Math.PI * 8) * (item.ringTimer || 0) * 0.22;
        ctx.rotate(wob);

        // Top suspension yoke
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#4A3618';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, -r - 8);
        ctx.lineTo(12, -r - 8);
        ctx.moveTo(0, -r - 8);
        ctx.lineTo(0, -r + 2);
        ctx.stroke();

        // Hammered golden brass laboratory gong
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
        g.addColorStop(0, '#FFF1B3');
        g.addColorStop(0.45, '#E4AD3B');
        g.addColorStop(0.85, '#B0741C');
        g.addColorStop(1, '#6E450E');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#4F320B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Concentric hammered ring + center boss
        ctx.strokeStyle = 'rgba(79, 50, 11, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#FFF0B8';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'star_coin': {
        const bob = Math.sin(timeSec * 3.4 + item.x * 0.05) * 3.5;
        ctx.translate(0, bob);
        ctx.rotate(Math.sin(timeSec * 2 + item.y) * 0.14);
        this._drawStarPath(ctx, 0, 0, 5, 16, 7.5);
        const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 16);
        g.addColorStop(0, '#FFF6C2');
        g.addColorStop(0.55, '#F4C13B');
        g.addColorStop(1, '#C47D18');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#73470B';
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
        break;
      }
    }
  }

  _drawCannonball(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const g = ctx.createRadialGradient(-3.5, -3.5, 1, 0, 0, 11);
    g.addColorStop(0, '#6B6A6E');
    g.addColorStop(0.6, '#2D2C30');
    g.addColorStop(1, '#121114');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawChannelBadge(ctx, x, y, channel) {
    ctx.save();
    ctx.fillStyle = '#1E6F78';
    ctx.strokeStyle = '#FAF3E3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9E8';
    ctx.font = '700 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(channel, x, y + 0.5);
    ctx.restore();
  }

  _drawStarPath(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  _drawSelectionOverlay(ctx, item) {
    const def = item.def;
    const handleDist = this.getRotateHandleDistance(def);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle || 0);

    // Selection frame
    ctx.strokeStyle = '#C94A38';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    if (def.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, def.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const w = def.width || 60;
      const h = def.height || 30;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 6);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draggable brass rotation knob (top stem)
    if (def.rotatable) {
      const startY = def.shape === 'circle' ? -(def.radius + 7) : -((def.height || 30) / 2 + 6);
      ctx.strokeStyle = '#C94A38';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, startY);
      ctx.lineTo(0, -handleDist);
      ctx.stroke();

      ctx.fillStyle = '#F4C95D';
      ctx.strokeStyle = '#8F3021';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -handleDist, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny circular arrow dot inside knob
      ctx.fillStyle = '#8F3021';
      ctx.beginPath();
      ctx.arc(0, -handleDist, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  getRotateHandleDistance(def) {
    if (!def) return 44;
    if (def.shape === 'circle') return def.radius + 32;
    return (def.height || 30) / 2 + 30;
  }

  getRotateHandleWorldPos(part) {
    const def = getPartDef(part.type);
    if (!def || !def.rotatable) return null;
    const dist = this.getRotateHandleDistance(def);
    const a = part.angle || 0;
    return {
      x: part.x + Math.sin(a) * dist,
      y: part.y - Math.cos(a) * dist,
    };
  }

  /**
   * Renders a crisp mini-illustration of any contraption part for the Workshop Parts Bin.
   */
  renderIcon(canvas, type) {
    const def = getPartDef(type);
    if (!def) return;
    const dpr = window.devicePixelRatio || 1;
    const size = 48;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const maxDim = def.shape === 'circle'
      ? def.radius * 2.2
      : Math.max(def.width || 48, def.height || 48) * 1.1;
    const scale = Math.min(1, 38 / maxDim);

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    this.drawPartGraphic(ctx, this._editPartToRenderItem({ id: 'icon', type, x: 0, y: 0 }), 0.6, false);
    ctx.restore();
  }
}
