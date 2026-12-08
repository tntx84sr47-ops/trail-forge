/** Interior art layouts; metres, +Z entrance, no gameplay or collision mutation. */
export const SPECS={
  "bed": [
    1.18,
    2.12,
    0.78
  ],
  "chest": [
    0.95,
    0.51,
    0.63
  ],
  "table": [
    1.42,
    0.78,
    0.78
  ],
  "bench": [
    1.3,
    0.39,
    0.46
  ],
  "shelf": [
    1.12,
    0.43,
    1.9
  ],
  "hearth": [
    1.42,
    0.69,
    2.2
  ],
  "rug": [
    1.52,
    1.06,
    0.02
  ],
  "stool": [
    0.42,
    0.42,
    0.49
  ],
  "barrel": [
    0.64,
    0.64,
    0.92
  ],
  "sack": [
    0.47,
    0.47,
    0.65
  ],
  "counter": [
    2.12,
    0.68,
    1.05
  ],
  "anvil": [
    0.86,
    0.57,
    1.06
  ],
  "forge": [
    1.55,
    0.94,
    1.46
  ],
  "toolrack": [
    1.22,
    0.36,
    1.64
  ],
  "woodpile": [
    1.18,
    0.58,
    0.76
  ],
  "millstone": [
    1.24,
    1.24,
    1.18
  ],
  "hopper": [
    0.78,
    0.74,
    1.66
  ],
  "flour": [
    0.51,
    0.46,
    0.68
  ],
  "trough": [
    1.54,
    0.64,
    0.62
  ],
  "hay": [
    0.92,
    0.62,
    0.65
  ],
  "saddlerack": [
    0.84,
    0.5,
    1.26
  ],
  "bucket": [
    0.34,
    0.34,
    0.42
  ],
  "basket": [
    0.58,
    0.42,
    0.38
  ],
  "lantern": [
    0.28,
    0.28,
    0.42
  ],
  "pot": [
    0.36,
    0.36,
    0.32
  ],
  "mug": [
    0.16,
    0.16,
    0.19
  ],
  "bottle": [
    0.14,
    0.14,
    0.32
  ],
  "book": [
    0.23,
    0.15,
    0.045
  ],
  "cloth": [
    0.48,
    0.38,
    0.06
  ],
  "crate": [
    0.6,
    0.56,
    0.55
  ],
  "pitcher": [
    0.26,
    0.26,
    0.35
  ],
  "boots": [
    0.36,
    0.3,
    0.36
  ],
  "broom": [
    0.32,
    0.2,
    1.4
  ],
  "bread": [
    0.33,
    0.23,
    0.13
  ],
  "plate": [
    0.23,
    0.23,
    0.035
  ],
  "candle": [
    0.12,
    0.12,
    0.26
  ]
};
export const ROOMS={
  "house": {
    "size": [
      5.8,
      6.8
    ],
    "primary": [
      [
        "bed",
        -1.85,
        -2.1
      ],
      [
        "chest",
        -0.4,
        -2.78
      ],
      [
        "hearth",
        1.8,
        -2.91
      ],
      [
        "shelf",
        -2.38,
        0.25,
        90
      ],
      [
        "table",
        1.45,
        0.7
      ],
      [
        "stool",
        1.45,
        1.65
      ],
      [
        "bench",
        1.45,
        -0.07
      ],
      [
        "rug",
        0,
        -0.8
      ]
    ]
  },
  "tavern": {
    "size": [
      8.2,
      8.4
    ],
    "primary": [
      [
        "counter",
        -1.65,
        -3.28
      ],
      [
        "shelf",
        -2.92,
        -3.69
      ],
      [
        "barrel",
        2.9,
        -3.17
      ],
      [
        "barrel",
        3.56,
        -3.17
      ],
      [
        "hearth",
        3.45,
        -0.8,
        90
      ],
      [
        "table",
        -2.4,
        -0.1
      ],
      [
        "bench",
        -2.4,
        -0.76
      ],
      [
        "bench",
        -2.4,
        0.58
      ],
      [
        "table",
        2.05,
        1.85
      ],
      [
        "bench",
        2.05,
        1.18
      ],
      [
        "bench",
        2.05,
        2.53
      ],
      [
        "rug",
        0,
        -1.4
      ]
    ]
  },
  "forge": {
    "size": [
      6.8,
      7
    ],
    "primary": [
      [
        "forge",
        -1.98,
        -2.76
      ],
      [
        "anvil",
        -1.95,
        -0.72
      ],
      [
        "toolrack",
        2.78,
        -2.4,
        90
      ],
      [
        "woodpile",
        2.06,
        -2.76
      ],
      [
        "table",
        2.1,
        0.12
      ],
      [
        "barrel",
        -2.65,
        2.15
      ],
      [
        "bucket",
        -1.04,
        -1.64
      ]
    ]
  },
  "mill": {
    "size": [
      6.5,
      6.8
    ],
    "primary": [
      [
        "millstone",
        -1.9,
        -1.62
      ],
      [
        "hopper",
        -1.87,
        -2.83
      ],
      [
        "shelf",
        2.67,
        -2.21,
        90
      ],
      [
        "flour",
        2.07,
        -0.81
      ],
      [
        "flour",
        2.74,
        -0.81
      ],
      [
        "sack",
        -2.62,
        1.7
      ],
      [
        "crate",
        2.52,
        1.66
      ],
      [
        "table",
        1.91,
        2.58
      ]
    ]
  },
  "stable": {
    "size": [
      8,
      8
    ],
    "primary": [
      [
        "trough",
        -2.71,
        -2.78
      ],
      [
        "trough",
        2.71,
        -2.78
      ],
      [
        "hay",
        -2.72,
        -1.45
      ],
      [
        "hay",
        2.72,
        -1.45
      ],
      [
        "saddlerack",
        -3.28,
        1.52,
        90
      ],
      [
        "shelf",
        3.28,
        1.52,
        90
      ],
      [
        "bucket",
        -2.42,
        2.65
      ],
      [
        "crate",
        2.75,
        2.72
      ]
    ]
  }
};
export const DETAILS={
  "bed": [
    [
      "cloth",
      0,
      0.74,
      -0.35
    ]
  ],
  "chest": [
    [
      "book",
      0,
      0.63,
      0
    ]
  ],
  "table": [
    [
      "plate",
      -0.38,
      0.78,
      0
    ],
    [
      "bread",
      -0.38,
      0.82,
      0
    ],
    [
      "mug",
      0.2,
      0.78,
      0.16
    ],
    [
      "pitcher",
      0.38,
      0.78,
      -0.16
    ],
    [
      "candle",
      0,
      0.78,
      -0.27
    ]
  ],
  "shelf": [
    [
      "pot",
      -0.34,
      0.67,
      0
    ],
    [
      "bottle",
      0.05,
      1.15,
      0
    ],
    [
      "book",
      0.32,
      1.15,
      0
    ],
    [
      "basket",
      0,
      0.22,
      0
    ]
  ],
  "counter": [
    [
      "mug",
      -0.6,
      1.05,
      0
    ],
    [
      "bottle",
      -0.28,
      1.05,
      -0.08
    ],
    [
      "plate",
      0.28,
      1.05,
      0
    ],
    [
      "pitcher",
      0.63,
      1.05,
      0.1
    ]
  ],
  "anvil": [],
  "crate": [
    [
      "cloth",
      0,
      0.55,
      0
    ]
  ],
  "saddlerack": [],
  "hearth": [
    [
      "pot",
      0.38,
      0.38,
      0
    ]
  ]
};
export function layout(room,quality="medium"){
 const d=ROOMS[room];if(!d)return [];
 const result=[];
 for(let i=0;i<d.primary.length;i++){
 const [kind,x,z,angle=0]=d.primary[i],yaw=angle*Math.PI/180;
 const parent={id:room+":"+i,kind,x,y:0,z,yaw,decor:false};result.push(parent);
 if(quality==="low")continue;
 const kids=DETAILS[kind]??[];
 const n=quality==="medium"?Math.min(2,kids.length):kids.length;
 for(let j=0;j<n;j++){const [k,a,y,b]=kids[j];result.push({id:parent.id+":"+j,kind:k,x:x+a*Math.cos(yaw)+b*Math.sin(yaw),y,z:z-a*Math.sin(yaw)+b*Math.cos(yaw),yaw,decor:true});}
 }return result;
}
export function layoutIssues(room){
 const d=ROOMS[room],issues=[];
 if(!d)return ["unknown room"];
 const [w,h]=d.size,primary=layout(room,"low");
 for(const p of primary){
  if(p.kind==="rug")continue;
  const [a,b]=SPECS[p.kind],hx=(Math.abs(Math.cos(p.yaw))*a+Math.abs(Math.sin(p.yaw))*b)/2,hz=(Math.abs(Math.sin(p.yaw))*a+Math.abs(Math.cos(p.yaw))*b)/2;
  if(Math.abs(p.x)+hx>w/2-.09||Math.abs(p.z)+hz>h/2-.09)issues.push(p.id+" wall");
  if(Math.abs(p.x)<.62+hx&&p.z+hz>-.25)issues.push(p.id+" aisle");
 }
 return issues;
}
