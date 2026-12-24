const line={
 dice:'M12 1.5 22 7v10l-10 5.5L2 17V7zM2 7l10 5.4L22 7M12 12.4v10M11.9 6.9h.2M5.2 11.6h.1M8.6 16.8h.1M15.5 17.1h.1M17.3 14.3h.1M19 11.5h.1',
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15M15 6v15',
 time:'M5 3h14M5 21h14M7 3v3c0 3 2 4 5 6-3 2-5 3-5 6v3m10-18v3c0 3-2 4-5 6 3 2 5 3 5 6v3M9 18h6l-3-2z',
 cube:'M12 2 2.8 7v10L12 22l9.2-5V7L12 2zM3 7l9 5 9-5M12 12v10M7 4.7l9.4 5',
 route:'M7 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zm15 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zM7 6h9.5a3 3 0 0 1 0 6h-9a3 3 0 0 0 0 6H17',
 bookmark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0M16 16l5 5',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 shrink:'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
 layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 center:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4m-5 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v.1M11 12h1v4h1',
 close:'M6 6l12 12M6 18 18 6',
 back:'M15 6l-6 6 6 6', next:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
 play:'M7 4l13 8-13 8z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',
 check:'M4 12l5 5L20 6',
 pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 0 1 14 0m-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 battle:'M3 3l4 1 12 13-2 2L4 7zM14 20l6-6m-2 4 3 3M3 21l3-3m-2-4 6 6M8 16l2-2m4-6 3-4 4-1-1 4-4 4',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 link:'M8 15l7-7M14 15l-4 4a4 4 0 0 1-6-6l4-4m2 0 4-4a4 4 0 0 1 6 6l-4 4',
 list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 mountain:'M2 19 10 5l4 7 3-5 6 12zM7 11l2 1 2-2 2 2M14 12l2 4',
 forest:'M12 2l-5 7h3l-5 5h3l-5 5h18l-5-5h3l-5-5h3zM12 19v3',
 water:'M2 8q2 2 5 0t5 0 5 0 5 0M2 13q2 2 5 0t5 0 5 0 5 0M2 18q2 2 5 0t5 0 5 0 5 0',
 town:'M3 11l9-8 9 8M6 10v10h12V10m-8 10v-6h4v6',
 tower:'M5 3v5l2 3-1 10h12l-1-10 2-3V3h-3v3h-3V3h-2v3H8V3zM7 11h10M11 21v-4h2v4'
};
const emblem={
 cave:'M1 18l3-9 5-5 6-1 6 6 2 9h-5l-1-6-4-4-4 2-2 5v3zM4 20h16v1H4z',
 castle:'M1 22v-13h2v2h2V9h2v5h2V7H8l4-7 4 7h-1v7h2V9h2v2h2V9h2v13h-9v-4q-2-4-4 0v4zM11 9v3h2V9z',
 house:'M1 12L12 3l5 4V4h3v6l3 2v2L12 6 1 14zM4 13l8-6 8 6v8h-5v-5a3 3 0 0 0-6 0v5H4z',
 shire:'M0 16Q2 8 9 7l5 1V3h3v6q5 2 7 7h-5a7 7 0 0 0-14 0zM6 16a6 6 0 1 1 12 0 6 6 0 1 1-12 0m2 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0m3 0a1 1 0 1 1 2 0 1 1 0 1 1-2 0',
 tower:'M6 1l4 6h4l4-6-1 8-1 1 2 10 3 2H3l3-2 2-10-1-1zM11 5l1-5 1 5zm0 6v6h2v-6z',
 gate:'M1 22V10h2V7h2v3h2V6l5-4 5 4v4h2V7h2v3h2v12h-4v-8a7 7 0 0 0-14 0v8zm6-1v-7a5 5 0 0 1 10 0v7h-2v-7a3 3 0 0 0-6 0v7z',
 elven:'M1 22l1-8H0l4-7 4 7H6v3h3V9H7l5-9 5 9h-2v8h3v-3h-2l4-7 4 7h-2l1 8h-9v-3l-2-2-2 2v3zM11 10v4h2v-4z',
 pine:'M12 0l6 9h-3l6 6h-4l6 5h-9v3h-4v-3H1l6-5H3l6-6H6z',
 mountain:'M0 21l6-12 2 4L13 2l5 12 2-4 4 11zM9 15l3-3 2 2 1-1-2-7z',
 ship:'M0 16q10 3 24 0l-5 5H5zM11 1h2v15h-2zM9 4v11H1Q8 10 9 4m6-1q6 5 7 11h-7z',
 swords:'M2 1l4 2 14 15-2 2L3 6zM3 18 18 3l4-2-1 5L6 20zM1 14l9 9 1-2-8-8zm12 7 8-8 2 1-9 9z',
 star:'M12 0l2 8 6-4-4 6 8 2-8 2 4 6-6-4-2 8-2-8-6 4 4-6-8-2 8-2-4-6 6 4z'
};
export const icon=(name,solid=false)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+(line[name]||line.pin)+'"/></svg>';
export const badge=name=>'<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="'+emblem[name]+'"/></svg>';
export function compass(){
 const rose=Array.from({length:8},(_,n)=>{
  let len=n%2?34:n===0?47:41,w=n%2?4:6;
  return '<g transform="rotate('+n*45+')"><path fill="#f3d9a1" d="M0 0L-'+w+' -'+w+' 0 -'+len+'z"/><path fill="#283a3d" d="M0 0L'+w+' -'+w+' 0 -'+len+'z"/></g>';
 }).join('');
 const ticks=Array.from({length:72},(_,n)=>'<path d="M0 30v'+(n%3===0?4:2)+'" transform="rotate('+n*5+')"/>').join('');
 return '<svg viewBox="-57 -59 114 116" fill="none" stroke="#efd6a3" stroke-width=".8"><circle r="35"/><circle r="29"/><circle r="26" stroke-width=".45"/>'+ticks+rose+'<circle fill="#243435" r="5"/><circle fill="#ffdfa1" r="2"/><g stroke="none" fill="#ffe5b6" font-family="Cinzel,serif" font-size="12" text-anchor="middle"><text y="-49">N</text><text x="49" y="4">E</text><text x="-49" y="4">W</text><text y="54">S</text></g></svg>';
}
