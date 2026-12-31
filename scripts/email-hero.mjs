// Draws the finalist email banner: an original ribbon in the email's palette.
import sharp from "sharp";
const [width, height] = [1200, 760];
// Distance across the ribbon (0 top edge, 1 bottom edge) to colour.
const ramp = [
  [0, "06050a"],
  [0.14, "3a0f1c"],
  [0.27, "a82035"],
  [0.4, "f9323f"],
  [0.53, "ff8a1f"],
  [0.65, "f2f23c"],
  [0.79, "4ae69f"],
  [0.9, "14a8e0"],
  [0.94, "f2f23c"],
  [0.965, "f9323f"],
  [1, "06050a"],
].map(([at, hex]) => [
  at,
  [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)),
]);
function colour(t) {
  if (t <= 0 || t >= 1) return ramp[0][1];
  const i = ramp.findIndex(([at]) => at > t);
  const [a, from] = ramp[i - 1];
  const [b, to] = ramp[i];
  const k = (t - a) / (b - a);
  const s = k * k * (3 - 2 * k);
  return from.map((v, c) => v + (to[c] - v) * s);
}
const pixels = Buffer.alloc(width * height * 3);
let seed = 7;
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const v = y / height;
    const top = 0.5 - 0.46 * u + 0.1 * Math.sin(u * 5.2 + 0.5);
    const bottom = 1.04 - 0.5 * u + 0.13 * Math.sin(u * 6.4 + 2.5);
    // Soften the edges so the ribbon melts into the email's black.
    const edge = Math.min(
      1,
      x / 130,
      (width - 1 - x) / 130,
      (height - 1 - y) / 90,
    );
    const soft = edge * edge * (3 - 2 * edge);
    const rgb = colour((v - top) / (bottom - top)).map(
      (value, c) => ramp[0][1][c] + (value - ramp[0][1][c]) * soft,
    );
    seed = (seed * 48271) % 2147483647;
    const grain =
      (seed / 2147483647 - 0.5) * (3 + (28 * Math.max(...rgb)) / 255);
    rgb.forEach((value, c) => {
      pixels[(y * width + x) * 3 + c] = Math.max(
        0,
        Math.min(255, Math.round(value + grain)),
      );
    });
  }
await sharp(pixels, { raw: { width, height, channels: 3 } })
  .jpeg({ quality: 80, mozjpeg: true })
  .toFile("public/email/hero.jpg");
