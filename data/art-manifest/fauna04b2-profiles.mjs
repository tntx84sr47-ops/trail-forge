// FAUNA-04B.2 authored profiles in metres, not measured zoological dimensions.
export function birdProfileB2(kind){
 const p={
 crane:{body:[.57,.14,.155],height:.78,neck:[[0,.82,.20],[0,.99,.25],[0,1.16,.22],[0,1.27,.25]],head:[.049,.057,.08],bill:[[0,1.27,.31],[0,1.27,.40],[0,1.265,.455]],billR:[.018,.011,.002],span:1.87,chord:.31,tail:.19,leg:.65,coat:[.43,.43,.41],tip:[.10,.10,.095],billColor:[.26,.24,.21],legColor:[.18,.17,.16],type:"wader",period:.86},
 flamingo:{body:[.50,.132,.142],height:.80,neck:[[0,.85,.18],[0,.98,.29],[0,1.17,.25],[0,1.32,.15],[0,1.42,.23]],head:[.044,.054,.072],bill:[[0,1.42,.28],[0,1.41,.33],[0,1.36,.365],[0,1.32,.37]],billR:[.026,.024,.018,.010],span:1.54,chord:.27,tail:.125,leg:.68,coat:[.88,.64,.62],tip:[.11,.045,.055],billColor:[.66,.41,.36],legColor:[.65,.24,.27],type:"wader",period:.72},
 peacock:{body:[.53,.145,.16],height:.43,neck:[[0,.48,.18],[0,.62,.22],[0,.76,.25]],head:[.045,.049,.066],bill:[[0,.76,.30],[0,.757,.345],[0,.75,.375]],billR:[.017,.009,.002],span:1.14,chord:.26,tail:.28,leg:.27,coat:[.035,.17,.23],tip:[.22,.13,.06],billColor:[.34,.30,.24],legColor:[.32,.28,.21],type:"ground",period:.68},
 bird:{body:[.155,.044,.053],height:.105,neck:[[0,.125,.05],[0,.154,.074]],head:[.032,.034,.035],bill:[[0,.154,.10],[0,.154,.12],[0,.151,.137]],billR:[.010,.006,.0015],span:.29,chord:.071,tail:.067,leg:.055,coat:[.31,.24,.15],tip:[.095,.067,.040],billColor:[.26,.18,.11],legColor:[.25,.19,.15],type:"song",period:.24,foot:{radius:.0035,width:.010,length:.024,height:.0035,tipHeight:.0025,back:.004,seatY:.004,seatZ:.003}}
 }[kind];if(!p)throw Error("B2 kind");return p;
}
