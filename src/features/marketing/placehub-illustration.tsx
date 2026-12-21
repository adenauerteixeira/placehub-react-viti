import { useId } from 'react'

export type IllustrationKind = 'listings' | 'people' | 'management' | 'reports' | 'identity' | 'workspace' | 'journey' | 'register' | 'publish' | 'follow' | 'plan' | 'access'

export function PlaceHubIllustration({ kind, level = 0 }: { kind: IllustrationKind; level?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const blue = 'url(#' + id + 'blue)'
  const glass = 'url(#' + id + 'glass)'
  const green = 'url(#' + id + 'green)'
  const platform = <g strokeLinejoin="round">
    <path d="M29 108 118 80 213 107 124 138Z" fill={blue} stroke="#17447e" strokeOpacity=".55" />
    <path d="M29 108v8l95 30v-8Z" fill="#17447e" fillOpacity=".8" />
    <path d="m124 138 89-31v8l-89 31Z" fill="#00b989" fillOpacity=".62" />
    <path d="m39 108 79-24 83 23-77 26Z" fill="none" stroke="white" strokeOpacity=".65" />
  </g>
  const building = <g strokeLinejoin="round" strokeWidth="1.4">
    <path d="m78 57 40-16 39 14-39 17Z" fill={glass} stroke="#17447e" />
    <path d="M78 57v43l40 16V72Z" fill={blue} stroke="#17447e" />
    <path d="m118 72 39-17v44l-39 17Z" fill={green} stroke="#17447e" />
    {[0, 1, 2, 3].map(n => <g key={n} stroke="white" strokeOpacity=".75">
      <path d={'M84 ' + (64 + n * 9) + 'l28 11'} />
      <path d={'m124 ' + (76 + n * 9) + ' 27-12'} />
    </g>)}
    <path d="m89 52 28-10 29 10-28 12Z" fill="white" fillOpacity=".6" stroke="#00b989" />
  </g>
  const panel = <g strokeLinejoin="round">
    <path d="m64 49 80-25 28 10-79 28Z" fill={glass} stroke="#17447e" />
    <path d="M64 49v45l29 13V62Z" fill={blue} stroke="#17447e" />
    <path d="m93 62 79-28v45l-79 28Z" fill={glass} stroke="#17447e" />
    <path d="m102 70 59-21v6l-59 22Z" fill={green} />
    <path d="m102 85 41-15m-41 22 53-19" stroke="#17447e" strokeWidth="2.5" strokeLinecap="round" />
  </g>
  const people = <g>
    {[{ x: 78, y: 69 }, { x: 120, y: 51 }, { x: 153, y: 76 }].map(({ x, y }, n) => <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
      <ellipse cy="34" rx="18" ry="6" fill="#17447e" fillOpacity=".2" />
      <path d="M-15 28c0-15 6-22 15-22s15 7 15 22c-8 7-22 7-30 0Z" fill={n === 1 ? green : blue} stroke="#17447e" />
      <circle cy="-3" r="9" fill={glass} stroke="#17447e" />
    </g>)}
  </g>
  const chart = <g strokeLinejoin="round">
    <path d="m62 69 83-29 31 12-83 31Z" fill={glass} stroke="#17447e" />
    {[0, 1, 2, 3].map(n => <g key={n} transform={'translate(' + (n * 20) + ' ' + (-n * 7) + ')'}>
      <path d={'M69 87v-' + (15 + n * 8) + 'l10 4v' + (15 + n * 8) + 'Z'} fill={blue} />
      <path d={'m79 ' + (76 - n * 8) + ' 8-4v' + (15 + n * 8) + 'l-8 4Z'} fill={green} />
      <path d={'m69 ' + (72 - n * 8) + ' 8-4 10 4-8 4Z'} fill="white" stroke="#00b989" />
    </g>)}
  </g>
  const report = <g strokeLinejoin="round">
    <path d="m65 58 77-26 33 12-78 28Z" fill={glass} stroke="#17447e" />
    <path d="M65 58v37l32 13V72Z" fill={blue} stroke="#17447e" />
    <path d="m97 72 78-28v37l-78 27Z" fill={glass} stroke="#17447e" />
    <path d="m106 94 12-15 12 4 13-20 20-7" fill="none" stroke="#00b989" strokeWidth="3" strokeLinecap="round" />
    <path d="m107 100 56-20" stroke="#17447e" strokeOpacity=".5" />
  </g>
  const workspace = <g>
    <g transform="translate(-23 17) scale(.85)">{building}</g>
    <g transform="translate(55 15) scale(.72)">{building}</g>
    <path d="m97 105 27-9 24 7" fill="none" stroke="#00b989" strokeWidth="2.5" strokeDasharray="4 3" />
  </g>
  const journey = <g strokeLinejoin="round">
    <path d="m62 88 40-17 38 12 34-21" fill="none" stroke="#00b989" strokeWidth="4" strokeLinecap="round" />
    {[{ x: 65, y: 79 }, { x: 104, y: 63 }, { x: 143, y: 72 }, { x: 175, y: 51 }].map(({ x, y }, n) => <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
      <path d="m-12 8 12-5 13 5-13 5Z" fill={green} stroke="#17447e" />
      <path d="M-8 5v-17l8 3V8Z" fill={blue} />
      <path d="m0-9 9-4V4L0 8Z" fill={glass} />
      <path d="m-8-12 9-4 8 3-9 4Z" fill={n === 3 ? green : glass} stroke="#17447e" />
    </g>)}
  </g>
  const stack = <g strokeLinejoin="round">
    {Array.from({ length: 2 + Math.min(level, 3) }, (_, n) => <g key={n} transform={'translate(0 ' + (-n * 13) + ')'}>
      <path d="m65 94 55-18 57 17-56 20Z" fill={glass} stroke="#17447e" />
      <path d="M65 94v7l56 20v-8Z" fill={blue} />
      <path d="m121 113 56-20v8l-56 20Z" fill={green} />
    </g>)}
    <path d="m96 77 23-8 25 8-24 9Z" fill={green} stroke="#17447e" />
  </g>
  let subject = panel
  if (kind === 'register' || kind === 'identity' || kind === 'access') subject = building
  if (kind === 'workspace') subject = workspace
  if (kind === 'people' || kind === 'follow') subject = people
  if (kind === 'journey') subject = journey
  if (kind === 'management') subject = chart
  if (kind === 'reports') subject = report
  if (kind === 'plan') subject = stack
  return <svg className="ph-illustration" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id + 'blue'} x2="1" y2="1">
        <stop stopColor="#17447e" /><stop offset="1" stopColor="#17447e" stopOpacity=".58" />
      </linearGradient>
      <linearGradient id={id + 'glass'} x2="1" y2="1">
        <stop stopColor="white" stopOpacity=".92" /><stop offset=".5" stopColor="#17447e" stopOpacity=".28" />
        <stop offset="1" stopColor="#00b989" stopOpacity=".55" />
      </linearGradient>
      <linearGradient id={id + 'green'} x2="1" y2="1">
        <stop stopColor="#00b989" /><stop offset="1" stopColor="#00b989" stopOpacity=".48" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="#00b989" strokeOpacity=".55" strokeWidth="1">
      <path d="m35 57 13-4m-6-7v14m151 11 12-4m-6-6v13" />
      <path d="m48 91 14-5m119-33 16-6" strokeDasharray="3 4" />
    </g>
    {platform}
    <g>{subject}</g>
  </svg>
}