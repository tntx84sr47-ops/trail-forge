# FLOR-B01: market arrival cinematic intake

Draft visual staging only, no canonical historical coordinates, trigger, runtime, new item/entity IDs, asset registration, quest checks or deploy. Uses W02 FLOR-B01 24×24 m historic-style blockout (AD 130 proposed H3 illustration), not surveyed ruins. Local +X E, +Z S, +Y up; map intent is presentation only. Market exterior staging point x=5, z=4.25 from the W02 approach intake. W04 task remains request → craft one cloth → report; subtitles merely invite player to ask, never autoaccept, spawn an NPC, grant an item or complete an objective. Do not connect this to Moontrail or make it a new first-region default.

Save this exact asset as `florentia_b01_arrival_review.json` for a private approved G6 preview. L2/WORLD must confirm a loaded Florentia root with axis transform and compatible flat local elevation. Camera corridor extends 10.8 m north of this plot (reserve terrain/geometry there, plus an extra 1 m buffer); no fallback to a player/camp origin or camera across an unloaded region. Authoring FOV 60°, first 3 s block safe from subtitle bar at 956×440 and 844×390; reduced-motion uses existing fixed-key interpolation, not a separate camera. Verify side assets, in-world occlusion beyond fixture, true screen readability, and Skip/HUD/input restoration through existing G6 preview on approved host. Do not advertise rendered gameplay evidence from this intake.

```json
{
  "id": "florentia_b01_arrival_review",
  "duration": 24,
  "camera": [
    {
      "t": 0,
      "position": [
        12,
        24,
        -10.8
      ],
      "target": [
        12,
        0,
        8.2
      ]
    },
    {
      "t": 4,
      "position": [
        12,
        23,
        -10
      ],
      "target": [
        11.6,
        0.2,
        8.1
      ]
    },
    {
      "t": 9,
      "position": [
        10.6,
        17.5,
        -7.3
      ],
      "target": [
        9.9,
        0.55,
        7.9
      ]
    },
    {
      "t": 14,
      "position": [
        8.2,
        11,
        -4.35
      ],
      "target": [
        7.45,
        1.06,
        5.65
      ]
    },
    {
      "t": 20,
      "position": [
        5.9,
        4.5,
        -0.5
      ],
      "target": [
        5,
        1.38,
        4.25
      ]
    },
    {
      "t": 24,
      "position": [
        5.65,
        3.9,
        0.2
      ],
      "target": [
        5,
        1.38,
        4.25
      ]
    }
  ],
  "lines": [
    {
      "at": 1.1,
      "end": 6,
      "speaker": "",
      "ru": "Флоренция римской эпохи. Начнём с рыночной улицы.",
      "en": "Roman-era Florentia. Let's start on the market street."
    },
    {
      "at": 13.3,
      "end": 18.3,
      "speaker": "",
      "ru": "Сегодня здесь нужна помощь с тканью.",
      "en": "Someone here needs help making cloth."
    },
    {
      "at": 19,
      "end": 23.1,
      "speaker": "",
      "ru": "Подойдём к лавке и узнаем, что нужно сделать.",
      "en": "Let's go to the market stall and ask what they need."
    }
  ],
  "cues": []
}
```

Actual Node 24 + Three r187 GLTFLoader/raycast and production G6 `validate`/`interpolate` on the 4e50f5c5 checkout. Local mock-free geometry verification; not browser, terrain, full world or device.

```json
{
  "gltfSha256": "786a01f59fe31a3b053bc1bbb8b574bfef54d24cabaa95ffa1f1b5620b1b2e56",
  "sampleCount": 1441,
  "viewports": [
    "956x440",
    "844x390"
  ],
  "maxCameraMetersPerSecond": 1.552523,
  "maxAimDegreesPerSecond": 3.985309,
  "minCameraClearanceMeters": 4.812744,
  "targetOcclusions": 0,
  "overviewInSafeBounds": 362,
  "knownBlockedNegativeControl": [
    "market-mass"
  ],
  "reducedKeysMatch": true
}
```
