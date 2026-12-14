/** Text extraction from uploaded study material, entirely in the browser. */

export async function extractPdfText(file: File, onProgress?: (p: number) => void): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    let line = ''
    const lines: string[] = []
    for (const item of content.items as Array<{ str?: string; hasEOL?: boolean }>) {
      if (typeof item.str !== 'string') continue
      line += item.str
      if (item.hasEOL) { lines.push(line); line = '' } else line += ' '
    }
    if (line.trim()) lines.push(line)
    pages.push(lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'))
    onProgress?.(i / doc.numPages)
  }
  return pages.join('\n\n')
}

export async function extractPptxText(file: File): Promise<string> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/g)!.pop()) - Number(b.match(/\d+/g)!.pop()))
  const out: string[] = []
  for (const name of slides) {
    const xml = await zip.file(name)!.async('string')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    const paras = [...doc.getElementsByTagName('a:p')]
      .map((p) => [...p.getElementsByTagName('a:t')].map((t) => t.textContent ?? '').join(''))
      .map((t) => t.trim())
      .filter(Boolean)
    if (paras.length) out.push(paras.join('\n'))
  }
  return out.join('\n\n')
}

export async function extractAnyText(file: File, onProgress?: (p: number) => void): Promise<string> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf')) return extractPdfText(file, onProgress)
  if (name.endsWith('.pptx')) return extractPptxText(file)
  return file.text()
}

/** WebVTT / SRT captions (e.g. downloaded from YouTube) to plain text. */
export function captionsToText(raw: string): string {
  return raw
    .split(/\r?\n/)
    .filter((l) => l.trim() && !/^WEBVTT|^\d+$|-->|^NOTE\b|^Kind:|^Language:/.test(l.trim()))
    .map((l) => l.replace(/<[^>]+>/g, '').trim())
    .filter((l, i, arr) => l !== arr[i - 1])
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/([.!?])\s/g, '$1\n')
}

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)
  return m ? m[1] : null
}
