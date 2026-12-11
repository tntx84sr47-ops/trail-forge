// Review-only; exact normalized JS helper copies, no live game or authenticated quote.
// Main 5e33e153c14c3f1d7ebac395516ee84c47327bf1, chain f513fe805300d369d8c0e917e8a625fba55ffc95, production 7a244c5d203c600b5be591445a352da77356f8b1.
// Static plans: empty output boxes, available sites/crew unverified. Wages only, not profit.
const REPEAT_MAX=5,UNTIL_MAX=5000;
const villageSites=(sites,v)=>Object.keys(sites??{}).filter(s=>s.split(':')[1]===v).sort();
function villageBoxTotal(p,pid,v,item) {
 const sites = p?.box[pid];
 let n = 0;
 for (const s of villageSites(sites, v)) n += sites[s][item] ?? 0;
 return n;
}
function takeVillageBoxes(p,pid,v,need) {
 for (const [item, n] of Object.entries(need)) if (villageBoxTotal(p, pid, v, item) < n) return false;
 const sites = p.box[pid];
 for (const [item, n0] of Object.entries(need)) {
   let n = n0;
   for (const s of villageSites(sites, v)) {
     if (n <= 0) break;
     const have = sites[s][item] ?? 0;
     const k = Math.min(have, n);
     if (k <= 0) continue;
     sites[s][item] = have - k;
     if (!sites[s][item]) delete sites[s][item];
     if (!Object.keys(sites[s]).length) delete sites[s];
     n -= k;
   }
 }
 if (!Object.keys(sites).length) delete p.box[pid];
 return true;
}
function repeatOf(x) {if(x===undefined)return 0;return typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<=REPEAT_MAX?x:null;}
function untilOf(x) {if(x===undefined)return 0;return typeof x==='number'&&Number.isInteger(x)&&x>=1&&x<=UNTIL_MAX?x:null;}
const wageFor=(spec,units)=>Math.ceil(spec.wage*units),wageDue=(spec,units,done)=>(done>=units?wageFor(spec,units):Math.floor(spec.wage*done));
const catalog=[
  {
    "site": "sawmill",
    "id": "craft_plank",
    "output": "plank",
    "qty": 2,
    "cost": {
      "wood": 1
    },
    "wage": 0.2,
    "where": null,
    "cap": 1000
  },
  {
    "site": "tannery",
    "id": "craft_leather",
    "output": "leather",
    "qty": 1,
    "cost": {
      "hide": 2
    },
    "wage": 0.3,
    "where": [
      "forest",
      "lakeside"
    ],
    "cap": 400
  },
  {
    "site": "ropewalk",
    "id": "craft_rope",
    "output": "rope",
    "qty": 1,
    "cost": {
      "fiber": 3
    },
    "wage": 0.15,
    "where": [
      "lakeside",
      "meadow"
    ],
    "cap": 400
  },
  {
    "site": "weaver",
    "id": "craft_cloth",
    "output": "cloth",
    "qty": 1,
    "cost": {
      "fiber": 4
    },
    "wage": 0.3,
    "where": [
      "meadow",
      "ridge"
    ],
    "cap": 400
  },
  {
    "site": "kiln",
    "id": "craft_charcoal",
    "output": "charcoal",
    "qty": 2,
    "cost": {
      "wood": 2
    },
    "wage": 0.4,
    "where": [
      "forest",
      "ridge"
    ],
    "cap": 600
  },
  {
    "site": "mill",
    "id": "craft_flour",
    "output": "flour",
    "qty": 2,
    "cost": {
      "fiber": 2
    },
    "wage": 0.15,
    "where": [
      "meadow",
      "lakeside"
    ],
    "cap": 600
  },
  {
    "site": "bakery",
    "id": "craft_bread",
    "output": "bread",
    "qty": 1,
    "cost": {
      "flour": 2
    },
    "wage": 0.3,
    "where": [
      "meadow",
      "lakeside"
    ],
    "cap": 300
  },
  {
    "site": "smelter",
    "id": "craft_ingot",
    "output": "ingot",
    "qty": 1,
    "cost": {
      "scrap": 2,
      "charcoal": 1
    },
    "wage": 0.6,
    "where": [
      "ridge",
      "forest"
    ],
    "cap": 300
  },
  {
    "site": "brickworks",
    "id": "craft_brick",
    "output": "brick",
    "qty": 2,
    "cost": {
      "stone": 2
    },
    "wage": 0.25,
    "where": [
      "ridge",
      "meadow"
    ],
    "cap": 600
  },
  {
    "site": "forge",
    "id": "craft_iron_rod",
    "output": "iron_rod",
    "qty": 2,
    "cost": {
      "ingot": 1
    },
    "wage": 0.5,
    "where": [
      "ridge",
      "forest"
    ],
    "cap": 300
  },
  {
    "site": "forge",
    "id": "craft_iron_sheet",
    "output": "iron_sheet",
    "qty": 1,
    "cost": {
      "ingot": 2
    },
    "wage": 0.5,
    "where": [
      "ridge",
      "forest"
    ],
    "cap": 300
  },
  {
    "site": "forge",
    "id": "craft_rivet",
    "output": "rivet",
    "qty": 8,
    "cost": {
      "ingot": 1
    },
    "wage": 0.5,
    "where": [
      "ridge",
      "forest"
    ],
    "cap": 300
  },
  {
    "site": "forge",
    "id": "craft_horseshoe",
    "output": "horseshoe",
    "qty": 4,
    "cost": {
      "ingot": 1
    },
    "wage": 0.5,
    "where": [
      "ridge",
      "forest"
    ],
    "cap": 300
  }
];
const plans=[
  {
    "id": "bread",
    "village": "meadow",
    "steps": [
      [
        "mill",
        "craft_flour",
        20
      ],
      [
        "bakery",
        "craft_bread",
        20
      ]
    ],
    "initial": {
      "fiber": 40
    }
  },
  {
    "id": "iron-rods",
    "village": "ridge",
    "steps": [
      [
        "kiln",
        "craft_charcoal",
        5
      ],
      [
        "smelter",
        "craft_ingot",
        10
      ],
      [
        "forge",
        "craft_iron_rod",
        10
      ]
    ],
    "initial": {
      "wood": 10,
      "scrap": 20
    }
  }
];
function planQuote(plan,catalog){
 const stock={...plan.initial};let wage=0;const stages=[];
 for(const [site,id,n] of plan.steps){
 const row=catalog.find(x=>x.site===site&&x.id===id);
 if(!row||!Number.isInteger(n)||n<1||n>500||(row.where&&!row.where.includes(plan.village)))return {status:"BLOCKED"};
 const inputs=Object.fromEntries(Object.entries(row.cost).map(([k,v])=>[k,v*n]));
 if(Object.entries(inputs).some(([k,v])=>(stock[k]??0)<v))return {status:"NEED",site,id};
 if(row.qty*n>row.cap)return {status:"CAPACITY",site,id};
 for(const [k,v] of Object.entries(inputs))stock[k]-=v;
 stock[row.output]=(stock[row.output]??0)+row.qty*n;
 const cost=wageFor(row,n);wage+=cost;stages.push({site,id,units:n,inputs,output:row.output,qty:row.qty*n,wage:cost});
 }
 return {status:"CANDIDATE",wage,stock,stages};
}
function run(catalog,plans){
 const cases=[];const add=(name,pass)=>cases.push({name,pass});
 const p={box:{alice:{"mill:meadow":{flour:4},"bakery:meadow":{bread:3},"mill:lakeside":{flour:100},"other:meadow":{flour:2}},bob:{"mill:meadow":{flour:80}}}};
 add("same village total",villageBoxTotal(p,"alice","meadow","flour")===6);
 add("other member separate",villageBoxTotal(p,"bob","meadow","flour")===80);
 const before=JSON.stringify(p);add("insufficient all or nothing",takeVillageBoxes(p,"alice","meadow",{bread:2,flour:7})===false&&JSON.stringify(p)===before);
 add("take across sites",takeVillageBoxes(p,"alice","meadow",{flour:5,bread:2})===true&&villageBoxTotal(p,"alice","meadow","flour")===1&&villageBoxTotal(p,"alice","meadow","bread")===1);
 add("foreign village untouched",villageBoxTotal(p,"alice","lakeside","flour")===100);
 add("other member untouched",villageBoxTotal(p,"bob","meadow","flour")===80);
 add("missing actor fails",takeVillageBoxes(p,"unknown","meadow",{flour:1})===false);
 add("clear depleted site",takeVillageBoxes(p,"alice","meadow",{flour:1,bread:1})===true&&Object.keys(p.box.alice).join()==="mill:lakeside");
 add("clear member when empty",takeVillageBoxes(p,"alice","lakeside",{flour:100})===true&&!p.box.alice&&!!p.box.bob);
 for(const [x,e] of [[undefined,0],[0,0],[1,1],[5,5],[6,null],[-1,null],[1.5,null],["1",null],[NaN,null]])add("repeat "+String(x),repeatOf(x)===e);
 for(const [x,e] of [[undefined,0],[1,1],[5000,5000],[0,null],[5001,null],[-1,null],[1.2,null],["2",null],[NaN,null]])add("until "+String(x),untilOf(x)===e);
 const b=planQuote(plans[0],catalog),i=planQuote(plans[1],catalog);
 add("bread exact",b.status==="CANDIDATE"&&b.wage===9&&b.stock.bread===20&&b.stock.fiber===0&&b.stock.flour===0);
 add("iron exact",i.status==="CANDIDATE"&&i.wage===13&&i.stock.iron_rod===20&&i.stock.scrap===0&&i.stock.wood===0&&i.stock.charcoal===0&&i.stock.ingot===0);
 add("insufficient feedstock",planQuote({...plans[0],initial:{fiber:39}},catalog).status==="NEED");
 add("wrong village",planQuote({...plans[0],village:"forest"},catalog).status==="BLOCKED");
 add("invalid units",planQuote({...plans[0],steps:[["mill","craft_flour",501]]},catalog).status==="BLOCKED");
 let wageCases=0,wagePass=0;
 for(const w of new Set(catalog.map(r=>r.wage)))for(let n=1;n<=500;n++){
 const reserve=wageFor({wage:w},n);let sum=0,valid=true;
 for(let done=0;done<n;done++){const pay=wageDue({wage:w},n,done+1)-wageDue({wage:w},n,done);sum+=pay;if(pay<0||sum>reserve)valid=false;}
 wageCases++;if(valid&&sum===reserve)wagePass++;
 }
 return {cases,wageCases,wagePass,quotes:[b,i]};
}
const result=run(catalog,plans);
for(const x of result.cases)console.log(x.pass?"PASS":"FAIL",x.name);
console.log(JSON.stringify(result.quotes));
console.log(result.cases.filter(x=>x.pass).length+"/"+result.cases.length+" cases; "+result.wagePass+"/"+result.wageCases+" wage sequences");
if(result.cases.some(x=>!x.pass)||result.wagePass!==result.wageCases)process.exitCode=1;
