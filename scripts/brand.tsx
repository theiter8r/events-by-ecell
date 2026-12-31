import React from "react";
import { ImageResponse } from "next/og";
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

async function render() {
  const icon = await readFile("app/icon.svg", "utf8");
  const png = (size: number, svg = icon) =>
    sharp(Buffer.from(svg), { density: 576 })
      .resize(size, size)
      .png()
      .toBuffer();
  await writeFile(
    "app/apple-icon.png",
    await png(180, icon.replace('rx="14"', 'rx="0"')),
  );
  const layers = await Promise.all([16, 32, 48, 64].map((size) => png(size)));
  const header = Buffer.alloc(6 + 16 * layers.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(layers.length, 4);
  let offset = header.length;
  layers.forEach((layer, i) => {
    const pos = 6 + i * 16;
    header[pos] = header[pos + 1] = 16 * (i + 1);
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(layer.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += layer.length;
  });
  await writeFile("app/favicon.ico", Buffer.concat([header, ...layers]));
  const font = await readFile(
    "node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf",
  );
  const mark = await png(160);
  for (const [slug, first, second, subtitle, art] of [
    [
      "singularity-hack",
      "Singularity",
      "Hack",
      "Finalist team confirmation",
      "block-party",
    ],
    [
      "e-cell",
      "E-Cell",
      "Events",
      "Explore events and team registrations",
      "cover1",
    ],
  ]) {
    const bg = await sharp("public/" + art + ".webp")
      .resize(1200, 630, { fit: "fill" })
      .png()
      .toBuffer();
    const image = new ImageResponse(
      <div
        style={{
          width: 1200,
          height: 630,
          display: "flex",
          flexDirection: "column",
          background: "#090910",
          fontFamily: "Geist",
          color: "white",
          padding: "52px 66px",
        }}
      >
        <img
          alt=""
          src={"data:image/png;base64," + bg.toString("base64")}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage:
              "linear-gradient(90deg, #090910 0%, rgba(9,9,16,0.9) 35%, rgba(9,9,16,0) 90%)",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 32,
            letterSpacing: -1,
          }}
        >
          <img
            alt=""
            width={62}
            height={62}
            src={"data:image/png;base64," + mark.toString("base64")}
            style={{ marginRight: 12 }}
          />
          Events by E-Cell
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 126,
            letterSpacing: -8,
            lineHeight: 1,
            marginTop: 76,
          }}
        >
          <div>{first}</div>
          <div style={{ color: "#DDEEC3" }}>{second}</div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 34,
            letterSpacing: -1,
            marginTop: "auto",
          }}
        >
          {subtitle}
        </div>
      </div>,
      {
        width: 1200,
        height: 630,
        fonts: [{ name: "Geist", data: font, weight: 700 }],
      },
    );
    await sharp(await image.arrayBuffer())
      .jpeg({ quality: 91, chromaSubsampling: "4:4:4" })
      .toFile("public/social/" + slug + ".jpg");
  }
}
void render();
