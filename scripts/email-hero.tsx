// Draws the finalist email banner: a lit horizon that fades into the white card.
import React from "react";
import { ImageResponse } from "next/og";
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import palette from "../app/palette.json";

const [width, height] = [1200, 720];
// Height above the horizon (0 is white card) to colour, using the site's tokens.
const ramp = [
  [0, "#ffffff"],
  [0.07, palette["--cream"]],
  [0.125, palette["--orange"]],
  [0.185, palette["--pink"]],
  [0.275, palette["--blue"]],
  [0.4, "#041266"],
  [0.5, "#063f42"],
  [0.64, "#030d18"],
  [0.8, "#020308"],
  [1, "#000000"],
].map(
  ([at, hex]) =>
    [
      at,
      [0, 2, 4].map((i) => parseInt(String(hex).slice(i + 1, i + 3), 16)),
    ] as [number, number[]],
);
function colour(t: number) {
  if (t <= 0) return ramp[0][1];
  if (t >= 1) return ramp[ramp.length - 1][1];
  const i = ramp.findIndex(([at]) => at > t);
  const [a, from] = ramp[i - 1];
  const [b, to] = ramp[i];
  const k = (t - a) / (b - a);
  const s = k * k * (3 - 2 * k);
  return from.map((v, c) => v + (to[c] - v) * s);
}
async function render() {
  const pixels = Buffer.alloc(width * height * 3);
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const horizon = 1 - 0.3 * u - 0.07 * Math.sin(u * Math.PI);
      const reach = 0.86 - 0.16 * u;
      const t = (horizon - y / height) / reach;
      // A second, fainter streak of light above the horizon.
      const streak =
        0.42 * u * Math.exp(-(((y / height - (0.47 - 0.07 * u)) / 0.035) ** 2));
      const rgb = colour(t);
      const grain = t > 0 ? (random() - 0.5) * 9 * Math.min(1, t * 8) : 0;
      [26, 197, 174].forEach((glow, c) => {
        pixels[(y * width + x) * 3 + c] = Math.max(
          0,
          Math.min(255, Math.round(rgb[c] + glow * streak + grain)),
        );
      });
    }
  const art = await sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
  const stars = Array.from({ length: 34 }, () => ({
    left: random() * width,
    top: random() * height * 0.42,
    size: 1.5 + random() * 2.5,
    opacity: 0.25 + random() * 0.6,
  }));
  const mark = await sharp(await readFile("app/icon.svg"), { density: 576 })
    .resize(280, 280)
    .png()
    .toBuffer();
  const font = await readFile(
    "node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf",
  );
  const image = new ImageResponse(
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily: "Geist",
        color: "white",
        paddingTop: 118,
      }}
    >
      <img
        alt=""
        src={"data:image/png;base64," + art.toString("base64")}
        style={{ position: "absolute", top: 0, left: 0, width, height }}
      />
      {stars.map((star, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: star.left,
            top: star.top,
            width: star.size,
            height: star.size,
            borderRadius: 9,
            background: "white",
            opacity: star.opacity,
          }}
        />
      ))}
      <img
        alt=""
        width={140}
        height={140}
        src={"data:image/png;base64," + mark.toString("base64")}
        style={{ borderRadius: 34, border: "2px solid rgba(255,255,255,0.22)" }}
      />
      <div style={{ display: "flex", marginTop: 26, letterSpacing: -5 }}>
        <div style={{ fontSize: 118, lineHeight: 1 }}>Singularity</div>
        <div style={{ fontSize: 50, letterSpacing: -1, marginLeft: 12 }}>
          2.0
        </div>
      </div>
    </div>,
    {
      width,
      height,
      fonts: [{ name: "Geist", data: font, weight: 700 }],
    },
  );
  await mkdir("public/email", { recursive: true });
  await sharp(await image.arrayBuffer())
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile("public/email/horizon.jpg");
}
void render();
