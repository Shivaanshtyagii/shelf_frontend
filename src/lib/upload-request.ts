export type TransferProgress = (loaded: number, total: number) => void;

export function uploadRequest(url: string, options: {
  method: string;
  body: FormData | Blob;
  headers?: Headers;
  onProgress: TransferProgress;
}): Promise<XMLHttpRequest> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(options.method, url);
    options.headers?.forEach((value, name) => xhr.setRequestHeader(name, value));
    xhr.upload.addEventListener("progress", event => {
      if (event.lengthComputable && event.total > 0) options.onProgress(event.loaded, event.total);
    });
    xhr.addEventListener("load", () => resolve(xhr));
    xhr.addEventListener("error", () => reject(new Error("The upload connection failed. Try again.")));
    xhr.addEventListener("abort", () => reject(new Error("The upload was interrupted.")));
    xhr.send(options.body);
  });
}
