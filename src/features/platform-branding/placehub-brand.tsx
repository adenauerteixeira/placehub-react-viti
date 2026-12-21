import { useTheme } from '@/lib/theme-provider'
import { usePlatformLogoUrl } from './use-platform-brand-assets'
import './placehub-brand.css'

import { usesCustomPlatformBrand } from './brand-mode'

export function PlaceHubBrand() {
  const { resolvedTheme } = useTheme()
  const customLogo = usePlatformLogoUrl(resolvedTheme === 'dark')
  const useCustomLogo = usesCustomPlatformBrand && !!customLogo
  return <span className={'placehub-brand ' + (useCustomLogo ? 'placehub-brand-custom' : 'placehub-brand-default')}>
    <img src={useCustomLogo ? customLogo : '/placehub-header-logo.png'} alt="PlaceHub" />
  </span>
}
