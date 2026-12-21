import { useTheme } from '@/lib/theme-provider'
import { usePlatformLogoUrl } from './use-platform-brand-assets'
import './placehub-brand.css'

import { usesCustomPlatformBrand } from './brand-mode'

export function PlaceHubBrand({ variant = 'horizontal' }: { variant?: 'horizontal' | 'vertical' }) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const customLogo = usePlatformLogoUrl(dark)
  return <span className={`placehub-brand placehub-brand-${variant}`}>
    <img src={usesCustomPlatformBrand && customLogo ? customLogo : `/placehub-${variant}.webp`} alt="PlaceHub" />
  </span>
}
