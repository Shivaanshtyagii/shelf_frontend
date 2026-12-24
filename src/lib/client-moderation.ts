type Model = Awaited<ReturnType<typeof import("nsfwjs/core").load>>;
let model: Promise<Model> | undefined;

export type ClientModeration = { sampledPages: number[]; clientFlagHint: boolean; maxScore: number; scannerVersion: string };
export function scanResult(sampledPages: number[], maxScore: number, requireReview = false): ClientModeration {
  if (maxScore > .70) throw new Error("Upload blocked because the file may contain explicit content.");
  return { sampledPages, maxScore, clientFlagHint: requireReview || maxScore >= .40, scannerVersion: "NSFWJS-MobileNetV2" };
}

export function samplePages(count: number) {
  if (count <= 3) return Array.from({ length: count }, (_, index) => index + 1);
  return [...new Set((count <= 12 ? [0, .5, 1] : [0, .25, .5, .75, 1]).map(fraction => 1 + Math.round((count - 1) * fraction)))];
}
async function classifier() {
  model ??= import("nsfwjs/core").then(async nsfw => {
    await import("@tensorflow/tfjs");
    const cdn = process.env.NEXT_PUBLIC_NSFW_MODEL_URL;
    return cdn ? nsfw.load(cdn).catch(() => nsfw.load("/models/nsfw/model.json")) : nsfw.load("/models/nsfw/model.json");
  }).catch(error => { model = undefined; throw error; });
  return model;
}

export async function scanUpload(file: File, onSample?: (index: number, total: number) => void): Promise<ClientModeration> {
  const sampledPages: number[] = [];
  let maxScore = 0;
  try {
    const scanner = await classifier();
    const scan = async (canvas: HTMLCanvasElement, page: number) => {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data;
      sampledPages.push(page);
      if (pixels && !pixels.some((value, index) => index % 4 !== 3 && value < 245)) return;
      const scores = await scanner.classify(canvas);
      maxScore = Math.max(maxScore, ...scores.filter(score => score.className === "Porn" || score.className === "Hentai").map(score => score.probability));
    };
    const canvas = document.createElement("canvas");
    try {
      if (file.type === "application/pdf") {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
        try {
          const pdf = await task.promise;
          const pages = samplePages(pdf.numPages);
          for (const [index, number] of pages.entries()) {
            onSample?.(index + 1, pages.length);
            const page = await pdf.getPage(number);
            const viewport = page.getViewport({ scale: 1 });
            const view = page.getViewport({ scale: Math.min(1, 1024 / Math.max(viewport.width, viewport.height)) });
            canvas.width = Math.ceil(view.width); canvas.height = Math.ceil(view.height);
            await page.render({ canvasContext: canvas.getContext("2d")!, viewport: view }).promise;
            await scan(canvas, number);
            page.cleanup();
            if (maxScore > .70) break;
          }
        } finally { await task.destroy(); }
      } else {
        const bitmap = await createImageBitmap(file);
        try {
          const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          await scan(canvas, 1);
        } finally { bitmap.close(); }
      }
    } finally { canvas.width = canvas.height = 1; }
  } catch {
    // A PDF can still be checked by the server if the browser couldn't finish.
    return scanResult(sampledPages, maxScore, file.type !== "application/pdf");
  }
  return scanResult(sampledPages, maxScore);
}
