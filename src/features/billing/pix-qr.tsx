import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function PixQr({ code, downloadable = false }: { code: string; downloadable?: boolean }) {
  const [result, setResult] = useState<{ code: string; image: string | null } | null>(null)
  useEffect(() => {
    let active = true
    void QRCode.toDataURL(code, { width: 256, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => { if (active) setResult({ code, image: url }) })
      .catch(() => { if (active) setResult({ code, image: null }) })
    return () => { active = false }
  }, [code])
  if (result?.code !== code) return null
  if (!result.image) return <p className="text-sm text-destructive">Não foi possível gerar o QR Code.</p>
  return <div className="space-y-2">
    <img src={result.image} alt="QR Code Pix" width={256} height={256} className="rounded-lg bg-white p-2" />
    {downloadable && <a href={result.image} download="pix-placehub.png" className="text-sm underline">Baixar QR Code</a>}
  </div>
}
