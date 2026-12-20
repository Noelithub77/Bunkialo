export async function exportFile(content: string, fileName: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
  } finally {
    // Give the browser time to start reading the file.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
