// HIST-MARKET: review only, normalized source-body copy with mocked pay/boxAdd.
// b138a2c98e92843b44c204a3ea1627e14a136618, orderbook blob b6ae9c64f0533c33886a0be43defb74255a14185. Valid matching inputs only. No actual order placement,
// authorization, persistence, market/price-time matching or live game test.
const FEE_BP=100,FILL_KEEP=300;
const feeOn=(gross)=>Math.ceil((gross * FEE_BP) / 10_000);
const buyReserve=(qty,price)=>qty * price + feeOn(qty * price);
function settle(state,b,buy,sell,qty,price,maker) {
  const gross = qty * price;
  buy.gross += gross;
  const feeB = feeOn(buy.gross) - buy.fee;
  buy.fee += feeB;
  buy.esc -= gross + feeB;
  sell.gross += gross;
  const feeS = feeOn(sell.gross) - sell.fee;
  sell.fee += feeS;
  buy.qty -= qty;
  sell.qty -= qty;
  pay(state, sell.pid, gross - feeS);
  // Price improvement and unused fee reserve go back now: keep only what the unfilled rest can still cost.
  const need = buy.qty * buy.price + feeOn(buy.gross + buy.qty * buy.price) - buy.fee;
  if (buy.esc > need) {
    pay(state, buy.pid, buy.esc - need);
    buy.esc = need;
  }
  boxAdd(state, b, buy.pid, buy.v, buy.item, qty);
  b.sunk += feeB + feeS;
  b.seq += 1;
  const f = { id: `F${b.seq}`, v: buy.v, item: buy.item, price, qty, buyer: buy.pid, seller: sell.pid, maker, gross, feeB, feeS, t: state.simTime };
  b.fills.push(f);
  if (b.fills.length > FILL_KEEP) b.fills.splice(0, b.fills.length - FILL_KEEP);
  return f;
}

function pay(s,pid,n){s.wallet[pid]=(s.wallet[pid]??0)+n;}

function boxAdd(s,b,pid,v,item,n){s.box[pid]=(s.box[pid]??0)+n;}

function run(){
 let count=0,pass=0,firstFail=null;
 // Each scenario is valid matching preconditions: same item and hub, price <= limit, quantities within bounds.
 for(const n of [1,2,3,7,10,99,100,101,333,999])for(const lim of [1,2,3,9,10,99,100,101,999,9999])for(const discount of [0,1,Math.floor(lim/2),lim-1])for(const chunk of [1,3,17,n]){
  const px=Math.max(1,lim-discount),initial=buyReserve(n,lim),s={wallet:{buyer:0,seller:0},box:{},simTime:1},b={sunk:0,seq:0,fills:[]};
  const buy={pid:"buyer",v:"v",item:"wood",qty:n,price:lim,gross:0,fee:0,esc:initial};
  const sell={pid:"seller",qty:n,price:px,gross:0,fee:0};
  let valid=true;
  while(buy.qty>0){const k=Math.min(chunk,buy.qty);settle(s,b,buy,sell,k,px,"sell");const expected=buy.qty*lim+feeOn(buy.gross+buy.qty*lim)-buy.fee;
   if(buy.esc!==expected||buy.esc<0||s.wallet.buyer<0||s.wallet.seller<0||s.wallet.buyer+s.wallet.seller+buy.esc+b.sunk!==initial||(s.box.buyer??0)+sell.qty!==n)valid=false;}
  valid&&=buy.esc===0&&b.sunk===2*feeOn(n*px)&&s.wallet.seller===n*px-feeOn(n*px)&&s.wallet.buyer===initial-n*px-feeOn(n*px)&&s.box.buyer===n&&b.fills.length<=300;
  count++;if(valid)pass++;else if(!firstFail)firstFail={n,lim,discount,chunk};
 }
 const s={wallet:{buyer:0,seller:0},box:{},simTime:1},b={sunk:0,seq:0,fills:[]},buy={pid:"buyer",v:"v",item:"wood",qty:10,price:10,gross:0,fee:0,esc:101},sell={pid:"seller",qty:10,price:8,gross:0,fee:0};
 settle(s,b,buy,sell,4,8,"sell");const partial={buyerRefund:s.wallet.buyer,sellerNet:s.wallet.seller,escrow:buy.esc,fees:b.sunk,goods:s.box.buyer};
 settle(s,b,buy,sell,6,8,"sell");return {count,pass,firstFail,partial,final:{buyerRefund:s.wallet.buyer,sellerNet:s.wallet.seller,escrow:buy.esc,fees:b.sunk,goods:s.box.buyer}};
}
const result=run();console.log(JSON.stringify(result,null,2));if(result.pass!==result.count)process.exitCode=1;
