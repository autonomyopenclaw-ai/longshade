// The sixteen giants: one to an island, in the islands' order. Asleep, a giant sits sunk in the
// ground; woken, it stands up to its full height and its shadow reaches half as far again.
export const ASLEEP_SINK = 0.3;
export const HOURGLASS = 15;

export const GIANTS = [
  ['Kettle', 118, 'Mind the spout. I have been simmering since the day stopped.'],
  ['Hare', 128, 'Follow my ears. They point further than any road.'],
  ['Owl', 116, 'Who turned the sun? You? Good. Again, please.'],
  ['Heron', 138, 'Stand still long enough and the shore comes to you.'],
  ['Key', 126, 'I wound the day for a thousand years. Now you hold the other end.'],
  ['Cello', 136, 'Every shadow is a low note. Lay two across each other for a chord.'],
  ['Fluke', 116, 'The rest of me is down there somewhere. It says hello.'],
  ['Pear', 114, 'Pears have one good hour. Mine is a quarter to six.'],
  ['Fox', 122, 'The short way is watched by the sun. The long way is mine.'],
  ['Lantern', 132, 'A small flame carried far beats a big one kept at home.'],
  ['Boot', 116, 'I walked here. Nobody believes me.'],
  ['Toadstool', 112, 'I grew in one night. It was a very long night.'],
  ['Bell', 118, 'Listen: when the hour turns, I hum.'],
  ['Cat', 124, 'I was not asleep. I was resting both of my eyes.'],
  ['Bottle', 126, 'There is a letter in me. There is always a letter.'],
  ['Hourglass', 150, 'Fifteen flames. Then turn me over, and let the day go.'],
].map(([name, height, saying], index) => ({ index, name, height, saying }));
