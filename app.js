const uploadZone = document.getElementById("upload-zone");
const fileInput = document.getElementById("file-input");
const previewImg = document.getElementById("preview-img");
const analyzeBtn = document.getElementById("analyze-btn");
const statusEl = document.getElementById("status");
const resultSection = document.getElementById("result-section");
const detectedStyleEl = document.getElementById("detected-style");
const artistsGrid = document.getElementById("artists-grid");

let currentObjectUrl = null;

function setPreview(file) {
  if (!file || !file.type.startsWith("image/")) return;
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(file);
  previewImg.src = currentObjectUrl;
  previewImg.hidden = false;
  analyzeBtn.disabled = false;
  resultSection.hidden = true;
}

uploadZone.addEventListener("click", () => fileInput.click());
uploadZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadZone.classList.add("dragover");
});
uploadZone.addEventListener("dragleave", () =>
  uploadZone.classList.remove("dragover")
);
uploadZone.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadZone.classList.remove("dragover");
  const f = e.dataTransfer.files[0];
  setPreview(f);
});
fileInput.addEventListener("change", () => {
  const f = fileInput.files[0];
  setPreview(f);
});

/**
 * 简易启发式：根据亮度、饱和度、对比度推测与三类示例风格的接近程度。
 * 非真实模型，仅作演示；后续可替换为服务端视觉模型。
 */
function inferStyleFromImage(img) {
  const canvas = document.createElement("canvas");
  const maxSide = 320;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  w = Math.round(w * scale);
  h = Math.round(h * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let sumL = 0;
  let sumS = 0;
  const lumas = [];
  const step = 4 * 4; // 抽样加速
  let n = 0;
  for (let i = 0; i < data.length; i += step) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let s = 0;
    if (max !== min) {
      s = l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
    }
    sumL += l;
    sumS += s;
    lumas.push(l);
    n++;
  }
  const avgL = sumL / n;
  const avgS = sumS / n;
  let varL = 0;
  for (const l of lumas) varL += (l - avgL) ** 2;
  varL = Math.sqrt(varL / lumas.length);

  // 印象派：色彩丰富、整体偏亮或明快
  const scoreImpression =
    avgS * 1.2 + (avgL > 0.45 ? 0.25 : 0) + varL * 0.5;
  // 表现主义：偏暗或高反差、情绪张力（用对比近似）
  const scoreExpression =
    (avgL < 0.42 ? 0.35 : 0) + varL * 0.9 + (1 - avgL) * 0.4;
  // 现实主义：中等饱和度、自然色调
  const scoreRealism =
    (avgS > 0.15 && avgS < 0.55 ? 0.3 : 0) +
    (avgL > 0.35 && avgL < 0.65 ? 0.25 : 0) +
    (1 - Math.abs(avgS - 0.35)) * 0.2;

  const map = [
    { style: "印象派", score: scoreImpression },
    { style: "表现主义", score: scoreExpression },
    { style: "现实主义", score: scoreRealism },
  ];
  map.sort((a, b) => b.score - a.score);
  return map[0].style;
}

function renderArtists(detectedStyle) {
  artistsGrid.innerHTML = "";
  const data = window.ARTISTS_DATA;
  const same = data.filter((a) => a.style === detectedStyle);
  const rest = data.filter((a) => a.style !== detectedStyle);
  const ordered = [...same, ...rest];

  ordered.forEach((artist, index) => {
    const card = document.createElement("article");
    card.className = "artist-card";
    if (artist.style === detectedStyle && index < same.length) {
      card.classList.add("match");
    }
    card.innerHTML = `
      <div class="thumb-wrap">
        <img src="${artist.imageUrl}" alt="${artist.masterpiece}" loading="lazy" crossorigin="anonymous" />
      </div>
      <div class="meta">
        <span class="style-tag">${artist.style}</span>
        <h3>${artist.artistName}</h3>
        <p class="masterpiece">${artist.masterpiece}</p>
      </div>
    `;
    artistsGrid.appendChild(card);
  });
}

analyzeBtn.addEventListener("click", async () => {
  if (!previewImg.src || previewImg.hidden) return;
  analyzeBtn.disabled = true;
  statusEl.textContent = "正在分析画面特征…";
  resultSection.hidden = true;

  await new Promise((r) => setTimeout(r, 400));

  const style = inferStyleFromImage(previewImg);
  detectedStyleEl.textContent = style;
  renderArtists(style);
  resultSection.hidden = false;
  statusEl.textContent =
    "以下为基于画面亮度、饱和度与对比度的启发式推测，可替换为真实模型结果。";
  analyzeBtn.disabled = false;
});
