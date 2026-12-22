import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { Button } from '@/components/ui/button'

GlobalWorkerOptions.workerSrc = workerUrl

export default function ReceiptPdfViewer({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [width, setWidth] = useState(600)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    let loading: ReturnType<typeof getDocument> | undefined
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error('PDF indisponível')
        const data = new Uint8Array(await response.arrayBuffer())
        if (!active) return
        loading = getDocument({ data, useWasm: false, enableXfa: false })
        const pdf = await loading.promise
        if (active) { setDocument(pdf); setPage(1); setError(false) }
      } catch { if (active) setError(true) }
    })()
    return () => { active = false; controller.abort(); if (loading) void loading.destroy() }
  }, [url])

  useEffect(() => {
    const element = container.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(1, entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!document || !canvas.current) return
    const target = canvas.current
    let active = true
    let render: RenderTask | undefined
    void (async () => {
      try {
        const pdfPage = await document.getPage(page)
        if (!active) return
        const original = pdfPage.getViewport({ scale: 1 })
        const scale = Math.min(width / original.width, 2)
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const viewport = pdfPage.getViewport({ scale: scale * ratio })
        target.width = Math.ceil(viewport.width)
        target.height = Math.ceil(viewport.height)
        target.style.width = Math.ceil(viewport.width / ratio) + 'px'
        render = pdfPage.render({ canvas: target, viewport })
        await render.promise
      } catch { if (active) setError(true) }
    })()
    return () => { active = false; render?.cancel() }
  }, [document, page, width])

  return <div className="space-y-3">
    {error && <p className="text-sm text-destructive">Não foi possível exibir este PDF.</p>}
    {!document && !error && <p className="text-sm text-muted-foreground">Carregando PDF…</p>}
    <div ref={container} className="max-h-[60vh] overflow-auto rounded-lg bg-muted">
      <canvas ref={canvas} aria-label={'Página ' + page + ' do comprovante'} role="img" className="mx-auto bg-white" />
    </div>
    {document && document.numPages > 1 && <div className="flex items-center justify-center gap-3 text-sm">
      <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
      <span>{page} / {document.numPages}</span>
      <Button type="button" size="sm" variant="outline" disabled={page >= document.numPages} onClick={() => setPage(page + 1)}>Próxima</Button>
    </div>}
  </div>
}
