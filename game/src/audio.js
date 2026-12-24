// All sound is made here, live: a slow pad that changes chord with the hour, a music box that plays
// along, clock ticks while the sun turns, wheels, chimes, splashes and the rumble of a giant rising.
import { wrapHour } from './sun/turnTheSun.js';

const CHORDS = [[57, 60, 64, 71], [53, 60, 64, 69], [60, 64, 67, 74], [55, 62, 67, 71], [57, 64, 67, 72], [53, 57, 64, 72], [50, 57, 65, 69], [52, 59, 62, 67]];
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

export function createAudio() {
  let ctx = null;
  let master;
  let room;
  let wind;
  let wheels;
  let muted = false;
  let nextBar = 0;
  let nextTick = 0;

  function tone(note, at, length, volume, type = 'sine', out = room) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = pitch(note);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.02, length * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
  function hush(low) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = low;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { gain: gain.gain, frequency: filter.frequency };
  }
  function pad(chord, at, length) {
    for (const note of chord) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = pitch(note - 12);
      osc.detune.value = Math.random() * 10 - 5;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.028, at + length * 0.4);
      gain.gain.linearRampToValueAtTime(0, at + length * 1.25);
      osc.connect(gain).connect(room);
      osc.start(at);
      osc.stop(at + length * 1.3);
    }
  }

  return {
    start() {
      if (ctx !== null) { ctx.resume(); return; }
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
      room = ctx.createGain();
      const echo = ctx.createDelay(1);
      echo.delayTime.value = 0.38;
      const back = ctx.createGain();
      back.gain.value = 0.34;
      room.connect(master);
      room.connect(echo);
      echo.connect(back).connect(echo);
      back.connect(master);
      wind = hush(420);
      wheels = hush(1500);
      nextBar = ctx.currentTime + 0.1;
    },
    mute() { muted = !muted; if (ctx !== null) master.gain.value = muted ? 0 : 0.7; return muted; },
    play(kind) {
      if (ctx === null) return;
      const now = ctx.currentTime;
      if (kind === 'bloom') [76, 79, 83, 88].forEach((n, i) => tone(n, now + i * 0.07, 0.9, 0.1, 'triangle'));
      else if (kind === 'woke' || kind === 'dayRestarted') {
        [33, 40, 45].forEach((n) => tone(n, now, 3.2, 0.3, 'sawtooth', wheelsOut()));
        [57, 64, 69, 73, 76, 81].forEach((n, i) => tone(n, now + 1.1 + i * 0.13, 2, 0.1, 'triangle'));
      } else if (kind === 'dunked' || kind === 'puddled') [60, 55, 48].forEach((n, i) => tone(n, now + i * 0.09, 0.4, 0.13, 'sine'));
      else if (kind === 'read' || kind === 'carry') [72, 76, 79].forEach((n, i) => tone(n, now + i * 0.1, 0.7, 0.08, 'sine'));
      else if (kind === 'jumped' || kind === 'leapt') tone(64, now, 0.18, 0.06, 'triangle');
      else if (kind === 'mounted') [55, 62, 67].forEach((n, i) => tone(n, now + i * 0.06, 0.3, 0.08, 'triangle'));
    },
    update({ who, sun }) {
      if (ctx === null) return;
      const now = ctx.currentTime;
      const speed = Math.hypot(who.vx, who.vz);
      wind.gain.setTargetAtTime(0.012 + speed * 0.0014 + (who.gliding ? 0.05 : 0), now, 0.2);
      wind.frequency.setTargetAtTime(320 + speed * 14, now, 0.2);
      wheels.gain.setTargetAtTime(who.riding && who.grounded ? Math.min(0.03, speed * 0.001) : 0, now, 0.08);
      if (sun.turning !== 0 && now > nextTick) {
        nextTick = now + 0.14;
        tone(sun.turning > 0 ? 91 : 86, now, 0.05, 0.05, 'square');
      }
      if (now > nextBar - 0.2) {
        const chord = CHORDS[Math.floor(wrapHour(sun.hour) / 3)];
        pad(chord, nextBar, 5.6);
        for (let i = 0; i < 8; i += 1) if (Math.random() < 0.6) tone(chord[Math.floor(Math.random() * 4)] + (Math.random() < 0.5 ? 12 : 24), nextBar + i * 0.7, 1.4, 0.035, 'sine');
        nextBar += 5.6;
      }
    },
  };
  function wheelsOut() {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160;
    filter.connect(master);
    return filter;
  }
}
