// Agent03 review-only fixture: boundary attribution, not an alternate recorder.
// Pinned main 1b752e83aa343f58b11a5f35f774f421dd2612bc.
// client/src/render/bench.ts blob 6ea30ebb5584f13fb22418b55058414f1a7719d4 lines 329-339, 370-389.
// client/src/main.ts blob d3f052c74ad027051e3315b9b6c1f87cdd7277c9 lines 1685,1816 (update before sample).
// godot/scripts/bench.gd blob 867f4607bff9d4efadff8abe813384dc5a6b4f7c lines 105-131.
// Synthetic timestamps only; neither Godot nor browser executed. "complete" is an illustrative
// matched-window contract, not approved policy. Keep boundary-crossing gaps separately;
// do not suppress startup/tail hitches or promote incomplete coverage to PASS.
// V8 isolated execution: 18/18 array equality assertions. Run with node <this-file>.
// Fixture "first inside hitch" deliberately tests a prefix, not a completed run.
function replay({previous,start,callbacks,duration}) {
  // Model of pinned web update-before-sample and Godot _process; not an engine execution.
  const web=[],native=[],complete=[];
  let webLast=previous,nativeLast=0,completeLast=start;
  for(const now of [start,...callbacks]) {
    if(now-start<=duration) web.push(now-webLast);
    webLast=now;
    if(now!==start) {
      if(nativeLast>0) native.push(now-nativeLast);
      nativeLast=now;
      if(now-start<=duration) complete.push(now-completeLast);
      completeLast=now;
    }
    if(now-start>duration) break;
  }
  return {web,native,complete,openingMs:start-previous,closingMs:callbacks.at(-1)-callbacks.at(-2)};
}
const fixtures = [
  {
    "label": "regular",
    "previous": 984,
    "start": 1000,
    "callbacks": [
      1016,
      1032,
      1048,
      1064,
      1080,
      1096,
      1112
    ],
    "duration": 100,
    "w": [
      16,
      16,
      16,
      16,
      16,
      16,
      16
    ],
    "n": [
      16,
      16,
      16,
      16,
      16,
      16
    ],
    "c": [
      16,
      16,
      16,
      16,
      16,
      16
    ]
  },
  {
    "label": "opening hitch",
    "previous": 400,
    "start": 1000,
    "callbacks": [
      1016,
      1032,
      1048,
      1064,
      1080,
      1096,
      1112
    ],
    "duration": 100,
    "w": [
      600,
      16,
      16,
      16,
      16,
      16,
      16
    ],
    "n": [
      16,
      16,
      16,
      16,
      16,
      16
    ],
    "c": [
      16,
      16,
      16,
      16,
      16,
      16
    ]
  },
  {
    "label": "first inside hitch",
    "previous": 984,
    "start": 1000,
    "callbacks": [
      1600,
      1616
    ],
    "duration": 1000,
    "w": [
      16,
      600,
      16
    ],
    "n": [
      16
    ],
    "c": [
      600,
      16
    ]
  },
  {
    "label": "closing hitch",
    "previous": 984,
    "start": 1000,
    "callbacks": [
      1016,
      1032,
      1048,
      1064,
      1080,
      1096,
      1800
    ],
    "duration": 100,
    "w": [
      16,
      16,
      16,
      16,
      16,
      16,
      16
    ],
    "n": [
      16,
      16,
      16,
      16,
      16,
      704
    ],
    "c": [
      16,
      16,
      16,
      16,
      16,
      16
    ]
  },
  {
    "label": "exact end",
    "previous": 984,
    "start": 1000,
    "callbacks": [
      1020,
      1040,
      1060,
      1080,
      1100,
      1120
    ],
    "duration": 100,
    "w": [
      16,
      20,
      20,
      20,
      20,
      20
    ],
    "n": [
      20,
      20,
      20,
      20,
      20
    ],
    "c": [
      20,
      20,
      20,
      20,
      20
    ]
  },
  {
    "label": "first callback crosses deadline",
    "previous": 984,
    "start": 1000,
    "callbacks": [
      1600,
      1616
    ],
    "duration": 100,
    "w": [
      16
    ],
    "n": [],
    "c": []
  }
];
function run(fixtures,replay){
 const results=[];
 for(const f of fixtures){
 const got=replay(f);
 for(const [key,want] of [["web",f.w],["native",f.n],["complete",f.c]]) if(JSON.stringify(got[key])!==JSON.stringify(want))throw Error(`${f.label} ${key}: ${JSON.stringify(got[key])} != ${JSON.stringify(want)}`);
 results.push({label:f.label,web:got.web,native:got.native,complete:got.complete});
 }
 return results;
}
console.log(JSON.stringify(run(fixtures,replay),null,2));
