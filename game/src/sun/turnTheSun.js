// The day has stopped. The hour only changes when the player turns it, and the hour decides where
// every shadow points and how far it reaches. One light circles the world once in 24 hours: it
// shows its gold face (the sun) from 6 to 18 and its blue face (the moon) from 18 to 6.
//
// Axes: x is east, z is south. Shadows are long when the light is in the east or west, short when
// it stands south (noon) or north (midnight).
export const HOURS = 24;
const TURN_SLOWEST = 0.12;
const TURN_FASTEST = 0.85;
const TURN_RAMP = 1.3;
const SNAP_HOURS = 0.14;

export const wrapHour = (hour) => ((hour % HOURS) + HOURS) % HOURS;

/** Signed hours from `from` to `to`, the short way round: -12 to 12. */
export const hoursBetween = (from, to) => wrapHour(to - from + 12) - 12;

/** Where the light stands and what it does to a shadow at `hour`. */
export function lightAt(hour) {
  const angle = ((hour - 6) / HOURS) * Math.PI * 2;
  const towardX = Math.cos(angle);
  const towardZ = Math.sin(angle);
  return {
    towardX, towardZ,
    shadowX: -towardX, shadowZ: -towardZ,
    sideX: towardZ, sideZ: -towardX,
    /** Metres of shadow for each metre of height. */
    reach: 1.6 + 4.2 * Math.pow(Math.abs(towardX), 1.3),
  };
}

export const isDay = (hour) => hour >= 6 && hour < 18;

export function clockText(hour) {
  const minutes = Math.round(wrapHour(hour) * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The winding key: turning starts slow for a fine touch, gathers speed, and settles on a marked hour. */
export function createSunKey(hour) {
  let held = 0;
  return {
    hour,
    turning: 0,
    /** Turn by `direction` (-1, 0, 1) for `dt` seconds; returns the hours moved. */
    turn(direction, dt, markedHour) {
      const before = this.hour;
      if (direction !== 0) {
        held = this.turning === direction ? held + dt : 0;
        const ease = Math.min(1, held / TURN_RAMP);
        const speed = TURN_SLOWEST + (TURN_FASTEST - TURN_SLOWEST) * ease * ease;
        this.hour = wrapHour(this.hour + direction * speed * dt);
      } else if (markedHour !== null) {
        const gap = hoursBetween(this.hour, markedHour);
        if (Math.abs(gap) < SNAP_HOURS) this.hour = wrapHour(this.hour + gap * Math.min(1, dt * 6));
      }
      this.turning = direction;
      return hoursBetween(before, this.hour);
    },
  };
}
