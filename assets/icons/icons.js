const paths = {
  start: 'M5 3 21 12 5 21Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  book: 'M12 6C8 3 5 4 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  info: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v6M12 7v.5',
  settings:
    'M10 2h4l.6 2.7 2.2.9 2.4-1.3 2.3 3.6-2 2v4.2l2 2-2.3 3.6-2.4-1.3-2.2.9L14 22h-4l-.6-2.7-2.2-.9-2.4 1.3-2.3-3.6 2-2V9.9l-2-2 2.3-3.6 2.4 1.3 2.2-.9ZM15.7 12a3.7 3.7 0 1 0-7.4 0 3.7 3.7 0 0 0 7.4 0',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  exit: 'M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6 3V5',
  home: 'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',
  core: 'M12 1 23 9 12 23 1 9zM1 9h22M12 1 7 9l5 14 5-14z',
  bag: 'M3 8l9-5 9 5v10l-9 5-9-5ZM3 8l9 5 9-5m-9 5v10M8 5l9 5',
  stats: 'M3 21V11h4v10zm7 0V3h4v18zm7 0V7h4v14z',
  image: 'M2 3h20v18H2zM2 18l6-6 4 4 5-5 5 5M10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  wave: 'M2 10v4m4-8v12m4-16v20m4-15v10m4-13v16m4-11v6',
  film: 'M2 3h20v18H2zM6 3v18m12 0V3M2 9h4m0 6H2m16-6h4m0 6h-4M10 9l4 3-4 3z',
  news: 'M5 3h16v16q0 2-2 2H4q-2 0-2-2V8h3zM9 7h8m0 4H9m0 4h4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  check: 'M3 12l6 6L21 5',
  close: 'M5 5l14 14M19 5 5 19',
  lens: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 7 7',
  time: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v5l4 2M9 1h6',
  replay: 'M4 9a9 9 0 1 1 0 7M4 3v6h6',
  hint: 'M9 18h6m-6 3h6M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7z',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  badge: 'M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0M7 14 5 22l7-3 7 3-2-8',
  key: 'M12 8a5 5 0 1 1 4 5L7 22H2v-5l10-9zM17 7v1',
  token: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7l4 5-4 5-4-5z',
  crystal: 'M12 1l7 8-3 10-4 4-5-5-2-9zM12 1v22M5 9l7 3 7-3',
  fragment: 'M4 21 10 3l9 5zM10 3l2 9-8 9m8-9 7-4',
  pin: 'M9 3h9l-1 6 4 5H5l4-5zM13 14l-2 8',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
};
function icon(k) {
  return (
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="' +
    (['pause', 'start'].includes(k) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
