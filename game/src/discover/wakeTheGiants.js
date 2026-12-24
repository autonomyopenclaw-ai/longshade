// What happens at a lantern bowl: wake the giant, swap letters, or be lifted up to its head to look
// out and glide off. Also decides which giant to suggest next.
import { COURT_HEIGHT, ISLANDS, bowlOf } from '../world/archipelago.js';
import { ASLEEP_SINK, GIANTS, HOURGLASS } from '../giants/sixteenGiants.js';
import { LETTERS, WAX_PER_LETTER } from './giantsLetters.js';

const BOWL_REACH = 11;
const RISE_SECONDS = 3.2;

export const awakeCount = (state) => state.awake.filter(Boolean).length;

/** The bowl within arm's reach, or -1. */
export function bowlInReach(who) {
  for (const island of ISLANDS) {
    const bowl = bowlOf(island);
    if (Math.hypot(who.x - bowl.x, who.z - bowl.z) < BOWL_REACH && Math.abs(who.y - bowl.y) < 8) return island.index;
  }
  return -1;
}

/** What pressing F would do at giant `index`'s bowl, in words. */
export function offerAt(state, index) {
  if (!state.awake[index]) {
    if (index === HOURGLASS && awakeCount(state) < 15) return { kind: 'wait', text: `The Hourglass waits for ${15 - awakeCount(state)} more giants` };
    return { kind: 'wake', text: `Light the bowl and wake the ${GIANTS[index].name}` };
  }
  return { kind: 'perch', text: `Climb to the ${GIANTS[index].name}'s head` };
}

export function wake(state, index, say) {
  state.awake[index] = true;
  say({ kind: 'woke', giant: index });
  swapLetters(state, index, say);
  if (index === HOURGLASS) {
    state.finale = 0.001;
    say({ kind: 'finale' });
  }
}

export function swapLetters(state, index, say) {
  for (const letter of LETTERS) {
    if (letter.to === index && state.letters[letter.index] === 'carried') {
      state.letters[letter.index] = 'read';
      state.waxMost += WAX_PER_LETTER;
      state.wax = state.waxMost;
      say({ kind: 'read', letter });
    }
    if (letter.from === index && state.awake[index] && state.letters[letter.index] === 'unwritten') {
      state.letters[letter.index] = 'carried';
      say({ kind: 'carry', letter });
    }
  }
}

/** Woken giants stand up; `sink` is how deep each still sits. */
export function raiseGiants(state, sink, dt) {
  for (const giant of GIANTS) {
    const deep = giant.height * ASLEEP_SINK;
    if (state.awake[giant.index] && sink[giant.index] > 0) sink[giant.index] = Math.max(0, sink[giant.index] - (deep / RISE_SECONDS) * dt);
  }
}

export const headOf = (index, sink) => ({ x: ISLANDS[index].x, y: COURT_HEIGHT + GIANTS[index].height - sink[index] + 0.3, z: ISLANDS[index].z });
