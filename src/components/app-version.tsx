import versionFile from '../../VERSION.md?raw'

const version = /^version=(.+)$/m.exec(versionFile)?.[1]?.trim() ?? '—'

export function AppVersion() {
  return <span className="app-version ml-auto whitespace-nowrap text-[10px] font-medium text-muted-foreground" title={'Versão ' + version}>v{version}</span>
}
