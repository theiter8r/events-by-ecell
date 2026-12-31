import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import jsQR from "jsqr";
import { paymentQR } from "../app/singularity-hack/qr";
import { tracks } from "../app/singularity-hack/rules";

async function scan(file: string, width?: number) {
  const image = sharp(file);
  if (width) image.resize(width);
  const { data, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const qr = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  assert.ok(qr, file);
  return qr;
}

test("all track QRs use the same grid and preserve their original UPI payload", async () => {
  const originals = [
    "devyani-1000.png",
    "rushabh.jpeg",
    "subham.jpeg",
    "krishna.jpeg",
  ];
  for (const [i, track] of tracks.entries()) {
    const original = await scan("public/payments/" + originals[i]);
    const file = "public" + paymentQR[track];
    const { width, height } = await sharp(file).metadata();
    assert.deepEqual([width, height], [730, 730]);
    for (const size of [292, 240]) {
      const qr = await scan(file, size);
      assert.equal(qr.version, 12);
      assert.deepEqual(qr.binaryData, original.binaryData);
      assert.equal(new URL(qr.data).searchParams.get("am"), "1000.00");
    }
  }
});
