/* Study Hub core — drills, progress, mistake log. No dependencies. */
(function(){
const KEY='dh_v1';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
const st=load(); st.blocks=st.blocks||{}; st.miss=st.miss||[];

const h=(tag,attrs={},...kids)=>{const e=document.createElement(tag);
  for(const k in attrs){if(k==='class')e.className=attrs[k];else if(k==='html')e.innerHTML=attrs[k];
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),attrs[k]);else e.setAttribute(k,attrs[k]);}
  kids.flat().forEach(c=>{if(c==null)return;e.append(c.nodeType?c:document.createTextNode(c))});return e;};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const strip=s=>String(s).replace(/<small>/g,' — ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

function norm(s){return String(s).normalize('NFC').replace(/[„“”"]/g,'"').replace(/[’`´]/g,"'")
  .replace(/\s+/g,' ').trim().replace(/[.!?]+$/,'').trim();}
function deUml(s){return s.replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/Ä/g,'Ae').replace(/Ö/g,'Oe').replace(/Ü/g,'Ue').replace(/ß/g,'ss');}
/* returns 'ok' | 'case' | 'uml' | 'bad' */
function check(given,answers){
  const g=norm(given); if(!g) return 'bad';
  answers=[].concat(answers).map(norm);
  if(answers.includes(g)) return 'ok';
  if(answers.some(a=>a.toLowerCase()===g.toLowerCase())) return 'case';
  if(answers.some(a=>deUml(a)===deUml(g))) return 'uml';
  return 'bad';
}

function miss(topic,prompt,expected,given){
  st.miss.unshift({t:Date.now(),topic,prompt:strip(prompt).slice(0,220),expected:[].concat(expected)[0],given:String(given||'—'),day:document.body.dataset.day||''});
  st.miss=st.miss.slice(0,600); save(st);
}
function done(block,score,total){
  const id=(document.body.dataset.day||'x')+':'+block; const prev=st.blocks[id];
  const pct=total?Math.round(score/total*100):100;
  st.blocks[id]={best:Math.max(pct,prev?prev.best:0),last:pct,t:Date.now(),runs:(prev?prev.runs:0)+1}; save(st);
  document.dispatchEvent(new CustomEvent('dh:done',{detail:{block}}));
}
function blockState(day,block){return st.blocks[day+':'+block]}

function resultBox(score,total,retry,extra){
  const pct=total?Math.round(score/total*100):0;
  const msg=pct>=90?'Excellent — exam-ready on this.':pct>=75?'Good. Redo once more later today.':pct>=50?'Getting there — redo this block now.':'Re-read the explanation above, then try again.';
  return h('div',{class:'result'},h('b',{class:'big'},pct+'%'),' ',h('span',{class:'muted'},`(${score}/${total} right on first try)`),
    h('div',{},msg),extra||null,h('div',{class:'row',style:'margin-top:10px'},h('button',{onclick:retry},'Do it again')));
}

/* ---------- 💡 Solve (cheat): reveals one answer, never scores ---------- */
function solveBtn(fn){const b=h('button',{class:'small solve',title:'Cheat: reveal one answer (it will not count as right)'},'💡 Solve');
  b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=fn;return b;}
function markBtn(o){if(!o||!o.id)return null;const day=document.body.dataset.day||'x';const isDone=()=>{const b=blockState(day,o.id);return b&&b.best>=70;};
  const b=h('button',{class:'small mark',title:'Mark this exercise as done (turns it green)'},'✓ Mark done');
  const paint=()=>{b.textContent='✓ Done';b.classList.add('on');const d=b.closest('.drill');if(d)d.classList.add('is-done');};
  if(isDone())requestAnimationFrame(paint);
  b.onclick=()=>{done(o.id,1,1);paint();};return b;}
function solveRow(...k){return h('div',{class:'row',style:'justify-content:flex-end;margin-bottom:6px'},...k);}
function fillOne(inputs,getA){const bad=x=>!x.disabled&&!['ok','uml'].includes(check(x.value,getA(x)));
  const x=inputs.includes(lastInput)&&bad(lastInput)?lastInput:inputs.find(bad);if(!x)return;
  x.value=[].concat(getA(x))[0];x.dispatchEvent(new Event('input'));x.dataset.sv=1;x.classList.add('solved');
  x.addEventListener('input',()=>{delete x.dataset.sv;x.classList.remove('solved');},{once:true});
  const nx=inputs.find(bad);(nx||x).focus();}

/* ---------- typed drill ---------- */
function typed(el,items,o={}){
  el.innerHTML='';const box=h('div',{class:'drill'});el.append(box);
  let queue=o.shuffle===false?items.slice():shuffle(items);if(o.limit)queue=queue.slice(0,o.limit);
  const total=queue.length;let i=0,score=0,firstTry=new Set(),wrongOnce=new Set(),state='ask';
  const meta=h('div',{class:'meta'}),bar=h('div',{class:'bar'},h('i')),pr=h('div',{class:'prompt'}),
    inp=h('input',{type:'text',autocomplete:'off',autocapitalize:'off',spellcheck:'false',placeholder:o.placeholder||'Type your answer…'}),
    btn=h('button',{class:'primary'},'Check'),fb=h('div',{class:'fb'});
  box.append(solveRow(markBtn(o),solveBtn(()=>{if(state!=='ask')return;const it=queue[i];inp.value=[].concat(it.a)[0];wrongOnce.add(it._k||(it._k=Math.random()));inp.focus();})),meta,bar,pr,h('div',{class:'row',style:'flex-wrap:nowrap'},inp,btn),fb);
  function show(){const it=queue[i];state='ask';inp.value='';inp.disabled=false;fb.className='fb';fb.innerHTML='';btn.textContent='Check';
    meta.innerHTML=it._re?`<span>↻ Second try: you missed this one (${queue.length-i} left)</span><span>${o.title||''}</span>`:`<span>${Math.min(firstTry.size+wrongOnce.size+1,total)} / ${total}</span><span>${o.title||''}</span>`;
    bar.firstChild.style.width=((firstTry.size+wrongOnce.size)/total*100)+'%';pr.innerHTML=it.q;inp.focus();}
  function go(){
    if(state==='ask'){const it=queue[i];if(!inp.value.trim())return;const r=check(inp.value,it.a);inp.disabled=true;state='fb';btn.textContent='Next →';
      const note=it.note?`<div class="note">${it.note}</div>`:'';const key=it._k||(it._k=Math.random());
      if(r==='ok'||r==='uml'){if(!wrongOnce.has(key)&&!firstTry.has(key)){firstTry.add(key);score++;}
        fb.className='fb '+(r==='uml'?'warn':'ok');fb.innerHTML=(r==='uml'?'✓ Accepted — but write the real umlaut/ß in the exam: <b>'+esc([].concat(it.a)[0])+'</b>':'✓ Richtig!')+note;}
      else{fb.className='fb bad';fb.innerHTML=(r==='case'?'✗ Almost — capitalization matters: ':'✗ Correct: ')+'<b>'+esc([].concat(it.a)[0])+'</b>'+note;
        if(!firstTry.has(key)&&!wrongOnce.has(key)){wrongOnce.add(key);}
        miss(o.topic||'Drill',it.q,it.a,inp.value); if(o.requeue!==false&&!it._re){queue.push(Object.assign({},it,{_re:1,_k:key}));}}
      btn.focus();}
    else{i++; if(i<queue.length)show(); else finish();}
  }
  function finish(){box.innerHTML='';box.append(resultBox(score,total,()=>typed(el,items,o)));if(o.id)done(o.id,score,total);o.onDone&&o.onDone(score,total);}
  btn.onclick=go;inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go();}});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&state==='fb'&&e.target!==inp){e.preventDefault();go();}});
  show();
}

/* ---------- multiple choice ---------- */
function mcq(el,items,o={}){
  el.innerHTML='';const box=h('div',{class:'drill'});el.append(box);
  const queue=o.shuffle===false?items.slice():shuffle(items);const total=queue.length;let i=0,score=0;
  function show(){const it=queue[i];box.innerHTML='';
    const opts=it.keep?it.opts.map((t,k)=>({t,k})):shuffle(it.opts.map((t,k)=>({t,k})));
    const fb=h('div',{class:'fb'}),next=h('button',{class:'primary',style:'margin-top:12px;display:none'},i+1<total?'Next →':'See result');
    const grid=h('div',{class:'opts'});let answered=false,rev=false;
    opts.forEach((op,n)=>{const b=h('button',{html:`<span class="muted small">${n+1}</span>&nbsp; ${op.t}`});b.onclick=()=>{if(answered)return;answered=true;
      const right=op.k===it.a;if(right&&!rev)score++;else miss(o.topic||'Multiple choice',it.q,strip(it.opts[it.a]),strip(op.t));
      [...grid.children].forEach((c,m)=>{if(opts[m].k===it.a)c.classList.add('right');else if(m===n)c.classList.add('wrong');});
      fb.className='fb '+(right?'ok':'bad');fb.innerHTML=(right?'✓ Richtig!':'✗ Answer: <b>'+it.opts[it.a]+'</b>')+(it.note?`<div class="note">${it.note}</div>`:'');
      next.style.display='inline-block';next.focus();};grid.append(b);});
    next.onclick=()=>{i++;i<total?show():finish();};
    box.append(solveRow(markBtn(o),solveBtn(()=>{if(answered)return;rev=true;opts.forEach((op,m)=>{if(op.k===it.a)grid.children[m].classList.add('right');});})),h('div',{class:'meta',html:`<span>${i+1} / ${total}</span><span>${o.title||''}</span>`}),h('div',{class:'bar',html:`<i style="width:${i/total*100}%"></i>`}),
      h('div',{class:'prompt',html:it.q}),...(it.audio?[audioEl(it.audio)]:[]),grid,fb,next);
    box.onkeydown=e=>{const n=parseInt(e.key);if(!answered&&n>=1&&n<=opts.length)grid.children[n-1].click();};box.tabIndex=-1;box.focus({preventScroll:true});
  }
  function finish(){box.innerHTML='';box.append(resultBox(score,total,()=>mcq(el,items,o)));if(o.id)done(o.id,score,total);o.onDone&&o.onDone(score,total);}
  show();
}

/* ---------- sentence builder ---------- */
function builder(el,items,o={}){
  el.innerHTML='';const box=h('div',{class:'drill'});el.append(box);
  const queue=o.shuffle===false?items.slice():shuffle(items);const total=queue.length;let i=0,score=0;
  function show(){const it=queue[i];box.innerHTML='';const answers=[].concat(it.a);
    const punct=(answers[0].match(/[.?!]$/)||[''])[0];const words=answers[0].replace(/[.?!]$/,'').split(' ');
    let pool=shuffle(words.map((w,k)=>({w,k})));let picked=[];let answered=false,rev=false;
    const ans=h('div',{class:'tokens answer'}),src=h('div',{class:'tokens'}),fb=h('div',{class:'fb'});
    const chk=h('button',{class:'primary'},'Check'),reset=h('button',{},'Reset'),next=h('button',{class:'primary',style:'display:none'},i+1<total?'Next →':'See result');
    function render(){ans.innerHTML='';src.innerHTML='';
      picked.forEach((p,n)=>ans.append(h('button',{class:'tok',onclick:()=>{if(answered)return;picked.splice(n,1);pool.push(p);render();}},p.w)));
      if(!picked.length)ans.append(h('span',{class:'muted small'},'Tap the words in the right order…'));
      pool.forEach((p,n)=>src.append(h('button',{class:'tok',onclick:()=>{if(answered)return;pool.splice(n,1);picked.push(p);render();}},p.w)));}
    chk.onclick=()=>{if(answered||pool.length)return;answered=true;const g=picked.map(p=>p.w).join(' ');
      const ok=answers.some(a=>norm(a).toLowerCase()===norm(g).toLowerCase());if(ok&&!rev)score++;else if(!ok)miss(o.topic||'Word order',it.q||'Build the sentence',answers[0],g+punct);
      fb.className='fb '+(ok?'ok':'bad');fb.innerHTML=(ok?'✓ Richtig! ':'✗ Correct: ')+'<b>'+esc(answers[0])+'</b>'+(it.note?`<div class="note">${it.note}</div>`:'');
      chk.style.display='none';reset.style.display='none';next.style.display='inline-block';next.focus();};
    reset.onclick=()=>{pool=pool.concat(picked);picked=[];render();};next.onclick=()=>{i++;i<total?show():finish();};
    box.append(solveRow(markBtn(o),solveBtn(()=>{if(answered)return;rev=true;picked=pool.concat(picked).sort((a,b)=>a.k-b.k);pool=[];render();})),h('div',{class:'meta',html:`<span>${i+1} / ${total}</span><span>${o.title||''}</span>`}),h('div',{class:'bar',html:`<i style="width:${i/total*100}%"></i>`}),
      h('div',{class:'prompt',html:it.q||'Build the sentence:'}),ans,src,h('div',{class:'row',style:'margin-top:10px'},chk,reset,next),fb);render();}
  function finish(){box.innerHTML='';box.append(resultBox(score,total,()=>builder(el,items,o)));if(o.id)done(o.id,score,total);}
  show();
}

/* save typed gap answers + double-click one box to check just that one */
function persist(key,ins,get,set){const d=st.inp=st.inp||{};const k=(document.body.dataset.day||'')+':'+key;const v=d[k]||[];
  ins.forEach((x,n)=>{if(v[n]!=null)set(x,v[n]);x.addEventListener(x.type==='text'?'input':'change',()=>{d[k]=ins.map(get);save(st);});});return()=>{delete d[k];save(st);};}
const pv=x=>x.value,ps=(x,v)=>x.value=v,pc=x=>x.checked,pcs=(x,v)=>x.checked=v;
function peek(inp,ans){inp.title='Double-click to check this one';inp.addEventListener('dblclick',()=>{if(inp.disabled||!inp.value.trim())return;const r=check(inp.value,ans);
  inp.classList.remove('right','wrong');inp.classList.add(r==='ok'||r==='uml'?'right':'wrong');});
  inp.addEventListener('input',()=>inp.classList.remove('right','wrong'));}

/* ---------- gap text: "Ich [[habe]] ... [[ist|alt]]" ---------- */
function gaps(el,text,o={}){
  el.innerHTML='';const box=h('div',{class:'drill'});el.append(box);
  if(o.bank)box.append(h('div',{class:'tip small',html:'<b>Word bank:</b> '+o.bank.join(' • ')}));
  const ans=[];const html=text.replace(/\[\[(.+?)\]\]/g,(m,a)=>{ans.push(a.split('|'));const w=Math.max(4,a.split('|')[0].length+2);
    return `<input type="text" class="gap" data-i="${ans.length-1}" size="${w}" autocomplete="off" spellcheck="false">`;});
  const t=h('div',{class:'gaptext',html});box.append(t);
  const fb=h('div',{class:'fb'}),btn=h('button',{class:'primary',style:'margin-top:12px'},'Check all'),again=h('button',{style:'margin-top:12px;display:none'},'Try again');
  box.append(h('div',{class:'row'},btn,again),fb);
  const inputs=[...t.querySelectorAll('input')];
  inputs.forEach((inp,k)=>inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();(inputs[k+1]||btn).focus();}}));
  const clr=persist(o.id||'g'+text.length,inputs,pv,ps);box.prepend(solveRow(markBtn(o),solveBtn(()=>fillOne(inputs,x=>ans[x.dataset.i]))));inputs.forEach(x=>peek(x,ans[x.dataset.i]));
  btn.onclick=()=>{let s=0;inputs.forEach(inp=>{const a=ans[inp.dataset.i];const r=check(inp.value,a);inp.disabled=true;
      if(r==='ok'||r==='uml'){if(!inp.dataset.sv)s++;inp.classList.add('right');}else{inp.classList.add('wrong');inp.title='Correct: '+a[0];
        const c=h('span',{class:'small',style:'color:var(--ok);font-weight:700'},' → '+a[0]);inp.after(c);
        const ctx=(inp.previousSibling&&inp.previousSibling.textContent||'').slice(-60);miss(o.topic||'Gap text','…'+ctx+' ___',a,inp.value);}});
    fb.className='fb '+(s===inputs.length?'ok':'bad');fb.innerHTML=`${s} / ${inputs.length} correct.`+(o.note?`<div class="note">${o.note}</div>`:'');
    btn.style.display='none';again.style.display='inline-block';if(o.id)done(o.id,s,inputs.length);};
  again.onclick=()=>{clr();gaps(el,text,o);};
}

/* ---------- conjugation grid ---------- */
function grid(el,cfg,o={}){ // cfg:{rows:[...persons], cols:[{name, forms:[...]}], given:[[r,c],...]}
  el.innerHTML='';const box=h('div',{class:'drill scroll grid'});el.append(box);
  const tbl=h('table',{class:'t'});const head=h('tr',{},h('th',{},''),...cfg.cols.map(c=>h('th',{},c.name)));tbl.append(head);
  const inputs=[];cfg.rows.forEach((r,ri)=>{const tr=h('tr',{},h('th',{},r));cfg.cols.forEach((c,ci)=>{
    const given=(cfg.given||[]).some(g=>g[0]===ri&&g[1]===ci);const td=h('td');
    if(given)td.append(h('b',{},c.forms[ri].split('|')[0]));else{const inp=h('input',{type:'text',class:'gap',size:9,autocomplete:'off',spellcheck:'false'});inp.dataset.a=c.forms[ri];inp.dataset.p=r+' — '+c.name;inputs.push(inp);td.append(inp);}
    tr.append(td);});tbl.append(tr);});
  box.append(tbl);const fb=h('div',{class:'fb'}),btn=h('button',{class:'primary'},'Check table'),again=h('button',{style:'display:none'},'Clear & retry');
  box.append(h('div',{class:'row'},btn,again),fb);
  inputs.forEach((inp,k)=>inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();(inputs[k+1]||btn).focus();}}));
  const clr=persist(o.id||'grid',inputs,pv,ps);box.prepend(solveRow(markBtn(o),solveBtn(()=>fillOne(inputs,x=>x.dataset.a.split('|')))));inputs.forEach(x=>peek(x,x.dataset.a.split('|')));
  btn.onclick=()=>{let s=0;inputs.forEach(inp=>{const r=check(inp.value,inp.dataset.a.split('|'));inp.disabled=true;
    if(r==='ok'||r==='uml'){if(!inp.dataset.sv)s++;inp.classList.add('right');}else{inp.classList.add('wrong');inp.after(h('div',{class:'small',style:'color:var(--ok);font-weight:700'},inp.dataset.a.split('|')[0]));miss(o.topic||'Conjugation',inp.dataset.p,inp.dataset.a.split('|')[0],inp.value);}});
    fb.className='fb '+(s===inputs.length?'ok':'bad');fb.innerHTML=`${s} / ${inputs.length} correct.`;btn.style.display='none';again.style.display='inline-block';if(o.id)done(o.id,s,inputs.length);};
  again.onclick=()=>{clr();grid(el,cfg,o);};
}

/* ---------- tick-the-boxes matrix (Kreuzen Sie an): rows [{q, a:[colIdx…]}], o.cols, o.single ---------- */
function matrix(el,rows,o={}){
  el.innerHTML='';const box=h('div',{class:'drill scroll'});el.append(box);const uid='m'+Math.random().toString(36).slice(2,7);
  const tbl=h('table',{class:'t matrix'});tbl.append(h('tr',{},h('th',{},o.head||''),...o.cols.map(c=>h('th',{style:'text-align:center'},c))));
  rows.forEach((r,ri)=>{const tr=h('tr',{},h('td',{html:r.q}));o.cols.forEach((c,ci)=>{const inp=h('input',{type:o.single?'radio':'checkbox',name:uid+ri,'aria-label':c});inp.dataset.r=ri;inp.dataset.c=ci;
    tr.append(h('td',{style:'text-align:center'},inp));});tbl.append(tr);});
  const fb=h('div',{class:'fb'}),btn=h('button',{class:'primary'},'Check'),again=h('button',{style:'display:none'},'Try again');
  box.append(tbl,h('div',{class:'row',style:'margin-top:10px'},btn,again),fb);
  const clr=persist(o.id||'mx',[...tbl.querySelectorAll('input')],pc,pcs);
  box.prepend(solveRow(markBtn(o),solveBtn(()=>{for(const [ri,r] of rows.entries()){const ins=[...tbl.querySelectorAll(`input[data-r="${ri}"]`)];if(ins[0].disabled)return;
    const ch=ins.filter(i=>i.checked).map(i=>+i.dataset.c);if(ch.length===r.a.length&&r.a.every(x=>ch.includes(x)))continue;
    ins.forEach(i=>{i.checked=r.a.includes(+i.dataset.c);i.dispatchEvent(new Event('change'));});const tr=ins[0].closest('tr');tr.dataset.sv=1;tr.firstChild.style.color='var(--warn)';return;}})));
  rows.forEach((r,ri)=>{const ins=[...tbl.querySelectorAll(`input[data-r="${ri}"]`)],td=ins[0].closest('tr').firstChild;td.title='Double-click to check this row';td.style.cursor='help';
    td.addEventListener('dblclick',()=>{if(ins[0].disabled)return;const ch=ins.filter(i=>i.checked).map(i=>+i.dataset.c);if(!ch.length)return;
      td.style.color=ch.length===r.a.length&&r.a.every(x=>ch.includes(x))?'var(--ok)':'var(--bad)';});
    ins.forEach(i=>i.addEventListener('change',()=>td.style.color=''));});
  btn.onclick=()=>{let s=0;rows.forEach((r,ri)=>{const ins=[...tbl.querySelectorAll(`input[data-r="${ri}"]`)];const chosen=ins.filter(i=>i.checked).map(i=>+i.dataset.c);
      const ok=chosen.length===r.a.length&&r.a.every(x=>chosen.includes(x));const tr=ins[0].closest('tr');
      ins.forEach(i=>{i.disabled=true;const td=i.parentNode;if(r.a.includes(+i.dataset.c))td.style.background='var(--ok-soft)';else if(i.checked)td.style.background='var(--bad-soft)';});
      if(ok&&!tr.dataset.sv)s++;else if(!ok){tr.firstChild.style.color='var(--bad)';miss(o.topic||'Lesen',r.q,r.a.map(x=>o.cols[x]).join(', '),chosen.map(x=>o.cols[x]).join(', ')||'—');}});
    fb.className='fb '+(s===rows.length?'ok':'bad');fb.innerHTML=`${s} / ${rows.length} rows correct. Green cells = the right answers.`+(o.note?`<div class="note">${o.note}</div>`:'');
    btn.style.display='none';again.style.display='inline-block';if(o.id)done(o.id,s,rows.length);};
  again.onclick=()=>{clr();matrix(el,rows,o);};
}

/* ---------- flashcards ---------- */
function flash(el,cards,o={}){
  el.innerHTML='';const box=h('div',{class:'drill'});el.append(box);
  let queue=shuffle(cards);const total=queue.length;let known=0,seen=0,flipped=false;
  const meta=h('div',{class:'meta'}),bar=h('div',{class:'bar'},h('i')),card=h('div',{class:'flash',tabindex:0});
  const again=h('button',{},'✗ Again'),know=h('button',{class:'primary'},'✓ I knew it');
  box.append(meta,bar,card,h('div',{class:'row',style:'margin-top:10px;justify-content:center'},again,know),h('p',{class:'muted small',style:'text-align:center'},'Click the card (or Space) to flip · ← again · → knew it'));
  function show(){if(!queue.length){finish();return;}flipped=false;const c=queue[0];
    meta.innerHTML=`<span>${known} / ${total} learned</span><span>${queue.length} left in pile</span>`;bar.firstChild.style.width=(known/total*100)+'%';
    card.innerHTML=o.reverse?`<div class="en">${c.back}</div>`:c.front;}
  function flip(){flipped=!flipped;const c=queue[0];card.innerHTML=flipped?c.front+`<div class="en">${c.back}</div>`:(o.reverse?`<div class="en">${c.back}</div>`:c.front);}
  card.onclick=flip;
  know.onclick=()=>{queue.shift();known++;show();};again.onclick=()=>{const c=queue.shift();queue.splice(Math.min(3,queue.length),0,c);show();};
  box.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();flip();}if(e.key==='ArrowRight')know.click();if(e.key==='ArrowLeft')again.click();});
  function finish(){box.innerHTML='';box.append(h('div',{class:'result'},h('b',{class:'big'},'Pile done ✓'),h('div',{},`All ${total} cards learned.`),h('div',{class:'row',style:'margin-top:10px'},h('button',{onclick:()=>flash(el,cards,o)},'Shuffle & go again'))));if(o.id)done(o.id,total,total);}
  show();card.focus({preventScroll:true});
}

/* ---------- audio ---------- */
function audioEl(src,label){const a=h('audio',{controls:'',preload:'none',src:encodeURI(src)});
  return h('div',{class:'audio'},...(label?[h('span',{class:'small muted'},label)]:[]),a);}
const AUDIO={kb:n=>`../Kurs DaF A2/Audio Kursbuch/KursDaF_A2_KB_Track_${String(n).padStart(3,'0')}.mp3`,
  ub:n=>`../Kurs DaF A2/Audio Übungsbuch/KursDaF_A2_UEB_Track_${String(n).padStart(3,'0')}.mp3`};

/* ---------- vocab helpers ---------- */
function uml(w){const m=w.match(/^(.*?)(au|a|o|u|A|O|U)([^aouAOU]*)$/);if(!m)return w;
  const map={au:'äu',a:'ä',o:'ö',u:'ü',A:'Ä',O:'Ö',U:'Ü'};return m[1]+map[m[2]]+m[3];}
function plural(w,pl){if(!pl||pl==='Sg')return null;if(/^[A-ZÄÖÜ]/.test(pl))return pl;
  let base=w;if(pl.startsWith('¨')){base=uml(w);pl=pl.slice(1);}if(pl==='-'||pl==='')return base;return base+pl.replace(/^-/,'');}

/* ---------- umlaut keyboard ---------- */
let lastInput=null;document.addEventListener('focusin',e=>{if(e.target.matches('input[type=text]'))lastInput=e.target;});
function kbd(){const k=h('div',{class:'kbd',title:'Insert special characters'});['ä','ö','ü','ß','Ä','Ö','Ü'].forEach(c=>{
  const b=h('button',{},c);b.addEventListener('mousedown',e=>e.preventDefault());
  b.onclick=()=>{if(!lastInput||lastInput.disabled)return;const s=lastInput.selectionStart??lastInput.value.length,en=lastInput.selectionEnd??s;
    lastInput.value=lastInput.value.slice(0,s)+c+lastInput.value.slice(en);lastInput.setSelectionRange(s+1,s+1);lastInput.focus();};k.append(b);});document.body.append(k);}

/* ---------- nav ticks ---------- */
function navTicks(){const day=document.body.dataset.day;document.querySelectorAll('.nav a[data-b]').forEach(a=>{
  const b=a.dataset.b.split(',');const ok=b.every(x=>{const s=blockState(day,x);return s&&s.best>=70});const m=(st.navMark||{})[day+':'+a.getAttribute('href')];a.classList.toggle('done',m!=null?m:ok);
  if(!a._dbl){a._dbl=1;a.title='Double-click to mark done';a.addEventListener('dblclick',e=>{e.preventDefault();const k=day+':'+a.getAttribute('href');st.navMark=st.navMark||{};
    st.navMark[k]=!a.classList.contains('done');save(st);navTicks();});}});}
document.addEventListener('dh:done',navTicks);

/* ---------- general dictionary (fallback for the word bank) ---------- */
const DICT=Object.fromEntries(`arbeiten=to work;beginnen=to begin;bleiben=to stay;dauern=to last, take (time);finden=to find / to think (opinion);gehen=to go;interessieren=to interest;sich interessieren=to be interested;kennen=to know (be familiar with);machen=to do, make;verdienen=to earn;sein=to be;haben=to have;werden=to become / will;können=can;müssen=must, have to;wollen=to want;sollen=should, be supposed to;dürfen=may, be allowed;mögen=to like;möchten=would like;kommen=to come;fahren=to drive, go (by vehicle);fliegen=to fly;laufen=to run, walk;bringen=to bring;denken=to think;wissen=to know (a fact);sagen=to say;sprechen=to speak;fragen=to ask;antworten=to answer;erzählen=to tell;hören=to hear, listen;sehen=to see;schauen=to look;lesen=to read;schreiben=to write;lernen=to learn, study;studieren=to study (at university);verstehen=to understand;wohnen=to live (reside);leben=to live;essen=to eat;trinken=to drink;kochen=to cook;kaufen=to buy;bezahlen=to pay;zahlen=to pay;kosten=to cost;nehmen=to take;geben=to give;helfen=to help;suchen=to search, look for;brauchen=to need;spielen=to play;treffen=to meet;besuchen=to visit;reisen=to travel;wandern=to hike;schwimmen=to swim;schlafen=to sleep;aufstehen=to get up;ankommen=to arrive;abfahren=to depart;anfangen=to start;aufhören=to stop;einkaufen=to shop;anrufen=to call (phone);mitkommen=to come along;zurückkommen=to come back;umziehen=to move (house);einziehen=to move in;ausziehen=to move out;passieren=to happen;bekommen=to get, receive;vergessen=to forget;verlieren=to lose;gewinnen=to win;liegen=to lie (be located);stehen=to stand;sitzen=to sit;legen=to lay, put (flat);stellen=to put (upright);hängen=to hang;setzen=to set, seat;warten=to wait;zeigen=to show;erklären=to explain;glauben=to believe;hoffen=to hope;meinen=to mean, think;mieten=to rent;vermieten=to rent out;gefallen=to please (I like it);gehören=to belong;danken=to thank;schmecken=to taste;passen=to fit, suit;wünschen=to wish;schenken=to give (a gift);empfehlen=to recommend;bestellen=to order;öffnen=to open;schließen=to close;benutzen=to use;feiern=to celebrate;heiraten=to marry;tanzen=to dance;singen=to sing;malen=to paint;üben=to practise;wiederholen=to repeat;bestehen=to pass (an exam);ausbilden=to train;entscheiden=to decide;wählen=to choose;planen=to plan;organisieren=to organise;erleben=to experience;bewerben=to apply;sich bewerben=to apply (for a job);fühlen=to feel;sich freuen=to be happy, look forward;freuen=to be glad;ärgern=to annoy;lachen=to laugh;weinen=to cry;regnen=to rain;scheinen=to shine / seem;besichtigen=to visit (sights);fotografieren=to take photos;telefonieren=to phone;putzen=to clean;waschen=to wash;tragen=to carry, wear;ziehen=to pull, move;sterben=to die;geboren=born;werfen=to throw;rennen=to run;steigen=to climb;fallen=to fall;sparen=to save (money);ausgeben=to spend;leihen=to lend, borrow;holen=to fetch;abholen=to pick up;mitbringen=to bring along;teilnehmen=to take part;stattfinden=to take place;vorbereiten=to prepare;aussehen=to look (appearance);fernsehen=to watch TV;kennenlernen=to get to know;gut=good;schlecht=bad;groß=big, tall;klein=small;neu=new;alt=old;jung=young;schön=beautiful, nice;hässlich=ugly;teuer=expensive;billig=cheap;günstig=affordable;lang=long;kurz=short;schnell=fast;langsam=slow;leicht=easy, light;schwer=difficult, heavy;schwierig=difficult;einfach=simple;wichtig=important;interessant=interesting;langweilig=boring;lustig=funny;traurig=sad;glücklich=happy;froh=glad;müde=tired;krank=sick;gesund=healthy;hell=bright;dunkel=dark;laut=loud;leise=quiet;ruhig=calm, quiet;sauber=clean;schmutzig=dirty;voll=full;leer=empty;frei=free;fertig=finished, ready;richtig=correct;falsch=wrong;möglich=possible;praktisch=practical;modern=modern;gemütlich=cosy;zentral=central;nah=near;weit=far;früh=early;spät=late;viel=much, a lot;viele=many;wenig=little;mehr=more;genug=enough;ganz=whole, quite;sehr=very;zu=too / to / closed;auch=also;noch=still;schon=already;nur=only;immer=always;oft=often;manchmal=sometimes;selten=rarely;nie=never;jetzt=now;heute=today;gestern=yesterday;morgen=tomorrow;bald=soon;dann=then;danach=after that;vorher=before that;zuerst=first;später=later;endlich=finally;sofort=immediately;gerade=just, right now;wieder=again;zusammen=together;allein=alone;hier=here;dort=there;da=there / since (because);oben=up, above;unten=down, below;links=left;rechts=right;geradeaus=straight ahead;draußen=outside;drinnen=inside;überall=everywhere;lieber=rather, preferably;gern=gladly (like to);gerne=gladly (like to);leider=unfortunately;vielleicht=maybe;natürlich=of course;wirklich=really;eigentlich=actually;besonders=especially;ziemlich=quite, rather;fast=almost;etwa=about, approximately;ungefähr=approximately;meistens=mostly;die meisten=most (people);weil=because (verb last);denn=because (verb 2nd);dass=that (verb last);wenn=if, when (verb last);ob=whether;als=when (past) / than / as;aber=but;oder=or;und=and;sondern=but rather;deshalb=that's why;trotzdem=nevertheless;also=so;nach=after / to (city)/ according to;vor=before / in front of / ago;seit=since, for (time);bei=at, with, near;mit=with;ohne=without;für=for;gegen=against;um=at (time) / around;durch=through;von=from, of;aus=from, out of;an=at, on;auf=on;in=in;über=over, about;unter=under;neben=next to;zwischen=between;hinter=behind;während=during;bis=until;ab=from (on);der Beruf=job, profession;die Arbeit=work;die Schule=school;die Universität=university;die Uni=uni;das Studium=studies (university);die Prüfung=exam;die Klausur=written exam;die Note=grade;das Fach=subject;die Klasse=class, grade;der Lehrer=teacher;die Lehrerin=teacher (f);der Schüler=pupil;der Student=student;das Geld=money;die Firma=company;der Chef=boss;die Stelle=job, position;das Praktikum=internship;der Kollege=colleague;das Jahr=year;der Monat=month;die Woche=week;der Tag=day;die Zeit=time;das Mal=time (occasion);die Stunde=hour;die Familie=family;die Eltern=parents;das Kind=child;der Freund=friend, boyfriend;die Freundin=friend, girlfriend;die Wohnung=flat, apartment;das Haus=house;das Zimmer=room;die Stadt=city;das Land=country;das Auto=car;die Technik=technology;der Mensch=human, person;die Leute=people;das Leben=life;die Welt=world;das Problem=problem;die Frage=question;die Antwort=answer;die Idee=idea;der Grund=reason;das Ziel=goal;der Traum=dream;der Wunsch=wish;die Reise=trip;der Urlaub=holiday;die Ferien=school holidays;ich=I;du=you;er=he;sie=she / they;es=it;wir=we;ihr=you (pl) / her;Sie=you (formal);mich=me (Akk);mir=me (Dat);dich=you (Akk);dir=you (Dat);ihn=him (Akk);ihm=him (Dat);uns=us;euch=you (pl);ihnen=them (Dat);Ihnen=you (formal, Dat);sich=oneself;mein=my;dein=your;sein=to be / his;unser=our;euer=your (pl);man=one, you (people)`.split(';').map(x=>x.split('=')));
const IRR={ist:'sein',bin:'sein',bist:'sein',sind:'sein',seid:'sein',war:'sein',warst:'sein',waren:'sein',gewesen:'sein',hat:'haben',hast:'haben',habe:'haben',hatte:'haben',hatten:'haben',gehabt:'haben',wird:'werden',wirst:'werden',wurde:'werden',geworden:'werden',würde:'werden',würden:'werden',wäre:'sein',hätte:'haben',kann:'können',konnte:'können',könnte:'können',muss:'müssen',musste:'müssen',will:'wollen',wollte:'wollen',soll:'sollen',sollte:'sollen',darf:'dürfen',durfte:'dürfen',mag:'mögen',möchte:'möchten',weiß:'wissen',wusste:'wissen',ging:'gehen',gegangen:'gehen',kam:'kommen',gekommen:'kommen',fuhr:'fahren',fährt:'fahren',gefahren:'fahren',geflogen:'fliegen',blieb:'bleiben',geblieben:'bleiben',begann:'beginnen',begonnen:'beginnen',fand:'finden',gefunden:'finden',gab:'geben',gibt:'geben',gegeben:'geben',nahm:'nehmen',nimmt:'nehmen',genommen:'nehmen',sah:'sehen',sieht:'sehen',gesehen:'sehen',las:'lesen',liest:'lesen',gelesen:'lesen',sprach:'sprechen',spricht:'sprechen',gesprochen:'sprechen',geschrieben:'schreiben',schrieb:'schreiben',gegessen:'essen',isst:'essen',getrunken:'trinken',hilft:'helfen',geholfen:'helfen',getroffen:'treffen',trifft:'treffen',verstanden:'verstehen',gewonnen:'gewinnen',verloren:'verlieren',vergessen:'vergessen',vergisst:'vergessen',bekam:'bekommen',dachte:'denken',gedacht:'denken',brachte:'bringen',gebracht:'bringen',kannte:'kennen',gekannt:'kennen',gewusst:'wissen',gelaufen:'laufen',läuft:'laufen',geschlafen:'schlafen',schläft:'schlafen',gelegen:'liegen',gestanden:'stehen',gesessen:'sitzen',angefangen:'anfangen',fängt:'anfangen',aufgestanden:'aufstehen',angekommen:'ankommen',angerufen:'anrufen',umgezogen:'umziehen',gefallen:'gefallen',gefällt:'gefallen',empfohlen:'empfehlen',bestanden:'bestehen',entschieden:'entscheiden',beworben:'bewerben',getragen:'tragen',trägt:'tragen',gestorben:'sterben',ausgegeben:'ausgeben',teilgenommen:'teilnehmen',stattgefunden:'stattfinden',ausgesehen:'aussehen',ferngesehen:'fernsehen'};
function dictFind(w){const D=k=>DICT[k]!=null?{w:k,en:DICT[k]}:null;const lw=w.toLowerCase();
  if(D(w))return D(w);if(D(lw))return D(lw);
  for(const a of['der ','die ','das '])if(D(a+w))return{w:a+w,en:DICT[a+w]};
  if(IRR[lw])return{w:IRR[lw],en:DICT[IRR[lw]].split(' / ')[0]+' ('+lw+')'};
  // regular verb forms: bleibt, arbeitest, machte, gemacht, verdiente …
  const c=[],stems=[lw.replace(/(e|st|t|et|est|te|ten|tet|test|en|n)$/,''),lw.replace(/(st|t|e|en)$/,'')];
  if(/^ge.+(t|en)$/.test(lw))stems.push(lw.slice(2).replace(/(et|t|en)$/,''));
  const m=lw.match(/^(ab|an|auf|aus|ein|mit|um|vor|zurück|teil|statt|kennen|fern)ge(.+)(t|en)$/);if(m)stems.push(m[1]+m[2].replace(/e$/,''));
  stems.forEach(s=>c.push(s+'en',s+'n',s+'ern'));
  for(const k of c)if(D(k))return{w:k,en:DICT[k]+' ('+lw+')'};return null;}

/* ---------- word bank: double-click any word to save it ---------- */
function lookup(w){const lw=w.toLowerCase(),L=window.DH&&DH.vocab||[];
  const clean=v=>v.w.replace('|','').toLowerCase();
  const v=L.find(v=>clean(v)===lw)||L.find(v=>clean(v).split(/[ ,]/)[0]===lw)||L.find(v=>v.pl&&plural(v.w,v.pl)&&plural(v.w,v.pl).toLowerCase()===lw);
  return v?{w:(v.art?v.art+' ':'')+v.w.replace('|',''),en:v.en}:(dictFind(w)||{w,en:''});}
function bankPop(word,x,y){document.querySelectorAll('.wb-pop').forEach(p=>p.remove());const f=lookup(word);
  const wi=h('input',{type:'text',value:f.w}),mi=h('input',{type:'text',value:f.en,placeholder:'Meaning (English)…'}),fb=h('div',{class:'small muted'});
  const add=()=>{const w=wi.value.trim();if(!w)return;st.bank=st.bank||[];const i=st.bank.findIndex(b=>b.w.toLowerCase()===w.toLowerCase());
    if(i>=0)st.bank.splice(i,1);st.bank.unshift({w,en:mi.value.trim(),t:Date.now()});save(st);pop.remove();toast(`Saved “${w}” · ${st.bank.length} in your word bank`);};
  const pop=h('div',{class:'wb-pop',style:`left:${Math.max(8,Math.min(x-130,innerWidth-280))}px;top:${y+14}px`},
    h('div',{class:'small',style:'font-weight:700;margin-bottom:6px'},'Add to word bank'),wi,mi,
    h('div',{class:'row',style:'margin-top:8px'},h('button',{class:'primary',onclick:add},'Save'),h('button',{onclick:()=>pop.remove()},'✕')),fb);
  [wi,mi].forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')add();if(e.key==='Escape')pop.remove();}));
  document.body.append(pop);(f.en?wi:mi).focus();}
function toast(t){const d=h('div',{class:'wb-toast'},t);document.body.append(d);setTimeout(()=>d.remove(),2200);}
document.addEventListener('dblclick',e=>{if(e.target.closest('input,textarea,button,a,.nav,.wb-pop,.kbd,[title^="Double-click"]'))return;
  const w=String(getSelection()).trim().replace(/^[^A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß-]+$/g,'');
  if(!w||w.length>40||/\s/.test(w))return;bankPop(w,e.pageX,e.pageY);});

window.DH={h,shuffle,esc,typed,mcq,builder,gaps,grid,flash,matrix,audioEl,AUDIO,plural,miss,done,blockState,state:st,save:()=>save(st),kbd,navTicks,check};
document.addEventListener('DOMContentLoaded',()=>{if(document.body.dataset.kbd!=='off')kbd();navTicks();});
})();
