// The 24-hour dial: gold half for the sun, blue half for the moon, a hand at the hour, and a green
// notch at the hour the chosen route needs.
import { clockText } from '../sun/turnTheSun.js';

const angleOf = (hour) => ((hour - 12) / 24) * Math.PI * 2 - Math.PI / 2;

export function drawSunDial(ctx, size, hour, marked) {
  const middle = size / 2;
  const radius = size * 0.4;
  const thick = size * 0.13;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(middle, middle, size * 0.49, 0, 7);
  ctx.fillStyle = '#241a3c';
  ctx.fill();
  ctx.lineWidth = thick;
  for (const [from, to, colour] of [[6, 18, '#ffc540'], [18, 30, '#5f7be8']]) {
    ctx.beginPath();
    ctx.arc(middle, middle, radius, angleOf(from), angleOf(to));
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.lineWidth = size * 0.012;
  ctx.strokeStyle = '#241a3c';
  for (let mark = 0; mark < 24; mark += 1) {
    const a = angleOf(mark);
    const inner = radius - thick / 2 + (mark % 6 === 0 ? 0 : thick * 0.55);
    ctx.beginPath();
    ctx.moveTo(middle + Math.cos(a) * inner, middle + Math.sin(a) * inner);
    ctx.lineTo(middle + Math.cos(a) * (radius + thick / 2), middle + Math.sin(a) * (radius + thick / 2));
    ctx.stroke();
  }
  if (marked !== null) {
    ctx.beginPath();
    ctx.arc(middle, middle, radius, angleOf(marked) - 0.11, angleOf(marked) + 0.11);
    ctx.lineWidth = thick * 1.25;
    ctx.strokeStyle = '#fff6e2';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(middle, middle, radius, angleOf(marked) - 0.07, angleOf(marked) + 0.07);
    ctx.lineWidth = thick * 1.02;
    ctx.strokeStyle = '#2fae74';
    ctx.stroke();
  }
  ctx.translate(middle, middle);
  ctx.rotate(angleOf(hour));
  ctx.beginPath();
  ctx.moveTo(radius + thick * 0.45, 0);
  ctx.lineTo(size * 0.29, -size * 0.062);
  ctx.lineTo(size * 0.29, size * 0.062);
  ctx.closePath();
  ctx.fillStyle = '#e2442f';
  ctx.strokeStyle = '#fff6e2';
  ctx.lineWidth = size * 0.022;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = `${size * 0.178}px Lilita, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e2';
  ctx.fillText(clockText(hour), middle, middle + size * 0.065);
}
