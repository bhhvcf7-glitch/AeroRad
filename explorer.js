'use strict';
const byId=id=>document.getElementById(id);
const menu=byId('flight'), slider=byId('time'), canvas=byId('plot');
const current=()=>study.flights[Number(menu.value)];
study.flights.forEach((f,i)=>menu.add(new Option('Flight '+String(i+1).padStart(2,'0')+'   /   '+f.points.length+' readings',i)));
const names=['Training mean','Altitude · linear','Depth + magnetic · linear','Altitude · forest','Depth + magnetic · forest'];
for(const [i,[,mae,...rest]] of study.metrics.entries()){
 byId('bars').insertAdjacentHTML('beforeend','<div class="metric">'+names[i]+'<i style="width:'+mae*25+'%"></i><b>'+mae.toFixed(3)+'</b></div>');
 byId('scores').insertAdjacentHTML('beforeend','<tr><td>'+names[i]+'</td>'+[mae,...rest].map(v=>'<td>'+v.toFixed(3)+'</td>').join('')+'</tr>');
}
function draw(){
 const points=current().points, last=points.at(-1)[0], sample=points[slider.value];
 const w=canvas.clientWidth,h=canvas.clientHeight,ctx=canvas.getContext('2d');
 canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);
 const x=t=>30+t*(w-61)/last,y=v=>h-34-v*(h-46)/30;
 ctx.font='12px Arial';ctx.fillStyle='#546b7e';
 for(let j=0;j<=30;j+=5){
  ctx.fillText(j,3,y(j)+4);ctx.fillStyle='#e0e9ef';ctx.fillRect(30,y(j),w-61,1);ctx.fillStyle='#546b7e'
 }
 ctx.textAlign='center';
 const ticks=w<540?3:6;
 for(let j=0;j<=ticks;j++)ctx.fillText((last*j/ticks/60).toFixed(1)+'m',x(last*j/ticks),h-6);
 ctx.fillRect(x(sample[0]),10,1,h-42);
 for(const k of [2,6]){
  ctx.strokeStyle=ctx.fillStyle=k===2?'#087e80':'#df7326';
  ctx.lineWidth=k===2?1.6:2.4;ctx.beginPath();
  points.forEach((row,j)=>{
   if(!j||row[0]-points[j-1][0]>90)ctx.moveTo(x(row[0]),y(row[k]));
   else ctx.lineTo(x(row[0]),y(row[k]));
   ctx.fillRect(x(row[0])-1,y(row[k])-1,2,2);
  });
  ctx.stroke();ctx.beginPath();ctx.arc(x(sample[0]),y(sample[k]),5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke();
 }
 const [t,a,r,d,,,p]=sample;
 byId('readout').innerHTML=[['Elapsed · min',t/60],['Altitude · km',a],['Depth · g/cm²',d],['Recorded · µSv/h',r],['Predicted · µSv/h',p]].map(([label,v])=>'<div>'+label+'<b>'+v.toFixed(2)+'</b></div>').join('');
}
function choose(){
 const f=current();
 slider.max=f.points.length-1;slider.value=Math.floor(f.points.length/2);
 byId('summary').textContent='Integrated dose: '+(f.seconds?f.dose.toFixed(2)+' µSv':'—')+'  ·  Observed time: '+(f.seconds/60).toFixed(1)+' min';
 draw();
}
canvas.onclick=e=>{
 const a=current().points,t=(e.offsetX-30)/(canvas.clientWidth-61)*a.at(-1)[0];
 slider.value=a.reduce((i,row,j)=>Math.abs(row[0]-t)<Math.abs(a[i][0]-t)?j:i,0);
 draw();
};
byId('export').onclick=()=>{
 const a=document.createElement('a');a.download='AeroRad-flight-'+(+menu.value+1)+'.csv';
 a.href=URL.createObjectURL(new Blob(['elapsed_s,alt_km,rate_usv_h,depth_g_cm2,abs_mag_lat_deg,cutoff_GV,oof_usv_h\n'+current().points.join('\n')],{type:'text/csv'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
slider.oninput=draw;menu.onchange=choose;window.addEventListener('resize',draw);choose();
