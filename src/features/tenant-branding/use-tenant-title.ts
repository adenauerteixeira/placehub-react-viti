import { useEffect } from 'react'

/** Aplica o título da página ou "{nome do tenant} | Place Hub" na aba —
 * mesmo padrão de restauração do useTenantFavicon (guarda o título anterior
 * e devolve no cleanup, pra não vazar o nome de um tenant pra outra rota). */
export function useTenantTitle(name: string | null, pageTitle?: string) {
  useEffect(() => {
    if (!name) return
    const previous = document.title
    document.title = pageTitle ?? `${name} | Place Hub`
    return () => {
      document.title = previous
    }
  }, [name, pageTitle])
}
