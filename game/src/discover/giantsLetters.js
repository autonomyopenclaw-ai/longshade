// Fifteen letters the giants have been unable to send since the day stopped. A woken giant hands
// you its letter; the giant it is for reads it out. Each one delivered makes Wick a taller candle.
import { GIANTS } from '../giants/sixteenGiants.js';

export const WAX_PER_LETTER = 8;
const named = (name) => GIANTS.findIndex((giant) => giant.name === name);

export const LETTERS = [
  ['Kettle', 'Boot', 'I am still warm. Come in out of the weather.'],
  ['Hare', 'Owl', 'You said you would wake me at four. It has been four for ages.'],
  ['Owl', 'Cat', 'I can see you are not resting your eyes.'],
  ['Heron', 'Fluke', 'I will hold still if you will hold still.'],
  ['Key', 'Hourglass', 'I have kept the lid of the day oiled for you.'],
  ['Cello', 'Bell', 'You are a little flat. I mean it kindly.'],
  ['Fluke', 'Bottle', 'Found your cork. Kept your cork. Sorry.'],
  ['Pear', 'Hare', 'Please stop looking at me like that.'],
  ['Fox', 'Kettle', 'It was I who took the biscuits. They were very good.'],
  ['Lantern', 'Toadstool', 'I left a light on for you. I leave it on for everyone, but also for you.'],
  ['Boot', 'Lantern', 'Have you seen another one of me? Left foot. Similar laces.'],
  ['Toadstool', 'Pear', 'You grow up, I grow out. We should compare notes.'],
  ['Bell', 'Key', 'Do you remember noon? I used to do twelve in a row.'],
  ['Cat', 'Fox', 'We both know who sleeps in the warm patch.'],
  ['Bottle', 'Heron', 'Dear whoever finds this: you did! Write back.'],
].map(([from, to, words], index) => ({ index, from: named(from), to: named(to), words }));

/** How many letters in Wick's satchel are for this giant. */
export const lettersFor = (state, giant) => LETTERS.filter((letter) => letter.to === giant && state.letters[letter.index] === 'carried').length;
