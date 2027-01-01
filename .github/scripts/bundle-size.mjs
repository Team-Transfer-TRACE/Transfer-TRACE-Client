import fs from "node:fs";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";

const root = ".next/static";
const temp = process.env.RUNNER_TEMP;
const sizes = { js: 0, css: 0 };

for (const file of fs.readdirSync(root, { recursive: true })) {
  const type = extname(file).slice(1);
  if (type === "js" || type === "css") {
    sizes[type] += gzipSync(fs.readFileSync(join(root, file))).length;
  }
}

const readBaseline = () => {
  const path = join(temp, "base/bundle-size.json");
  try {
    const { js, css } = JSON.parse(fs.readFileSync(path, "utf8"));
    const valid = [js, css].every((n) => Number.isSafeInteger(n) && n >= 0);
    return valid ? { js, css } : null;
  } catch (error) {
    if (error.code !== "ENOENT")
      console.warn("::warning::dev 번들 기준값을 읽을 수 없습니다.");
    return null;
  }
};

const formatSize = (bytes) =>
  Math.abs(bytes) < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(2)} KiB`;

const row = (label, current, base) => {
  const size = formatSize(current);
  if (base == null) return `| ${label} | — | ${size} | — |`;

  const delta = current - base;
  const sign = delta > 0 ? "+" : "";
  const rate = base ? ` (${sign}${((delta / base) * 100).toFixed(2)}%)` : "";
  return `| ${label} | ${formatSize(base)} | ${size} | ${sign}${formatSize(delta)}${rate} |`;
};

if (process.env.GITHUB_EVENT_NAME === "push") {
  fs.writeFileSync(join(temp, "bundle-size.json"), JSON.stringify(sizes));
} else {
  const base = readBaseline();
  const note = base ? "" : "\n\ndev 기준값이 없어 증감은 생략합니다.";
  const report = `<!-- trace-bundle-size -->
### 📦 번들 크기

| 항목 | dev | 이번 PR | 증감 |
| --- | ---: | ---: | ---: |
${row("JavaScript", sizes.js, base?.js)}
${row("CSS", sizes.css, base?.css)}
${row("**합계**", sizes.js + sizes.css, base && base.js + base.css)}

전체 클라이언트 JS·CSS 파일을 각각 gzip으로 압축한 크기입니다.${note}`;

  fs.appendFileSync(process.env.GITHUB_OUTPUT, `report<<END\n${report}\nEND\n`);
}
