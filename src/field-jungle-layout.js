// The creek runs east/west. The position and half width helpers are shared
// with the terrain shader's bank mask, separate from the upper bridge routes.
export const jungleStream=x=>4.1*Math.sin((x+9)*.061)-3.16*Math.cos((x-3)*.145)+2;
export const jungleWidth=x=>3.62+.68*Math.sin(x*.102);
export const jungleWater=(x,z)=>Math.abs(z-jungleStream(x))<=jungleWidth(x);
export const jungleLayout={
  name:'翡翠雨林',subtitle:'CANOPY',theme:'jungle',bound:76,spawn:[0,61],exit:[-14,-65],
  teams:[
    [[0,61],[-8,63],[9,62],[-15,59],[17,59],[-20,66],[20,66],[2,70]],
    [[0,-61],[-8,-63],[9,-62],[-16,-58],[18,-59],[-22,-66],[20,-67],[3,-70]]
  ],
  sites:[[-33,19],[4,-8],[31,-36]],
  vehicles:[[7,55,.08],[-6,54,-.11],[39,57,.1]],
  loot:[[-16,44],[16,41],[42,29],[-40,26],[-25,11],[34,-6],[-48,-12],[-19,-17],[42,-27],[22,-43],[-31,-38],[-5,-52]],
  barrels:[[-10,38],[16,32],[-28,26],[-40,10],[26,19],[47,25],[-5,9],[14,-13],[-29,-16],[-53,-23],[35,-27],[-21,-37],[30,-49],[4,-46],[59,11],[-44,38]],
  enemies:[[3,29],[-28,20],[24,21],[-39,12],[13,11],[41,10],[-16,-5],[32,-13],[-31,-12],[46,-16],[-55,-27],[9,-29],
    [24,-35],[-28,-38],[45,-43],[-6,-44],[13,-54],[-23,-54],[49,35],[-58,22]]
};
