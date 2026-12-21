import { useTheme } from '@/lib/theme-provider'
import { usePlatformLogoUrl } from './use-platform-brand-assets'
import './placehub-brand.css'

import { usesCustomPlatformBrand } from './brand-mode'

export function PlaceHubBrand() {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const customLogo = usePlatformLogoUrl(dark)
  return <span className="placehub-brand">
    <img src={usesCustomPlatformBrand && customLogo ? customLogo : dark ? '/placehub-mark-dark.svg' : '/placehub-mark-light.svg'} alt="" />
    <strong><span className="placehub-place">Place</span>{' '}<span className="placehub-hub">Hub</span></strong>
  </span>
}
