// A new crowd can briefly stall a renderer while shaders and skin buffers
// upload. Never queue more states during that stall. Only a *new* peak of
// visible actors or previously unseen outfits can extend the drain window.
// A viewer cannot renew it by repeatedly crossing the same cover edge.
export class SnapshotFlow{
 constructor(hz){
  this.hz=hz;this.lag=0;this.peak=0;this.seen=0;this.warmUntil=0;
 }
 next(frame,queued,at){
  if(frame?.end)return 'send';
  if(queued>128*1024){
   this.lag++;
   return this.lag>this.hz&&at>=this.warmUntil?'close':'skip';
  }
  this.lag=0;
  if(frame?.actors){
   let seen=this.seen;
   for(const peer of frame.actors)seen|=1<<peer.actor;
   const count=frame.actors.length;
   if(count>=6&&(count>this.peak||seen!==this.seen))this.warmUntil=at+5000;
   this.peak=Math.max(this.peak,count);this.seen=seen;
  }
  return 'send';
 }
}
