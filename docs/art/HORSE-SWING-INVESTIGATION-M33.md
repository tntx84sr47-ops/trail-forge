# M3.3 — coordinated swing/root investigation and release decision
Existing #826. The steady-gait work does not duplicate the other ART predictive terrain/transition/rider audit. The current working planner remains unchanged. The peak audit now reports the worst step, exact sample time, contact phases, target movement and per-joint angles for every scenario, to make native debugging actionable.

## Executed experiments
Actual decoded near/mid glTF tracks, 36 matched 120Hz sequences, 4356 frames per LOD, synthetic slopes and speeds. Exact JS source functions executed; Node entrypoint not separately executed. Existing peak-first baseline: zero rejected, 7/9 gallop scenarios above proposed 3m/s local-root threshold, max 17.415m/s, squared step sum .574979m². Proactive swing candidates (.10-.18m forward correction; .06-.09m clearance reduction) reduced problematic gallop scenarios to 3/9 but did not improve maximum peak. Joint swing/root candidate graph with 9 extra swing variants reduced problematic gallop scenarios to 2/9, squared step sum .347238m² (-39.6%), 367 changed swing-target frames, max target deviation from previous accepted pose .186525m, zero rejected and locked target error <1.3e-15m. However 30Hz subsample peak worsened .166722 -> .171705m, worst 120Hz peak unchanged .145125m, so experiment NOT committed as a production or offline replacement. Additional expanded partial-release variant execution failed with tool error; no claim of result. These are finite-candidate analytical metrics, not rendered or anatomical acceptance.

## Verified existing bottleneck trace
```json
[
  {
    "name": "Gallop",
    "factor": 1.1,
    "slope": 0.12,
    "minimumPeakSpeedMps": 17.414961810808137,
    "worst": {
      "time": 0.675,
      "stepM": 0.14512468175673449,
      "rootBefore": [
        0.14893152577303778,
        -0.3558607560464885,
        0
      ],
      "rootAfter": [
        0.14893152577303778,
        -0.210736074289754,
        0
      ],
      "qualityBefore": "swing-adjusted",
      "qualityAfter": "partial-release",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.17670777526636383,
          "jointBefore": [
            51.48070708725397,
            114.9202556961801,
            63.43954860892617
          ],
          "jointAfter": [
            60.526013861736786,
            114.99999999999997,
            54.47398613826326
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.13974534332106442,
          "jointBefore": [
            10.86447525180491,
            94.73741456345131,
            83.87293931164655
          ],
          "jointAfter": [
            9.848440945192124,
            93.30786349529264,
            83.45942255010075
          ]
        },
        {
          "id": "HL",
          "weightBefore": 1,
          "weightAfter": 1,
          "stageBefore": "locked",
          "stageAfter": "locked",
          "targetStepM": 0.05455280412102048,
          "jointBefore": [
            63.85559366743882,
            98.6701204579135,
            34.81452679047465
          ],
          "jointAfter": [
            53.00080679030997,
            66.47200724013348,
            13.471200449823499
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0.9604575425433379,
          "weightAfter": 0.856746298501173,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.14393082323930523,
          "jointBefore": [
            57.81583267611911,
            10.90546888354738,
            46.910363792571914
          ],
          "jointAfter": [
            47.278253267006136,
            13.62946447128285,
            33.64878879572321
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 1,
    "slope": 0.12,
    "minimumPeakSpeedMps": 13.212995195759012,
    "worst": {
      "time": 0.275,
      "stepM": 0.11010829329799177,
      "rootBefore": [
        0.14893152577303778,
        -0.31174183179565007,
        0
      ],
      "rootAfter": [
        0.14893152577303778,
        -0.2016335384976583,
        0
      ],
      "qualityBefore": "swing-adjusted",
      "qualityAfter": "partial-release",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.13890941407130808,
          "jointBefore": [
            66.27909462654534,
            97.73905135416678,
            31.459956727621538
          ],
          "jointAfter": [
            59.54786093767502,
            69.47463390095189,
            9.92677296327708
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.18881371305577108,
          "jointBefore": [
            41.336189909498,
            113.87104327067016,
            72.53485336117215
          ],
          "jointAfter": [
            57.98781640406445,
            114.99999999999997,
            57.01218359593559
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.8322279652704521,
          "weightAfter": 0.656977867548438,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.12032774062925365,
          "jointBefore": [
            54.36438811320636,
            10.905468883547917,
            43.45891922965882
          ],
          "jointAfter": [
            50.03807374093024,
            21.915875805771286,
            28.122197935158976
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.15305899977287107,
          "jointBefore": [
            61.89060151820336,
            99.49542044624347,
            37.60481892804016
          ],
          "jointAfter": [
            69.05401617723838,
            96.51969688879385,
            27.465680711555517
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 1,
    "slope": -0.12,
    "minimumPeakSpeedMps": 5.5767810422200546,
    "worst": {
      "time": 0.7666666666666667,
      "stepM": 0.04647317535183379,
      "rootBefore": [
        -0.14893152577303778,
        -0.16983676676475395,
        0
      ],
      "rootAfter": [
        -0.11181496118443796,
        -0.1978031154792821,
        0
      ],
      "qualityBefore": "exact",
      "qualityAfter": "exact",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.020963309984942505,
          "jointBefore": [
            48.801868504225425,
            19.361444947536093,
            29.440423556689534
          ],
          "jointAfter": [
            43.180144860497464,
            10.725960994384504,
            34.16487721927068
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.039628468979117794,
          "jointBefore": [
            71.79382141669942,
            104.03141824027902,
            32.23759682357963
          ],
          "jointAfter": [
            71.50873453192335,
            101.57167657505092,
            28.352248689969894
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.7569955117238895,
          "weightAfter": 0.5633225936609507,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.013636874158220768,
          "jointBefore": [
            48.17616281611511,
            35.73314793443319,
            12.443014881682073
          ],
          "jointAfter": [
            57.50577820150954,
            50.544472426657265,
            5.250612421695401
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.03600027845259067,
          "jointBefore": [
            52.71634306076036,
            103.58447348900863,
            50.86813042824832
          ],
          "jointAfter": [
            56.071325943508555,
            113.80002453697266,
            59.439391946621924
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 0.9,
    "slope": -0.12,
    "minimumPeakSpeedMps": 5.576781042220047,
    "worst": {
      "time": 0.7666666666666667,
      "stepM": 0.04647317535183372,
      "rootBefore": [
        -0.14893152577303778,
        -0.16983676676475395,
        0
      ],
      "rootAfter": [
        -0.11181496118443796,
        -0.19780311547928198,
        0
      ],
      "qualityBefore": "exact",
      "qualityAfter": "exact",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.020963309984942544,
          "jointBefore": [
            48.801868504225396,
            19.36144494753594,
            29.440423556689534
          ],
          "jointAfter": [
            43.180144860497464,
            10.725960994384504,
            34.16487721927068
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.03962846897911782,
          "jointBefore": [
            71.79382141669942,
            104.03141824027902,
            32.23759682357963
          ],
          "jointAfter": [
            71.50873453192332,
            101.5716765750509,
            28.352248689969894
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.7569955117238895,
          "weightAfter": 0.5633225936609507,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.010981138754628774,
          "jointBefore": [
            49.36278469580963,
            51.51428370653743,
            2.1514990107286796
          ],
          "jointAfter": [
            57.51427647549997,
            60.940614981874745,
            5.1370318595329945
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.03600027845259067,
          "jointBefore": [
            52.71634306076036,
            103.58447348900863,
            50.86813042824835
          ],
          "jointAfter": [
            56.071325943508555,
            113.80002453697266,
            59.439391946621924
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 1.1,
    "slope": -0.12,
    "minimumPeakSpeedMps": 5.2614055878696435,
    "worst": {
      "time": 0.775,
      "stepM": 0.04384504656558037,
      "rootBefore": [
        -0.11181496118443796,
        -0.1978031154792821,
        0
      ],
      "rootAfter": [
        -0.14893152577303778,
        -0.1744632624060897,
        0
      ],
      "qualityBefore": "exact",
      "qualityAfter": "swing-adjusted",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.029084616307246826,
          "jointBefore": [
            43.180144860497464,
            10.725960994384504,
            34.16487721927068
          ],
          "jointAfter": [
            45.5672706231223,
            15.024860904147879,
            30.542409718974433
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.013488899813162075,
          "jointBefore": [
            71.50873453192335,
            101.57167657505092,
            28.352248689969894
          ],
          "jointAfter": [
            71.90127693334387,
            98.84617030577203,
            26.944893372428254
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.5633225936609507,
          "weightAfter": 0.3574705492049761,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.08988432572206653,
          "jointBefore": [
            55.45923514058592,
            36.13595307375872,
            17.612588713669517
          ],
          "jointAfter": [
            52.56377290635527,
            49.33077222658052,
            3.2330006797744124
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.07633467673343151,
          "jointBefore": [
            56.07132594350858,
            113.80002453697267,
            59.439391946621846
          ],
          "jointAfter": [
            44.44407361983721,
            111.90704549340316,
            67.46297187356598
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 0.9,
    "slope": 0.12,
    "minimumPeakSpeedMps": 4.124919819010158,
    "worst": {
      "time": 0.275,
      "stepM": 0.03437433182508465,
      "rootBefore": [
        0.14893152577303778,
        -0.23600787032274295,
        0
      ],
      "rootAfter": [
        0.14893152577303778,
        -0.2016335384976583,
        0
      ],
      "qualityBefore": "swing-adjusted",
      "qualityAfter": "partial-release",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.05834828187893628,
          "jointBefore": [
            61.78161640810673,
            80.36498903225831,
            18.583372624151664
          ],
          "jointAfter": [
            59.547860937675,
            69.47463390095186,
            9.92677296327708
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.11037675748657653,
          "jointBefore": [
            46.63297726383981,
            109.71600894768082,
            63.08303168384106
          ],
          "jointAfter": [
            57.98781640406445,
            114.99999999999997,
            57.01218359593559
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.8322279652704521,
          "weightAfter": 0.656977867548438,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.043244300899842616,
          "jointBefore": [
            47.871934461786594,
            10.905468883547247,
            36.96646557823944
          ],
          "jointAfter": [
            50.03807374093024,
            21.915875805771286,
            28.122197935158976
          ]
        },
        {
          "id": "HR",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.0959704730574628,
          "jointBefore": [
            63.236463855367795,
            86.6990165236293,
            23.46255266826163
          ],
          "jointAfter": [
            69.05401617723838,
            96.51969688879385,
            27.465680711555574
          ]
        }
      ]
    }
  },
  {
    "name": "Gallop",
    "factor": 1.1,
    "slope": 0,
    "minimumPeakSpeedMps": 4.074882880307474,
    "worst": {
      "time": 0.1,
      "stepM": 0.03395735733589561,
      "rootBefore": [
        0,
        -0.33429915951230393,
        0
      ],
      "rootAfter": [
        0,
        -0.3003418021764083,
        0
      ],
      "qualityBefore": "exact",
      "qualityAfter": "partial-release",
      "feet": [
        {
          "id": "FL",
          "weightBefore": 0,
          "weightAfter": 0,
          "stageBefore": "free",
          "stageAfter": "free",
          "targetStepM": 0.03722858966911813,
          "jointBefore": [
            21.117160511325682,
            114.80607426570866,
            93.68891375438298
          ],
          "jointAfter": [
            25.529088550821406,
            115.00000000000001,
            89.4709114491786
          ]
        },
        {
          "id": "FR",
          "weightBefore": 0.9868127593365262,
          "weightAfter": 0.9186468704803508,
          "stageBefore": "release",
          "stageAfter": "release",
          "targetStepM": 0.01159549479766805,
          "jointBefore": [
            29.980306221601953,
            37.806811471041335,
            67.7871176926433
          ],
          "jointAfter": [
            30.595048807762932,
            32.17436799107456,
            62.769416798837625
          ]
        },
        {
          "id": "HL",
          "weightBefore": 0.12848606056003198,
          "weightAfter": 0.3867991507343998,
          "stageBefore": "acquire",
          "stageAfter": "acquire",
          "targetStepM": 0.05223117314190229,
          "jointBefore": [
            4.089405813175548,
            79.86682680991395,
            83.95623262308982
          ],
          "jointAfter": [
            0.893404753155246,
            79.76533543253728,
            78.87193067938279
          ]
        },
        {
          "id": "HR",
          "weightBefore": 1,
          "weightAfter": 1,
          "stageBefore": "locked",
          "stageAfter": "locked",
          "targetStepM": 0.05416421568627461,
          "jointBefore": [
            48.25500347172007,
            102.06801785079723,
            53.81301437907714
          ],
          "jointAfter": [
            50.2206233114661,
            94.19146918685487,
            43.97084587538875
          ]
        }
      ]
    }
  }
]
```

## Next gate
Use trace to inspect individual phase and target discontinuities in native replay; coordinate with ART predictive-terrain/rider owner. Do not continue optimizing only aggregate metrics; require reduced peak, contact/mesh clearance and no new regressions. #826 remains divergent and needs LEAD review/rebase; no engine import, device timing or actual collision verified.
