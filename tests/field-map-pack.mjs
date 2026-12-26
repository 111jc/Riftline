// Optional regeneration of offline zone textures. Runtime reads only inline
// WebP bytes. Run from Riftline; add --download to fetch the original CC0 maps.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
const names={
  snow_01:'Rob Tuytel',snow_05:'Rob Tuytel',sandstone_blocks_05:'Rob Tuytel',
  cobblestone_pavement:'Charlotte Baglioni',sand_01:'Rob Tuytel',
  metal_plate_03:'Charlotte Baglioni',hangar_concrete_floor:'Dimitrios Savva'
};
const dir='tests/field-map-source';
mkdirSync(dir,{recursive:true});
const bank={},credits=['// New map surfaces from Poly Haven, CC0. https://polyhaven.com/license'];
for(const [name,author] of Object.entries(names)){
  credits.push('// https://polyhaven.com/a/'+name+' — '+author);
  const out=bank[name]={};
  for(const key of ['diff','nor_gl','arm']){
    const asset=name+'_'+key;
    const file=dir+'/'+asset+'.jpg';
    if(!existsSync(file)&&process.argv.includes('--download')){
      const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'+name+'/'+asset+'_1k.jpg';
      execFileSync('curl',['-fsSL','--max-time','35','--retry','1',url,'-o',file]);
    }
    if(!existsSync(file)&&key==='arm'){console.warn('No ARM map: '+name);continue;}
    const pixels=key==='arm'?512:1024;
    const bytes=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-vf','scale='+pixels+':'+pixels+':flags=lanczos',
      '-quality',key==='diff'?'88':key==='arm'?'82':'90','-pix_fmt','yuv420p','-frames:v','1','-f','webp','-'],{maxBuffer:1024*1024*6});
    console.log(asset,bytes.length);
    out[key]='data:image/webp;base64,'+bytes.toString('base64');
  }
}
writeFileSync('src/field-zone-textures.js',credits.join('\n')+'\nexport default '+JSON.stringify(bank)+';\n');

