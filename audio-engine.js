/* CINEMAFORGE Procedural Sound Bed
 * Creates a lightweight original ambient audio track with Web Audio.
 */
(()=>{"use strict";
async function start(spec={}){
 const ctx=new (window.AudioContext||window.webkitAudioContext)(),out=ctx.createMediaStreamDestination();await ctx.resume();
 const master=ctx.createGain();master.gain.value=.16;master.connect(out);
 const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.32;
 const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;
 const filter=ctx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=spec.weather==="rain"?3800:spec.scene==="ocean"?650:spec.scene==="forest"?1100:420;
 const gain=ctx.createGain();gain.gain.value=spec.weather==="rain"?.22:spec.weather==="wind"?.12:.07;
 noise.connect(filter);filter.connect(gain);gain.connect(master);noise.start();
 const osc=ctx.createOscillator(),og=ctx.createGain();osc.type="sine";osc.frequency.value=spec.scene==="city"?72:spec.scene==="space"?48:spec.scene==="ocean"?58:90;og.gain.value=spec.scene==="space"?.012:spec.scene==="city"?.018:.006;osc.connect(og);og.connect(master);osc.start();
 let closed=false;
 return {stream:out.stream,stop:async()=>{if(closed)return;closed=true;try{noise.stop();osc.stop();await ctx.close()}catch{}}};
}
window.CFAudio={start,version:"1.0.0"};
})();