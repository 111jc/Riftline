import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const result=await build({entryPoints:['lab/app.js'],bundle:true,write:false,minify:true,charset:'utf8',loader:{'.jpg':'dataurl','.wav':'dataurl','.mp3':'dataurl'}});
writeFileSync('命中反馈试验场.html',readFileSync('lab/index.html','utf8').replace('/*APP*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script')));
