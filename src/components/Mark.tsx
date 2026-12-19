const paths = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  messages: 'M21 11.5a9 9 0 0 1-13 8L3 21l1.5-5A9 9 0 1 1 21 11.5ZM8 10h8m-8 4h5',
  mine: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  publish: 'M5 12h14M12 5v14',
  search: 'M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0Zm-2 5 6 6',
  life: 'M6 14 9 4h6l3 10ZM12 14v6m-4 0h8m0-6v3',
  digital: 'M2 4h20v13H2ZM12 17v4m-5 0h10',
  study: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15',
  other: 'm12 2 10 5-10 5L2 7Zm10 5v10l-10 5-10-5V7m10 5v10M7 5l10 5',
  exchange: 'M2 10h13L9 4m13 10H9l6 6',
}
export function Mark({ name }: { name: keyof typeof paths }) {
  return <svg className="market-mark" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
