import Matter from 'matter-js';
import { BOARD_WIDTH, BOARD_HEIGHT, getPartDef } from '../parts/catalog.js';

const { Engine, World, Bodies, Body, Composite, Constraint, Events } = Matter;

export const FIXED_DT = 1000 / 60;

/**
 * Deterministic Rube Goldberg physics simulation powered by Matter.js.
 * Zero DOM dependencies so it runs identically in browser and Node.js tests.
 */
export class Simulation {
  constructor(parts, goalConfig = null) {
    this.initialParts = parts.map((p) => ({
      ...p,
      meta: p.meta ? { ...p.meta } : {},
    }));
    this.goalConfig = goalConfig;

    this.engine = Engine.create({
      gravity: { x: 0, y: 1.0, scale: 0.001 },
      positionIterations: 8,
      velocityIterations: 6,
    });

    this.tickCount = 0;
    this.elapsedSec = 0;
    this.entities = new Map(); // id -> runtime entity
    this.bodyToEntity = new Map(); // Matter body id -> entity
    this.projectiles = []; // dynamic spawned bodies (e.g. cannonballs)
    this.particles = [];
    this.eventsQueue = []; // sound / feedback events consumed by renderer/audio
    this.trails = new Map(); // entityId -> [{x,y}]

    this.won = false;
    this.winTick = null;
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    // Goal tracking stats
    this.stats = {
      hoopScoredIds: new Set(),
      hoopScoredTypes: [],
      bellsRung: new Set(),
      balloonsPopped: 0,
      totalBalloons: 0,
      pinsDown: new Set(),
      totalPins: 0,
      starsCollected: new Set(),
      totalStars: 0,
      switchesPressed: new Set(),
    };

    this._pendingCollisions = [];
    this._setupBounds();
    this._spawnParts();
    this._setupCollisionHandlers();
  }

  _setupBounds() {
    const t = 60;
    const wallOpts = {
      isStatic: true,
      restitution: 0.45,
      friction: 0.25,
      label: 'arena_wall',
    };
    const floor = Bodies.rectangle(BOARD_WIDTH / 2, BOARD_HEIGHT + t / 2, BOARD_WIDTH + t * 2, t, {
      ...wallOpts,
      label: 'arena_floor',
    });
    const ceiling = Bodies.rectangle(BOARD_WIDTH / 2, -t / 2, BOARD_WIDTH + t * 2, t, {
      ...wallOpts,
      label: 'arena_ceiling',
    });
    const left = Bodies.rectangle(-t / 2, BOARD_HEIGHT / 2, t, BOARD_HEIGHT + t * 2, wallOpts);
    const right = Bodies.rectangle(BOARD_WIDTH + t / 2, BOARD_HEIGHT / 2, t, BOARD_HEIGHT + t * 2, wallOpts);
    World.add(this.engine.world, [floor, ceiling, left, right]);
  }

  _spawnParts() {
    for (const part of this.initialParts) {
      const def = getPartDef(part.type);
      if (!def) continue;

      const entity = {
        id: part.id,
        type: part.type,
        def,
        initial: { ...part },
        x: part.x,
        y: part.y,
        angle: part.angle || 0,
        flipped: Boolean(part.flipped),
        locked: Boolean(part.locked),
        channel: part.channel || null,
        autoFireDelay: part.autoFireDelay ?? null,
        active: part.active !== undefined ? Boolean(part.active) : true,
        meta: part.meta ? { ...part.meta } : {},
        bodies: [],
        constraints: [],
        mainBody: null,
        sensorBody: null,
        alive: true,
        // Runtime states & timers
        animTimer: 0,
        flashTimer: 0,
        recoilTimer: 0,
        portalCooldown: 0,
        triggered: false,
        ignited: false,
        burnTime: 0,
        fired: false,
        detonated: false,
        open: false,
        openProgress: 0,
        collected: false,
        rung: false,
        ringTimer: 0,
        netRipple: 0,
        hoopInsideTicks: new Map(),
      };

      this._createPhysicsBodies(entity);
      this.entities.set(entity.id, entity);

      if (part.type === 'balloon') this.stats.totalBalloons++;
      if (part.type === 'bowling_pin') this.stats.totalPins++;
      if (part.type === 'star_coin') this.stats.totalStars++;
    }
  }

  _registerBody(body, entity) {
    entity.bodies.push(body);
    this.bodyToEntity.set(body.id, entity);
  }

  _createPhysicsBodies(entity) {
    const { def, x, y, angle } = entity;
    const common = {
      angle,
      isStatic: def.isStatic,
      isSensor: Boolean(def.isSensor),
      restitution: def.restitution ?? 0.3,
      friction: def.friction ?? 0.2,
      frictionAir: def.frictionAir ?? 0.004,
      label: entity.type,
    };
    if (!def.isStatic && def.density) {
      common.density = def.density;
    }

    if (def.shape === 'circle') {
      const body = Bodies.circle(x, y, def.radius, common);
      entity.mainBody = body;
      this._registerBody(body, entity);
      World.add(this.engine.world, body);
    } else if (def.shape === 'rect') {
      if (entity.type === 'rocket') {
        // Dynamic body held stationary on its launch bracket until ignited
        const body = Bodies.rectangle(x, y, def.width, def.height, {
          ...common,
          isStatic: false,
          density: def.density || 0.002,
        });
        entity.mainBody = body;
        this._registerBody(body, entity);
        World.add(this.engine.world, body);
      } else {
        const body = Bodies.rectangle(x, y, def.width, def.height, common);
        entity.mainBody = body;
        this._registerBody(body, entity);
        World.add(this.engine.world, body);
      }
    } else if (def.shape === 'seesaw') {
      const plank = Bodies.rectangle(x, y, def.width, def.height, {
        isStatic: false,
        density: def.density,
        restitution: def.restitution,
        friction: def.friction,
        frictionAir: 0.025,
        angle: angle || 0,
        label: 'seesaw_plank',
      });
      const pivot = Constraint.create({
        pointA: { x, y },
        bodyB: plank,
        pointB: { x: 0, y: 0 },
        stiffness: 1,
        length: 0,
      });
      entity.mainBody = plank;
      entity.constraints.push(pivot);
      this._registerBody(plank, entity);
      World.add(this.engine.world, [plank, pivot]);
    } else if (def.shape === 'trapdoor') {
      const plank = Bodies.rectangle(x, y, def.width, def.height, {
        isStatic: true,
        restitution: def.restitution,
        friction: def.friction,
        angle: 0,
        label: 'trapdoor_plank',
      });
      entity.mainBody = plank;
      this._registerBody(plank, entity);
      World.add(this.engine.world, plank);
    } else if (def.shape === 'hoop') {
      // U-shaped catch basket: left rim, right rim, cushioned bottom, and interior sensor
      const w = def.width;
      const h = def.height;
      const wallThick = 9;
      const leftWall = Bodies.rectangle(x - w / 2 + wallThick / 2, y + 4, wallThick, h - 8, {
        isStatic: true,
        restitution: 0.32,
        friction: 0.25,
        angle: -0.08,
        label: 'hoop_wall',
      });
      const rightWall = Bodies.rectangle(x + w / 2 - wallThick / 2, y + 4, wallThick, h - 8, {
        isStatic: true,
        restitution: 0.32,
        friction: 0.25,
        angle: 0.08,
        label: 'hoop_wall',
      });
      const bottom = Bodies.rectangle(x, y + h / 2 - 5, w - 10, 10, {
        isStatic: true,
        restitution: 0.08,
        friction: 0.85,
        label: 'hoop_bottom',
      });
      const sensor = Bodies.rectangle(x, y + 8, w - 24, h - 22, {
        isStatic: true,
        isSensor: true,
        label: 'hoop_sensor',
      });
      entity.mainBody = bottom;
      entity.sensorBody = sensor;
      [leftWall, rightWall, bottom, sensor].forEach((b) => this._registerBody(b, entity));
      World.add(this.engine.world, [leftWall, rightWall, bottom, sensor]);
    }
  }

  _setupCollisionHandlers() {
    Events.on(this.engine, 'collisionStart', (ev) => {
      for (const pair of ev.pairs) {
        this._pendingCollisions.push({ type: 'start', bodyA: pair.bodyA, bodyB: pair.bodyB, collision: pair.collision });
      }
    });
    Events.on(this.engine, 'collisionActive', (ev) => {
      for (const pair of ev.pairs) {
        this._pendingCollisions.push({ type: 'active', bodyA: pair.bodyA, bodyB: pair.bodyB, collision: pair.collision });
      }
    });
  }

  emitEvent(kind, data = {}) {
    this.eventsQueue.push({ kind, tick: this.tickCount, ...data });
  }

  consumeEvents() {
    const out = this.eventsQueue;
    this.eventsQueue = [];
    return out;
  }

  addParticles(x, y, count, opts = {}) {
    const colors = opts.colors || ['#E07A2F', '#F4C95D', '#1E6F78', '#C94A38'];
    const speedMin = opts.speedMin ?? 1.5;
    const speedMax = opts.speedMax ?? 6.5;
    const sizeMin = opts.sizeMin ?? 2.5;
    const sizeMax = opts.sizeMax ?? 6;
    const lifeMin = opts.lifeMin ?? 22;
    const lifeMax = opts.lifeMax ?? 48;
    const gravity = opts.gravity ?? 0.12;
    const shape = opts.shape || 'circle';
    const baseAngle = opts.angle ?? null;
    const spread = opts.spread ?? Math.PI * 2;

    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random based on tick and particle count
      const seed = (this.tickCount * 73856093 + i * 19349663 + this.particles.length * 83492791) >>> 0;
      const r1 = ((seed % 1000) / 1000);
      const r2 = (((seed >> 10) % 1000) / 1000);
      const r3 = (((seed >> 20) % 1000) / 1000);

      const ang = baseAngle !== null
        ? baseAngle + (r1 - 0.5) * spread
        : r1 * Math.PI * 2;
      const spd = speedMin + r2 * (speedMax - speedMin);
      const life = Math.round(lifeMin + r3 * (lifeMax - lifeMin));

      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: sizeMin + r1 * (sizeMax - sizeMin),
        color: colors[i % colors.length],
        life,
        maxLife: life,
        gravity,
        shape,
        rot: r2 * Math.PI * 2,
        vrot: (r3 - 0.5) * 0.25,
      });
    }
    if (this.particles.length > 450) {
      this.particles.splice(0, this.particles.length - 450);
    }
  }

  _updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life--;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  step() {
    this.tickCount++;
    this.elapsedSec = this.tickCount / 60;
    if (this.shakeTime > 0) this.shakeTime--;

    // 1. Pre-step continuous forces & timers
    this._applyContinuousForces();

    // 2. Step Matter.js physics engine
    Engine.update(this.engine, FIXED_DT);

    // 3. Process collisions accumulated during this step
    this._processCollisions();

    // 4. Post-step updates (seesaw clamps, trapdoors, sensors, flame proximity, trails, win checks)
    this._postStepUpdates();

    // 5. Update visual particles
    this._updateParticles();

    // 6. Evaluate level win condition
    if (!this.won && this.goalConfig) {
      if (this._checkGoalSatisfied()) {
        this.won = true;
        this.winTick = this.tickCount;
        this.emitEvent('victory', {});
        this.addParticles(BOARD_WIDTH * 0.5, BOARD_HEIGHT * 0.35, 65, {
          colors: ['#E07A2F', '#F4C95D', '#1E6F78', '#C94A38', '#4F9D69'],
          speedMin: 3,
          speedMax: 10,
          sizeMin: 4,
          sizeMax: 8,
          lifeMin: 45,
          lifeMax: 85,
          gravity: 0.14,
          shape: 'confetti',
        });
      }
    }
  }

  _getDynamicBodies() {
    const list = [];
    for (const entity of this.entities.values()) {
      if (!entity.alive || !entity.mainBody) continue;
      if (entity.type === 'rocket' && !entity.ignited) continue;
      if (!entity.mainBody.isStatic && entity.type !== 'seesaw') {
        list.push({ body: entity.mainBody, entity });
      }
    }
    for (const proj of this.projectiles) {
      if (proj.alive) {
        list.push({ body: proj.body, entity: proj });
      }
    }
    return list;
  }

  _applyContinuousForces() {
    const dynamicItems = this._getDynamicBodies();
    const gravity = this.engine.gravity.y * this.engine.gravity.scale;

    // Cooldowns & auto-fire checks & buoyancy & rocket thrust
    for (const entity of this.entities.values()) {
      if (!entity.alive) continue;
      if (entity.animTimer > 0) entity.animTimer = Math.max(0, entity.animTimer - 0.08);
      if (entity.flashTimer > 0) entity.flashTimer = Math.max(0, entity.flashTimer - 0.07);
      if (entity.recoilTimer > 0) entity.recoilTimer = Math.max(0, entity.recoilTimer - 0.08);
      if (entity.ringTimer > 0) entity.ringTimer = Math.max(0, entity.ringTimer - 0.03);
      if (entity.netRipple > 0) entity.netRipple = Math.max(0, entity.netRipple - 0.05);
      if (entity.portalCooldown > 0) entity.portalCooldown--;

      // Balloon helium buoyancy
      if (entity.type === 'balloon' && entity.mainBody) {
        const b = entity.mainBody;
        // Net upward lift
        Body.applyForce(b, b.position, { x: 0, y: -b.mass * gravity * 1.48 });
        if (b.velocity.y < -2.7) {
          Body.setVelocity(b, { x: b.velocity.x, y: -2.7 });
        }
      }

      // Cannon auto-fire timer
      if (entity.type === 'cannon' && !entity.fired && entity.autoFireDelay !== null) {
        if (this.elapsedSec >= entity.autoFireDelay) {
          this.fireCannon(entity);
        }
      }

      // Unignited bottle rocket rests firmly on its launch bracket
      if (entity.type === 'rocket' && !entity.ignited && entity.mainBody) {
        Body.setPosition(entity.mainBody, { x: entity.x, y: entity.y });
        Body.setAngle(entity.mainBody, entity.angle);
        Body.setVelocity(entity.mainBody, { x: 0, y: 0 });
        Body.setAngularVelocity(entity.mainBody, 0);
      }

      // Ignited bottle rocket thrust!
      if (entity.type === 'rocket' && entity.ignited && entity.mainBody) {
        entity.burnTime += 1 / 60;
        const b = entity.mainBody;
        const heading = entity.launchAngle ?? entity.angle;
        const fx = Math.sin(heading);
        const fy = -Math.cos(heading);
        // Keep rocket flying straight along its launch heading
        Body.setAngle(b, heading);
        Body.setAngularVelocity(b, 0);
        // Cancel gravity and accelerate cleanly along nose direction
        const targetSpeed = Math.min(13.5, 4.5 + entity.burnTime * 16);
        Body.setVelocity(b, { x: fx * targetSpeed, y: fy * targetSpeed });

        if (this.tickCount % 2 === 0) {
          const tailX = b.position.x - fx * 26;
          const tailY = b.position.y - fy * 26;
          this.addParticles(tailX, tailY, 3, {
            colors: ['#F4C95D', '#E07A2F', '#C94A38', '#FFF4D6'],
            speedMin: 1.0,
            speedMax: 3.0,
            sizeMin: 2.5,
            sizeMax: 5.5,
            lifeMin: 10,
            lifeMax: 22,
            gravity: 0.02,
            angle: Math.atan2(-fy, -fx),
            spread: 0.6,
          });
        }

        if (entity.burnTime >= 2.8) {
          this._popRocket(entity);
        }
      }

      // Copper Fan wind cone
      if (entity.type === 'fan' && entity.active) {
        const dir = entity.flipped ? -1 : 1;
        const cosA = Math.cos(entity.angle);
        const sinA = Math.sin(entity.angle);
        const fx = cosA * dir;
        const fy = sinA * dir;
        const px = -fy;
        const py = fx;
        const range = entity.def.windRange;
        const halfW = entity.def.windWidth * 0.5;

        for (const item of dynamicItems) {
          const b = item.body;
          const dx = b.position.x - entity.x;
          const dy = b.position.y - entity.y;
          const along = dx * fx + dy * fy;
          const perp = dx * px + dy * py;
          const coneHalf = halfW * (1 + (along / range) * 0.45);
          if (along > 16 && along < range && Math.abs(perp) < coneHalf) {
            const falloff = 1 - (along / range) * 0.62;
            const tags = item.entity.def ? item.entity.def.tags : [];
            let mult = 1.0;
            if (tags.includes('balloon')) mult = 1.55;
            else if (tags.includes('tennis_ball')) mult = 1.65;
            else if (tags.includes('basketball')) mult = 1.15;
            else if (tags.includes('heavy')) mult = 0.25;
            else if (tags.includes('crate')) mult = 0.65;
            const mag = entity.def.windForce * falloff * mult * Math.min(b.mass, 3.5);
            Body.applyForce(b, b.position, { x: fx * mag, y: fy * mag });
          }
        }
      }

      // Electromagnet attraction on metallic balls
      if (entity.type === 'magnet' && entity.active) {
        const range = entity.def.magnetRange;
        for (const item of dynamicItems) {
          const tags = item.entity.def ? item.entity.def.tags : item.entity.tags || [];
          if (!tags.includes('metal')) continue;
          const b = item.body;
          const dx = entity.x - b.position.x;
          const dy = entity.y - b.position.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 28 && dist < range) {
            const strength = entity.def.magnetStrength * (1 - dist / range) * b.mass;
            Body.applyForce(b, b.position, {
              x: (dx / dist) * strength,
              y: (dy / dist) * strength,
            });
          }
        }
      }

      // Anti-Gravity Pad levitation field
      if (entity.type === 'gravity_pad' && entity.active) {
        const nx = Math.sin(entity.angle);
        const ny = -Math.cos(entity.angle);
        const tx = Math.cos(entity.angle);
        const ty = Math.sin(entity.angle);
        const range = entity.def.gravRange;
        const halfW = entity.def.width * 0.52;

        for (const item of dynamicItems) {
          const b = item.body;
          const dx = b.position.x - entity.x;
          const dy = b.position.y - entity.y;
          const along = dx * nx + dy * ny;
          const perp = dx * tx + dy * ty;
          if (along > 6 && along < range && Math.abs(perp) < halfW) {
            const falloff = 1 - (along / range) * 0.35;
            // Cancel gravity and gently lift upward!
            const lift = b.mass * (gravity * 1.1 + entity.def.gravForce * falloff * 0.65);
            Body.applyForce(b, b.position, { x: nx * lift, y: ny * lift });
            // Dampen runaway upward speed for smooth floating control
            const velAlong = b.velocity.x * nx + b.velocity.y * ny;
            if (velAlong > 4.6) {
              Body.setVelocity(b, {
                x: b.velocity.x - nx * (velAlong - 4.6) * 0.35,
                y: b.velocity.y - ny * (velAlong - 4.6) * 0.35,
              });
            }
          }
        }
      }

      // Trapdoor animated hinge opening
      if (entity.type === 'trapdoor' && entity.open && entity.openProgress < 1) {
        entity.openProgress = Math.min(1, entity.openProgress + 0.12);
        const dir = entity.flipped ? -1 : 1;
        const hingeOffset = (entity.def.width / 2) * (entity.flipped ? 1 : -1);
        const hingeX = entity.x + hingeOffset;
        const hingeY = entity.y;
        const targetAngle = entity.openProgress * (Math.PI * 0.46) * dir;
        const centerOffset = -hingeOffset;
        const newX = hingeX + Math.cos(targetAngle) * centerOffset;
        const newY = hingeY + Math.sin(targetAngle) * centerOffset;
        Body.setPosition(entity.mainBody, { x: newX, y: newY });
        Body.setAngle(entity.mainBody, targetAngle);
        if (entity.openProgress >= 0.35) {
          entity.mainBody.collisionFilter.mask = 0; // Let objects fall freely past open hatch
        }
      }
    }

    // Projectile cooldowns
    for (const proj of this.projectiles) {
      if (proj.portalCooldown > 0) proj.portalCooldown--;
    }
  }

  _processCollisions() {
    const queue = this._pendingCollisions;
    this._pendingCollisions = [];

    for (const item of queue) {
      const entA = this.bodyToEntity.get(item.bodyA.id);
      const entB = this.bodyToEntity.get(item.bodyB.id);

      if (entA && !entA.alive) continue;
      if (entB && !entB.alive) continue;

      // Arena wall hit by ignited rocket
      if (item.type === 'start') {
        if (entA && entA.type === 'rocket' && entA.ignited && !entB) {
          this._popRocket(entA);
          continue;
        }
        if (entB && entB.type === 'rocket' && entB.ignited && !entA) {
          this._popRocket(entB);
          continue;
        }
      }

      if (!entA || !entB || entA.id === entB.id) continue;

      this._handlePair(item.type, entA, item.bodyA, entB, item.bodyB);
      this._handlePair(item.type, entB, item.bodyB, entA, item.bodyA);
    }
  }

  _handlePair(phase, a, bodyA, b, bodyB) {
    if (!a.alive || !b.alive) return;

    // 1. Spring Trampoline bounce
    if (a.type === 'bouncy_pad' && phase === 'start' && !bodyB.isStatic) {
      const nx = Math.sin(a.angle);
      const ny = -Math.cos(a.angle);
      // Only boost if hitting from the top side of the trampoline
      const relX = bodyB.position.x - a.x;
      const relY = bodyB.position.y - a.y;
      if (relX * nx + relY * ny > -4) {
        const tx = Math.cos(a.angle);
        const ty = Math.sin(a.angle);
        const vTang = bodyB.velocity.x * tx + bodyB.velocity.y * ty;
        const boost = a.def.bounceBoost * (b.type === 'bowling_ball' ? 0.85 : 1.0);
        Body.setVelocity(bodyB, {
          x: tx * vTang * 0.96 + nx * boost,
          y: ty * vTang * 0.96 + ny * boost,
        });
        a.animTimer = 1.0;
        this.emitEvent('boing', { x: a.x, y: a.y });
        this.addParticles(bodyB.position.x, bodyB.position.y, 8, {
          colors: ['#F4C95D', '#C94A38', '#FFF4D6'],
          speedMin: 1.5,
          speedMax: 4.5,
          lifeMin: 12,
          lifeMax: 24,
        });
      }
    }

    // 1b. Goal Basket soft net bottom absorbs bounce cleanly
    if (a.type === 'hoop' && bodyA.label === 'hoop_bottom' && !bodyB.isStatic) {
      Body.setVelocity(bodyB, {
        x: bodyB.velocity.x * 0.45,
        y: Math.min(bodyB.velocity.y * 0.15, 0.5),
      });
    }

    // 2. Pinball Bumper radial rebound
    if (a.type === 'pinball_bumper' && phase === 'start' && !bodyB.isStatic) {
      const dx = bodyB.position.x - a.x;
      const dy = bodyB.position.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const curSpd = Math.hypot(bodyB.velocity.x, bodyB.velocity.y);
      const outSpd = Math.max(curSpd * 1.12, a.def.bumperImpulse);
      Body.setVelocity(bodyB, {
        x: (dx / dist) * outSpd,
        y: (dy / dist) * outSpd,
      });
      a.flashTimer = 1.0;
      this.emitEvent('bumper', { x: a.x, y: a.y });
      this.addParticles(a.x + (dx / dist) * a.def.radius, a.y + (dy / dist) * a.def.radius, 12, {
        colors: ['#F4C95D', '#E07A2F', '#FFF9E6'],
        speedMin: 2.5,
        speedMax: 6.5,
        lifeMin: 14,
        lifeMax: 26,
      });
    }

    // 3. Conveyor Belt propulsion
    if (a.type === 'conveyor' && a.active && !bodyB.isStatic) {
      const dir = a.flipped ? -1 : 1;
      const tx = Math.cos(a.angle) * dir;
      const ty = Math.sin(a.angle) * dir;
      const nx = Math.sin(a.angle);
      const ny = -Math.cos(a.angle);
      const relX = bodyB.position.x - a.x;
      const relY = bodyB.position.y - a.y;
      // Only propel objects on top side of belt
      if (relX * nx + relY * ny > 0) {
        const targetSpd = a.def.beltSpeed;
        const curAlong = bodyB.velocity.x * tx + bodyB.velocity.y * ty;
        const blend = 0.22;
        const nextAlong = curAlong + (targetSpd - curAlong) * blend;
        const curNorm = bodyB.velocity.x * nx + bodyB.velocity.y * ny;
        Body.setVelocity(bodyB, {
          x: tx * nextAlong + nx * curNorm,
          y: ty * nextAlong + ny * curNorm,
        });
        if (b.def && b.def.shape === 'circle') {
          Body.setAngularVelocity(bodyB, (nextAlong / (b.def.radius || 18)) * dir);
        }
      }
    }

    // 4. Brass Switch pressure plate trigger
    if (a.type === 'switch_button' && !a.triggered && !bodyB.isStatic) {
      a.triggered = true;
      a.animTimer = 1.0;
      this.stats.switchesPressed.add(a.id);
      this.emitEvent('switch', { x: a.x, y: a.y, channel: a.channel });
      this.addParticles(a.x, a.y - 10, 10, {
        colors: ['#F4C95D', '#C94A38', '#FFF4D6'],
        speedMin: 1.5,
        speedMax: 4,
        lifeMin: 14,
        lifeMax: 24,
      });
      if (a.channel) {
        this.triggerChannel(a.channel);
      }
    }

    // 5. Balloon popping on spikes, candle, ignited rocket, or fast cannonball
    if (a.type === 'balloon') {
      const shouldPop =
        b.type === 'spikes' ||
        b.type === 'candle' ||
        (b.type === 'rocket' && b.ignited) ||
        b.type === 'cannonball';
      if (shouldPop) {
        this.popBalloon(a);
        return;
      }
    }

    // 6. Bottle Rocket ignition on bump!
    if (a.type === 'rocket' && !a.ignited && phase === 'start' && !bodyB.isStatic) {
      const spd = Math.hypot(bodyB.velocity.x, bodyB.velocity.y);
      if (spd > 1.4 || b.type === 'cannonball' || b.type === 'bowling_ball') {
        this.igniteRocket(a);
      }
    }

    // 7. Ignited Rocket colliding with solid obstacles (after brief launch grace)
    if (a.type === 'rocket' && a.ignited && phase === 'start' && a.burnTime > 0.08) {
      if (b.type === 'goal_bell') {
        this.ringBell(b);
        this._popRocket(a);
        return;
      }
      if (b.type === 'confetti_bomb') {
        this.detonateBomb(b);
        this._popRocket(a);
        return;
      }
      if (b.type === 'balloon') {
        this.popBalloon(b);
        return;
      }
      if (b.type === 'switch_button' && !b.triggered) {
        b.triggered = true;
        this.stats.switchesPressed.add(b.id);
        this.emitEvent('switch', { x: b.x, y: b.y });
        if (b.channel) this.triggerChannel(b.channel);
      }
      if (bodyB.isStatic && !bodyB.isSensor && b.type !== 'portal_orange' && b.type !== 'portal_teal') {
        this._popRocket(a);
        return;
      }
    }

    // 8. Party Popper / Confetti Bomb detonation on firm impact
    if (a.type === 'confetti_bomb' && !a.detonated && phase === 'start' && !bodyB.isStatic) {
      const spd = Math.hypot(bodyB.velocity.x, bodyB.velocity.y);
      if (spd > 1.8 || b.type === 'cannonball' || (b.type === 'rocket' && b.ignited)) {
        this.detonateBomb(a);
      }
    }

    // 9. Brass Gong goal!
    if (a.type === 'goal_bell' && phase === 'start' && !bodyB.isStatic) {
      const spd = Math.hypot(bodyB.velocity.x, bodyB.velocity.y);
      if (spd > 0.7 || b.type === 'rocket' || b.type === 'cannonball') {
        this.ringBell(a);
      }
    }

    // 10. Bonus Star collection
    if (a.type === 'star_coin' && !a.collected && !bodyB.isStatic) {
      a.collected = true;
      a.alive = false;
      this.stats.starsCollected.add(a.id);
      this.emitEvent('star', { x: a.x, y: a.y, count: this.stats.starsCollected.size });
      this.addParticles(a.x, a.y, 18, {
        colors: ['#F4C95D', '#FFE89E', '#E07A2F'],
        speedMin: 2,
        speedMax: 6,
        lifeMin: 18,
        lifeMax: 34,
      });
    }

    // 11. Pneumatic Warp Portals (Orange <-> Teal)
    if ((a.type === 'portal_orange' || a.type === 'portal_teal') && !bodyB.isStatic) {
      const tags = b.def ? b.def.tags : b.tags || [];
      if (tags.includes('portalable') && (b.portalCooldown || 0) <= 0) {
        const targetType = a.type === 'portal_orange' ? 'portal_teal' : 'portal_orange';
        const exitPortal = this._findEntityByType(targetType);
        if (exitPortal) {
          this._teleportThroughPortal(b, bodyB, a, exitPortal);
        }
      }
    }

    // 12. Subtle impact SFX for balls & dominoes
    if (phase === 'start' && !bodyA.isStatic && !bodyB.isSensor) {
      const relVx = bodyA.velocity.x - bodyB.velocity.x;
      const relVy = bodyA.velocity.y - bodyB.velocity.y;
      const impact = Math.hypot(relVx, relVy);
      if (impact > 2.2) {
        if (a.type === 'domino' || b.type === 'domino') {
          this.emitEvent('clack', { volume: Math.min(1, impact / 8) });
        } else if (a.type === 'bowling_ball' || a.type === 'steel_ball') {
          this.emitEvent('thud', { volume: Math.min(1, impact / 10) });
        } else if (a.type === 'basketball' || a.type === 'tennis_ball') {
          this.emitEvent('bounce', { volume: Math.min(1, impact / 10), pitch: a.type === 'tennis_ball' ? 1.35 : 1.0 });
        } else if (a.type === 'bowling_pin') {
          this.emitEvent('pin', { volume: Math.min(1, impact / 8) });
        }
      }
    }
  }

  _findEntityByType(type) {
    for (const ent of this.entities.values()) {
      if (ent.alive && ent.type === type) return ent;
    }
    return null;
  }

  _teleportThroughPortal(mover, body, entryPortal, exitPortal) {
    const exitDirSign = exitPortal.flipped ? -1 : 1;
    const ex = Math.cos(exitPortal.angle) * exitDirSign;
    const ey = Math.sin(exitPortal.angle) * exitDirSign;
    const radius = mover.def?.radius || 20;
    const speed = Math.max(5.5, Math.min(16, Math.hypot(body.velocity.x, body.velocity.y) * 1.05));

    Body.setPosition(body, {
      x: exitPortal.x + ex * (radius + 18),
      y: exitPortal.y + ey * (radius + 18),
    });
    Body.setVelocity(body, {
      x: ex * speed,
      y: ey * speed,
    });
    mover.portalCooldown = 20;
    entryPortal.flashTimer = 1.0;
    exitPortal.flashTimer = 1.0;

    this.emitEvent('portal', { x: exitPortal.x, y: exitPortal.y });
    this.addParticles(entryPortal.x, entryPortal.y, 14, {
      colors: ['#E07A2F', '#F4C95D'],
      speedMin: 1.5,
      speedMax: 4.5,
      lifeMin: 14,
      lifeMax: 24,
    });
    this.addParticles(exitPortal.x, exitPortal.y, 16, {
      colors: ['#1E6F78', '#5BC0BE', '#F4C95D'],
      speedMin: 2,
      speedMax: 5.5,
      lifeMin: 16,
      lifeMax: 28,
    });
  }

  triggerChannel(channel) {
    for (const ent of this.entities.values()) {
      if (!ent.alive || ent.channel !== channel) continue;
      if (ent.type === 'cannon' && !ent.fired) {
        this.fireCannon(ent);
      } else if (ent.type === 'rocket' && !ent.ignited) {
        this.igniteRocket(ent);
      } else if (ent.type === 'trapdoor' && !ent.open) {
        ent.open = true;
        this.emitEvent('trapdoor', { x: ent.x, y: ent.y });
      } else if (ent.type === 'confetti_bomb' && !ent.detonated) {
        this.detonateBomb(ent);
      } else if (ent.type === 'conveyor') {
        if (ent.meta.startOff && !ent.active) {
          ent.active = true;
        } else {
          ent.flipped = !ent.flipped;
        }
      } else if (ent.type === 'fan' || ent.type === 'magnet' || ent.type === 'gravity_pad') {
        ent.active = !ent.active;
      }
    }
  }

  fireCannon(cannon) {
    if (cannon.fired) return;
    cannon.fired = true;
    cannon.recoilTimer = 1.0;

    const dir = cannon.flipped ? -1 : 1;
    const fx = Math.cos(cannon.angle) * dir;
    const fy = Math.sin(cannon.angle) * dir;
    const muzzleX = cannon.x + fx * 38;
    const muzzleY = cannon.y + fy * 38;

    const ball = Bodies.circle(muzzleX, muzzleY, 11, {
      density: 0.012,
      restitution: 0.42,
      friction: 0.04,
      frictionAir: 0.002,
      label: 'cannonball',
    });
    Body.setVelocity(ball, {
      x: fx * cannon.def.fireSpeed,
      y: fy * cannon.def.fireSpeed,
    });

    const proj = {
      id: `cannonball_${cannon.id}_${this.tickCount}`,
      type: 'cannonball',
      def: { radius: 11, shape: 'circle', tags: ['ball', 'cannonball', 'metal', 'heavy', 'portalable'] },
      tags: ['ball', 'cannonball', 'metal', 'heavy', 'portalable'],
      body: ball,
      mainBody: ball,
      alive: true,
      portalCooldown: 0,
    };

    this.projectiles.push(proj);
    this.bodyToEntity.set(ball.id, proj);
    World.add(this.engine.world, ball);

    this.shakeTime = 10;
    this.shakeIntensity = 4.5;
    this.emitEvent('cannon', { x: muzzleX, y: muzzleY });
    this.addParticles(muzzleX, muzzleY, 20, {
      colors: ['#F4C95D', '#E07A2F', '#4A433D', '#A89F91'],
      speedMin: 2,
      speedMax: 7,
      sizeMin: 3,
      sizeMax: 8,
      lifeMin: 16,
      lifeMax: 34,
      gravity: -0.02,
      angle: Math.atan2(fy, fx),
      spread: 0.9,
    });
  }

  igniteRocket(rocket) {
    if (rocket.ignited || !rocket.alive) return;
    rocket.ignited = true;
    rocket.burnTime = 0;
    rocket.launchAngle = rocket.angle;
    const fx = Math.sin(rocket.angle);
    const fy = -Math.cos(rocket.angle);
    Body.setVelocity(rocket.mainBody, { x: fx * 5.5, y: fy * 5.5 });
    this.emitEvent('rocket', { x: rocket.x, y: rocket.y });
    this.addParticles(rocket.x, rocket.y, 16, {
      colors: ['#F4C95D', '#E07A2F', '#C94A38'],
      speedMin: 2,
      speedMax: 5.5,
      lifeMin: 14,
      lifeMax: 26,
    });
  }

  _popRocket(rocket) {
    if (!rocket.alive) return;
    const pos = rocket.mainBody.position;
    rocket.alive = false;
    World.remove(this.engine.world, rocket.mainBody);
    this.emitEvent('pop', { x: pos.x, y: pos.y });
    this.addParticles(pos.x, pos.y, 26, {
      colors: ['#C94A38', '#F4C95D', '#FFF4D6', '#1E6F78'],
      speedMin: 2,
      speedMax: 7.5,
      lifeMin: 18,
      lifeMax: 36,
      shape: 'confetti',
    });
  }

  popBalloon(balloon) {
    if (!balloon.alive) return;
    const pos = balloon.mainBody.position;
    balloon.alive = false;
    World.remove(this.engine.world, balloon.mainBody);
    this.stats.balloonsPopped++;
    this.emitEvent('pop', { x: pos.x, y: pos.y });
    this.addParticles(pos.x, pos.y, 24, {
      colors: ['#C94A38', '#F4C95D', '#1E6F78', '#E07A2F', '#FFF4D6'],
      speedMin: 2.5,
      speedMax: 7.5,
      sizeMin: 3,
      sizeMax: 6.5,
      lifeMin: 20,
      lifeMax: 42,
      shape: 'confetti',
    });
  }

  detonateBomb(bomb) {
    if (bomb.detonated || !bomb.alive) return;
    bomb.detonated = true;
    bomb.alive = false;
    World.remove(this.engine.world, bomb.mainBody);

    const dynamicItems = this._getDynamicBodies();
    const radius = bomb.def.blastRadius;
    for (const item of dynamicItems) {
      const b = item.body;
      const dx = b.position.x - bomb.x;
      const dy = b.position.y - bomb.y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius) {
        if (item.entity.type === 'balloon') {
          this.popBalloon(item.entity);
          continue;
        }
        const safeDist = Math.max(18, dist);
        const falloff = 1 - dist / radius;
        const speedBoost = 13.5 * falloff;
        Body.setVelocity(b, {
          x: b.velocity.x + (dx / safeDist) * speedBoost,
          y: b.velocity.y + (dy / safeDist) * speedBoost - 2.5 * falloff,
        });
      }
    }

    // Chain-ignite nearby rockets or cannons!
    for (const ent of this.entities.values()) {
      if (!ent.alive) continue;
      const dist = Math.hypot(ent.x - bomb.x, ent.y - bomb.y);
      if (dist < radius) {
        if (ent.type === 'rocket' && !ent.ignited) this.igniteRocket(ent);
        if (ent.type === 'cannon' && !ent.fired) this.fireCannon(ent);
      }
    }

    this.shakeTime = 14;
    this.shakeIntensity = 6.5;
    this.emitEvent('popper', { x: bomb.x, y: bomb.y });
    this.addParticles(bomb.x, bomb.y, 44, {
      colors: ['#C94A38', '#F4C95D', '#1E6F78', '#E07A2F', '#4F9D69', '#FFF4D6'],
      speedMin: 3,
      speedMax: 10,
      sizeMin: 4,
      sizeMax: 8,
      lifeMin: 28,
      lifeMax: 60,
      shape: 'confetti',
    });
  }

  ringBell(bell) {
    bell.rung = true;
    bell.ringTimer = 1.0;
    this.stats.bellsRung.add(bell.id);
    this.emitEvent('gong', { x: bell.x, y: bell.y });
    this.addParticles(bell.x, bell.y, 20, {
      colors: ['#F4C95D', '#FFF4D6', '#E07A2F'],
      speedMin: 2.5,
      speedMax: 6.5,
      lifeMin: 18,
      lifeMax: 35,
    });
  }

  _postStepUpdates() {
    const dynamicItems = this._getDynamicBodies();

    for (const ent of this.entities.values()) {
      if (!ent.alive) continue;

      // Seesaw angular limit clamp (±30 degrees)
      if (ent.type === 'seesaw' && ent.mainBody) {
        const maxAngle = 0.52;
        if (ent.mainBody.angle > maxAngle) {
          Body.setAngle(ent.mainBody, maxAngle);
          if (ent.mainBody.angularVelocity > 0) Body.setAngularVelocity(ent.mainBody, 0);
        } else if (ent.mainBody.angle < -maxAngle) {
          Body.setAngle(ent.mainBody, -maxAngle);
          if (ent.mainBody.angularVelocity < 0) Body.setAngularVelocity(ent.mainBody, 0);
        }
      }

      // Candle flame proximity checks (pops balloons, ignites rockets/cannons/bombs)
      if (ent.type === 'candle') {
        const fx = ent.x;
        const fy = ent.y - 24;
        for (const other of this.entities.values()) {
          if (!other.alive || other.id === ent.id) continue;
          const ox = other.mainBody ? other.mainBody.position.x : other.x;
          const oy = other.mainBody ? other.mainBody.position.y : other.y;
          const d = Math.hypot(ox - fx, oy - fy);
          if (other.type === 'balloon' && d < 38) {
            this.popBalloon(other);
          } else if (other.type === 'rocket' && !other.ignited) {
            const tailX = other.x - Math.sin(other.angle) * 24;
            const tailY = other.y + Math.cos(other.angle) * 24;
            if (d < 56 || Math.hypot(tailX - fx, tailY - fy) < 42) {
              this.igniteRocket(other);
            }
          } else if (other.type === 'cannon' && !other.fired && d < 58) {
            this.fireCannon(other);
          } else if (other.type === 'confetti_bomb' && !other.detonated && d < 46) {
            this.detonateBomb(other);
          }
        }
      }

      // Bowling pin knockdown detection
      if (ent.type === 'bowling_pin' && ent.mainBody) {
        const tilt = Math.abs(ent.mainBody.angle);
        const moved = Math.hypot(ent.mainBody.position.x - ent.x, ent.mainBody.position.y - ent.y);
        if (tilt > 0.75 || moved > 55) {
          this.stats.pinsDown.add(ent.id);
        }
      }

      // Goal Basket (hoop) detection
      if (ent.type === 'hoop' && ent.sensorBody) {
        const hx = ent.x;
        const hy = ent.y + 8;
        const halfW = (ent.def.width - 20) * 0.5;
        const halfH = (ent.def.height - 14) * 0.5;
        for (const item of dynamicItems) {
          const tags = item.entity.def ? item.entity.def.tags : [];
          if (!tags.includes('ball')) continue;
          const pos = item.body.position;
          const inside = Math.abs(pos.x - hx) < halfW && Math.abs(pos.y - hy) < halfH;
          if (inside) {
            const count = (ent.hoopInsideTicks.get(item.entity.id) || 0) + 1;
            ent.hoopInsideTicks.set(item.entity.id, count);
            if (count === 8 && !this.stats.hoopScoredIds.has(item.entity.id)) {
              this.stats.hoopScoredIds.add(item.entity.id);
              this.stats.hoopScoredTypes.push(item.entity.type);
              ent.netRipple = 1.0;
              this.emitEvent('hoop', { x: ent.x, y: ent.y });
              this.addParticles(ent.x, ent.y - 10, 22, {
                colors: ['#F4C95D', '#1E6F78', '#E07A2F', '#FFF4D6'],
                speedMin: 2,
                speedMax: 6,
                lifeMin: 20,
                lifeMax: 40,
                shape: 'confetti',
              });
            }
          } else {
            ent.hoopInsideTicks.set(item.entity.id, 0);
          }
        }
      }
    }

    // Record dotted physics trails every 3 ticks for moving balls/rockets/cannonballs
    if (this.tickCount % 3 === 0) {
      for (const item of dynamicItems) {
        const t = item.entity.type;
        if (
          t === 'basketball' ||
          t === 'bowling_ball' ||
          t === 'tennis_ball' ||
          t === 'steel_ball' ||
          t === 'balloon' ||
          t === 'cannonball' ||
          (t === 'rocket' && item.entity.ignited)
        ) {
          const spd = Math.hypot(item.body.velocity.x, item.body.velocity.y);
          if (spd > 0.6) {
            let arr = this.trails.get(item.entity.id);
            if (!arr) {
              arr = [];
              this.trails.set(item.entity.id, arr);
            }
            arr.push({ x: item.body.position.x, y: item.body.position.y });
            if (arr.length > 55) arr.shift();
          }
        }
      }
    }
  }

  _checkGoalSatisfied() {
    const g = this.goalConfig;
    if (!g) return false;

    const evalRule = (rule) => {
      switch (rule.type) {
        case 'ball_in_hoop': {
          if (rule.ballType) {
            const count = this.stats.hoopScoredTypes.filter((t) => t === rule.ballType).length;
            return count >= (rule.count || 1);
          }
          return this.stats.hoopScoredIds.size >= (rule.count || 1);
        }
        case 'ring_bell':
          return this.stats.bellsRung.size >= (rule.count || 1);
        case 'pop_all_balloons':
          return this.stats.totalBalloons > 0 && this.stats.balloonsPopped >= this.stats.totalBalloons;
        case 'knock_all_pins':
          return this.stats.totalPins > 0 && this.stats.pinsDown.size >= (rule.count || this.stats.totalPins);
        case 'press_switch':
          return this.stats.switchesPressed.size >= (rule.count || 1);
        default:
          return false;
      }
    };

    if (Array.isArray(g.rules)) {
      return g.rules.every(evalRule);
    }
    return evalRule(g);
  }
}
