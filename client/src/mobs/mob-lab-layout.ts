/** Screen-space cells, independent of camera tilt. All labels occupy a reserved band. */
export interface LabCell {x:number;y:number;width:number;height:number;labelY:number;modelWidth:number;modelHeight:number;}
export function labCells(count:number,width:number,height:number):LabCell[]{
 if(count<=0||width<=0||height<=0)return [];
 // Use at most 8 columns; balance the rows to favour generous vertical room in landscape.
 const maxCols=Math.min(count,Math.max(1,Math.floor(width/106)));
 let cols=1,best=-Infinity;
 for(let c=1;c<=maxCols;c++){const rows=Math.ceil(count/c),w=width/c,h=height/rows;const score=Math.min(w-14,h-27);if(score>best){best=score;cols=c;}}
 const rows=Math.ceil(count/cols),w=width/cols,h=height/rows;
 return Array.from({length:count},(_,i)=>{const row=Math.floor(i/cols),inRow=Math.min(cols,count-row*cols),col=i%cols;const x=width/2+(col-(inRow-1)/2)*w,y=row*h;
  return {x,y,width:w,height:h,labelY:y+h-17,modelWidth:Math.max(1,w-14),modelHeight:Math.max(1,h-28)};
 });
}
