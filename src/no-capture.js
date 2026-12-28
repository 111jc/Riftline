// Never constrain the desktop pointer in automated, hidden or debug sessions.
export const simulation=(typeof TEST!=='undefined'&&TEST)||globalThis.__RIFTLINE_NO_CAPTURE__===true||
 Boolean(globalThis.navigator?.webdriver)||/HeadlessChrome/i.test(globalThis.navigator?.userAgent||'');
export const canCapture=()=>!simulation&&!document.hidden&&document.hasFocus();
