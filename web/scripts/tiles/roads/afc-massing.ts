// Stepped roofs inside the approved AFC rings. Levels are NAVD88 medians of USGS 3DEP
// B3 (2018) roof returns; see docs/log/afc-tower-detail/README.md. Outlines are fitted
// to the same returns and held to the approved OSM ring wherever the two coincide.
export type Block={name:string;tower:0|1|2;ring:number[][];base:number;roof:number};

export const blocks:Block[]=[
  {name:'east core',tower:0,base:303.6,roof:376.8,ring:[[2261.8,-10323.42],[2265.95,-10306.89],
    [2284.6,-10296.03],[2301.11,-10323.67],[2305.5,-10331.03],[2286.81,-10342.24],[2270.45,-10337.97]]},
  {name:'east shoulder north',tower:0,base:303.6,roof:370.8,ring:[[2286.81,-10342.24],[2305.5,-10331.03],
    [2314.12,-10345.47],[2312.69,-10352.81],[2289.65,-10347.45]]},
  {name:'east shoulder south',tower:0,base:303.6,roof:370.8,ring:[[2265.95,-10306.89],[2262.28,-10301.38],
    [2268.57,-10279.31],[2275.74,-10281.2],[2284.6,-10296.03]]},
  // The lobes and bridges are the only parts outside the approved rings.
  {name:'lobe west',tower:0,base:300,roof:347.6,ring:[[2259.7,-10316],[2263.4,-10317],[2265.95,-10306.89],
    [2264.5,-10301.8],[2261.9,-10301],[2259.7,-10309.5]]},
  {name:'lobe north',tower:0,base:300,roof:347.6,ring:[[2274.7,-10339.1],[2276.3,-10344.6],[2282.4,-10347.9],
    [2289.65,-10347.45],[2286.81,-10342.24]]},
  {name:'lobe east',tower:0,base:300,roof:347.6,ring:[[2312.69,-10352.81],[2316,-10353],[2316.5,-10346.6],[2314.12,-10345.47]]},
  {name:'north roof',tower:1,base:303.6,roof:347.8,ring:[]},
  {name:'north penthouse',tower:1,base:347.8,roof:353.5,ring:[[2284.5,-10401.5],[2293.8,-10402],[2298.3,-10378],
    [2310.2,-10366.2],[2310.7,-10364.07],[2293.3,-10359.91]]},
  {name:'south roof',tower:2,base:303.6,roof:347.8,ring:[[2261.23,-10260.06],[2253.4,-10290.85],[2193.11,-10299.67],[2177.61,-10273.79]]},
  {name:'south penthouse',tower:2,base:347.8,roof:353.5,ring:[[2203.7,-10286.5],[2254.2,-10287.7],[2259.6,-10266.5],
    [2247.5,-10268.6],[2221.9,-10272.8],[2205,-10275.6]]},
];

// Roof from the same returns. The underside is ESTIMATED: eleven glazing rows of an estimated 1.85 m
// counted down from the parapet in two photographs, good to about one row.
export const bridgeRoof=355, bridgeUnderside=335.7;
export const bridges=[
  {name:'east to north',ring:[[2293.3,-10359.91],[2310.7,-10364.07],[2311.2,-10352.46],[2293,-10348.23]]},
  {name:'east to south',ring:[[2261.9,-10300],[2254.4,-10286.93],[2260.6,-10262.54],[2268.57,-10279.31]]},
];

// ESTIMATED profile. The survey has no returns from the sloped glass. The width is the
// 7 m gap in the core roof; the tip is 82.5 m above the measured 301.4 m deck, which
// agrees with two photographs and stays under the approved 386.1 m maximum.
export const ridge={front:[2266.13,-10330.7],back:[2295,-10313.6],width:7,eave:378.4,tip:383.9};

// Sloped glass north of the South Tower wall, from measured returns.
export const atrium={low:[[2198.67,-10308.96],[2250.73,-10301.35]],high:[[2193.11,-10299.67],[2253.4,-10290.85]],eave:310.2,head:317.5};
