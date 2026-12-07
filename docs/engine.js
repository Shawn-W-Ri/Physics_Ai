/**
 * Deterministic, browser-local teaching operators. No pretrained checkpoints,
 * external data or hidden model-performance claims. All functions are pure.
 */
export const MODEL_IDS = ['mlp','cnn','fcn','resnet','inceptiontime','rnn','lstm','gru','bilstm','tcn','causal','dilated','attention','informer','autoformer','fedformer','patchtst','itransformer','timesnet','s4','mamba','timemachine','dlinear','nbeats','nhits','stgcn','graphwavenet','contrastive','masked','ts2vec','tst','chronos','timesfm','moment'];
const N = 128;
const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
const mean = a => a.reduce((s,v)=>s+v,0)/a.length;
const variance = a => { const m=mean(a); return mean(a.map(v=>(v-m)**2)); };
const sigmoid = x => 1/(1+Math.exp(-x));
const metric = (label,value,unit) => ({label,value:typeof value === 'number'?Number(value.toFixed(4)):value,...(unit?{unit}: {})});
const control = (key,label,min,max,step,value,unit) => ({key,label,min,max,step,value,...(unit?{unit}: {})});
const config = {
  mlp:[control('width','局部输入窗口',3,15,2,7),control('gain','固定权重增益',0.2,2,0.1,1)],
  cnn:[control('width','卷积核大小',3,21,2,7)],
  fcn:[control('width','卷积核大小',3,15,2,7),control('depth','卷积层数',1,4,1,3)],
  resnet:[control('width','卷积核大小',3,15,2,5),control('residual','残差分支权重',0,1,0.05,0.4)],
  inceptiontime:[control('width','最小卷积尺度',3,9,2,3),control('branches','并行分支数',2,4,1,3)],
  rnn:[control('memory','循环权重',0,0.95,0.05,0.6)],
  lstm:[control('forget','固定遗忘门',0.05,0.95,0.05,0.75),control('gate','固定输出门',0.1,1,0.05,0.8)],
  gru:[control('update','保留旧状态的门值',0.05,0.95,0.05,0.65),control('reset','重置门',0,1,0.05,0.5)],
  bilstm:[control('forget','双向遗忘门',0.05,0.95,0.05,0.7)],
  tcn:[control('width','因果卷积核大小',2,5,1,3),control('depth','膨胀卷积层数',1,5,1,3)],
  causal:[control('width','因果卷积核大小',2,21,1,7)],
  dilated:[control('width','卷积核大小',2,7,1,3),control('dilation','膨胀率',1,12,1,4)],
  attention:[control('temperature','注意力温度',0.1,2,0.1,0.7)],
  informer:[control('queries','保留活跃查询数',2,16,1,6),control('temperature','注意力温度',0.1,2,0.1,0.7)],
  autoformer:[control('width','趋势分解窗口',3,31,2,15),control('lags','聚合延迟数',1,8,1,3)],
  fedformer:[control('modes','保留低频模态',1,24,1,6)],
  patchtst:[control('patch','Patch 长度',4,16,4,8),control('temperature','Patch 注意力温度',0.1,2,0.1,0.7)],
  itransformer:[control('temperature','变量注意力温度',0.1,2,0.1,0.5)],
  timesnet:[control('period','折叠周期',8,32,1,24),control('width','二维平滑半径',1,4,1,1)],
  s4:[control('tau','状态记忆时间常数',2,40,1,12),control('states','对角状态数',1,8,1,4)],
  mamba:[control('selectivity','输入选择敏感度',0,4,0.1,1.5)],
  timemachine:[control('selectivity','输入选择敏感度',0,4,0.1,1.5),control('scale','粗尺度采样间隔',2,8,1,4)],
  dlinear:[control('width','分解窗口',3,21,2,9)],
  nbeats:[control('degree','趋势基函数次数',1,3,1,2),control('harmonics','周期基函数数',1,6,1,3)],
  nhits:[control('scale','粗尺度池化间隔',2,12,1,6)],
  stgcn:[control('coupling','邻居聚合强度',0,1,0.05,0.5),control('width','时间卷积核大小',3,15,2,5)],
  graphwavenet:[control('temperature','自适应邻接温度',0.1,2,0.1,0.6),control('dilation','时间卷积膨胀率',1,8,1,2)],
  contrastive:[control('augmentation','视图扰动强度',0.05,0.8,0.05,0.3),control('temperature','对比损失温度',0.05,1,0.05,0.2)],
  masked:[control('ratio','遮蔽比例',0.1,0.7,0.05,0.3)],
  ts2vec:[control('augmentation','视图扰动强度',0.05,0.8,0.05,0.2),control('level','层次池化尺度',2,16,2,4)],
  tst:[control('ratio','遮蔽比例',0.1,0.7,0.05,0.3),control('bandwidth','时间注意力带宽',1,12,1,4)],
  chronos:[control('bins','数值量化桶数',8,64,8,32)],
  timesfm:[control('patch','输入 Patch 长度',4,16,4,8)],
  moment:[control('ratio','Patch 遮蔽比例',0.1,0.7,0.05,0.3),control('patch','Patch 长度',4,16,4,8)]
};
export function getControls(modelId) {
  if(!config[modelId]) throw new RangeError(`Unknown model: ${modelId}`);
  return config[modelId].map(v=>({...v}));
}
function rng(seed=42) { let s=(Number(seed)>>>0)||1; return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;}; }
function gaussian(random) { return Math.sqrt(-2*Math.log(Math.max(1e-12,random())))*Math.cos(2*Math.PI*random()); }
export function generateSignal({noise=0.2,seed=42,signal='periodic'}={}) {
  const random=rng(seed), clean=Array.from({length:N},(_,i)=>{
    const t=i/N;
    if(signal==='chirp') return Math.sin(2*Math.PI*(t+5*t*t)) + 0.2*t;
    if(signal==='pulse') { const p=(i%26)-8;return 1.7*Math.exp(-p*p/5)-0.25*Math.exp(-((p-6)**2)/12)+0.08*Math.sin(2*Math.PI*t); }
    return Math.sin(2*Math.PI*4*t)+0.28*Math.sin(2*Math.PI*9*t+0.4)+0.35*t;
  });
  return {clean,input:clean.map(v=>v+clamp(Number(noise)||0,0,0.8)*gaussian(random))};
}
function smooth(x,width=7,causal=false,dilation=1) {
  const w=Math.max(1,Math.round(width)), d=Math.max(1,Math.round(dilation));
  return x.map((_,i)=>{
    let sum=0,weight=0;
    for(let j=0;j<w;j++) { const k=i+(causal?-j:j-Math.floor(w/2))*d; if(k>=0&&k<x.length){sum+=x[k];weight++;} }
    return weight?sum/weight:0;
  });
}
const upsample=(x,n=N)=>Array.from({length:n},(_,i)=>x[Math.min(x.length-1,Math.floor(i*x.length/n))]);
const pool=(x,size)=>Array.from({length:Math.ceil(x.length/size)},(_,i)=>mean(x.slice(i*size,(i+1)*size)));
const softmax=a=>{const m=Math.max(...a), ex=a.map(v=>Math.exp(v-m)),s=ex.reduce((t,v)=>t+v,0);return ex.map(v=>v/s);};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cosine=(a,b)=>dot(a,b)/Math.max(1e-12,Math.sqrt(dot(a,a)*dot(b,b)));
const mse=(a,b,indices)=>mean((indices||a.map((_,i)=>i)).map(i=>(a[i]-b[i])**2));
function attention(tokens,temperature=0.7,features) {
  const f=features||tokens.map((v,i)=>[v, tokens[Math.max(0,i-1)]-v]);
  const matrix=f.map(q=>softmax(f.map(k=>dot(q,k)/(Math.sqrt(q.length)*temperature))));
  return {matrix,values:matrix.map(row=>dot(row,tokens))};
}
function dft(x) {
  return Array.from({length:Math.floor(x.length/2)+1},(_,k)=>{
    let re=0,im=0;
    for(let t=0;t<x.length;t++){ const a=2*Math.PI*k*t/x.length;re+=x[t]*Math.cos(a);im-=x[t]*Math.sin(a); }
    return {re:re/x.length,im:im/x.length,power:(re*re+im*im)/(x.length*x.length)};
  });
}
function inverseLowpass(x,modes) {
  const spectrum=dft(x);
  return x.map((_,t)=>spectrum.slice(0,modes+1).reduce((s,z,k)=>s+(k===0||2*k===x.length?1:2)*(z.re*Math.cos(2*Math.PI*k*t/x.length)-z.im*Math.sin(2*Math.PI*k*t/x.length)),0));
}
function recurrent(x,mode,p) {
  let h=0,c=0;
  return x.map(v=>{
    if(mode==='rnn')h=Math.tanh(0.6*v+p.memory*h);
    else if(mode==='lstm'){c=p.forget*c+(1-p.forget)*Math.tanh(v);h=(p.gate??1)*Math.tanh(c);}
    else {const candidate=Math.tanh(v+p.reset*h);h=p.update*h+(1-p.update)*candidate;}
    return h;
  });
}
function selectiveScan(x,sensitivity) {
  let state=0;const gates=[];
  const values=x.map(v=>{const a=sigmoid(0.6+sensitivity*v);gates.push(a);state=a*state+(1-a)*v;return state;});
  return {values,gates};
}
function channelSignals(x) {
  return [x,x.map((_,i)=>0.8*x[Math.max(0,i-4)]),x.map((_,i)=>-0.6*x[Math.max(0,i-9)]),smooth(x,9,true)];
}
function interpolateMasked(x,mask) {
  return x.map((v,i)=>{
    if(!mask[i])return v;
    let left=i-1,right=i+1;
    while(left>=0&&mask[left])left--;
    while(right<x.length&&mask[right])right++;
    if(left<0)return x[right];if(right===x.length)return x[left];
    return x[left]+(x[right]-x[left])*(i-left)/(right-left);
  });
}
function fitLine(x) {
  const n=x.length,mt=(n-1)/2,m=mean(x);let a=0,b=0;
  x.forEach((v,i)=>{a+=(i-mt)*(v-m);b+=(i-mt)**2;});
  const slope=a/Math.max(b,1e-9);return t=>m+slope*(t-mt);
}
function solve(a,b) {
  const m=a.map((row,i)=>[...row,b[i]]),n=b.length;
  for(let i=0;i<n;i++) {
    let p=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;
    [m[p],m[i]]=[m[i],m[p]];
    const v=m[i][i]||1e-10;for(let k=i;k<=n;k++)m[i][k]/=v;
    for(let j=0;j<n;j++)if(i!==j){const r=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=r*m[i][k];}
  }
  return m.map(row=>row[n]);
}
function linearBasisFit(x,degree,harmonics) {
  const spectrum=dft(x), ranked=spectrum.map((v,i)=>({i,power:v.power})).slice(1).sort((a,b)=>b.power-a.power).slice(0,harmonics);
  const basis=t=>[...Array.from({length:degree+1},(_,k)=>(t/x.length)**k),...ranked.flatMap(({i})=>[Math.sin(2*Math.PI*i*t/x.length),Math.cos(2*Math.PI*i*t/x.length)])];
  const rows=x.map((_,t)=>basis(t)),size=rows[0].length;
  const a=Array.from({length:size},(_,i)=>Array.from({length:size},(_,j)=>rows.reduce((s,r)=>s+r[i]*r[j],0)+(i===j?0.001:0)));
  const b=Array.from({length:size},(_,i)=>rows.reduce((s,r,t)=>s+r[i]*x[t],0));
  const weights=solve(a,b);return t=>dot(basis(t),weights);
}
function entropy(matrix) {return mean(matrix.map(row=>-row.reduce((s,v)=>s+(v>0?v*Math.log(v):0),0)));}

export function runDemo(modelId,options={}) {
  return runExperiment(modelId,generateSignal(options),options);
}

/** Exposed for reproducibility and causal/leakage tests with controlled inputs. */
export function runExperiment(modelId,data,options={}) {
  const controls=getControls(modelId),p={};
  for(const c of controls) {const supplied=Number(options[c.key]??c.value),bounded=clamp(Number.isFinite(supplied)?supplied:c.value,c.min,c.max);p[c.key]=Number(clamp(c.min+Math.round((bounded-c.min)/c.step)*c.step,c.min,c.max).toFixed(8));}
  if(!data||!['input','clean'].every(key=>Array.isArray(data[key])&&data[key].length===N&&data[key].every(Number.isFinite)))throw new TypeError('Expected input and clean to each contain 128 finite samples.');
  const x=[...data.input],clean=[...data.clean], random=rng(Number(options.seed??42)+97);
  let output,secondary,matrix,outputLabel='中间特征',secondaryLabel,matrixLabel,explanation,details=[],metrics=[],forecastStart;
  const featureMetric=()=>[metric('特征均值',mean(output)),metric('特征标准差',Math.sqrt(variance(output)))];
  switch(modelId) {
    case 'mlp': {
      output=x.map((_,i)=>{const hidden=[0,1,2,3].map(h=>Math.tanh(Array.from({length:p.width},(_,j)=>x[clamp(i+j-Math.floor(p.width/2),0,N-1)]*Math.sin((h+1)*(j+1)) *p.gain/Math.sqrt(p.width)).reduce((a,b)=>a+b,0)));return mean(hidden);});
      explanation='局部窗口经固定权重的两层感知机映射为特征。调节窗口或增益，观察非线性响应；权重未经训练，这不是分类结果。';
      details=['固定正弦权重 → tanh 隐层 → 均值读出','窗口内所有位置相互连接；本实验是逐窗口 MLP，不是整段分类器。'];break;
    }
    case 'cnn':
      output=smooth(x,p.width);outputLabel='一维卷积特征';
      explanation='用归一化均值卷积核沿时间移动，实际计算局部卷积。当前演示固定的平滑滤波器；完整 1D-CNN 会从数据学习卷积核。';
      metrics=[metric('卷积核长度',p.width,'点'),metric('相对干净信号 RMSE',Math.sqrt(mse(output,clean)))];break;
    case 'fcn': {
      output=[...x];for(let i=0;i<p.depth;i++)output=smooth(output,p.width).map(v=>Math.max(0,v));
      explanation='依次执行固定均值卷积与 ReLU，并计算全局平均池化读出。仅展示 FCN 的卷积与池化过程，没有训练分类头。';
      metrics=[metric('全局平均池化值',mean(output)),metric('有效感受野',1+p.depth*(p.width-1),'点')];break;
    }
    case 'resnet':
      secondary=smooth(x,p.width).map(v=>Math.tanh(v));secondaryLabel='残差分支 F(x)';output=x.map((v,i)=>v+p.residual*secondary[i]);
      explanation='计算 y = x + αF(x)，其中 F 是固定卷积加 tanh。残差权重为 0 时输出严格等于输入；本实验没有训练 ResNet 参数。';break;
    case 'inceptiontime': {
      const branches=Array.from({length:p.branches},(_,i)=>smooth(x,p.width*(2**i)));
      output=x.map((_,i)=>mean(branches.map(b=>b[i])));secondary=branches[0];secondaryLabel='最小尺度分支';
      explanation='并行执行不同长度的固定卷积核并平均融合。观察窄核保留细节、宽核捕获低频；完整 InceptionTime 的拼接、瓶颈与训练集成未运行。';
      metrics=[metric('并行分支',p.branches),metric('最大卷积尺度',p.width*2**(p.branches-1),'点')];break;
    }
    case 'rnn':case 'lstm':case 'gru':
      output=recurrent(x,modelId,p);outputLabel='标量隐藏状态 h(t)';
      explanation=modelId==='rnn'?'逐点计算 h(t)=tanh(0.6x(t)+w·h(t−1))，观察记忆和饱和。固定权重、单个状态的原理实验，不是训练过的 RNN。':modelId==='lstm'?'逐点计算 c(t)=f·c(t−1)+(1−f)·tanh(x(t))，h(t)=o·tanh(c(t))。为隔离门控作用，固定遗忘门和输出门，并令输入门为 1−f；完整 LSTM 的可学习门未实现。':'逐点计算候选状态 tanh(x(t)+r·h(t−1))，再以 z 在旧状态与候选状态间插值。当前固定 z、r；完整 GRU 的门由输入及状态学习得到。';break;
    case 'bilstm': {
      const forward=recurrent(x,'lstm',p),backward=recurrent([...x].reverse(),'lstm',p).reverse();
      output=forward.map((v,i)=>(v+backward[i])/2);secondary=forward;secondaryLabel='仅正向状态';
      explanation='将固定门控的正向与反向状态平均融合。反向分支使用后续输入，只适合离线编码；不能把它作为在线预测实验。';break;
    }
    case 'tcn': {
      output=[...x];for(let i=0;i<p.depth;i++){const v=smooth(output,p.width,true,2**i);output=output.map((a,j)=>0.5*a+0.5*Math.tanh(v[j]));}
      explanation='逐层执行仅访问当前及历史样本的膨胀卷积，并加残差连接；卷积权重固定。膨胀率为 1, 2, 4…，没有使用未来数据。';
      metrics=[metric('理论感受野',1+(p.width-1)*(2**p.depth-1),'点'),metric('特征标准差',Math.sqrt(variance(output)))];break;
    }
    case 'causal':case 'dilated':
      output=smooth(x,p.width,true,p.dilation||1);outputLabel='因果卷积输出';
      explanation=modelId==='causal'?'对当前和过去样本做固定均值卷积，开头采用可用样本归一化。每个输出都不依赖未来输入；边界处理不同于固定零填充。':'以指定间隔抽取当前及历史样本，执行固定均值卷积。膨胀率增大时覆盖更长时间，但可能跳过短暂事件；开头只归一化可用样本。';
      metrics=[metric('感受野',1+(p.width-1)*(p.dilation||1),'点'),metric('核参数数',p.width)];break;
    case 'attention':case 'informer':case 'patchtst': {
      const patch=p.patch||8,tokens=pool(x,patch),att=attention(tokens,p.temperature);matrix=att.matrix;
      if(modelId==='informer') {
        const ranking=matrix.map((row,i)=>({i,score:Math.max(...row)-mean(row)})).sort((a,b)=>b.score-a.score);const keep=new Set(ranking.slice(0,p.queries).map(v=>v.i));
        matrix=matrix.map((row,i)=>keep.has(i)?row:Array(tokens.length).fill(1/tokens.length));
      }
      output=upsample(matrix.map(row=>dot(row,tokens)));secondary=upsample(tokens);secondaryLabel='分块均值 Token';matrixLabel='查询 × 键：每行权重和为 1';outputLabel='加权聚合特征';
      explanation=modelId==='attention'?'用分块均值及相邻差分构造二维 Q/K，实际计算 softmax(QKᵀ/(√2 × 温度)) 与值聚合。没有学习 Q/K/V 投影，也没有完整 Transformer。':modelId==='informer'?'仅保留权重差异较大的查询，其余查询使用均匀上下文。用于观察稀疏查询的作用；它是可解释简化，并非 Informer 论文 ProbSparse 的完整采样算法。':'将相邻采样点分为不重叠 Patch，以均值/差分形成 Token，再计算 Patch 间注意力。未实现可学习 Patch 嵌入、通道独立训练及预测头。';
      metrics=[metric('Token 数',tokens.length),metric('平均注意力熵',entropy(matrix),'nat')];break;
    }
    case 'itransformer': {
      const channels=channelSignals(x);matrix=channels.map(a=>softmax(channels.map(b=>cosine(a,b)/p.temperature)));
      output=x.map((_,t)=>matrix[0].reduce((s,w,j)=>s+w*channels[j][t],0));secondary=channels[1];secondaryLabel='合成变量 2';matrixLabel='变量 × 变量注意力';
      explanation='把四条由同一输入构造的传感器序列作为变量 Token，按余弦相似度做跨变量注意力。只展示倒置维度的思想，没有 iTransformer 的学习嵌入、前馈块或预测头。';
      metrics=[metric('变量数',4),metric('平均注意力熵',entropy(matrix),'nat')];break;
    }
    case 'autoformer': {
      const trend=smooth(x,p.width),season=x.map((v,i)=>v-trend[i]);
      const lags=Array.from({length:Math.floor(N/2)-2},(_,i)=>i+2).map(lag=>({lag,c:mean(season.map((v,t)=>v*season[(t-lag+N)%N]))})).sort((a,b)=>b.c-a.c).slice(0,p.lags);
      const weights=softmax(lags.map(v=>v.c*4));secondary=trend;secondaryLabel='移动平均趋势';output=trend.map((v,t)=>v+lags.reduce((s,l,i)=>s+weights[i]*season[(t-l.lag+N)%N],0));outputLabel='延迟聚合重构';
      explanation='实际分解趋势与季节项，计算循环自相关，再按强相关延迟聚合季节项。这里处理整段已观测数据，用于解释 Auto-Correlation；不是未来预测或完整 Autoformer。';
      metrics=[metric('最强延迟',lags[0].lag,'点'),metric('聚合延迟数',p.lags)];break;
    }
    case 'fedformer':
      output=inverseLowpass(x,p.modes);secondary=smooth(x,17);secondaryLabel='移动平均趋势';outputLabel='低频模态重构';
      explanation='直接计算离散傅里叶变换，保留 DC 和指定数量的低频模态，再逆变换。展示频域截断的效果；未实现 FEDformer 的随机频率选择、学习频域块和解码器。';
      metrics=[metric('保留频率数（含 DC）',p.modes+1),metric('相对干净真值 RMSE',Math.sqrt(mse(output,clean)))];break;
    case 'timesnet': {
      const rows=Math.ceil(N/p.period);matrix=Array.from({length:rows},(_,r)=>Array.from({length:p.period},(_,c)=>x[Math.min(N-1,r*p.period+c)]));
      output=x.map((_,t)=>{const row=Math.floor(t/p.period),col=t%p.period,values=[];for(let dr=-p.width;dr<=p.width;dr++)for(let dc=-p.width;dc<=p.width;dc++){const r=row+dr,c=col+dc;if(r>=0&&r<rows&&c>=0&&c<p.period&&r*p.period+c<N)values.push(matrix[r][c]);}return mean(values);});
      matrixLabel='周期编号 × 周期内位置（尾部补齐）';outputLabel='二维邻域平滑特征';
      explanation='将时间轴按可调周期折叠为二维，再在周期内/周期间做固定邻域平滑。尾部仅为矩阵显示补齐；聚合不使用补齐值。完整 TimesNet 的 FFT 多周期发现及学习卷积未运行。';
      metrics=[metric('折叠周期',p.period,'点'),metric('周期行数',rows)];break;
    }
    case 's4': {
      const states=Array(p.states).fill(0);output=x.map(v=>mean(states.map((s,k)=>{const a=Math.exp(-1/(p.tau*(k+1)/p.states));states[k]=a*s+(1-a)*v;return states[k];})));
      secondary=x.map((_,t)=>mean(states.map((_,k)=>{const a=Math.exp(-1/(p.tau*(k+1)/p.states));return (1-a)*a**t;})));secondaryLabel='状态空间冲激核';outputLabel='稳定状态读出';
      explanation='演示离散稳定对角状态空间：hₜ=A hₜ₋₁+B xₜ，输出取状态平均。同时显示的衰减核对应同一系统；这不是 S4 的 HiPPO 初始化、结构化矩阵或训练实现。';
      metrics=[metric('状态维数',p.states),metric('最慢离散特征值',Math.exp(-1/p.tau))];break;
    }
    case 'mamba':case 'timemachine': {
      const scan=selectiveScan(x,p.selectivity);secondary=scan.gates;secondaryLabel='输入依赖的状态保留系数';output=scan.values;
      if(modelId==='timemachine'){const coarse=upsample(selectiveScan(pool(x,p.scale),p.selectivity).values);output=output.map((v,i)=>(v+coarse[i])/2);}
      outputLabel='选择性扫描状态';
      explanation=modelId==='mamba'?'实际计算输入依赖的衰减 aₜ=σ(0.6+s·xₜ)，再更新 hₜ=aₜhₜ₋₁+(1−aₜ)xₜ。这是一维选择性状态原理实验，没有完整 Mamba 的参数化、卷积和训练权重。':'并行执行细尺度和池化粗尺度的标量选择性扫描，再上采样融合。用于观察多尺度状态变化；不是 TimeMachine 四 Mamba 模块结构、残差连接或其训练结果。';
      metrics=[metric('平均保留系数',mean(scan.gates)),metric('系数标准差',Math.sqrt(variance(scan.gates)))];break;
    }
    case 'dlinear':case 'nbeats':case 'nhits':case 'chronos':case 'timesfm': {
      forecastStart=96;const history=x.slice(0,forecastStart),truth=clean.slice(forecastStart);let predict;
      if(modelId==='dlinear') {
        const trend=smooth(history,p.width),line=fitLine(trend);predict=t=>line(t);secondary=Array.from({length:N},(_,t)=>line(t));secondaryLabel='仅基于已观测前缀拟合的趋势';
        explanation='先对前 96 点移动平均分解，再用最小二乘线性趋势外推。这里只演示分解与线性读出，没有学习 DLinear 两个时间投影矩阵；右侧 32 点完全不参与拟合。';
      } else if(modelId==='nbeats') {
        predict=linearBasisFit(history,p.degree,p.harmonics);
        explanation='只用前 96 点拟合多项式趋势和傅里叶基函数，再外推 32 点。展示 N-BEATS 的可解释基展开思想；系数来自最小二乘，不是神经残差堆栈。';
      } else if(modelId==='nhits') {
        const coarse=pool(history,p.scale),last=coarse.at(-1),lastStart=(coarse.length-1)*p.scale,lastCenter=(lastStart+history.length-1)/2,previousCenter=lastStart-(p.scale+1)/2,slope=(last-coarse.at(-2))/(lastCenter-previousCenter);predict=t=>last+slope*(t-lastCenter);
        secondary=upsample(coarse,forecastStart).concat(Array(32).fill(last));secondaryLabel='粗尺度池化与末值延续';
        explanation='对前 96 点做粗尺度池化，用最后两个池化块中心的斜率线性外推。观察采样尺度对平滑与外推的影响；未实现 N-HiTS 的层级残差网络和学习的多速率插值。';
      } else if(modelId==='chronos') {
        const scale=Math.max(0.01,mean(history.map(Math.abs))),q=v=>Math.round(clamp(v/scale,-3,3)/6*(p.bins-1)+(p.bins-1)/2),deq=v=>(v/(p.bins-1)*6-3)*scale;
        const tokens=history.map(q),quantized=tokens.map(deq),spectrum=dft(history),peak=spectrum.slice(1).reduce((best,v,i)=>v.power>best.power?{power:v.power,k:i+1}:best,{power:-1,k:1}),period=clamp(Math.round(history.length/peak.k),2,history.length);
        predict=t=>quantized[forecastStart-period+(t-forecastStart)%period];secondary=quantized.concat(Array.from({length:32},(_,i)=>predict(96+i)));secondaryLabel='量化 / 解量化序列';
        explanation='仅用前 96 点缩放并分桶；未来 Token 用主周期重复这个透明基线产生，再解量化。演示 Chronos 的数值 Token 化，不加载预训练语言模型，也不代表其预测精度。';
        details=[`历史数据估计周期：${period} 点；量化区间：±3 倍历史平均绝对值。`];
      } else {
        const patches=pool(history,p.patch),line=fitLine(patches.slice(-4)),base=patches.length-4,lastShape=history.slice(-p.patch).map(v=>v-patches.at(-1));
        predict=t=>line(t/p.patch-base)+lastShape[(t-forecastStart)%p.patch];secondary=upsample(patches,96).concat(Array.from({length:32},(_,i)=>predict(96+i)));secondaryLabel='Patch 均值 / 基线外推';
        explanation='把前 96 点分成 Patch，用最近四个 Patch 的均值趋势和最后一块局部形状外推。展示 Patch 输入输出的机制；没有加载 TimesFM 的预训练解码器。';
      }
      output=history.concat(Array.from({length:32},(_,i)=>predict(96+i)));outputLabel='前缀观测 + 教学基线外推';
      const predicted=output.slice(96);metrics=[metric('留出段 MAE',mean(predicted.map((v,i)=>Math.abs(v-truth[i])))),metric('留出段 RMSE',Math.sqrt(mse(predicted,truth))),metric('已观测 / 留出', '96 / 32','点')];
      details.push('所有拟合、缩放、频率选择仅访问输入前 96 点。指标以无噪声合成真值的后 32 点计算，只适用于当前演示。');break;
    }
    case 'stgcn':case 'graphwavenet': {
      const channels=channelSignals(x),temp=channels.map(c=>smooth(c,p.width||3,true,p.dilation||1));
      matrix=modelId==='stgcn'?Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>i===j?1-p.coupling:((i-j+4)%4===1||(j-i+4)%4===1?p.coupling/2:0))):Array.from({length:4},(_,i)=>softmax(Array.from({length:4},(_,j)=>Math.max(0,Math.sin((i+1)*(j+2))+0.3*(i===j))/p.temperature)));
      output=x.map((_,t)=>matrix[0].reduce((s,w,j)=>s+w*temp[j][t],0));secondary=channels[1];secondaryLabel='合成传感器 2';matrixLabel='目标节点 × 源节点聚合权重';outputLabel='节点 1 的时空聚合';
      explanation=modelId==='stgcn'?'对四个合成传感器先做因果时间卷积，再按环形图邻接加权聚合。图权重由滑块设定；没有训练 STGCN 的图卷积和门控时间卷积。':'用固定的节点得分经过 ReLU/softmax 构造邻接，配合膨胀因果时间卷积。只展示自适应图的参数化思想，节点嵌入未经学习，不是完整 Graph WaveNet。';
      metrics=[metric('节点数',4),metric('邻接行和',matrix[0].reduce((a,b)=>a+b,0))];break;
    }
    case 'contrastive':case 'ts2vec': {
      const view=x.map(v=>v+p.augmentation*gaussian(random));output=view;outputLabel='扰动后的正样本视图';secondary=smooth(view,modelId==='ts2vec'?p.level:4);secondaryLabel='池化特征视图';
      const level=p.level||4,embed=a=>{const v=pool(a,level);return v.concat([mean(a),Math.sqrt(variance(a))]);};
      const a=Array.from({length:4},(_,i)=>embed(x.slice(i*32,(i+1)*32))),b=Array.from({length:4},(_,i)=>embed(view.slice(i*32,(i+1)*32)));
      matrix=a.map(u=>b.map(v=>cosine(u,v)));matrixLabel='时间窗口 × 增广窗口余弦相似度';
      const temperature=p.temperature||0.2,loss=-mean(matrix.map((row,i)=>Math.log(Math.max(1e-12,softmax(row.map(v=>v/temperature))[i]))));
      explanation=modelId==='contrastive'?'生成同一序列的扰动视图，以手工池化特征计算四个窗口间的余弦相似度和 InfoNCE 损失。对角线为正样本，其余为演示负样本；没有训练编码器，也不是 TNC 的邻域采样完整复现。':'生成扰动视图，在可调时间尺度池化，计算窗口表征相似度和示例对比损失。演示层次表征的一个尺度；未实现 TS2Vec 的膨胀卷积编码器、多层联合损失和训练。';
      metrics=[metric('正样本平均相似度',mean(matrix.map((r,i)=>r[i]))),metric('示例 InfoNCE',loss)];break;
    }
    case 'masked':case 'tst':case 'moment': {
      const block=modelId==='moment'?p.patch:1,groups=Math.ceil(N/block),rank=Array.from({length:groups},(_,i)=>({i,r:random()})).sort((a,b)=>a.r-b.r),count=clamp(Math.round(groups*p.ratio),1,groups-1),chosen=new Set(rank.slice(0,count).map(v=>v.i));
      const mask=x.map((_,i)=>chosen.has(Math.floor(i/block)));output=interpolateMasked(x,mask);
      if(modelId==='tst') output=x.map((v,i)=>{if(!mask[i])return v;const weights=x.map((_,j)=>mask[j]?0:Math.exp(-(((i-j)/p.bandwidth)**2)/2)),sum=weights.reduce((a,b)=>a+b,0);return sum>1e-12?dot(weights,x)/sum:output[i];});
      secondary=x.map((v,i)=>mask[i]?0:v);secondaryLabel='遮蔽输入（遮蔽处显示为 0）';outputLabel='仅由未遮蔽点重建';
      matrix=[mask.map(v=>v?1:0)];matrixLabel='遮蔽位置：1 = 隐藏，0 = 可见';
      const indices=mask.map((v,i)=>v?i:-1).filter(i=>i>=0);
      explanation=modelId==='tst'?'随机隐藏输入点，仅从可见点按时间距离归一化加权重建。展示掩码学习任务；这是固定时间核注意力，没有 TST 的可学习 Transformer 编码器或训练。':modelId==='moment'?'按 Patch 隐藏输入，用两侧可见值线性插值重建。展示基础模型的 Patch 掩码任务；没有下载或运行 MOMENT 的预训练权重。':'随机隐藏采样点，仅使用两侧可见点进行线性插值。真实计算遮蔽段误差，用来理解掩码重建目标；不是训练过的神经网络，也不是 PatchTST 预训练的完整实现。';
      metrics=[metric('实际遮蔽比例',100*indices.length/N,'%'),metric('遮蔽点 RMSE（干净真值）',Math.sqrt(mse(output,clean,indices))),metric('遮蔽点 RMSE（输入目标）',Math.sqrt(mse(output,x,indices)))];break;
    }
    default:throw new RangeError(`Unknown model: ${modelId}`);
  }
  if(!metrics.length)metrics=featureMetric();
  return {input:x,clean,output,...(secondary?{secondary,secondaryLabel}:{}),...(matrix?{matrix,matrixLabel}:{}),outputLabel,metrics,explanation,details,...(forecastStart?{forecastStart}:{}),parameters:p};
}
