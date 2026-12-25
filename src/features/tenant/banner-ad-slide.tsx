import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PromoSlide } from './promo-slide'

type Props = ComponentProps<typeof PromoSlide>

/** Em Ajustar, a imagem inteira ganha uma área própria para preservar logos. */
export function BannerAdSlide(props: Props) {
  const { imageUrl, imageFit, imageAlign, title, subtitle, subtitle2, linkUrl, linkLabel, extraButton,
    showBorder = true, borderColor = '#e5e7eb', borderWidth = 1, badge, badgePosition = 'top' } = props

  if (!imageUrl || imageFit !== 'contain') return <PromoSlide {...props} />

  return (
    <section
      className="relative isolate overflow-hidden rounded-2xl bg-card text-card-foreground"
      style={showBorder ? { borderStyle: 'solid', borderWidth, borderColor } : undefined}
    >
      <div className={cn(
        'flex min-h-56 flex-row items-stretch sm:min-h-64',
        imageAlign === 'left' && 'flex-row-reverse',
      )}>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 pt-12 pb-10 sm:gap-3 sm:px-10 sm:pt-16 sm:pb-14">
          <h2 className="text-lg font-semibold tracking-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="max-w-xl text-sm sm:text-base">{subtitle}</p>}
          {subtitle2 && <p className="max-w-xl text-xs text-muted-foreground sm:text-base">{subtitle2}</p>}
          {(extraButton || linkUrl) && <div className="flex flex-wrap gap-2">
            {extraButton}
            {linkUrl && <Button asChild size="sm"><a href={linkUrl}>{linkLabel || 'Saiba mais'}</a></Button>}
          </div>}
        </div>
        <div className={cn(
          'flex w-[40%] shrink-0 items-center justify-center px-1 pt-8 pb-6 sm:w-[38%] sm:max-w-xl sm:px-3 sm:pt-10 sm:pb-3',
          imageAlign === 'center' && 'sm:w-[40%]',
        )}>
          <img src={imageUrl} alt="" className="h-40 w-full object-contain sm:h-48 lg:h-52" />
        </div>
      </div>
      {badge && <div className={cn('absolute', badgePosition === 'bottom' ? 'right-[53px] bottom-[31px] sm:bottom-[39px]' : 'top-4 right-4')}>{badge}</div>}
    </section>
  )
}
