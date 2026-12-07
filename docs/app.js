import { getControls, runDemo } from './engine.js';

const $ = s => document.querySelector(s);
const scrollBehavior = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const families = {
 baseline:['经典建模基线','▤'], recurrent:['循环网络','↻'], convolution:['卷积时序模型','⌁'], attention:['注意力与 Transformer','✧'], ssm:['状态空间模型','≋'], multiscale:['多尺度 · 分解 · 频域','∿'], graph:['图时序模型','⋈'], selfsupervised:['自监督学习','▧'], foundation:['时序基础模型','◇']
};
const tasks = {classification:'分类',forecasting:'预测',anomaly:'异常检测',reconstruction:'去噪 / 重建',representation:'表征学习'};
let query = new URLSearchParams(location.search);
const state = {task:Object.hasOwn(tasks,query.get('task'))?query.get('task'):'all',family:Object.hasOwn(families,query.get('family'))?query.get('family'):'all',q:query.get('q')||'',sort:query.get('sort')||'default',limit:9,paperLimit:7,model:query.get('model')||'patchtst',tab:'experiment'};
let models=[],papers=[],result,options={},active,chartGeometry;
const colors={input:'#8d9ea5',output:'#0a8372',clean:'#cc875c',secondary:'#8073b3'};

function syncURL() {
 const p=new URLSearchParams();p.set('model',state.model);
 for(const key of ['task','family','q','sort']) if(state[key] && !['all','default'].includes(state[key])) p.set(key,state[key]);
 for(const [key,value] of Object.entries(options)) p.set(`p_${key}`,value);
 try { history.replaceState(null,'',`${location.pathname}?${p}${location.hash}`); }
 catch(error) { if(location.protocol!=='file:') throw error; }
}
function wavePath(values,x,y) {return values.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ');}
function drawHero(){
 const v=Array.from({length:128},(_,i)=>Math.sin(i*.14)+.22*Math.sin(i*.43));
 const grid=Array.from({length:11},(_,i)=>`<path d="M${i*60} 0V230" stroke="#26454d"/>`).join('')+Array.from({length:5},(_,i)=>`<path d="M0 ${i*50+15}H600" stroke="#26454d"/>`).join('');
 $('#hero-wave').innerHTML=`${grid}<path d="${wavePath(v,i=>i*600/127,v=>118-v*55)}" fill="none" stroke="#82d9c6" stroke-width="2"/><path d="${wavePath(v.map((_,i)=>.75*Math.sin(i*.14)),i=>i*600/127,v=>118-v*55)}" fill="none" stroke="#db9c70" stroke-width="1.5" stroke-dasharray="5 5"/><text x="0" y="236" fill="#8eb0b7" font-size="10" font-family="monospace">0</text><text x="560" y="236" fill="#8eb0b7" font-size="10" font-family="monospace">127</text>`;
}
function matches(model,includeFamily=true){
 const text=[model.name,model.tagline,model.principle,model.applications,families[model.family][0],...model.tasks.map(t=>tasks[t])].join(' ').toLowerCase();
 return (state.task==='all'||model.tasks.includes(state.task))&&(!includeFamily||state.family==='all'||model.family===state.family)&&text.includes(state.q.toLowerCase().trim());
}
function renderCatalog(){
 const focused=document.activeElement;
 const restoreTask=focused?.dataset.task,restoreFamily=focused?.dataset.family;
 $('#task-tabs').innerHTML=Object.entries({all:'全部任务',...tasks}).map(([id,name])=>`<button data-task="${id}" aria-pressed="${state.task===id}">${name}</button>`).join('');
 $('#families').innerHTML=Object.entries({all:['全部模型'],...families}).map(([id,[name]])=>`<button data-family="${id}" aria-pressed="${state.family===id}"><span>${name}</span><span class="family-count">${models.filter(m=>matches(m,false)&&(id==='all'||m.family===id)).length.toString().padStart(2,'0')}</span></button>`).join('');
 let filtered=models.filter(m=>matches(m));
 if(state.sort==='year-desc') filtered.sort((a,b)=>b.year-a.year);
 if(state.sort==='year-asc') filtered.sort((a,b)=>a.year-b.year);
 if(state.sort==='name') filtered.sort((a,b)=>a.name.localeCompare(b.name));
 $('#result-count').textContent=`${filtered.length} 个条目${state.family==='all'?'':` · ${families[state.family][0]}`} · 已展示 ${Math.min(state.limit,filtered.length)}`;
 $('#cards').innerHTML=filtered.slice(0,state.limit).map(m=>`<button class="model-card family-${m.family} ${state.model===m.id?'selected':''}" data-model="${m.id}" aria-label="探索 ${esc(m.name)} 原理与实验"><span class="card-top"><span class="model-icon" aria-hidden="true">${families[m.family][1]}</span><span class="card-year">${m.year}</span></span><h3>${esc(m.name)}</h3><p>${esc(m.tagline)}</p><span class="card-tags">${m.tasks.slice(0,3).map(t=>`<span class="badge">${tasks[t]}</span>`).join('')}</span><span class="card-bottom"><span>${esc(families[m.family][0])}</span><b>探索原理</b></span></button>`).join('')||'<div class="empty"><h3>没有找到匹配的模型</h3><p>试试其他关键词，或重置筛选条件。</p></div>';
 $('#load-more').hidden=filtered.length<=state.limit;
 if(restoreTask)document.querySelector(`[data-task="${restoreTask}"]`)?.focus({preventScroll:true});
 if(restoreFamily)document.querySelector(`[data-family="${restoreFamily}"]`)?.focus({preventScroll:true});
 syncURL();
}
function paperHTML(p,withModels=true){
 return `<article class="paper-item"><div class="paper-year">${p.year}</div><div><a class="paper-title" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.title)}</a><p class="paper-meta">${esc(p.authors)} · ${esc(p.venue)}<br><span class="badge">${esc(p.kind)}</span> <span>核验 ${esc(p.verified)}</span></p>${withModels?`<p class="paper-models">关联模型：${p.models.map(esc).join(' · ')}</p>`:''}</div><a class="paper-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" aria-label="打开论文 ${esc(p.title)}（新窗口）">阅读原文</a></article>`;
}
function renderPapers(){
 const q=$('#paper-search').value.toLowerCase().trim();
 const list=papers.filter(p=>[p.title,p.authors,p.venue,p.year,...p.models].join(' ').toLowerCase().includes(q));
 $('#paper-count').textContent=`${list.length} 篇去重文献 · 链接指向 arXiv、会议或出版商页面`;
 $('#paper-list').innerHTML=list.slice(0,state.paperLimit).map(p=>paperHTML(p)).join('')||'<p class="empty">未找到匹配的论文，请修改关键词。</p>';
 $('#more-papers').hidden=state.paperLimit>=list.length;
}
function setTab(tab,focus=false){
 state.tab=tab;
 document.querySelectorAll('[data-tab]').forEach(button=>{const selected=button.dataset.tab===tab;button.setAttribute('aria-selected',selected);button.tabIndex=selected?0:-1;if(selected&&focus)button.focus();});
 for(const id of ['experiment','theory','papers']) $(`#panel-${id}`).hidden=id!==tab;
}
function selectModel(id,{scroll=false,restore=false}={}){
 active=models.find(m=>m.id===id)||models.find(m=>m.id==='patchtst');state.model=active.id;
 $('#lab-model').value=active.id;$('#lab-name').textContent=active.name;$('#lab-family').textContent=families[active.family][0];$('#lab-tagline').textContent=active.tagline;$('#demo-note').textContent=active.demoNote;
 const controls=getControls(active.id);
 options={noise:0.15,seed:42,signal:'periodic',...Object.fromEntries(controls.map(c=>[c.key,c.value]))};
 if(restore){
  for(const key of Object.keys(options))if(query.has(`p_${key}`)){
   const raw=query.get(`p_${key}`);
   if(key==='signal'){if(['periodic','chirp','pulse'].includes(raw))options[key]=raw;continue;}
   const n=Number(raw);if(!Number.isFinite(n))continue;
   const c=controls.find(c=>c.key===key)||{min:key==='seed'?1:0,max:key==='seed'?999999:.8,step:key==='seed'?1:.05};
   options[key]=Math.max(c.min,Math.min(c.max,c.min+Math.round((n-c.min)/c.step)*c.step));
  }
 }
 $('#signal').value=options.signal;$('#noise').value=options.noise;$('#seed').value=options.seed;
 $('#model-controls').innerHTML=controls.map(c=>`<div class="control-group"><label class="range-label" for="control-${c.key}">${esc(c.label)}<output id="value-${c.key}" for="control-${c.key}">${options[c.key]}${esc(c.unit||'')}</output></label><input id="control-${c.key}" data-param="${c.key}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${options[c.key]}" aria-label="${esc(c.label)}"></div>`).join('');
 $('#theory').innerHTML=`<h4>核心原理</h4><p class="principle">${esc(active.principle)}</p><h4>模型主干结构</h4><div class="architecture" aria-label="模型结构流程">${active.architecture.map(s=>`<span>${esc(s)}</span>`).join('')}</div><div class="formula">${esc(active.formula)}</div><div class="theory-grid"><div><h4>适用场景</h4><p>${esc(active.applications)}</p></div><div><h4>优势</h4><p>${esc(active.advantages)}</p></div><div class="wide"><h4>局限与使用边界</h4><p>${esc(active.limitations)}</p></div>${active.parameterGuide?`<div class="wide"><h4>完整模型的参数关注点</h4><p>${active.parameterGuide.map(esc).join('；')}。这些是阅读论文时的关注点，实验面板仅开放当前简化算子的参数。</p></div>`:''}</div>`;
 $('#model-papers').innerHTML=`<p class="paper-intro">${esc(active.name)} 的研究来源。${active.year} 为该条目所收录代表论文的年份，未必是基础机制最早提出的年份。复现完整模型时，请使用论文提供的训练设置、数据切分与代码链接。</p>${active.papers.map(p=>paperHTML(p,false)).join('')}<p class="paper-intro" style="margin-top:24px">本页实验：${esc(active.demoNote)}</p>`;
 setTab('experiment');run();renderCatalog();
 if(scroll){$('#laboratory').scrollIntoView({behavior:scrollBehavior()});$('#lab-model').focus({preventScroll:true});}
}
function drawChart(){
 const W=Math.max(260,Math.min(780,$('#chart').clientWidth||780)),H=W<400?230:255,L=42,R=14,T=14,B=28,n=result.input.length;
 const lines=[{key:'input',name:'观测信号'},{key:'clean',name:'合成真值（参考）'},{key:'output',name:result.outputLabel}];
 if(result.secondary)lines.push({key:'secondary',name:result.secondaryLabel||'辅助表示'});
 const all=lines.flatMap(s=>result[s.key]);let min=Math.min(...all),max=Math.max(...all);const pad=(max-min||1)*.12;min-=pad;max+=pad;
 const x=i=>L+i*(W-L-R)/(n-1),y=v=>T+(max-v)*(H-T-B)/(max-min);
 chartGeometry={x,y,W,H,L,R,T,B,n};
 const grid=Array.from({length:5},(_,i)=>{const v=min+(max-min)*i/4;return `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="#e5ecee"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="10" fill="#6c828a">${v.toFixed(1)}</text>`;}).join('');
 const ticks=[0,32,64,96,127].map(i=>`<text x="${x(i)}" y="${H-7}" text-anchor="middle" font-size="10" fill="#6c828a">${i}</text>`).join('');
 const holdout=result.forecastStart?`<rect x="${x(result.forecastStart)}" y="${T}" width="${W-R-x(result.forecastStart)}" height="${H-T-B}" fill="#ecf6f2"/><line x1="${x(result.forecastStart)}" x2="${x(result.forecastStart)}" y1="${T}" y2="${H-B}" stroke="#69a291" stroke-dasharray="4 4"/><text x="${x(result.forecastStart)+8}" y="${T+13}" fill="#4f8578" font-size="10">留出预测区间</text>`:'';
 $('#chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(active.name)} 输入信号、合成参考真值与${esc(result.outputLabel)}波形；横轴为采样点，纵轴为幅值"><title>${esc(active.name)} 教学实验波形</title>${holdout}${grid}${ticks}${lines.map(s=>`<path d="${wavePath(result[s.key],x,y)}" fill="none" stroke="${colors[s.key]}" stroke-width="${s.key==='output'?2:1.3}" ${s.key==='clean'?'stroke-dasharray="5 4"':''}/>`).join('')}</svg>`;
 $('#plot-title').textContent=result.outputLabel;
 $('#chart-legend').innerHTML=lines.map(s=>`<span><i style="background:${colors[s.key]}"></i>${esc(s.name)}</span>`).join('');
 $('#metrics').innerHTML=result.metrics.map(m=>`<div class="metric"><span>${esc(m.label)}</span><strong>${typeof m.value==='number'?Number(m.value.toFixed(4)):esc(m.value)}</strong>${m.unit?`<small>${esc(m.unit)}</small>`:''}</div>`).join('');
 $('#matrix-section').hidden=!result.matrix;
 if(result.matrix){
  const rows=result.matrix.length,cols=Math.max(...result.matrix.map(row=>row.length)),values=result.matrix.flat(),lo=Math.min(...values),hi=Math.max(...values),cell=12;
  $('#matrix-title').textContent=result.matrixLabel||'内部表示';
  $('#matrix').innerHTML=`<svg viewBox="0 0 ${cols*cell} ${rows*cell}" ${rows===1?'preserveAspectRatio="none" style="height:28px;width:100%"':''} role="img" aria-label="${esc(result.matrixLabel||'内部表示')}，${rows} 行 ${cols} 列，值域 ${lo.toFixed(3)} 至 ${hi.toFixed(3)}">${result.matrix.map((row,i)=>row.map((value,j)=>`<rect x="${j*cell}" y="${i*cell}" width="${cell-.4}" height="${cell-.4}" fill="hsl(165 44% ${94-65*(value-lo)/(hi-lo||1)}%)"><title>行 ${i+1}，列 ${j+1}：${value.toFixed(4)}</title></rect>`).join('')).join('')}</svg>`;
 }
 $('#explanation').textContent=result.explanation+(result.details?.length?' '+result.details.join(' '):'');
 updateProbe();
}
function updateProbe(){
 if(!result||!chartGeometry)return;
 const index=Math.max(0,Math.min(result.input.length-1,Number($('#sample-cursor').value)||0));
 $('#sample-number').textContent=`t = ${index}`;
 $('#sample-readout').innerHTML=[['输入',result.input[index]],['输出',result.output[index]],['参考',result.clean[index]]].map(([label,value])=>`<span>${label} <b>${value.toFixed(4)}</b></span>`).join('');
 const {x,y,T,H,B}=chartGeometry;
 $('#chart').querySelector('.probe-guide')?.remove();
 const guide=document.createElementNS('http://www.w3.org/2000/svg','g');guide.setAttribute('class','probe-guide');guide.setAttribute('aria-hidden','true');
 guide.innerHTML=`<line x1="${x(index)}" x2="${x(index)}" y1="${T}" y2="${H-B}" stroke="#497f8a" stroke-dasharray="3 4"/><circle cx="${x(index)}" cy="${y(result.output[index])}" r="4" fill="#0a8372" stroke="white" stroke-width="2"/>`;
 $('#chart svg').append(guide);
}
function run(){
 options.signal=$('#signal').value;options.noise=Number($('#noise').value);options.seed=Math.max(1,Math.min(999999,Math.round(Number($('#seed').value)||42)));
 $('#noise-value').textContent=options.noise.toFixed(2);
 for(const c of getControls(active.id)){
  options[c.key]=Number($(`#control-${c.key}`).value);$(`#value-${c.key}`).textContent=`${options[c.key]}${c.unit||''}`;
 }
 result=runDemo(active.id,options);drawChart();syncURL();$('#export-status').textContent='';
}
function exportCSV(){
 const quote=value=>`"${String(value??'').replaceAll('"','""')}"`;
 const meta=['model','seed','signal','options','sample','input','synthetic_reference','output','secondary','held_out'];
 const rows=[meta.map(quote).join(','),...result.input.map((v,i)=>[active.id,options.seed,options.signal,JSON.stringify(options),i,v,result.clean[i],result.output[i],result.secondary?.[i]??'',result.forecastStart?i>=result.forecastStart:false].map(quote).join(','))];
 const blob=new Blob(['\uFEFF'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`signal-atlas-${active.id}-seed${options.seed}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#export-status').textContent='实验数据已导出（教学算子）';
}
function bindEvents(){
 $('#sample-cursor').addEventListener('input',updateProbe);
 $('#chart').addEventListener('pointerdown',event=>{
  if(!chartGeometry)return;const rect=$('#chart svg').getBoundingClientRect(),{W,L,R,n}=chartGeometry;
  $('#sample-cursor').value=Math.max(0,Math.min(n-1,Math.round(((event.clientX-rect.left)*W/rect.width-L)/(W-L-R)*(n-1))));updateProbe();
 });
 const navObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){document.querySelectorAll('.header nav a').forEach(link=>{if(link.hash===`#${entry.target.id}`)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});}},{rootMargin:'-15% 0px -60% 0px',threshold:0});
 for(const id of ['catalog','laboratory','reading','paths'])navObserver.observe(document.getElementById(id));
 let resizeFrame;
 window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(result)drawChart();});});
 $('#task-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-task]');if(b){state.task=b.dataset.task;state.limit=9;renderCatalog();}});
 $('#families').addEventListener('click',e=>{const b=e.target.closest('[data-family]');if(b){state.family=b.dataset.family;state.limit=9;renderCatalog();}});
 $('#search').addEventListener('input',e=>{state.q=e.target.value;state.limit=9;renderCatalog();});
 $('#sort').addEventListener('change',e=>{state.sort=e.target.value;renderCatalog();});
 $('#clear-filters').addEventListener('click',()=>{state.task='all';state.family='all';state.q='';state.sort='default';state.limit=9;$('#search').value='';$('#sort').value='default';renderCatalog();});
 $('#cards').addEventListener('click',e=>{const b=e.target.closest('[data-model]');if(b)selectModel(b.dataset.model,{scroll:true});});
 $('#load-more').addEventListener('click',()=>{const previous=state.limit;state.limit+=9;renderCatalog();$('#cards').children[previous]?.focus({preventScroll:true});});
 $('#lab-model').addEventListener('change',e=>selectModel(e.target.value));
 $('.lab-tabs').addEventListener('click',e=>{if(e.target.dataset.tab)setTab(e.target.dataset.tab);});
 $('.lab-tabs').addEventListener('keydown',e=>{const tabs=['experiment','theory','papers'];let index=tabs.indexOf(state.tab);if(e.key==='ArrowRight')index=(index+1)%3;else if(e.key==='ArrowLeft')index=(index+2)%3;else if(e.key==='Home')index=0;else if(e.key==='End')index=2;else return;e.preventDefault();setTab(tabs[index],true);});
 $('#controls').addEventListener('input',e=>{if(e.target.id!=='seed')run();});
 $('#seed').addEventListener('change',()=>{$('#seed').value=Math.max(1,Math.min(999999,Math.round(Number($('#seed').value)||42)));run();});
 $('#controls').addEventListener('submit',e=>{e.preventDefault();run();});
 $('#reset-demo').addEventListener('click',()=>selectModel(state.model));
 $('#download').addEventListener('click',exportCSV);
 $('#copy-link').addEventListener('click',async()=>{try{const u=new URL(location.href);u.hash='laboratory';await navigator.clipboard.writeText(u.href);$('#export-status').textContent='实验链接已复制';}catch{$('#export-status').textContent='无法访问剪贴板；可复制浏览器地址栏分享参数。';}});
 document.querySelectorAll('[data-path]').forEach(b=>b.addEventListener('click',()=>{state.task=b.dataset.path;state.family='all';state.q='';state.limit=9;$('#search').value='';selectModel(b.dataset.model,{scroll:true});}));
 $('#paper-search').addEventListener('input',()=>{state.paperLimit=7;renderPapers();});
 $('#more-papers').addEventListener('click',()=>{const previous=state.paperLimit;state.paperLimit+=10;renderPapers();$('#paper-list').children[previous]?.querySelector('a')?.focus({preventScroll:true});});
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus();$('#catalog').scrollIntoView({behavior:scrollBehavior()});}});
 window.addEventListener('popstate',()=>{
  query=new URLSearchParams(location.search);
  state.task=Object.hasOwn(tasks,query.get('task'))?query.get('task'):'all';state.family=Object.hasOwn(families,query.get('family'))?query.get('family'):'all';state.q=query.get('q')||'';state.sort=['year-desc','year-asc','name'].includes(query.get('sort'))?query.get('sort'):'default';state.limit=9;
  $('#search').value=state.q;$('#sort').value=state.sort;
  selectModel(query.get('model')||'patchtst',{restore:true});
 });
}
async function init(){
 $('#chart-legend').insertAdjacentHTML('afterend','<div class="chart-probe"><label for="sample-cursor">信号游标 <output id="sample-number" for="sample-cursor">t = 64</output></label><input id="sample-cursor" type="range" min="0" max="127" step="1" value="64" aria-label="选择信号采样点"><div id="sample-readout" class="probe-values" aria-live="polite"></div></div>');
 document.querySelectorAll('[role="tabpanel"]').forEach(panel=>panel.tabIndex=0);
 drawHero();const response=await fetch(new URL('./catalog.json',import.meta.url));if(!response.ok)throw new Error(`模型目录加载失败 (${response.status})`);models=await response.json();
 $('#model-total').textContent=models.length;$('#search').value=state.q;if(['default','year-desc','year-asc','name'].includes(state.sort))$('#sort').value=state.sort;else state.sort='default';
 $('#lab-model').innerHTML=Object.entries(families).map(([id,[name]])=>`<optgroup label="${name}">${models.filter(m=>m.family===id).map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</optgroup>`).join('');
 const dedup=new Map();for(const m of models)for(const paper of m.papers){if(!dedup.has(paper.url))dedup.set(paper.url,{...paper,models:[]});dedup.get(paper.url).models.push(m.name);}papers=[...dedup.values()].sort((a,b)=>b.year-a.year);
 bindEvents();selectModel(state.model,{restore:true});renderPapers();
 if(location.hash)requestAnimationFrame(()=>{document.getElementById(location.hash.slice(1))?.scrollIntoView();});
}
init().catch(error=>{console.error(error);$('#fatal-error').hidden=false;$('#fatal-error').textContent=`${error.message}。请使用本地预览服务器打开页面并刷新重试。`;});
