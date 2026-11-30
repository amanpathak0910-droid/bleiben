/** Saves text or bytes as a file download (port of download_web.dart). */
export function downloadText(filename: string, content: string, mime = "text/csv"): boolean {
  return save(filename, new Blob([content], { type: mime }));
}

export function downloadBlob(filename: string, blob: Blob): boolean {
  return save(filename, blob);
}

function save(filename: string, blob: Blob): boolean {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
