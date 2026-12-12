import { Simulation } from '../src/engine/Simulation.js';
import { LEVELS } from '../src/levels/levels.js';

const MAX_TICKS = 60 * 14; // 14 seconds max simulation window

let allPassed = true;

console.log('=== Verifying all 12 Contraption Lab campaign levels ===\n');

for (const level of LEVELS) {
  // 1. Verify unsolved level does NOT accidentally win
  const unsolvedSim = new Simulation(level.fixedParts, level.goal);
  for (let t = 0; t < 60 * 8; t++) {
    unsolvedSim.step();
    if (unsolvedSim.won) break;
  }

  // 2. Verify level WITH intended solution wins cleanly!
  const solvedParts = [...level.fixedParts, ...level.solution];
  const solvedSim = new Simulation(solvedParts, level.goal);
  for (let t = 0; t < MAX_TICKS; t++) {
    solvedSim.step();
    if (solvedSim.won) break;
  }

  const unsolvedOk = !unsolvedSim.won;
  const solvedOk = solvedSim.won;
  const status = unsolvedOk && solvedOk ? 'PASS' : 'FAIL';
  if (!unsolvedOk || !solvedOk) allPassed = false;

  console.log(
    `[${status}] Level ${String(level.id).padStart(2, '0')} "${level.title}" | ` +
      `unsolved=${unsolvedSim.won ? 'BAD_WIN' : 'safe'} | ` +
      `solved=${solvedSim.won ? `WIN@${(solvedSim.winTick / 60).toFixed(2)}s` : 'NO_WIN'} | ` +
      `stars=${solvedSim.stats.starsCollected.size}/${solvedSim.stats.totalStars} | ` +
      `hoop=${solvedSim.stats.hoopScoredIds.size} bells=${solvedSim.stats.bellsRung.size} ` +
      `balloons=${solvedSim.stats.balloonsPopped}/${solvedSim.stats.totalBalloons} ` +
      `pins=${solvedSim.stats.pinsDown.size}/${solvedSim.stats.totalPins}`
  );
}

console.log('\n' + (allPassed ? 'ALL 12 LEVELS VERIFIED SOLVABLE!' : 'SOME LEVELS FAILED VERIFICATION!'));
process.exit(allPassed ? 0 : 1);
