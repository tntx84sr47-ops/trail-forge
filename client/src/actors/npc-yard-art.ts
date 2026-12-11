/** NPC-local worksite details, not village buildings or simulation stock.
 * All dimensions in metres, around the existing work target at z=.82.
 * Keep the center clear for the existing strike animation; secondary materials
 * sit beside it. All components are merged into the existing yard prop. */
export type YardKind = 'tree' | 'stone' | 'fiber';
type V3 = readonly [number, number, number];
export type YardPart =
  | { shape: 'box'; size: V3; at: V3; rotation?: V3; color: string }
  | { shape: 'cylinder'; top: number; bottom: number; height: number; segments: number; at: V3; rotation?: V3; color: string }
  | { shape: 'ring'; radius: number; tube: number; at: V3; rotation: V3; color: string }
  | { shape: 'stone'; radius: number; scale: V3; at: V3; rotation?: V3; color: string };
const box = (size: V3, at: V3, color: string, rotation?: V3): YardPart => ({shape:'box',size,at,color,...(rotation?{rotation}:{})});
const cyl = (top:number,bottom:number,height:number,segments:number,at:V3,color:string,rotation?:V3):YardPart => ({shape:'cylinder',top,bottom,height,segments,at,color,...(rotation?{rotation}:{})});
const ring = (radius:number,tube:number,at:V3,color:string):YardPart => ({shape:'ring',radius,tube,at,color,rotation:[Math.PI/2,0,0]});
const stone = (radius:number,scale:V3,at:V3,color:string,rotation?:V3):YardPart => ({shape:'stone',radius,scale,at,color,...(rotation?{rotation}:{})});

export function yardArt(kind: YardKind): YardPart[] {
  if (kind === 'tree') {
    const parts:YardPart[] = [
      cyl(.22,.25,.42,12,[0,.21,0],'#68482e'),
      cyl(.219,.219,.015,12,[0,.425,0],'#c3a071'),
      ring(.08,.003,[0,.434,0],'#9b784e'),
      ring(.15,.003,[0,.434,0],'#9c794e'),
      cyl(.09,.09,.34,9,[0,.60,0],'#865e3e'),
      cyl(.088,.088,.009,9,[0,.775,0],'#d0ac78'),
      ring(.044,.0025,[0,.781,0],'#a48458'),
      cyl(.075,.082,.48,9,[.36,.085,.10],'#6f4a2d',[0,.08,Math.PI/2]),
      cyl(.065,.071,.40,9,[.34,.076,-.09],'#836047',[0,-.12,Math.PI/2]),
    ];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      parts.push(box([.019,.26,.014],[Math.sin(a)*.227,.17,Math.cos(a)*.227],i%2?'#503923':'#987047',[0,a,0]));
    }
    for(let i=0;i<5;i++)parts.push(box([.07,.012,.024],[.22+i*.053,.014,-.18+(i%2)*.06],i%2?'#bc9766':'#d2b283',[0,i*.71,0]));
    return parts;
  }
  if (kind === 'stone') {
    const parts:YardPart[]=[
      stone(.32,[1.2,.8,1],[0,.26,0],'#858781',[.05,.2,-.04]),
      stone(.15,[1.35,.48,1],[.35,.075,.12],'#a3a399',[.12,-.4,0]),
      stone(.12,[1,.56,.88],[-.33,.07,.11],'#6c716c',[0,.5,0]),
      box([.16,.016,.035],[.03,.512,-.02],'#c4c1ad',[.12,.35,.1]),
      box([.085,.013,.026],[-.12,.487,.13],'#515751',[.1,-.4,-.05]),
    ];
    for(let i=0;i<7;i++){
      const a=i*2.399963, r=.29+(i%3)*.045;
      parts.push(stone(.035+(i%3)*.008,[1.2,.52,.8],[Math.cos(a)*r,.023+(i%3)*.005,Math.sin(a)*r],i%2?'#a5a79d':'#727971',[.12,a,.2]));
    }
    return parts;
  }
  const parts:YardPart[]=[
    cyl(.135,.19,.39,10,[0,.195,0],'#ad925b'),
    ring(.155,.012,[0,.24,0],'#76603c'),
    ring(.14,.010,[0,.30,0],'#8a6c40'),
    cyl(.09,.12,.26,8,[.34,.13,.03],'#b3a06d',[0,0,-.19]),
    ring(.10,.009,[.36,.16,.03],'#776142'),
  ];
  for(let i=0;i<12;i++){
    const a=i*2.399963,r=.07+(i%4)*.022,h=.39+(i%4)*.025;
    parts.push(cyl(.006,.009,h,5,[Math.sin(a)*r,h/2,Math.cos(a)*r],i%3===0?'#d1b97d':i%3===1?'#a88b51':'#c2a768',[Math.cos(a)*.10,0,Math.sin(a)*.10]));
  }
  for(let i=0;i<4;i++)parts.push(box([.14,.013,.014],[-.31-i*.035,.013,.02+i*.045],'#b29a63',[0,i*.42,0]));
  return parts;
}
/** Conservative nonindexed triangle bound matching the renderer primitive arguments. */
export function yardTriangleBound(p: YardPart): number {
  switch(p.shape){
    case 'box': return 12;
    case 'cylinder': return p.segments*4;
    case 'ring': return 2*5*16;
    case 'stone': return 36; // detail-zero dodecahedron
  }
}
