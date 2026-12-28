export const grades=[
 {name:'流畅',short:'720p',height:720,shadow:1024,interval:.65,ratio:1,auto:60,min:.64,note:'低开销照明，精简远景，优先响应速度。'},
 {name:'均衡',short:'900p',height:900,shadow:2048,interval:.32,ratio:1,auto:60,min:.64,note:'金属反射与柔和阴影，适合长时间交火。'},
 {name:'高清',short:'1080p',height:1080,shadow:2560,interval:.145,ratio:1,auto:60,min:.67,ao:10,rays:6,glow:2,note:'实景 HDR 环境光、屏幕空间环境遮蔽、光晕。'},
 {name:'超高',short:'1440p',height:1440,shadow:3072,interval:.077,ratio:1.07,auto:55,min:.625,ao:16,rays:12,glow:3,reflect:.32,note:'体积光、动态雨尘、地面积水反射与近景细节。'},
 {name:'极致',short:'1800p',height:1800,shadow:4096,interval:.045,ratio:1.17,auto:55,min:.57,ao:24,rays:22,glow:4,reflect:.44,note:'精细接触阴影、更远物体细节和更密集的体积采样。'},
 {name:'超级写实',short:'4K',height:2160,shadow:4096,interval:.018,ratio:1.35,auto:55,min:.5,ao:32,rays:32,glow:5,reflect:.54,note:'最高材质与细节，动态反射、空气散射、全精度阴影。'}
];
export const limits=[30,60,90,120,0];

// Start at a sustainable pixel budget on high-DPI screens. Leave manual
// resolution alone. An underloaded renderer can subsequently climb to 100%.
export function startingScale(q,auto,physicalHeight,resolution=100){
 if(!auto||q<3||physicalHeight<=1300)return 1;
 const conf=grades[q],base=Math.min(physicalHeight*conf.ratio,conf.height)*resolution/100;
 const initial=q===3?1190:q===4?1270:1230;
 return Math.max(conf.min,Math.min(1,initial/base));
}
