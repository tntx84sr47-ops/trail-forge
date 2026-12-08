/** Non-canonical scene-blocking candidates. No story state or existing quest changes. */
export const CINEMA_SCENES=[
  {
    "id": "first_hearth",
    "title": {
      "ru": "Первый огонь",
      "en": "The first hearth"
    },
    "duration": 18,
    "actors": [
      {
        "id": "traveler",
        "role": "resident",
        "at": [
          -0.88,
          0,
          0.1
        ],
        "yaw": 0.9
      },
      {
        "id": "elder_meadow",
        "role": "elder",
        "at": [
          0.88,
          0,
          -0.1
        ],
        "yaw": -0.9
      }
    ],
    "beats": [
      {
        "start": 0,
        "end": 4,
        "action": "arrival",
        "speaker": null,
        "emotion": "neutral",
        "focus": "hearth"
      },
      {
        "start": 4,
        "end": 8.2,
        "action": "offer",
        "speaker": "elder_meadow",
        "emotion": "warm",
        "focus": "elder_meadow",
        "ru": "Садись. Сначала согрей руки.",
        "en": "Sit. Warm your hands first."
      },
      {
        "start": 8.2,
        "end": 10.3,
        "action": "listen",
        "speaker": null,
        "emotion": "concern",
        "focus": "traveler"
      },
      {
        "start": 10.3,
        "end": 14.8,
        "action": "reply",
        "speaker": "traveler",
        "emotion": "neutral",
        "focus": "traveler",
        "ru": "Я не знаю, куда идти дальше.",
        "en": "I don't know where to go next."
      },
      {
        "start": 14.8,
        "end": 18,
        "action": "look",
        "speaker": null,
        "emotion": "warm",
        "focus": "hearth"
      }
    ],
    "shots": [
      {
        "start": 0,
        "end": 4,
        "from": [
          0,
          2.6,
          6.2
        ],
        "to": [
          0.3,
          2.2,
          5.6
        ],
        "target": [
          0,
          1,
          0
        ],
        "fov": 43
      },
      {
        "start": 4,
        "end": 8.2,
        "from": [
          -0.35,
          1.8,
          3.2
        ],
        "to": [
          -0.25,
          1.75,
          3.05
        ],
        "target": [
          0.75,
          1.5,
          -0.1
        ],
        "fov": 39
      },
      {
        "start": 8.2,
        "end": 14.8,
        "from": [
          0.45,
          1.75,
          3.1
        ],
        "to": [
          0.38,
          1.72,
          2.95
        ],
        "target": [
          -0.75,
          1.45,
          0.1
        ],
        "fov": 39
      },
      {
        "start": 14.8,
        "end": 18,
        "from": [
          0,
          2.1,
          5.1
        ],
        "to": [
          0,
          2.2,
          5.6
        ],
        "target": [
          0,
          1,
          0
        ],
        "fov": 43
      }
    ]
  },
  {
    "id": "smiths_lesson",
    "title": {
      "ru": "Руки мастера",
      "en": "A smith's hands"
    },
    "duration": 20,
    "actors": [
      {
        "id": "traveler",
        "role": "resident",
        "at": [
          -0.95,
          0,
          0.2
        ],
        "yaw": 0.8
      },
      {
        "id": "resident_smith",
        "role": "smith",
        "at": [
          0.95,
          0,
          -0.2
        ],
        "yaw": -0.8
      }
    ],
    "beats": [
      {
        "start": 0,
        "end": 4,
        "action": "work",
        "speaker": null,
        "emotion": "neutral",
        "focus": "resident_smith"
      },
      {
        "start": 4,
        "end": 8.4,
        "action": "offer",
        "speaker": "resident_smith",
        "emotion": "warm",
        "focus": "resident_smith",
        "ru": "Смотри на заготовку, а не на молот.",
        "en": "Watch the workpiece, not the hammer."
      },
      {
        "start": 8.4,
        "end": 11.5,
        "action": "listen",
        "speaker": null,
        "emotion": "neutral",
        "focus": "traveler"
      },
      {
        "start": 11.5,
        "end": 16,
        "action": "reply",
        "speaker": "traveler",
        "emotion": "warm",
        "focus": "traveler",
        "ru": "Теперь понимаю. Можно попробовать?",
        "en": "I see now. May I try?"
      },
      {
        "start": 16,
        "end": 20,
        "action": "work",
        "speaker": null,
        "emotion": "warm",
        "focus": "resident_smith"
      }
    ],
    "shots": [
      {
        "start": 0,
        "end": 4,
        "from": [
          -0.4,
          2.3,
          5.4
        ],
        "to": [
          0,
          2.1,
          5
        ],
        "target": [
          0,
          1,
          0
        ],
        "fov": 44
      },
      {
        "start": 4,
        "end": 8.4,
        "from": [
          -0.1,
          1.85,
          3.6
        ],
        "to": [
          -0.05,
          1.78,
          3.45
        ],
        "target": [
          0.75,
          1.38,
          -0.2
        ],
        "fov": 39
      },
      {
        "start": 8.4,
        "end": 16,
        "from": [
          0.6,
          1.8,
          3.4
        ],
        "to": [
          0.5,
          1.75,
          3.15
        ],
        "target": [
          -0.8,
          1.42,
          0.2
        ],
        "fov": 40
      },
      {
        "start": 16,
        "end": 20,
        "from": [
          0.2,
          2.4,
          4.8
        ],
        "to": [
          0.4,
          2.3,
          5.2
        ],
        "target": [
          0,
          0.9,
          0
        ],
        "fov": 43
      }
    ]
  },
  {
    "id": "shore_departure",
    "title": {
      "ru": "За горизонтом",
      "en": "Beyond the horizon"
    },
    "duration": 16,
    "actors": [
      {
        "id": "traveler",
        "role": "resident",
        "at": [
          -0.85,
          0,
          0.1
        ],
        "yaw": 1
      },
      {
        "id": "resident_fisher",
        "role": "fisher",
        "at": [
          0.85,
          0,
          -0.1
        ],
        "yaw": -0.8
      }
    ],
    "beats": [
      {
        "start": 0,
        "end": 3,
        "action": "look",
        "speaker": null,
        "emotion": "neutral",
        "focus": "horizon"
      },
      {
        "start": 3,
        "end": 7.6,
        "action": "offer",
        "speaker": "resident_fisher",
        "emotion": "concern",
        "focus": "resident_fisher",
        "ru": "Вода меняется быстрее, чем кажется.",
        "en": "The water changes faster than you think."
      },
      {
        "start": 7.6,
        "end": 10.5,
        "action": "listen",
        "speaker": null,
        "emotion": "neutral",
        "focus": "traveler"
      },
      {
        "start": 10.5,
        "end": 14,
        "action": "reply",
        "speaker": "traveler",
        "emotion": "warm",
        "focus": "traveler",
        "ru": "Я запомню. Спасибо.",
        "en": "I'll remember. Thank you."
      },
      {
        "start": 14,
        "end": 16,
        "action": "look",
        "speaker": null,
        "emotion": "warm",
        "focus": "horizon"
      }
    ],
    "shots": [
      {
        "start": 0,
        "end": 3,
        "from": [
          0,
          3.2,
          6.4
        ],
        "to": [
          0,
          2.7,
          5.9
        ],
        "target": [
          0,
          1,
          -0.3
        ],
        "fov": 46
      },
      {
        "start": 3,
        "end": 7.6,
        "from": [
          -0.3,
          1.8,
          3.45
        ],
        "to": [
          -0.2,
          1.8,
          3.2
        ],
        "target": [
          0.7,
          1.4,
          -0.1
        ],
        "fov": 40
      },
      {
        "start": 7.6,
        "end": 14,
        "from": [
          0.5,
          1.8,
          3.25
        ],
        "to": [
          0.4,
          1.75,
          3.05
        ],
        "target": [
          -0.7,
          1.4,
          0.1
        ],
        "fov": 40
      },
      {
        "start": 14,
        "end": 16,
        "from": [
          0,
          2.5,
          5.8
        ],
        "to": [
          0,
          2.7,
          6.3
        ],
        "target": [
          0,
          1.3,
          -0.4
        ],
        "fov": 46
      }
    ]
  }
];
export function validateCinema(scene){
 const errs=[],vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),ids=new Set(scene.actors.map(a=>a.id));
 if(!Number.isFinite(scene.duration)||scene.duration<=0||scene.duration>60)errs.push('duration');
 if(ids.size!==scene.actors.length||scene.actors.some(a=>!vec(a.at)||!Number.isFinite(a.yaw)))errs.push('actors');
 for(const [name,rows] of [['shots',scene.shots],['beats',scene.beats]]){
 let edge=0;for(const r of rows){if(Math.abs(r.start-edge)>1e-6||r.end<=r.start)errs.push(name+' continuity');edge=r.end;}
 if(Math.abs(edge-scene.duration)>1e-6)errs.push(name+' end');
 }
 for(const s of scene.shots){if(!vec(s.from)||!vec(s.to)||!vec(s.target)||s.fov<30||s.fov>60)errs.push('camera');for(const p of [s.from,s.to]){if(Math.hypot(...p.map((v,i)=>v-s.target[i]))<1||p[2]<.5)errs.push('camera axis');}}
 for(const b of scene.beats)if(b.speaker&&(!ids.has(b.speaker)||!b.ru||!b.en||b.ru.length>100||b.en.length>100))errs.push('line');
 return errs;
}
export function cinemaFrame(scene,time,reduced=false){
 const t=Math.max(0,Math.min(scene.duration,Number.isFinite(time)?time:0));
 const shot=scene.shots.find(s=>t>=s.start&&t<s.end)??scene.shots[scene.shots.length-1],beat=scene.beats.find(b=>t>=b.start&&t<b.end)??scene.beats[scene.beats.length-1];
 const u=reduced?0:Math.max(0,Math.min(1,(t-shot.start)/(shot.end-shot.start))),k=u*u*(3-2*u);
 return {position:shot.from.map((x,i)=>x+(shot.to[i]-x)*k),target:shot.target,fov:shot.fov,beat,shot:scene.shots.indexOf(shot)};
}
