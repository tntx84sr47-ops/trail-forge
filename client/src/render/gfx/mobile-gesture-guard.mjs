// Pure input guards, integration owned by HUD Lead. Never dispatches commands.
function shouldSuppressCloseEcho(close,press){
 return !!close&&!!press&&["x","y","time"].every(k=>Number.isFinite(close[k])&&Number.isFinite(press[k]))
 &&press.time>=close.time&&press.time-close.time<400&&Math.hypot(press.x-close.x,press.y-close.y)<=24;
}
function swipeCloseDecision(input){
 if(!input||!input.allowed||!input.fromHeader||input.interactive||input.scrollable||input.cancelled||input.pointerId!==input.startId)return false;
 if(!["dx","dy"].every(k=>Number.isFinite(input[k])))return false;
 return input.dy>=90&&Math.abs(input.dx)<=input.dy*.45;
}
function shouldAcceptOrbPress(p){
 return !!p&&!p.layoutEdit&&!p.modal&&!p.portrait&&!p.hidden&&!p.disabled
 &&(p.pointerType!=="mouse"||p.button===0)&&p.activePointer===null&&Number.isSafeInteger(p.pointerId)&&p.pointerId>=0;
}
function testGestures(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 for(const dt of [-1,0,100,399,400,800])for(const d of [0,10,24,25,100]){
  const c={x:100,y:100,time:1000},p={x:100+d,y:100,time:1000+dt};
  ok(shouldSuppressCloseEcho(c,p)===(dt>=0&&dt<400&&d<=24),"close echo");
 }
 const swipe={allowed:true,fromHeader:true,interactive:false,scrollable:false,cancelled:false,pointerId:2,startId:2,dx:0,dy:100};
 ok(swipeCloseDecision(swipe),"header downward");
 for(const [k,v] of Object.entries({allowed:false,fromHeader:false,interactive:true,scrollable:true,cancelled:true,pointerId:3,dx:100,dy:89}))ok(!swipeCloseDecision({...swipe,[k]:v}),"guard "+k);
 const press={layoutEdit:false,modal:false,portrait:false,hidden:false,disabled:false,pointerType:"touch",button:0,activePointer:null,pointerId:2};
 ok(shouldAcceptOrbPress(press),"first touch");
 for(const k of ["layoutEdit","modal","portrait","hidden","disabled"])ok(!shouldAcceptOrbPress({...press,[k]:true}),k);
 ok(!shouldAcceptOrbPress({...press,pointerType:"mouse",button:2}),"right mouse");
 ok(!shouldAcceptOrbPress({...press,activePointer:1}),"duplicate same orb");
 ok(shouldAcceptOrbPress({...press,pointerId:3}),"independent second finger on other orb");
 ok(!shouldAcceptOrbPress({...press,pointerId:NaN}),"invalid id");
 return{checks}
}
export {shouldSuppressCloseEcho,swipeCloseDecision,shouldAcceptOrbPress,testGestures};
