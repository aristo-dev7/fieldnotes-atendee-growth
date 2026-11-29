import { cp, mkdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("../dist/", import.meta.url);
const files = [
  ["index.html", "index.html"],
  ["styles.css", "styles.css"],
  ["app.js", "app.js"],
  ["data/attendee_metrics.json", "data/attendee_metrics.json"],
  ["slides/strategy.html", "slides/strategy.html"],
  ["slides/strategy.pdf", "slides/strategy.pdf"],
];

await rm(output, { recursive: true, force: true });
await mkdir(new URL("data/", output), { recursive: true });
await mkdir(new URL("slides/", output), { recursive: true });

for (const [source, destination] of files) {
  await cp(new URL(`../${source}`, import.meta.url), new URL(destination, output));
}
