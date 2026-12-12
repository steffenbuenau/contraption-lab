/**
 * 12 Handcrafted Campaign Puzzles + 3 Ready-to-Play Sandbox Showcase Contraptions.
 * Every campaign level includes a verified `solution` array used by both the
 * automated Node.js solver test and the optional in-game Blueprint Hint overlay.
 */

export const CHAPTERS = [
  { id: 'apprentice', name: 'Apprentice Bench', subtitle: 'Master ramps, springs, wind & strikes' },
  { id: 'tinkerer', name: 'Master Tinkerer', subtitle: 'Chain reactions, portals & magnets' },
  { id: 'grand', name: 'Grand Contraption', subtitle: 'Rockets, anti-gravity & full machines' },
];

export const LEVELS = [
  // =========================================================================
  // LEVEL 1: First Roll
  // =========================================================================
  {
    id: 1,
    chapter: 'apprentice',
    title: 'First Roll',
    subtitle: 'Guide the basketball across the gap into the Goal Basket.',
    hint: 'Angle both Wood Ramps downward to bridge the gap from the upper-left shelf straight into the Goal Basket.',
    goalText: 'Drop the Basketball into the Goal Basket',
    goal: { type: 'ball_in_hoop', ballType: 'basketball', count: 1 },
    par: 2,
    toolbox: [
      { type: 'wood_ramp', count: 2 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 145, y: 120, locked: true },
      { id: 'f_shelf1', type: 'wood_ramp', x: 205, y: 185, angle: 0.26, locked: true },
      { id: 'f_mid_block', type: 'wall_block', x: 500, y: 495, angle: 0, locked: true },
      { id: 'f_hoop', type: 'hoop', x: 845, y: 495, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 350, y: 245, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 530, y: 315, locked: true },
      { id: 'f_star3', type: 'star_coin', x: 750, y: 390, locked: true },
    ],
    solution: [
      { id: 's1', type: 'wood_ramp', x: 380, y: 280, angle: 0.34 },
      { id: 's2', type: 'wood_ramp', x: 590, y: 365, angle: 0.34 },
    ],
  },

  // =========================================================================
  // LEVEL 2: Boing & Ring
  // =========================================================================
  {
    id: 2,
    chapter: 'apprentice',
    title: 'Boing & Ring',
    subtitle: 'Vault the basketball right over the brick wall to ring the Brass Gong!',
    hint: 'Place the Spring Trampoline at the bottom of the ramp tilted slightly right so the basketball arcs high over the masonry wall onto the Gong.',
    goalText: 'Ring the Brass Gong',
    goal: { type: 'ring_bell', count: 1 },
    par: 1,
    toolbox: [
      { type: 'bouncy_pad', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 120, y: 160, locked: true },
      { id: 'f_ramp1', type: 'wood_ramp', x: 185, y: 250, angle: 0.38, locked: true },
      { id: 'f_wall1', type: 'wall_block', x: 520, y: 560, angle: 0, locked: true },
      { id: 'f_wall2', type: 'wall_block', x: 520, y: 520, angle: 0, locked: true },
      { id: 'f_wall3', type: 'wall_block', x: 520, y: 480, angle: 0, locked: true },
      { id: 'f_wall4', type: 'wall_block', x: 520, y: 440, angle: 0, locked: true },
      { id: 'f_wall5', type: 'wall_block', x: 520, y: 400, angle: 0, locked: true },
      { id: 'f_wall6', type: 'wall_block', x: 520, y: 360, angle: 0, locked: true },
      { id: 'f_gong', type: 'goal_bell', x: 775, y: 350, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 430, y: 270, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 550, y: 210, locked: true },
      { id: 'f_star3', type: 'star_coin', x: 685, y: 255, locked: true },
    ],
    solution: [
      { id: 's1', type: 'bouncy_pad', x: 355, y: 465, angle: 0.24 },
    ],
  },

  // =========================================================================
  // LEVEL 3: Up, Up & Pop!
  // =========================================================================
  {
    id: 3,
    chapter: 'apprentice',
    title: 'Up, Up & Pop!',
    subtitle: 'Two mischievous helium balloons are floating free. Pop them both!',
    hint: 'Use the Copper Fan to blow the left balloon sideways into the Candle Flame, and place the Brass Tacks directly above the right balloon!',
    goalText: 'Pop all 2 Helium Balloons',
    goal: { type: 'pop_all_balloons' },
    par: 2,
    toolbox: [
      { type: 'fan', count: 1 },
      { type: 'spikes', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_b1', type: 'balloon', x: 240, y: 470, locked: true },
      { id: 'f_b2', type: 'balloon', x: 760, y: 470, locked: true },
      { id: 'f_ceil1', type: 'wood_ramp', x: 250, y: 255, angle: 0, locked: true },
      { id: 'f_candle', type: 'candle', x: 435, y: 280, locked: true },
      { id: 'f_candle_shelf', type: 'wall_block', x: 435, y: 324, angle: 0, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 335, y: 290, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 760, y: 300, locked: true },
    ],
    solution: [
      { id: 's1', type: 'fan', x: 135, y: 310, angle: 0, flipped: false },
      { id: 's2', type: 'spikes', x: 760, y: 175, angle: Math.PI },
    ],
  },

  // =========================================================================
  // LEVEL 4: Strike at the Lab
  // =========================================================================
  {
    id: 4,
    chapter: 'apprentice',
    title: 'Strike at the Lab',
    subtitle: 'Deliver the heavy bowling ball down to the alley for a clean 4-pin strike!',
    hint: 'Place the Conveyor Belt under the bowling ball to carry it right, then angle the Wood Ramp down onto the bowling lane.',
    goalText: 'Knock down all 4 Bowling Pins',
    goal: { type: 'knock_all_pins', count: 4 },
    par: 2,
    toolbox: [
      { type: 'conveyor', count: 1 },
      { type: 'wood_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'bowling_ball', x: 165, y: 165, locked: true },
      { id: 'f_lane1', type: 'wood_ramp', x: 645, y: 495, angle: 0, locked: true },
      { id: 'f_lane2', type: 'wood_ramp', x: 815, y: 495, angle: 0, locked: true },
      { id: 'f_pin1', type: 'bowling_pin', x: 690, y: 460, locked: true },
      { id: 'f_pin2', type: 'bowling_pin', x: 735, y: 460, locked: true },
      { id: 'f_pin3', type: 'bowling_pin', x: 780, y: 460, locked: true },
      { id: 'f_pin4', type: 'bowling_pin', x: 825, y: 460, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 320, y: 225, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 480, y: 375, locked: true },
      { id: 'f_star3', type: 'star_coin', x: 635, y: 460, locked: true },
    ],
    solution: [
      { id: 's1', type: 'conveyor', x: 230, y: 235, angle: 0, flipped: false },
      { id: 's2', type: 'wood_ramp', x: 465, y: 410, angle: 0.56 },
    ],
  },

  // =========================================================================
  // LEVEL 5: Teeter-Totter Launch
  // =========================================================================
  {
    id: 5,
    chapter: 'tinkerer',
    title: 'Teeter-Totter Launch',
    subtitle: 'Drop the heavy bowling ball onto the seesaw to fling the tennis ball off a bumper into the basket!',
    hint: 'Drop the Bowling Ball onto the left end of the Teeter-Totter, and place the Pinball Bumper just left of the Tennis Ball peak to knock it right into the Goal Basket!',
    goalText: 'Catapult the Tennis Ball into the Goal Basket',
    goal: { type: 'ball_in_hoop', ballType: 'tennis_ball', count: 1 },
    par: 2,
    toolbox: [
      { type: 'bowling_ball', count: 1 },
      { type: 'pinball_bumper', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_seesaw', type: 'seesaw', x: 470, y: 500, angle: 0, locked: true },
      { id: 'f_tennis', type: 'tennis_ball', x: 540, y: 472, locked: true },
      { id: 'f_hoop', type: 'hoop', x: 735, y: 525, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 550, y: 360, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 655, y: 405, locked: true },
    ],
    solution: [
      { id: 's1', type: 'bowling_ball', x: 405, y: 120 },
      { id: 's2', type: 'pinball_bumper', x: 522, y: 270 },
    ],
  },

  // =========================================================================
  // LEVEL 6: Domino Switcheroo
  // =========================================================================
  {
    id: 6,
    chapter: 'tinkerer',
    title: 'Domino Switcheroo',
    subtitle: 'Complete the domino chain to press the Brass Switch and fire the Cannon!',
    hint: 'Angle the Short Plank to roll the basketball into the first domino, then bridge the gap with your 3 Dominoes so the chain presses the Brass Switch!',
    goalText: 'Trigger the Cannon to ring the Brass Gong',
    goal: { type: 'ring_bell', count: 1 },
    par: 4,
    toolbox: [
      { type: 'short_ramp', count: 1 },
      { type: 'domino', count: 3 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 185, y: 160, locked: true },
      { id: 'f_table1', type: 'wood_ramp', x: 335, y: 315, angle: 0, locked: true },
      { id: 'f_table2', type: 'wood_ramp', x: 505, y: 315, angle: 0, locked: true },
      { id: 'f_d1', type: 'domino', x: 290, y: 280, locked: true },
      { id: 'f_d2', type: 'domino', x: 318, y: 280, locked: true },
      { id: 'f_d6', type: 'domino', x: 430, y: 280, locked: true },
      { id: 'f_d7', type: 'domino', x: 458, y: 280, locked: true },
      { id: 'f_switch', type: 'switch_button', x: 492, y: 298, channel: 'A', locked: true },
      { id: 'f_cannon', type: 'cannon', x: 200, y: 495, angle: -0.25, flipped: false, channel: 'A', locked: true },
      { id: 'f_gong', type: 'goal_bell', x: 775, y: 540, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 455, y: 462, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 625, y: 486, locked: true },
    ],
    solution: [
      { id: 's1', type: 'short_ramp', x: 210, y: 255, angle: 0.44 },
      { id: 's2', type: 'domino', x: 346, y: 280 },
      { id: 's3', type: 'domino', x: 374, y: 280 },
      { id: 's4', type: 'domino', x: 402, y: 280 },
    ],
  },

  // =========================================================================
  // LEVEL 7: Portal Pinball
  // =========================================================================
  {
    id: 7,
    chapter: 'tinkerer',
    title: 'Portal Pinball',
    subtitle: 'The Goal Basket is locked inside a brick vault! Warp right inside with Pneumatic Portals.',
    hint: 'Catch the rolling basketball with the Orange Portal, and place the Teal Portal inside the sealed vault aimed straight down into the Goal Basket!',
    goalText: 'Warp the Basketball into the sealed Goal Basket',
    goal: { type: 'ball_in_hoop', ballType: 'basketball', count: 1 },
    par: 2,
    toolbox: [
      { type: 'portal_orange', count: 1 },
      { type: 'portal_teal', count: 1 },
      { type: 'pinball_bumper', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 185, y: 120, locked: true },
      { id: 'f_ramp1', type: 'wood_ramp', x: 235, y: 215, angle: 0.34, locked: true },
      { id: 'f_ramp2', type: 'wood_ramp', x: 410, y: 285, angle: 0.22, locked: true },
      { id: 'f_v_top1', type: 'wood_ramp', x: 755, y: 220, angle: 0, locked: true },
      { id: 'f_v_left', type: 'wood_ramp', x: 665, y: 380, angle: Math.PI / 2, locked: true },
      { id: 'f_v_right', type: 'wood_ramp', x: 845, y: 380, angle: Math.PI / 2, locked: true },
      { id: 'f_v_bot', type: 'wood_ramp', x: 755, y: 540, angle: 0, locked: true },
      { id: 'f_hoop', type: 'hoop', x: 755, y: 480, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 350, y: 245, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 755, y: 375, locked: true },
    ],
    solution: [
      { id: 's1', type: 'portal_orange', x: 525, y: 300, angle: 0, flipped: false },
      { id: 's2', type: 'portal_teal', x: 755, y: 295, angle: Math.PI / 2, flipped: false },
    ],
  },

  // =========================================================================
  // LEVEL 8: Magnetic Attraction
  // =========================================================================
  {
    id: 8,
    chapter: 'tinkerer',
    title: 'Magnetic Attraction',
    subtitle: 'Pull the Steel Ball across the chasm to hit the Trapdoor Switch!',
    hint: 'Place the Electromagnet just above the Brass Switch so it pulls the rolling Steel Ball cleanly onto the Switch, opening the Trapdoor!',
    goalText: 'Open the Trapdoor to drop the Bowling Ball onto the Gong',
    goal: { type: 'ring_bell', count: 1 },
    par: 1,
    toolbox: [
      { type: 'magnet', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_steel', type: 'steel_ball', x: 165, y: 165, locked: true },
      { id: 'f_ramp1', type: 'wood_ramp', x: 225, y: 235, angle: 0.22, locked: true },
      { id: 'f_sw_shelf', type: 'short_ramp', x: 465, y: 305, angle: 0, locked: true },
      { id: 'f_switch', type: 'switch_button', x: 465, y: 288, channel: 'A', locked: true },
      { id: 'f_bowl', type: 'bowling_ball', x: 760, y: 210, locked: true },
      { id: 'f_trap', type: 'trapdoor', x: 760, y: 260, channel: 'A', flipped: false, locked: true },
      { id: 'f_gong', type: 'goal_bell', x: 760, y: 500, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 375, y: 260, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 760, y: 380, locked: true },
    ],
    solution: [
      { id: 's1', type: 'magnet', x: 470, y: 235, angle: 0 },
    ],
  },

  // =========================================================================
  // LEVEL 9: Bottle Rocket Express
  // =========================================================================
  {
    id: 9,
    chapter: 'grand',
    title: 'Bottle Rocket Express',
    subtitle: 'Ignite a diagonal bottle rocket to pop all 3 balloons in one glorious streak!',
    hint: 'Aim the Bottle Rocket cleanly beneath the shelves right through the 3 floating Balloons, and place the Candle Flame beside its tail to light it!',
    goalText: 'Pop all 3 Balloons',
    goal: { type: 'pop_all_balloons' },
    par: 2,
    toolbox: [
      { type: 'rocket', count: 1 },
      { type: 'candle', count: 1 },
      { type: 'fan', count: 1 },
    ],
    fixedParts: [
      { id: 'f_c1', type: 'short_ramp', x: 420, y: 290, angle: 0, locked: true },
      { id: 'f_b1', type: 'balloon', x: 420, y: 345, locked: true },
      { id: 'f_c2', type: 'short_ramp', x: 615, y: 213, angle: 0, locked: true },
      { id: 'f_b2', type: 'balloon', x: 615, y: 268, locked: true },
      { id: 'f_c3', type: 'short_ramp', x: 810, y: 158, angle: 0, locked: true },
      { id: 'f_b3', type: 'balloon', x: 810, y: 212, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 515, y: 300, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 715, y: 222, locked: true },
    ],
    solution: [
      { id: 's1', type: 'rocket', x: 225, y: 416, angle: 1.19 },
      { id: 's2', type: 'candle', x: 190, y: 452 },
    ],
  },

  // =========================================================================
  // LEVEL 10: Anti-Gravity Lift
  // =========================================================================
  {
    id: 10,
    chapter: 'grand',
    title: 'Anti-Gravity Lift',
    subtitle: 'Levitate a heavy bowling ball up to the penthouse bowling alley!',
    hint: 'Place the Anti-Gravity Pad on the floor right where the bowling ball rolls off, floating it up onto the Conveyor Belt for a rooftop strike!',
    goalText: 'Knock down all 3 Penthouse Bowling Pins',
    goal: { type: 'knock_all_pins', count: 3 },
    par: 2,
    toolbox: [
      { type: 'gravity_pad', count: 1 },
      { type: 'conveyor', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'bowling_ball', x: 160, y: 455, locked: true },
      { id: 'f_floor', type: 'short_ramp', x: 180, y: 510, angle: 0.22, locked: true },
      { id: 'f_pent1', type: 'wood_ramp', x: 640, y: 335, angle: 0, locked: true },
      { id: 'f_pent2', type: 'wood_ramp', x: 810, y: 335, angle: 0, locked: true },
      { id: 'f_pin1', type: 'bowling_pin', x: 705, y: 300, locked: true },
      { id: 'f_pin2', type: 'bowling_pin', x: 755, y: 300, locked: true },
      { id: 'f_pin3', type: 'bowling_pin', x: 805, y: 300, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 300, y: 390, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 465, y: 295, locked: true },
      { id: 'f_star3', type: 'star_coin', x: 615, y: 300, locked: true },
    ],
    solution: [
      { id: 's1', type: 'gravity_pad', x: 280, y: 545, angle: 0.08 },
      { id: 's2', type: 'conveyor', x: 470, y: 335, angle: 0, flipped: false },
    ],
  },

  // =========================================================================
  // LEVEL 11: Confetti Cannonade
  // =========================================================================
  {
    id: 11,
    chapter: 'grand',
    title: 'Confetti Cannonade',
    subtitle: 'Set off a joyful Party Popper chain reaction to pop the balloon AND ring the gong!',
    hint: 'Guide the basketball into the Party Popper placed right beneath the Balloon and beside the Bottle Rocket — BOOM!',
    goalText: 'Pop the Balloon AND Ring the Brass Gong',
    goal: {
      rules: [
        { type: 'pop_all_balloons' },
        { type: 'ring_bell', count: 1 },
      ],
    },
    par: 2,
    toolbox: [
      { type: 'confetti_bomb', count: 1 },
      { type: 'wood_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 145, y: 120, locked: true },
      { id: 'f_ramp1', type: 'wood_ramp', x: 215, y: 200, angle: 0.35, locked: true },
      { id: 'f_cap', type: 'short_ramp', x: 495, y: 280, angle: 0, locked: true },
      { id: 'f_balloon', type: 'balloon', x: 495, y: 325, locked: true },
      { id: 'f_rocket', type: 'rocket', x: 545, y: 400, angle: Math.PI / 2, locked: true },
      { id: 'f_gong', type: 'goal_bell', x: 845, y: 400, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 375, y: 295, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 695, y: 400, locked: true },
    ],
    solution: [
      { id: 's1', type: 'wood_ramp', x: 375, y: 335, angle: 0.42 },
      { id: 's2', type: 'confetti_bomb', x: 495, y: 410 },
    ],
  },

  // =========================================================================
  // LEVEL 12: The Grand Incredible Machine
  // =========================================================================
  {
    id: 12,
    chapter: 'grand',
    title: 'The Grand Incredible Machine',
    subtitle: 'Assemble the missing links of our masterwork: Sink the Ball, Pop the Balloon, and Ring the Gong!',
    hint: 'Warp the basketball with the Orange & Teal Portals onto the Switch ramp so it triggers the Cannon and rolls into the Goal Basket. Put the Party Popper right in the cannonball line of fire next to the Balloon & Rocket!',
    goalText: 'Sink the Basketball, Pop the Balloon & Ring the Gong',
    goal: {
      rules: [
        { type: 'ball_in_hoop', ballType: 'basketball', count: 1 },
        { type: 'pop_all_balloons' },
        { type: 'ring_bell', count: 1 },
      ],
    },
    par: 3,
    toolbox: [
      { type: 'portal_orange', count: 1 },
      { type: 'portal_teal', count: 1 },
      { type: 'confetti_bomb', count: 1 },
      { type: 'short_ramp', count: 1 },
    ],
    fixedParts: [
      { id: 'f_ball', type: 'basketball', x: 145, y: 105, locked: true },
      { id: 'f_r1', type: 'wood_ramp', x: 205, y: 185, angle: 0.35, locked: true },
      { id: 'f_sw_ramp', type: 'wood_ramp', x: 255, y: 410, angle: 0.22, locked: true },
      { id: 'f_sw', type: 'switch_button', x: 225, y: 394, angle: 0.22, channel: 'A', locked: true },
      { id: 'f_hoop', type: 'hoop', x: 415, y: 500, locked: true },
      { id: 'f_cannon', type: 'cannon', x: 525, y: 245, angle: 0, flipped: false, channel: 'A', locked: true },
      { id: 'f_cap', type: 'short_ramp', x: 775, y: 160, angle: 0, locked: true },
      { id: 'f_balloon', type: 'balloon', x: 775, y: 210, locked: true },
      { id: 'f_rocket', type: 'rocket', x: 825, y: 310, angle: Math.PI, locked: true },
      { id: 'f_gong', type: 'goal_bell', x: 825, y: 515, locked: true },
      { id: 'f_star1', type: 'star_coin', x: 325, y: 420, locked: true },
      { id: 'f_star2', type: 'star_coin', x: 660, y: 255, locked: true },
      { id: 'f_star3', type: 'star_coin', x: 825, y: 420, locked: true },
    ],
    solution: [
      { id: 's1', type: 'portal_orange', x: 335, y: 215, angle: 0, flipped: false },
      { id: 's2', type: 'portal_teal', x: 175, y: 300, angle: 1.12, flipped: false },
      { id: 's3', type: 'confetti_bomb', x: 775, y: 270 },
    ],
  },
];

// =========================================================================
// SANDBOX SHOWCASE CONTRAPTIONS (Ready to hit PLAY and remix!)
// =========================================================================
export const SANDBOX_PRESETS = [
  {
    id: 'rube_symphony',
    name: 'Grand Rube Goldberg Symphony',
    description: 'Portals, switch, cannon, confetti popper, balloon, rocket & brass gong in one cascade!',
    parts: [
      { id: 'p1', type: 'basketball', x: 145, y: 105 },
      { id: 'p2', type: 'wood_ramp', x: 205, y: 185, angle: 0.35 },
      { id: 'p3', type: 'portal_orange', x: 335, y: 215, angle: 0, flipped: false },
      { id: 'p4', type: 'portal_teal', x: 175, y: 300, angle: 1.12, flipped: false },
      { id: 'p5', type: 'wood_ramp', x: 255, y: 410, angle: 0.22 },
      { id: 'p6', type: 'switch_button', x: 225, y: 394, angle: 0.22, channel: 'A' },
      { id: 'p7', type: 'hoop', x: 415, y: 500 },
      { id: 'p8', type: 'cannon', x: 525, y: 245, angle: 0, flipped: false, channel: 'A' },
      { id: 'p9', type: 'confetti_bomb', x: 775, y: 270 },
      { id: 'p10', type: 'short_ramp', x: 775, y: 160, angle: 0 },
      { id: 'p11', type: 'balloon', x: 775, y: 210 },
      { id: 'p12', type: 'rocket', x: 825, y: 310, angle: Math.PI },
      { id: 'p13', type: 'goal_bell', x: 825, y: 515 },
      { id: 'p14', type: 'star_coin', x: 660, y: 255 },
      { id: 'p15', type: 'star_coin', x: 825, y: 420 },
    ],
  },
  {
    id: 'pinball_chaos',
    name: 'Pinball & Portal Arcade',
    description: 'Bouncing balls ricocheting off golden bumpers, trampolines, magnets & warp rings!',
    parts: [
      { id: 'p1', type: 'basketball', x: 220, y: 110 },
      { id: 'p2', type: 'tennis_ball', x: 500, y: 95 },
      { id: 'p3', type: 'steel_ball', x: 760, y: 110 },
      { id: 'p4', type: 'pinball_bumper', x: 260, y: 270 },
      { id: 'p5', type: 'pinball_bumper', x: 500, y: 240 },
      { id: 'p6', type: 'pinball_bumper', x: 720, y: 270 },
      { id: 'p7', type: 'pinball_bumper', x: 380, y: 390 },
      { id: 'p8', type: 'pinball_bumper', x: 620, y: 390 },
      { id: 'p9', type: 'bouncy_pad', x: 240, y: 555, angle: 0.2 },
      { id: 'p10', type: 'bouncy_pad', x: 500, y: 565, angle: 0 },
      { id: 'p11', type: 'bouncy_pad', x: 760, y: 555, angle: -0.2 },
      { id: 'p12', type: 'portal_orange', x: 110, y: 340, angle: 0, flipped: false },
      { id: 'p13', type: 'portal_teal', x: 890, y: 170, angle: 0, flipped: true },
      { id: 'p14', type: 'magnet', x: 500, y: 370 },
    ],
  },
  {
    id: 'gravity_strike',
    name: 'Anti-Gravity Bowling Alley',
    description: 'Watch heavy bowling balls float into the sky and rain strikes!',
    parts: [
      { id: 'p1', type: 'bowling_ball', x: 160, y: 455 },
      { id: 'p2', type: 'short_ramp', x: 180, y: 510, angle: 0.22 },
      { id: 'p3', type: 'gravity_pad', x: 280, y: 545, angle: 0.08 },
      { id: 'p4', type: 'conveyor', x: 470, y: 335, angle: 0, flipped: false },
      { id: 'p5', type: 'wood_ramp', x: 640, y: 335, angle: 0 },
      { id: 'p6', type: 'wood_ramp', x: 810, y: 335, angle: 0 },
      { id: 'p7', type: 'bowling_pin', x: 690, y: 300 },
      { id: 'p8', type: 'bowling_pin', x: 735, y: 300 },
      { id: 'p9', type: 'bowling_pin', x: 780, y: 300 },
      { id: 'p10', type: 'bowling_pin', x: 825, y: 300 },
      { id: 'p11', type: 'goal_bell', x: 910, y: 290 },
    ],
  },
];
