export function CategoryCount({ count }: { count: number }) {
  return (
    <p className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs leading-4 text-foreground">
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      <span className="font-semibold tabular-nums">{count.toLocaleString('pt-BR')}</span>
      <span>{count === 1 ? 'imóvel' : 'imóveis'}</span>
    </p>
  )
}
