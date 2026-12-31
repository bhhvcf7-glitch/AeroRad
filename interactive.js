(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ar = document.documentElement.lang === 'ar';
  const tr = (en, arabic) => ar ? arabic : en;
  const menu = $('flight');
  const cursor = ar ? $('cursor') : $('time');
  const chart = ar ? $('trace') : $('plot');
  const flight = () => study.flights[+menu.value].points;
  const fmt = v => v.toFixed(2);
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  $('replay').innerHTML = `
    <div class="toolbar">
      <button id="play"></button>
      <button id="restart" title="${tr('Return to first reading','أول قراءة')}">↺ ${tr('Reset','البداية')}</button>
      <select id="speed" aria-label="${tr('Playback speed','سرعة العرض')}" dir="ltr">
        <option>0.5×</option><option selected>1×</option><option>2×</option><option>4×</option>
      </select>
      <span id="counter" dir="ltr"></span>
    </div>
    <canvas id="profile" dir="ltr" aria-label="${tr('Altitude profile in kilometres over elapsed time','الارتفاع بالكيلومترات مع مرور الزمن')}"></canvas>
    <div class="telemetry"></div>
    <div class="under"><small>${tr('Time compressed · Gaps over 90 s are skipped.','عرض مسرّع · نتخطّى الفجوات الأطول من ٩٠ ثانية.')}</small>
    <a href="#scenario" id="transfer">${tr('Simulate this reading ↓','جرّبي هذه القراءة في المحاكاة ↓')}</a></div>`;

  const profile = $('profile');
  const plane = new Path2D('M20 -1 Q17 -4 10 -4 L5 -4 L-8 -15 L-12 -15 L-6 -4 L-14 -4 L-19 -9 L-22 -9 L-20 0 L-22 9 L-19 9 L-14 4 L-6 4 L-12 15 L-8 15 L5 4 L10 4 Q17 4 20 1 Z');
  let frame = 0, lastClock = 0, progress = 0, scene;
  const telemetry = document.querySelector('#replay .telemetry');
  const fields = [tr('Altitude','الارتفاع'), tr('Recorded','المسجّل'), tr('Predicted','المتوقع'), tr('Dose so far','الجرعة حتى الآن')];
  telemetry.innerHTML = fields.map(label=>'<div>'+label+'<bdi dir="ltr"></bdi></div>').join('');
  const values = [...telemetry.querySelectorAll('bdi')];

  // Cache the path, grid and elapsed-dose integrals. Animated frames only move the marker.
  function prepare() {
    const rows = flight(), w = profile.clientWidth, h = profile.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const back = document.createElement('canvas');
    back.width = profile.width = w*scale;
    back.height = profile.height = h*scale;
    const ctx = back.getContext('2d');
    ctx.scale(scale,scale);
    const x = t => 42 + (w-66)*t/rows.at(-1)[0];
    const y = alt => h-33 - (alt-8)*(h-64)/4.2;
    ctx.font='11px monospace';ctx.fillStyle='#b2c9da';
    for(const alt of [8,9,10,11,12]){
      ctx.fillText(alt,9,y(alt)+4);
      ctx.fillStyle='#bfdcff25';ctx.fillRect(34,y(alt),w-54,1);ctx.fillStyle='#b2c9da';
    }
    ctx.fillText('km',8,16);
    ctx.textAlign='center';
    const count=w<500?3:6;
    for(let i=0;i<=count;i++){
      const t=rows.at(-1)[0]*i/count;
      ctx.fillText(Math.round(t/60)+'m',x(t),h-8);
    }
    const dose=[0];
    ctx.beginPath();
    rows.forEach(([t,a,r],j)=>{
      const dt=j?t-rows[j-1][0]:0;
      if (dt>90 || !j) ctx.moveTo(x(t),y(a));
      else ctx.lineTo(x(t),y(a));
      if (j) dose.push(dose[j-1]+(dt<=90?(rows[j-1][2]+r)*dt/7200:0));
    });
    ctx.strokeStyle='#65dedd';ctx.lineWidth=2;ctx.stroke();
    scene={back,x,y,dose,scale};
    sync();
  }

  function marker(i) {
    const {back,x,y,scale}=scene;
    const rows=flight(), j=clamp(Math.floor(i),0,rows.length-1), a=rows[j], b=rows[j+1] || a;
    const f=b[0]-a[0]>90 ? 0 : i-j;
    const px=x(a[0]+(b[0]-a[0])*f), py=y(a[1]+(b[1]-a[1])*f);
    const ctx=profile.getContext('2d');
    ctx.drawImage(back,0,0);ctx.save();ctx.scale(scale,scale);
    ctx.fillStyle='#00142155';ctx.fillRect(px,0,profile.clientWidth-px,profile.clientHeight-23);
    ctx.fillStyle='#83ebea90';ctx.fillRect(px,15,1,profile.clientHeight-39);
    ctx.translate(px,py);
    ctx.rotate(clamp((a[1]-b[1])*1.1,-.45,.45));
    ctx.scale(.82,.82);
    ctx.fillStyle='white';ctx.shadowBlur=11;ctx.shadowColor='#83ebea';ctx.fill(plane);
    ctx.restore();
  }

  function sync() {
    const j=+cursor.value, rows=flight(), [t,a,r,,,,p]=rows[j];
    $('counter').textContent=(j+1)+' / '+rows.length+'  ·  '+(t/60).toFixed(1)+' min';
    [fmt(a)+' km',fmt(r)+' µSv/h',fmt(p)+' µSv/h',fmt(scene.dose[j])+' µSv'].forEach((v,i)=>values[i].textContent=v);
    marker(j);
  }
  function setReading(i) {
    cursor.value=i;
    cursor.oninput();
    sync();
  }
  function pause() {
    cancelAnimationFrame(frame);frame=0;
    $('play').textContent=+cursor.value===+cursor.max ? tr('▶︎ Replay','▶︎ إعادة العرض') : tr('▶︎ Play','▶︎ تشغيل');
  }
  function tick(now) {
    const max=+cursor.max;
    progress=Math.min(max,progress+clamp(now-lastClock,0,120)*parseFloat($('speed').value)*max/24000);
    lastClock=now;
    if (Math.floor(progress)!==+cursor.value) setReading(Math.floor(progress));
    marker(progress);
    if (progress>=max) pause();
    else frame=requestAnimationFrame(tick);
  }
  function play() {
    if(frame) return pause();
    if (+cursor.value===+cursor.max) setReading(0);
    progress=+cursor.value; lastClock=performance.now();
    $('play').textContent=tr('Ⅱ Pause','Ⅱ إيقاف مؤقت');
    frame=requestAnimationFrame(tick);
  }
  $('play').onclick=play;
  $('restart').onclick=()=>{setReading(0);pause()};
  $('launch').onclick=()=>{pause();setReading(0);play()};
  menu.addEventListener('change',()=>{prepare();setReading(0);pause()});
  cursor.addEventListener('input',()=>{pause();sync()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',prepare);
  chart.onclick=null;
  for(const el of [profile,chart]){
    const seek=e=>{
      const rect=el.getBoundingClientRect(), rows=flight();
      const [left,pad]=el===profile?[42,66]:ar?[34,52]:[30,61];
      const t=(e.clientX-rect.left-left)/(rect.width-pad)*rows.at(-1)[0];
      const j=rows.reduce((best,row,k)=>Math.abs(row[0]-t)<Math.abs(rows[best][0]-t)?k:best,0);
      setReading(j);pause();
    };
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);seek(e)};
    el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))seek(e)};
  }
  prepare();pause();

  // Scenario estimates are produced by a separate forest fitted on all retained rows.
  const readings=study.flights.flatMap(f=>f.points);
  const knobs=[
    ['height',tr('Altitude','الارتفاع'),'km',8.01,12.19],
    ['latitude',tr('Absolute magnetic latitude','خط العرض المغناطيسي المطلق'),'°',22.93,80.42],
    ['rigidity',tr('Cutoff rigidity','صلابة القطع المغناطيسي'),'GV',0,10.52]
  ];
  $('scenario').innerHTML=`
    <div class="label"><i></i>${tr('02 &nbsp; / &nbsp; Interactive simulator','محاكاة تفاعلية')}</div>
    <h2>${tr('What if you flew higher?','ماذا لو حلّقتِ على ارتفاع أعلى؟')}</h2>
    <p>${tr('Move a slider to test a scenario. Pin your estimate, then change one setting to see the difference.','حرّكي المؤشرات لتجربة ظروف مختلفة. ثبّتي النتيجة وغيّري عاملًا واحدًا لمقارنة التقديرين.')}</p>
    <div class="simGrid">
      <div class="inputs">
        ${knobs.map(([id,label,unit,min,max])=>`<label for="${id}">${label}<bdi dir="ltr" id="${id}Val"></bdi></label>
        <input id="${id}" dir="ltr" type="range" min="${min}" max="${max}" step="0.01">`).join('')}
        <div class="toolbar">
          <button id="pin">${tr('Pin estimate','تثبيت التقدير')}</button>
          <button id="restore">${tr('Reset','إعادة ضبط')}</button>
        </div>
      </div>
      <div class="forecast">
        <div>${tr('Estimated dose rate','معدل الجرعة المقدّر')}</div>
        <div id="estimate" dir="ltr"></div>
        <div id="delta" aria-live="polite"></div>
        <canvas id="sensitivity" dir="ltr" aria-label="${tr('Predicted rate over altitude at fixed magnetic inputs','تغيّر التقدير مع الارتفاع عند تثبيت العوامل المغناطيسية')}"></canvas>
        <div id="support"></div>
      </div>
    </div>
    <details><summary>${tr('How to interpret the curve','كيف تقرئين المنحنى؟')}</summary>
    <p>${tr('The curve varies altitude while keeping both magnetic inputs fixed. The 120-tree forest here was fitted on all 5,970 readings. Its estimates differ from the held-out predictions above. Nearby readings are within 0.25 km, 3° and 0.5 GV. Magnetic inputs are related, so some combinations may be unrealistic. This is an exploration of the model, not a personal dose estimate.','يوضّح المنحنى أثر تغيير الارتفاع مع تثبيت العاملين المغناطيسيين. درّبنا نموذج المحاكاة المؤلف من ١٢٠ شجرة على كل القراءات، لذا قد يختلف عن تنبؤات اختبار الرحلات. نعدّ القراءة قريبة إذا لم تتجاوز الفروق ٠٫٢٥ كم و٣ درجات و٠٫٥ جيجافولت. العاملان المغناطيسيان مترابطان، وبعض التركيبات قد تكون غير واقعية. المحاكاة تعليمية ولا تقدّر الجرعة الشخصية.')}</p></details>`;

  const controls=knobs.map(([id])=>$(id));
  const initial=[10.06,40.15,4.22];
  let reference,curve=[],key='';
  const getInput=()=>controls.map(c=>Number(c.value));
  const estimate=([h,l,g])=>forestRate([columnDepth(h),l,g]);
  function plotCurve(inputs,rate) {
    const [h,l,g]=inputs, tag=l+'/'+g;
    if(tag!==key){
      key=tag;
      curve=Array.from({length:121},(_,j)=>estimate([8.01+4.18*j/120,l,g]));
    }
    const el=$('sensitivity'),w=el.clientWidth,H=el.clientHeight,ctx=el.getContext('2d');
    el.width=w*2;el.height=H*2;ctx.scale(2,2);
    const top=Math.ceil(Math.max(...curve,rate,1));
    const x=a=>28+(a-8.01)/4.18*(w-56),y=v=>H-26-v/top*(H-40);
    ctx.font='11px monospace';ctx.fillStyle='#a8c9da';
    for(const n of [0,top/2,top]){
      ctx.fillText(n,0,y(n)+3);ctx.fillRect(26,y(n),w-48,.4);
    }
    ctx.textAlign='center';
    for(const a of [8.01,10,12.19])ctx.fillText(a.toFixed(1)+' km',x(a),H-6);
    ctx.beginPath();
    curve.forEach((v,j)=>ctx.lineTo(x(8.01+4.18*j/120),y(v)));
    ctx.lineWidth=2;ctx.strokeStyle='#7de5e4';ctx.stroke();
    ctx.fillStyle='#ffbe77';ctx.fillRect(x(h),10,1,H-36);
    ctx.beginPath();ctx.arc(x(h),y(rate),5,0,Math.PI*2);ctx.fill();
  }
  function predict(){
    const inputs=getInput(),rate=estimate(inputs);
    const [h,l,g]=inputs;
    knobs.forEach(([id,,unit],i)=>$(id+'Val').textContent=fmt(inputs[i])+' '+unit);
    $('estimate').innerHTML=fmt(rate)+' <small>µSv/h</small>';
    const delta=rate-reference.rate;
    const unit=v=>'<bdi dir="ltr">'+v+' µSv/h</bdi>';
    $('delta').innerHTML=tr('Pinned ','المثبّت ')+unit(fmt(reference.rate))+'  ·  '+tr('Change ','الفرق ')+unit((delta>0?'+':'')+fmt(delta));
    $('delta').title=reference.inputs.join(' / ');
    const n=readings.filter(row=>Math.abs(row[1]-h)<=.25&&Math.abs(row[4]-l)<=3&&Math.abs(row[5]-g)<=.5).length;
    $('support').textContent=n+tr(' nearby readings',' قراءة قريبة')+(n<20?tr(' · Sparse data. Treat with caution.',' · البيانات محدودة، فسّري التقدير بحذر.'):'');
    $('support').classList.toggle('warning',n<20);
    plotCurve(inputs,rate);
  }
  function pin(){
    const inputs=getInput();
    reference={inputs,rate:estimate(inputs)};
    predict();
  }
  function loadScenario(inputs){
    controls.forEach((c,j)=>c.value=inputs[j]);
    pin();
  }
  const sensitivity=$('sensitivity');
  function changeAltitude(e){
    const rect=sensitivity.getBoundingClientRect();
    controls[0].value=8.01+4.18*clamp((e.clientX-rect.left-28)/(rect.width-56),0,1);
    predict();
  }
  sensitivity.onpointerdown=e=>{sensitivity.setPointerCapture(e.pointerId);changeAltitude(e)};
  sensitivity.onpointermove=e=>{if(sensitivity.hasPointerCapture(e.pointerId))changeAltitude(e)};
  controls.forEach(c=>c.oninput=predict);
  $('pin').onclick=pin;
  $('restore').onclick=()=>loadScenario(initial);
  $('transfer').onclick=()=>{
    pause();
    const row=flight()[cursor.value];
    loadScenario([row[1],row[4],row[5]]);
  };
  window.addEventListener('resize',predict);
  loadScenario(initial);
})();
