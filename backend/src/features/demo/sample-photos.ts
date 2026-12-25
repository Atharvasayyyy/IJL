/**
 * Sample design photos for demo orders: simple ring/pendant drawings made in code
 * (no real customer designs).
 */
import sharp from "sharp";

// Original sample bench drawings. No customer designs or copied order slips.
export async function samplePhoto(i: number) {
  const gem = ["#126c54", "#20588e", "#9d2f46", "#715996", "#167680"][i];
  const rings = [
    '<ellipse cx="160" cy="184" rx="84" ry="89"/>',
    '<circle cx="160" cy="160" r="112"/><circle cx="160" cy="160" r="98"/>',
    '<path d="M0 0 Q160 350 320 0"/><path d="M0 18 Q160 368 320 18"/>',
    '<path d="M0 0 L160 126 320 0"/><circle cx="160" cy="183" r="66"/>',
    '<ellipse cx="90" cy="160" rx="50" ry="88"/><ellipse cx="230" cy="160" rx="50" ry="88"/>',
  ][i];
  const pts = [
    [[160, 92]],
    [
      [160, 54],
      [160, 265],
      [55, 160],
      [265, 160],
    ],
    [
      [90, 150],
      [160, 190],
      [230, 150],
    ],
    [[160, 182]],
    [
      [90, 88],
      [230, 88],
    ],
  ][i]!;
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#865121"/><stop offset=".4" stop-color="#ffdb83"/><stop offset=".7" stop-color="#b16d29"/><stop offset="1" stop-color="#ffdf85"/></linearGradient></defs><rect width="320" height="320" fill="${["#eee8da", "#e8eded", "#f1dfda", "#efe9e5", "#e4eeea"][i]}"/><g stroke="url(#g)" stroke-width="12" fill="none">${rings}</g>${pts.map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 -45 L34 -17 29 25 0 43 -30 22 -35 -17Z" stroke="url(#g)" stroke-width="8" fill="${gem}"/><path d="M0 -40 L-19 5 30 -15 0 38Z" fill="white" opacity=".45"/></g>`).join("")}</svg>`,
    ),
  )
    .jpeg()
    .toBuffer();
}
