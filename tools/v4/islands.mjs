import {soleIndices} from './sole.mjs';
export function components(index,points){
  const size=points.length/3,parent=Uint32Array.from({length:size},(_,i)=>i);
  function find(i){
    let j=i;
    while(parent[j]!==j)j=parent[j];
    while(parent[i]!==i){const k=parent[i];parent[i]=j;i=k;}
    return j;
  }
  for(let i=0;i<index.length;i+=3){
    const a=find(index[i]),b=find(index[i+1]),c=find(index[i+2]);
    parent[b]=a;parent[c]=a;
  }
  const groups=new Map();
  for(let i=0;i<size;i++){
    const root=find(i);
    if(!groups.has(root))groups.set(root,[]);
    groups.get(root).push(i);
  }
  return [...groups.values()];
}

// The workshop builds isolated stitched threads, laces and eyelets as tubes.
// They are cheaper to classify by connected topology than by fragile colours.
const bootFine=new Set([24,56,63,84,116,133,203,444,684]);
export function classify(index,points,name,t,source){
  const n=points.length/3,classes=new Uint8Array(n),lock=new Uint8Array(n);
  const boot=name==='Boots';
  const anchors=boot?soleIndices(source):null;
  const groups=components(index,points),cap=new Uint8Array(n);
  for(const g of groups){
    const thread=g.length<=10&&!name.startsWith('Carbine');
    let kind=0;
    if(t===0&&(thread||boot&&bootFine.has(g.length)))kind=1;
    if(t>0&&(thread||boot&&g.length===116))kind=2;
    if(t===2&&boot&&g.length<240){
      // Keep projecting outsole lugs. Coiled thread and eyelets are subpixel.
      if(g.length<40||g.length>60||points[g[0]*3+1]>.045)kind=2;
    }
    if(t===2&&name==='Kneepads'&&(g.length<120||g.length===1666||g.length===1504))kind=2;
    if(t===2&&name==='Pockets'&&g.length<200)kind=2;
    if(t===2&&name==='Gloves'&&g.length<65)kind=2;
    if(anchors&&g.some(i=>anchors.has(i)))kind=0;
    if(boot&&t===1&&g.length===60&&g.some(i=>points[3*i+1]<.02&&points[3*i+2]>.054&&points[3*i+2]<.093)){
      // These chevron edges straddle the first toe weights. Preserve them
      // to avoid collapsing a flexing outsole fan to a straight line.
      kind=1;
    }
    if(kind)for(const i of g)classes[i]=kind;
    if(thread&&kind===1&&(g.length===8||g.length===10)){
      for(let k=0;k<g.length;k++)cap[g[k]]=1+Number(k>=g.length/2);
    }
  }
  const selected=[],fixed=[];
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    if(classes[a]===0)selected.push(a,b,c);
    else if(classes[a]===1&&(!cap[a]||cap[a]!==cap[b]||cap[a]!==cap[c]))fixed.push(a,b,c);
    if(boot&&t===0&&(anchors.has(a)||anchors.has(b)||anchors.has(c)))lock[a]=lock[b]=lock[c]=1;
  }
  if(boot)for(const i of anchors)lock[i]=1;
  if(!selected.length&&!fixed.length)return {selected:index,fixed,lock};
  return {selected:new Uint32Array(selected),fixed,lock};
}

