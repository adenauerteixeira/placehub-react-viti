import { lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSearch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { createPaymentReceiptUrl } from './payment-api'

const PdfViewer = lazy(() => import('./receipt-pdf-viewer'))

function ReceiptPreviewContent({ path }: { path: string }) {
  const url = useQuery({
    queryKey: ['billing', 'receipt-preview', path],
    queryFn: () => createPaymentReceiptUrl(path),
    gcTime: 0,
  })
  if (url.isLoading) return <p className="p-6 text-sm text-muted-foreground">Carregando comprovante…</p>
  if (url.isError || !url.data) return <div className="space-y-3 p-4">
    <p className="text-sm text-destructive">Não foi possível carregar o comprovante.</p>
    <Button type="button" variant="outline" onClick={() => void url.refetch()}>Tentar novamente</Button>
  </div>
  if (path.toLowerCase().endsWith('.pdf')) return <Suspense fallback={<p className="p-4 text-sm">Abrindo PDF…</p>}>
    <PdfViewer url={url.data} />
  </Suspense>
  return <img src={url.data} alt="Comprovante de pagamento" className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain" />
}

export function ReceiptPreview({ path }: { path: string }) {
  return <Dialog>
    <DialogTrigger asChild><Button type="button" variant="outline" size="sm">
      <FileSearch size={15} aria-hidden="true" /> Ver comprovante
    </Button></DialogTrigger>
    <DialogContent className="sm:max-w-3xl">
      <DialogHeader><DialogTitle>Comprovante de pagamento</DialogTitle>
        <DialogDescription>Confira o documento e feche a prévia para continuar a análise.</DialogDescription>
      </DialogHeader>
      <ReceiptPreviewContent path={path} />
    </DialogContent>
  </Dialog>
}
