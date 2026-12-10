// Agent05: exact capital hook-order fixture, not full createGame or save migration.
export function runCapitalResetOrder({initialMarket,grantStartCapital,regrantVillages}, resetMarket) {
  const rows=[];
  for (const coins of [0,7,149,150,500]) {
    for (const villageCoins of [0,1,60,500]) {
      const s={activeId:'p1',players:{p1:{}},slices:{},coins:40,market:initialMarket(),villages:[{id:'v1',population:[1,2],stock:{coins:5}}]};
      grantStartCapital(s);
      s.coins=coins;
      // Actual newGame order: new villages, regrantVillages, reset market.
      s.villages=[{id:'v1',population:[1,2],stock:{coins:5}}];
      regrantVillages(s);
      resetMarket(s,initialMarket);
      s.villages[0].stock.coins=villageCoins;
      const data=JSON.parse(JSON.stringify({coins:s.coins,villages:s.villages,market:s.market}));
      const fresh={activeId:'p1',players:{p1:{}},slices:{},coins:40,market:initialMarket(),villages:[{id:'v1',population:[1,2],stock:{coins:5}}]};
      grantStartCapital(fresh);
      // Actual persisted subset; roster flags of fresh game are not trusted on solo restore.
      Object.assign(fresh,data);
      const minted=grantStartCapital(fresh,{fromSave:true});
      const checks={wallet:fresh.coins===coins,treasury:fresh.villages[0].stock.coins===villageCoins,noMint:minted===0};
      rows.push({coins,villageCoins,pass:Object.values(checks).every(Boolean),checks,actual:{coins:fresh.coins,villageCoins:fresh.villages[0].stock.coins,minted}});
    }
  }
  return rows;
}

// Review-only proposed replacement for the unique newGame market-reset statement.
// LEAD owns actual create-game.ts; no runtime changes here.
export const beforeReset='            state.market = initialMarket();';
export const afterReset='            const capital = (state.market as { capital?: unknown }).capital;\n            state.market = initialMarket();\n            if (capital) Object.assign(state.market, { capital });';
export function baselineReset(s,initialMarket){ s.market=initialMarket(); }
export function candidateReset(s,initialMarket){ const capital=s.market.capital; s.market=initialMarket(); if(capital) Object.assign(s.market,{capital}); }
