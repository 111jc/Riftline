// The headless simulation and the older mesh tools don't load graphics
// archives. Only the two playable clients register a V4 actor factory.
let factory=null;
export function installOperators(create){factory=create}
export function currentOperators(){return factory}
