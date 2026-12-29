// Identify the actual rendered garment and sub-part contributing the lowest
// point. Run after the action sweep to isolate problematic postures.
import {Scene,Vector3} from 'three';
import {options,runtime,bodyMeshes,select,csv,round,poseState} from './v4-qa-lib.mjs';
const {V4_LIST,V4_ACTIONS,createV4Actor,sampleTraversal,disposeIdleV4}=await runtime();
const scene=new Scene(),v=new Vector3(),rows=[];
for(const e of select(V4_LIST,'id',options.actors)){
  const m=createV4Actor(scene,{actor:e.index},43,0,null,{lod:options.lod||'near'});await m.ready;
  for(const a of select(V4_ACTIONS,'name',options.actions||'Down,Prone,Rifle_Prone,Crawl,Rifle_Crawl,GetUp,Rifle_GetUp,Slide,Rifle_Slide')){
    const low=new Map(),count=Number(options.samples||11);
    for(let f=0;f<count;f++){
      const phase=f/(count-1),t=sampleTraversal(a.name,phase);
      m.root.position.set(0,t?.y??0,t?.z??0);
      m.update(0,poseState(a,phase));m.root.updateMatrixWorld(true);
      for(const mesh of bodyMeshes(m.rig)){
        const g=mesh.geometry,groups=g.userData.parts||[],idx=g.index?.array;
        const visit=(label,start,end)=>{
          let y=0,vertex=0;
          for(let i=start;i<end;i++){
            const k=groups.length&&idx?idx[i]:i;
            mesh.getVertexPosition(k,v).applyMatrix4(mesh.matrixWorld);
            if(v.y<y){y=v.y;vertex=k;}
          }
          if(y>=-.001||low.get(label)?.minY<=y*1000)return;
          mesh.getVertexPosition(vertex,v).applyMatrix4(mesh.matrixWorld);
          low.set(label,{actor:e.id,clip:a.name,phase:round(phase,6),label,minY:round(y*1000),x:round(v.x*1000),z:round(v.z*1000),vertex});
        };
        if(!groups.length)visit(mesh.name,0,g.attributes.position.count);
        else for(const part of groups)visit('kit/'+part.name,part.start,part.start+part.count);
      }
    }
    rows.push(...[...low.values()].sort((a,b)=>a.minY-b.minY));
  }
  m.dispose();csv('floor-parts.csv',rows);
  console.log(e.id,rows.length);
}
disposeIdleV4();
