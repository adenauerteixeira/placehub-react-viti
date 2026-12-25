import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PromoSlide } from './promo-slide'

type Props = ComponentProps<typeof PromoSlide>

/** Em Ajustar, a imagem inteira ganha uma área própria para preservar logos. */
export function BannerAdSlide(props: Props) {
  const { imageUrl, imageFit, imageAlign, title, subtitle, subtitle2, linkUrl, linkLabel,
    showBorder = true, borderColor = '#e5e7eb', borderWidth = 1, badge, badgePosition = 'top' } = props

  if (!imageUrl || imageFit !== 'contain') return <PromoSlide {...props} />

  return (
    <section
      className="relative isolate overflow-hidden rounded-2xl bg-card text-card-foreground"
      style={showBorder ? { borderStyle: 'solid', borderWidth, borderColor } : undefined}
    >
      <div className={cn(
        'flex h-56 flex-row items-stretch sm:h-auto sm:min-h-64',
        imageAlign === 'left' && 'flex-row-reverse',
      )}>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 pt-12 pb-10 sm:gap-3 sm:px-10 sm:pt-16 sm:pb-14">
          <h2 className="line-clamp-2 text-lg font-semibold tracking-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="line-clamp-2 max-w-xl text-sm sm:text-base">{subtitle}</p>}
          {subtitle2 && <p className="line-clamp-2 max-w-xl text-xs text-muted-foreground sm:text-base">{subtitle2}</p>}
          {linkUrl && <div><Button asChild size="sm"><a href={linkUrl}>{linkLabel || 'Saiba mais'}</a></Button></div>}
        </div>
        <div className={cn(
          'flex w-[36%] shrink-0 items-center justify-center bg-[radial-gradient(ellipse_at_center,#f8faed,#dce6c5)] px-2 pt-12 pb-8 sm:w-[34%] sm:max-w-lg sm:px-6 sm:pt-14 sm:pb-10',
          imageAlign === 'center' && 'sm:w-[38%]',
        )}>
          <img src={imageUrl} alt="" className="h-full max-h-40 w-full object-contain sm:max-h-52" />
        </div>
      </div>
      {badge && <div className={cn('absolute', badgePosition === 'bottom' ? 'right-[53px] bottom-[5px]' : 'top-4 right-4')}>{badge}</div>}
    </section>
  )
}
