// Remembers the journey between visits. Without storage (a private window) the game still plays.
const KEY = 'longshade:journey:1';

export function loadJourney() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY));
    return Array.isArray(saved?.awake) && saved.awake.length === 16 ? saved : null;
  } catch {
    return null;
  }
}

export function keepJourney(journey) {
  try {
    if (journey === null) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(journey));
  } catch {
    // Nothing to do: this visit just will not be remembered.
  }
}
