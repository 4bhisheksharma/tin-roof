const paths = {
  soundOn: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  soundOff: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5',
  help: 'M12 21.500a9.500 9.500 0 1 0 0-19 9.500 9.500 0 0 0 0 19ZM9.500 9.700a2.500 2.500 0 1 1 3.900 2c-.9.6-1.400 1.100-1.400 2M12 16.800v.1',
  close: 'M6 6l12 12M18 6 6 18',
  restart: 'M5 12a7 7 0 1 0 2.200-5.100L5 9M5 4.500V9h4.500',
  play: 'M8 5.500v13l10.500-6.500Z',
  pause: 'M8.500 6v12M15.500 6v12',
  share: 'M12 15V4M8 7.500 12 3.500l4 4M6 11.500v8h12v-8',
  copy: 'M9 9h10v11H9ZM15 9V4H5v11h4',
  undo: 'M5 10h9a5 5 0 0 1 0 10h-3M5 10l4-4M5 10l4 4',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  more: 'M6 9.500l6 6 6-6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12.500 10 17.500 19.500 7',
  pin: 'M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11ZM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z',
  timer: 'M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM12 9.500v4l2.500 1.500M9.500 3h5',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 20.500 20.500',
  dice: 'M5 5h14v14H5ZM9 9v.1M15 9v.1M9 15v.1M15 15v.1M12 12v.1',
  momo: 'M4 15.500c0 3.300 3.600 5.500 8 5.500s8-2.200 8-5.500ZM4.500 15.500C4.900 10.300 8.300 6.700 12 6.700s7.100 3.600 7.500 8.800M9 10.200c1.200 1 2 2.200 3 3.200 1-1 1.800-2.200 3-3.200M12 6.700V5',
} as const

export type IconName = keyof typeof paths

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
