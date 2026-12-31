(()=>{
const $=id=>document.getElementById(id);
const flight=$('flight'),slider=$('cursor'),canvas=$('trace');
const selected=()=>study.flights[+flight.value];
study.flights.forEach((f,i)=>flight.add(new Option('رحلة '+(i+1)+' · '+f.points.length+' قراءة',i)));
$('scores').innerHTML=study.metrics.map(([name,...v])=>'<tr><td>'+name+'</td>'+v.map(x=>'<td>'+x.toFixed(3)+'</td>').join('')+'</tr>').join('');
const [diff,lo,hi]=study.interval.map(x=>x.toFixed(2));
$('interval').textContent='مقارنة بغابة الارتفاع وحده، انخفض متوسط الخطأ لكل رحلة بمقدار '+diff+' µSv/h. النطاق المئيني ٩٥٪ من ١٠ آلاف إعادة سحب للرحلات هو '+lo+' إلى '+hi+' µSv/h. يصف هذا تباين العينة مع تثبيت التنبؤات.';
function draw(){
 const f=selected(),rows=f.points,i=+slider.value;
 const [t,h,r,d,l,g,p]=rows[i];
 $('details').textContent='الدقيقة '+(t/60).toFixed(1)+' · ارتفاع '+h.toFixed(2)+' km · عمق '+d+' g/cm² · خط عرض مغناطيسي مطلق '+l+'° · صلابة القطع '+g+' GV · المسجّل '+r.toFixed(2)+' µSv/h · المتوقع '+p.toFixed(2)+' µSv/h';
 const W=canvas.clientWidth,H=240,ctx=canvas.getContext('2d');
 canvas.style.height=H+'px';canvas.width=2*W;canvas.height=2*H;ctx.scale(2,2);
 const last=rows.at(-1)[0],X=t=>34+(W-52)*t/(last||1),Y=v=>204-6*v;
 ctx.font='12px Arial';ctx.fillStyle='#a3bdcd';
 for(let j=0;j<=30;j+=5){
  ctx.fillText(j,7,Y(j)+4);ctx.fillRect(33,Y(j),W-50,.3)
 }
 ctx.fillText('0 min',32,227);ctx.fillText((last/60).toFixed(1)+' min',W-68,227);
 for(const k of [2,6]){
  ctx.strokeStyle=ctx.fillStyle=k===2?'#63e0da':'#ffc372';ctx.lineWidth=k===2?1.2:2;ctx.beginPath();
  rows.forEach((v,j)=>{
   if(!j||v[0]-rows[j-1][0]>90)ctx.moveTo(X(v[0]),Y(v[k]));
   else ctx.lineTo(X(v[0]),Y(v[k]));
   ctx.fillRect(X(v[0])-1,Y(v[k])-1,2,2)
  });
  ctx.stroke();ctx.beginPath();ctx.arc(X(t),Y(rows[i][k]),4,0,2*Math.PI);ctx.fill()
 }
 ctx.fillStyle='#fff9';ctx.fillRect(X(t),14,1,194)
}
function refresh(){
 const f=selected();
 slider.max=f.points.length-1;slider.value=Math.floor(f.points.length/2);
 $('dose').textContent=f.seconds?f.dose.toFixed(2)+' µSv':'—';
 $('duration').textContent=(f.seconds/60).toFixed(1)+' min';
 $('mae').textContent=(f.points.reduce((s,v)=>s+Math.abs(v[2]-v[6]),0)/f.points.length).toFixed(2)+' µSv/h';
 draw()
}
$('exportFlight').onclick=()=>{
 const a=document.createElement('a');a.download='flight-'+(+flight.value+1)+'.csv';
 a.href=URL.createObjectURL(new Blob(['elapsed_s,alt_km,rate_usv_h,depth_g_cm2,abs_mag_lat_deg,cutoff_GV,oof_usv_h\n'+selected().points.join('\n')],{type:'text/csv'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
flight.onchange=refresh;slider.oninput=draw;window.addEventListener('resize',draw);refresh()
})();
