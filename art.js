import { face } from './faces.js';

const paths={
 book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
 volume:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 silent:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 settings:'M9 4l1-2h4l1 2 2 1 2-.2 2.5 4-1.5 2v2l1.5 2-2.5 4-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2.5-4L4 13v-2L2.5 9 5 5l2 .2z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 refresh:'M3 11a9 9 0 1 1 2 7m-2-7V4m0 7h7',
 right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',arrow:'M4 12h16m-6-6 6 6-6 6',
 hand:'M4 6h4v13H2V8q0-2 2-2Zm5 0h6v13H9Zm8-2 4-1 2 13-5 1z',
 history:'M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h6m3-4v6l3 1',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4',
 bulb:'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4M10 9l2 2 2-2m-2 2v5',
 pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z',check:'M4 12l5 5L20 6',
 star:'M12 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9Z',
 undo:'M4 10h10a6 6 0 0 1 0 12h-3M4 10l6-6m-6 6 6 6',
};
export function icon(key,size=20) {
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
export function symbols(){
 return '<svg aria-hidden="true" style="position:absolute;width:0;height:0"><defs>'+Array.from({length:34},(_,i)=>'<symbol id="t'+i+'" viewBox="0 0 60 80">'+face(i)+'</symbol>').join('')+'</defs></svg>';
}
const svg=(content,box='0 0 100 100')=>'<svg viewBox="'+box+'" aria-hidden="true">'+content+'</svg>';
const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>';
const oval=(x,y,r,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" fill="'+c+'"/>';
const mirror=s=>s+'<g transform="translate(100) scale(-1 1)">'+s+'</g>';
const dark='#332624',ivory='#fff4d9',clay='#d16a31';
const cheeks=mirror(oval(23,64,7,4,'#f59679'));
const eyes=mirror(oval(33,53,4.2,5.4,dark)+oval(34,51,1.5,1.5,'white'));
const smile='<g fill="none" stroke="#392824" stroke-width="2.6" stroke-linecap="round"><path d="M50 63v4q-5 8-10 1m10-1q5 8 10 1"/></g>';
const bib=fill=>path('M14 103Q18 76 50 72Q83 76 86 103Z',fill);
const head=fill=>path('M12 47C15 6 85 6 88 47Q101 87 50 87T12 47',fill);
const cat=bib('#226e69')+mirror(path('M14 48Q5 -1 19 7Q33 11 40 24Z','#e68434')+path('M18 34Q12 5 29 23Z','#ffa48a'))+head('#f9ae50')+mirror(path('M11 57Q15 91 51 86V62Q38 49 11 57',ivory)+path('M13 44l13 5-15 1M11 52l13 3-13 3M31 20l8 13 2-16',clay))+path('M45 17l6 19 6-19',clay)+eyes+cheeks+smile+path('M44 61q6-4 12 0l-6 5Z','#943d3b')+mirror('<path d="m27 67-20-3m21 7L9 76" stroke="#634539" stroke-linecap="round" stroke-width="2.1"/>')+oval(50,93,6,6,'#f8d15c');
const dog=bib('#bf472c')+mirror(path('M14 48Q7 -4 24 9L42 30Z','#c05f2c')+path('M20 34Q16 4 32 23Z','#f6b38b'))+head('#df8438')+path('M10 56Q19 51 30 60Q49 41 70 60Q82 51 90 56Q90 87 50 87T10 56',ivory)+mirror(oval(33,40,6,3.5,ivory))+eyes+cheeks+path('M41 67Q50 70 59 67Q55 85 46 75Z',dark)+oval(50,74,5,3,'#fb8d84')+smile+path('M42 59Q41 53 50 54Q61 54 57 61Q49 71 42 59',dark);
const panda=bib('#263c3b')+mirror(oval(20,25,16,16,'#243a43')+oval(20,25,8,8,'#495453'))+head('#fff9ed')+mirror('<ellipse cx="32" cy="52" rx="11" ry="14" transform="rotate(32 32 52)" fill="#21323e"/>'+oval(35,49,3,3,'white'))+cheeks+smile+oval(50,61,6,4,dark)+path('M55 73Q70 59 88 68Q74 80 55 73','#6da545')+path('M65 72q20 0 21 12Q74 85 65 72','#366a49');
const coach=path('M13 93Q-2 72 12 50Q15 21 41 20Q30 7 48 12L55 18Q64 2 70 8Q75 14 64 20Q95 25 91 59Q101 76 84 95Z','#9a532d')+path('M19 83Q3 42 35 26Q51 16 71 27Q91 35 84 82Z','#e19044')+path('M14 65C12 35 40 27 51 51C68 26 89 43 88 64Q88 98 50 98T14 65',ivory)+cheeks+eyes+mirror('<circle cx="32" cy="53" r="14" fill="none" stroke="#40352c" stroke-width="3.4"/><path d="M18 52l-8-4M46 52h5" stroke="#40352c" stroke-width="3"/>')+path('M41 62L50 56 59 62 50 70Z','#e27420')+path('M41 62H59L50 70Z','#aa4b22')+path('M18 78L50 84 82 78V97L50 101 18 97Z','#155e53')+path('M17 76L50 82 82 76V80L50 86 17 80Z','#fff5cd')+mirror(oval(16,86,10,8,'#ae6336'))+path('M48 86h4v14h-4Z','#dea550');
export function avatar(id){
 const bgs=['#ffdda1','#f5d98c','#b2d9c7','#f5cd9d'];
 return '<span class="avatar a'+id+'" style="--bg:'+bgs[id]+'">'+svg([coach,dog,panda,cat][id])+'</span>';
}
export function scenery(){
 let building='';
 for(let i=0;i<5;i++){
  const w=[124,114,94,85,68][i];
  building+='<g transform="translate(195 '+(389-33*i)+')">'+
    '<path d="M-'+w+' 0Q-55 15 -24 -21H24Q55 15 '+w+' 0L'+(w-20)+' 12H-'+(w-20)+'Z" fill="currentColor"/>'+
    '<path d="M-'+w+' -6Q-55 8 -24 -25H24Q55 8 '+w+' -6M-'+(w-23)+' 39H'+(w-23)+'M-'+(w-20)+' 33H'+(w-20)+'"/>'+
    Array.from({length:9},(_,j)=>'<path stroke-width="4" d="M'+((j-4)*(w-29)/4)+' 12v21"/>').join('')+'</g>';
 }
 return '<svg class="scenery" viewBox="0 0 1100 660" preserveAspectRatio="none" fill="none" aria-hidden="true">'+
  '<g fill="currentColor"><path opacity=".28" d="M0 300l89 46 90-42 122 70 73 7 146 81 95-13 177-134 77 10 132-113 99 26v306H0Z"/><path opacity=".36" d="M0 352l217 69 34-18 58 24 176 39 170-35 49-36 25 12 126-77 33 23 104-77 53 29 55-42v256H0Z"/></g>'+
  '<g stroke="currentColor" stroke-width="2">'+building+'<path d="M195 234v-34m-6 24 6-12 6 12M50 431h271m-310 9h374m-320 9h336M1 460h320m-122 11h234m264-9h550m-720 6h300m-55 10h320M210 311h151m-68-12h110m381 2h319m-248-12h102M726 192q9 0 16 10 4-13 18-17m-70-20q8 0 15 6 6-10 12-12m54 51q8 0 15 6 6-10 12-12"/>'+
  '<circle cx="886" cy="222" r="58" fill="currentColor" opacity=".42"/></g></svg>';
}
export function frame(){
 return [0,1,2,3].map(i=>'<svg class="corner c'+i+'" viewBox="0 0 60 60" aria-hidden="true"><path d="M60 1H19Q18 19 1 19V60M42 6H25v9H15v10H6v17m0-30 6-6m8 14h9v9h-9Z"/></svg>').join('');
}
