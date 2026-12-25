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
        'flex min-h-56 flex-col sm:min-h-64 sm:flex-row sm:items-stretch',
        imageAlign === 'right' && 'sm:flex-row-reverse',
      )}>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 px-6 pt-16 pb-8 sm:gap-3 sm:px-10 sm:pt-16 sm:pb-8">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="max-w-xl text-base">{subtitle}</p>}
          {subtitle2 && <p className="max-w-xl text-sm text-muted-foreground sm:text-base">{subtitle2}</p>}
          {linkUrl && <div><Button asChild size="sm"><a href={linkUrl}>{linkLabel || 'Saiba mais'}</a></Button></div>}
        </div>
        <div className={cn(
          'flex items-center justify-center bg-white p-5 sm:w-[30%] sm:max-w-sm sm:shrink-0 sm:p-7',
          imageAlign === 'center' && 'sm:w-[36%]',
        )}>
          <img src={imageUrl} alt="" className="h-32 w-full object-contain sm:h-44" />
        </div>
      </div>
      {badge && <div className={cn('absolute', badgePosition === 'bottom' ? 'right-[53px] bottom-[5px]' : 'top-4 right-4')}>{badge}</div>}
    </section>
  )
}
