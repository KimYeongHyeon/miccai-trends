"use strict";

// Derived directly from the paper map records so the four screens share a corpus.
const methodGroups = data.taxonomy;
const methods = data.methods;
const recent = data.years.at(-1);
const methodPreview = ["U-shaped Architecture","Transformer","Segment Anything",
  "Language / Vision-Language Model","Diffusion","Flow Matching","State Space Model","Agent",
  "Test-Time Adaptation","Federated Learning"];
const fmt = n => number.format(n);
const pct = (k,n) => n ? `${(100*k/n).toFixed(1)}%` : "—";
const axisColor = i => palette[i % palette.length];
const evidenceChoices = [["","모든 근거"],["abstract","저자 초록"],["title","논문 제목"],["body","본문 발췌"]];
const evidenceNames = {abstract:"저자 초록",title:"제목",body:"본문 대체 텍스트"};

function mapUrl(view,query = {},id = "") {
  const params=new URLSearchParams({view});
  for (const [key,value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach(item=>params.append(key,item));
    else if (value !== null && value !== undefined) params.set(key,value);
  }
  return `?${params}${id ? "#" + encodeURIComponent(id) : ""}`;
}

function link(label,view,query,id,primary=false) {
  const a=node("a",label,`action${primary ? " primary" : ""}`);
  a.href=mapUrl(view,query,id);
  return a;
}

function panel(title,tag="section") {
  const section=node(tag,"","panel");
  if (title) section.append(node("h2",title));
  return section;
}

function heading(title,description) {
  const section=node("div","","dashboard-heading");
  section.append(node("h1",title),node("p",description,"subtle"));
  return section;
}

function labelled(name,control) {
  const label=node("label",name + " ");
  label.append(control);
  return label;
}

function dropdown(entries,value,onChange) {
  const select=node("select");
  options(select,entries);
  select.value=[...select.options].some(option => option.value===String(value)) ? value : entries[0][0];
  select.onchange=() => onChange(select.value);
  return select;
}

function switcher(entries,current,onChange,name) {
  const div=node("div","","actions segment-control");
  div.setAttribute("role","group");
  div.setAttribute("aria-label",name);
  for (const [value,label] of entries) {
    const button=node("button",label);
    button.type="button";
    button.dataset.control=name;
    button.dataset.value=value;
    button.setAttribute("aria-pressed",String(value===current));
    button.onclick=() => onChange(value);
    div.append(button);
  }
  return div;
}

function hasMethod(paper,method,evidence) {
  const item=paper.tags[method];
  return Boolean(item) && (!evidence || item.source===evidenceNames[evidence]);
}

const effectiveMethods = (paper,evidence="") => leafTags(paper,evidence);

function withEvidence(papers,evidence) {
  return papers.filter(paper => Object.keys(paper.tags).some(tag => hasMethod(paper,tag,evidence)));
}

function cohort(papers,{year="",tasks=[],multi=false,modality=""} = {}) {
  return papers.filter(paper => (!year || paper.year===Number(year)) &&
    (!tasks.length || tasks.some(task => paper.tasks.includes(task))) &&
    (!multi || paper.tasks.length>1) &&
    (!modality || paper.modalities.includes(modality)));
}

function byYear(papers,evidence="") {
  return data.years.map(year => {
    const all=papers.filter(paper => paper.year===year);
    return {year,all,known:withEvidence(all,evidence)};
  });
}

function svgElement(name,attributes={},label) {
  const element=document.createElementNS("http://www.w3.org/2000/svg",name);
  for (const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
  if (label !== undefined) element.textContent=label;
  return element;
}

function drawSeries(series,labels,metric,choose,selectedYear,mini=null) {
  const width=mini?520:850,height=mini?112:246,left=mini?33:46,right=20,top=15,bottom=mini?20:35;
  const color=i=>mini?.color ?? axisColor(i);
  const values=series.flatMap(item => item.values.filter(Number.isFinite));
  const peak=Math.max(0,...values);
  const unit=peak>=50 ? 10 : peak>=10 ? 5 : peak>=3 ? 1 : metric==="share" ? .5 : 1;
  const max=mini?.max ?? Math.max(unit * 4,Math.ceil(peak / unit) * unit);
  const x=i => left+i*(width-left-right)/Math.max(1,labels.length-1);
  const y=value => height-bottom-value*(height-top-bottom)/max;
  const svg=svgElement("svg",{viewBox:`0 0 ${width} ${height}`,class:"svg-chart",role:"img",
    "aria-label": "연도별 기법 " + (metric==="share" ? "근거 확인 비율" : "논문 수")});
  const ticks=mini?[0,25]:Array.from({length:5},(_,i)=>max*i/4);
  for(const value of ticks) {
    svg.append(svgElement("line",{x1:left,x2:width-right,y1:y(value),y2:y(value),stroke:"#dce4f3","stroke-dasharray":mini&&value?"4 3":""}));
    svg.append(svgElement("text",{x:left-7,y:y(value)+4,"text-anchor":"end",fill:"#49566d","font-size":11},
      `${Number(value.toFixed(1))}${metric==="share" ? "%" : ""}`));
  }
  labels.forEach((year,i) => {
    if(Number(selectedYear)===year) svg.append(svgElement("line",{x1:x(i),x2:x(i),y1:top,y2:height-bottom,
      stroke:"#6e8ab7","stroke-dasharray":"3 4"}));
    svg.append(svgElement("text",{x:x(i),y:height-(mini?4:10),"text-anchor":"middle",fill:"#33466c","font-size":11},year));
  });
  if (mini) for (const [j,item] of series.entries()) {
    const runs=[];
    let run=[];
    item.values.forEach((v,i) => {
      if(Number.isFinite(v)) run.push([x(i),y(v)]);
      else if(run.length) {runs.push(run);run=[];}
    });
    if(run.length) runs.push(run);
    for(const points of runs) {
      if(points.length<2) continue;
      const ground=height-bottom;
      const area=`M${points[0][0]} ${ground} L${points.map(([px,py])=>`${px} ${py}`).join(" L")} L${points.at(-1)[0]} ${ground} Z`;
      svg.append(svgElement("path",{d:area,fill:color(j),"fill-opacity":.11,stroke:"none"}));
    }
  }
  series.forEach((item,j) => {
    let path="", previous=false;
    item.values.forEach((v,i) => {
      if (!Number.isFinite(v)) {previous=false;return;}
      path+=`${previous?" L":" M"}${x(i)} ${y(v)}`;
      previous=true;
    });
    if(path) svg.append(svgElement("path",{d:path,fill:"none",stroke:color(j),"stroke-width":2.4,
      "stroke-dasharray":j % 3===1 ? "5 4" : j % 3===2 ? "2 3" : ""}));
    item.values.forEach((v,i) => {
      if(!Number.isFinite(v)) return;
      const point=svgElement("circle",{cx:x(i),cy:y(v),r:mini?2.5:4.5,fill:"white",stroke:color(j),"stroke-width":2});
      const sample=item.samples?.[i];
      const detail=sample? ` (${fmt(sample.count)}/${fmt(sample.total)}편)` : "";
      point.append(svgElement("title",{},`${labels[i]} · ${item.name} · ${Number(v.toFixed(1))}${metric==="share"?"%":"편"}${detail}`));
      if(choose) { point.style.cursor="pointer"; point.onclick=() => choose(labels[i]); }
      svg.append(point);
    });
  });
  return svg;
}

function seriesLegend(series) {
  const wrapper=node("div","","chart-legend");
  series.forEach(({name},i) => {
    const entry=node("span",name);
    const dot=node("i","","dot"); dot.style.background=axisColor(i);
    entry.prepend(dot); wrapper.append(entry);
  });
  return wrapper;
}

function tableHead(table,labels) {
  const head=table.createTHead().insertRow();
  for (const name of labels) {const th=node("th",name); th.scope="col"; head.append(th);}
  return table.createTBody();
}

function row(table,name,cells) {
  const r=table.insertRow();
  const h=node("th",name);h.scope="row";r.append(h);
  for (const value of cells) {
    const cell=r.insertCell();
    if(value instanceof Node)cell.append(value);else cell.textContent=value;
  }
  return r;
}

function tableContainer(table) {
  const div=node("div","","table-wrap");
  div.append(table);
  return div;
}

function renderFlow() {
  const wrapper=el("flow-view");
  const families=[
    {label:"Foundation & VLM",methods:["Segment Anything","Language / Vision-Language Model"],note:"범용 분할 모델과 영상·언어 모델",color:"#2563eb"},
    {label:"Transformer / Hybrid",methods:["Transformer"],note:"Transformer 계열과 혼합 모델",color:"#a65207"},
    {label:"Diffusion & Generative",methods:["Diffusion","Flow Matching","Generative Adversarial Network"],note:"Diffusion, Flow Matching, GAN",color:"#087971"},
    {label:"CNN / U-Net",methods:["CNN","U-shaped Architecture"],note:"CNN 및 U-Net 계열",color:"#555d73"},
  ];
  const taskLabels={segmentation:"분할",classification_detection:"진단·분류",longitudinal_prognosis:"예측·예후",
    enhancement_reconstruction:"복원·향상",registration:"정합·추적",virtual_staining:"가상 염색"};
  const modalities=["mri","ct","histopathology_wsi","ultrasound","xray_mammo","pet_nuclear"];
  const state={family:null,task:"",modality:"",tab:"summary"};
  const fits=(paper,family)=>!family || family.methods.some(method=>hasMethod(paper,method));
  const count=(papers,name)=>papers.filter(paper=>hasMethod(paper,name)).length;
  const topicGroups=data.groups.filter(group=>groupSummary.get(group.id));
  const baselineYear=data.years.at(-4);

  function update(focusKey) {
    const {family,task,modality,tab}=state;
    const context=cohort(data.papers,{tasks:task?[task]:[],modality});
    const annual=byYear(context);
    const matched=context.filter(paper=>fits(paper,family));
    const familyPool=data.papers.filter(paper=>fits(paper,family));
    const scope=[data.modalities[modality],taskLabels[task]].filter(Boolean);
    const active=[family?.label,...scope].filter(Boolean);
    const header=node("div","","remix-flow-header dashboard-heading");
    const intro=node("div");
    intro.append(node("h1","연구 패러다임 트렌드 대시보드"),node("p","카드와 표를 선택해 기술, 모달리티, 연구 과제를 교차 탐색합니다.","subtle"));
    const filterBar=node("div","","remix-flow-filters");
    const status=node("span",`${active.join(" · ") || "전체"} (${fmt(matched.length)}편)`,"remix-pill");
    status.setAttribute("role","status");
    const reset=node("button","초기화");
    reset.type="button";
    reset.onclick=()=>{Object.assign(state,{family:null,task:"",modality:""});update("card-0");};
    filterBar.append(status);
    if(active.length) filterBar.append(reset);
    header.append(intro,filterBar);

    const trend=node("section","","remix-trend");
    const trendHeading=node("div","","remix-section-title");
    const observedTotal=annual.reduce((sum,{known})=>sum+known.length,0);
    trendHeading.append(node("h2","기법 계열별 비율과 연도별 추이 (2021–2026)"),
      node("p",`${scope.join(" · ") || "전체"} ${fmt(context.length)}편 중 기법 근거 확인 ${fmt(observedTotal)}편`,"subtle"));
    const cards=node("div","","remix-paradigms");
    const samples=families.map(item=>annual.map(({known})=>({
      count:known.filter(paper=>fits(paper,item)).length,total:known.length
    })));
    const curves=samples.map(series=>series.map(({count,total})=>total?100*count/total:NaN));
    const chartMax=Math.max(50,25*Math.ceil(Math.max(0,...curves.flat().filter(Number.isFinite))/25));
    families.forEach((item,index)=>{
      const key=`card-${index}`;
      const values=curves[index];
      const total=samples[index].reduce((sum,sample)=>sum+sample.count,0);
      const latest=samples[index].at(-1);
      const card=node("button","","panel remix-paradigm");
      card.type="button";
      card.dataset.flowKey=key;
      card.style.setProperty("--paradigm-color",item.color);
      card.setAttribute("aria-pressed",String(family===item));
      const title=node("strong",item.label,"remix-card-title");
      const left=node("div");
      left.append(title,node("p",item.note,"subtle"));
      const right=node("div","","remix-card-metric");
      right.append(node("strong",pct(total,observedTotal)),
        node("small",observedTotal?`6년 합계 ${fmt(total)}/${fmt(observedTotal)}편`:"기법 근거 없음","subtle"),
        node("small",latest.total?`${recent}년 ${fmt(latest.count)}/${fmt(latest.total)}편`:`${recent}년 기법 근거 없음`,"subtle"));
      const top=node("div","","remix-card-top");
      top.append(left,right);
      card.append(top,drawSeries([{name:item.label,values,samples:samples[index]}],data.years,"share",null,null,{max:chartMax,color:item.color}));
      card.onclick=()=>{state.family=family===item?null:item;update(key);};
      cards.append(card);
    });
    trend.append(trendHeading,cards);

    const cross=node("div","","remix-cross");
    const matrix=panel("모달리티별 임상 과제 분포");
    matrix.append(node("p","셀을 선택하면 오른쪽 요약과 하단 연구 묶음이 갱신됩니다.","subtle"));
    const taskIds=Object.keys(taskLabels);
    const modalityRows=modalities.map(id=>{
      const papers=cohort(familyPool,{modality:id});
      return {id,total:papers.length,counts:taskIds.map(key=>papers.filter(paper=>paper.tasks.includes(key)).length)};
    });
    const maxCell=Math.max(1,...modalityRows.flatMap(item=>item.counts));
    const table=node("table","","data-table remix-cross-table");
    const body=tableHead(table,["모달리티",...Object.values(taskLabels),"합계"]);
    for(const {id,total,counts} of modalityRows) {
      const cells=counts.map((n,i)=>{
        const key=`${id}-${taskIds[i]}`;
        const button=node("button",fmt(n),"matrix-cell");
        button.type="button";
        button.dataset.flowKey=key;
        const selected=modality===id && task===taskIds[i];
        button.setAttribute("aria-label",`${data.modalities[id]} · ${taskLabels[taskIds[i]]} ${fmt(n)}편`);
        button.setAttribute("aria-pressed",String(selected));
        button.style.background=n?`rgba(0,74,198,${.08+.88*n/maxCell})`:"#f1f5f9";
        button.style.color=n/maxCell>.57?"white":"#161c2d";
        button.onclick=()=>{state.modality=selected?"":id;state.task=selected?"":taskIds[i];update(key);};
        return button;
      });
      row(body,data.modalities[id],[...cells,fmt(total)]);
    }
    matrix.append(tableContainer(table),node("p","합계는 모달리티별 논문 수입니다. 여러 과제를 다룬 논문이 각 셀에 포함될 수 있습니다.","subtle"));
    const summary=panel(null,"aside");
    const tabs=switcher([["summary","동향 요약"],["papers","논문과 근거"]],tab,value=>{state.tab=value;update(`tab-${value}`);},"선택 조건 상세");
    for(const button of tabs.children) button.dataset.flowKey=`tab-${button.dataset.value}`;
    summary.append(tabs);
    const latest=matched.filter(paper=>paper.year===recent);
    const observed=withEvidence(matched,"");
    const topMethods=methodPreview.map(name=>[name,count(matched,name)]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const detailMethods=new Set(family?.methods ?? topMethods.map(([name])=>name));
    if(tab==="summary") {
      summary.append(node("h2",active.join(" · ") || "전체 논문 동향"),node("p",`전체 ${fmt(matched.length)}편 · 기법 근거 ${fmt(observed.length)}편 · ${recent}년 ${fmt(latest.length)}편`,"subtle"));
      const list=node("ul","","analytic-list");
      for(const [name,n] of topMethods) {
        const item=node("li");
        item.append(node("span",name),node("b",`${fmt(n)}편`));
        list.append(item);
      }
      if(topMethods.length) summary.append(list);
    } else {
      summary.append(node("h2","최근 논문과 기법 근거"),
        evidencePreview(observed.slice().sort((a,b)=>b.year-a.year),detailMethods,""));
    }
    summary.append(link("선택 논문을 지도에서 보기 →","map",{task,modality,tech:family?.methods},null,true));
    cross.append(matrix,summary);

    const topics=panel("주요 연구 묶음");
    topics.classList.add("remix-topics");
    topics.append(node("p",`논문 지도에서 같은 기법 태그로 묶인 집단 · ${baselineYear}년 대비 ${recent}년 논문 수 변화`,"subtle"));
    const ranked=topicGroups.map(group=>{
      const papers=matched.filter(paper=>paper.group===group.id);
      const name=groupSummary.get(group.id);
      return {name,papers,n:papers.filter(paper=>paper.year===recent).length,before:papers.filter(paper=>paper.year===baselineYear).length};
    }).filter(group=>group.papers.length).sort((a,b)=>b.n-a.n || b.papers.length-a.papers.length).slice(0,6);
    if(ranked.length) {
      const list=node("table","","data-table");
      const rows=tableHead(list,["대표 기법","주요 모달리티","주요 연구 과제",`${recent}년 논문 수`,`${baselineYear}년 대비`]);
      function topLabels(papers,labels,field) {
        return Object.entries(labels).map(([id,label])=>[label,papers.filter(paper=>paper[field].includes(id)).length])
          .filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([label])=>label).join(" · ") || "—";
      }
      for(const {name,papers,n,before} of ranked) {
        const change=before?(n-before)*100/before:null;
        row(rows,name,[topLabels(papers,data.modalities,"modalities"),topLabels(papers,taskLabels,"tasks"),
          `${fmt(n)}편`,change===null?"—":`${change>0?"+":""}${change.toFixed(1)}%`]);
      }
      topics.append(tableContainer(list));
    } else topics.append(node("p","선택 조건의 연구 묶음이 없습니다.","subtle"));
    const literature=node("a","영상 분할 문헌 묶음 보기 →","action");
    literature.href="./literature-clusters.html?mode=topics";
    topics.append(literature);
    wrapper.replaceChildren(header,trend,cross,topics);
    if(focusKey) wrapper.querySelector(`[data-flow-key="${focusKey}"]`)?.focus({preventScroll:true});
  }
  update();
}

function modalityOptions() {
  return [["","모든 영상 종류"],...Object.entries(data.modalities)];
}

function check(label,checked,onChange,level=0) {
  const input=node("input");
  input.type="checkbox";input.checked=checked;input.onchange=() => onChange(input.checked);
  const wrapper=labelled(label,input);
  wrapper.prepend(input);
  wrapper.className=`filter-row level-${Math.min(level,3)}`;
  return wrapper;
}

function methodCheckboxes(items,container,selected,update,rows,level=0) {
  for(const item of items) {
    const option=check(item.name,selected.has(item.name),on => {
      if(on) selected.add(item.name);else selected.delete(item.name);
      update();
    },level);
    container.append(option);
    rows.set(item.name,option);
    methodCheckboxes(item.children,container,selected,update,rows,level+1);
  }
}

function evidencePreview(papers, selected, evidence) {
  const list=node("ul","","analytic-list");
  const shown=papers.slice(0,4);
  for(const paper of shown) {
    const candidate=[...selected].find(name=>hasMethod(paper,name,evidence));
    const li=node("li");
    const a=node("a",`${paper.year} · ${paper.title}`);
    a.href=mapUrl("map",{task:"",evidence},paper.id);
    li.append(a);
    if(candidate) {
      const {source,text}=paper.tags[candidate];
      const details=node("details","","analytic-paper-evidence");
      details.append(node("summary",`${candidate} · ${source} 근거`),node("blockquote",text));
      li.append(details);
    } else li.append(node("span",paper.source,"subtle"));
    list.append(li);
  }
  return shown.length ? list : node("p","현재 조건에 해당하는 근거가 없습니다.","subtle");
}

function combinations(papers,evidence) {
  const counts=new Map();
  for(const paper of papers) {
    const names=effectiveMethods(paper,evidence).sort();
    for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
      const pair=names[i]+" + "+names[j];
      counts.set(pair,(counts.get(pair)??0)+1);
    }
  }
  return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,4);
}

function renderExplore() {
  const wrapper=el("explore-view");
  const initialTask=queryParams.get("task");
  const initialMethod=queryParams.get("method");
  const tasks=new Set(Object.hasOwn(data.tasks,initialTask)?[initialTask]:[]);
  const selected=new Set(methods.includes(initialMethod)?[initialMethod]:["Transformer","Diffusion","Segment Anything"]);
  const settings={modality:data.modalities[queryParams.get("modality")] ? queryParams.get("modality") : "",
    year:recent,metric:"share",multi:initialTask==="multi",combine:"or",evidence:evidenceNames[queryParams.get("evidence")]?queryParams.get("evidence"):""};
  const layout=node("div","","analytic-layout");
  const filters=panel(null,"aside");
  filters.classList.add("analytic-filters");
  filters.setAttribute("aria-label","탐색 조건");
  const content=node("div","","explore-content");
  const title=heading("복합 기법·과제 추이 탐색","");
  const summary=title.lastChild;

  function section(name,parent=filters) {
    const group=node("fieldset");
    group.append(node("legend",name));
    parent.append(group);
    return group;
  }

  const sidebarTitle=node("h2","탐색 조건");
  const scopeOptions=node("details","","explore-options");
  scopeOptions.append(node("summary","과제와 영상 종류"));
  scopeOptions.open=true;
  filters.append(sidebarTitle,scopeOptions);
  const taskChoice=section("연구 과제",scopeOptions);
  taskChoice.append(node("p","과제를 선택하지 않으면 전체 과제가 포함됩니다.","subtle"));
  for(const [id,label] of Object.entries(data.tasks)) taskChoice.append(check(label,tasks.has(id),enabled=>{
    if(enabled) tasks.add(id);else tasks.delete(id);updateExplore();
  }));
  taskChoice.append(check("다중 과제 논문만",settings.multi,on=>{settings.multi=on;updateExplore();}));
  const modality=dropdown(modalityOptions(),settings.modality,value=>{settings.modality=value;updateExplore();});
  modality.className="filter-select";
  modality.setAttribute("aria-label","영상 종류");
  section("영상 종류",scopeOptions).append(modality);
  const evidenceFilter=dropdown(evidenceChoices,settings.evidence,value=>{settings.evidence=value;updateExplore();});
  evidenceFilter.className="filter-select";
  evidenceFilter.setAttribute("aria-label","근거 범위");
  section("근거 범위",scopeOptions).append(evidenceFilter);
  const methodChoice=section("기법");
  methodChoice.classList.add("method-choice");
  const search=node("input");
  search.type="search";
  search.placeholder="기법 이름 검색";
  search.setAttribute("aria-label","기법 이름 검색");
  search.className="technique-query";
  const tree=node("div","","filter-tree");
  const categoryRows=[];
  methodChoice.append(search,tree);
  for(const category of methodGroups) {
    const detail=node("details");
    detail.open=category.name==="모델 구조";
    detail.append(node("summary",category.name));
    const rows=new Map();
    methodCheckboxes(category.nodes,detail,selected,updateExplore,rows);
    categoryRows.push({detail,rows,initialOpen:detail.open});
    tree.append(detail);
  }
  const treeEmpty=node("p","일치하는 기법이 없습니다.","subtle");
  treeEmpty.hidden=true;
  tree.append(treeEmpty);
  search.oninput=()=>{
    const term=search.value.trim().toLowerCase();
    let found=false;
    for(const {detail,rows,initialOpen} of categoryRows) {
      let groupFound=false;
      for(const [name,option] of rows) {
        option.hidden=Boolean(term && !name.toLowerCase().includes(term));
        groupFound ||= !option.hidden;
      }
      detail.hidden=!groupFound;
      detail.open=term ? groupFound : initialOpen;
      found ||= groupFound;
    }
    treeEmpty.hidden=found;
  };

  function setTechnique(name,enabled) {
    if(enabled) selected.add(name);else selected.delete(name);
    for(const {rows} of categoryRows) {
      const control=rows.get(name)?.querySelector("input");
      if(control) control.checked=enabled;
    }
    updateExplore();
  }

  function updateExplore() {
    const pool=cohort(data.papers,{tasks:[...tasks],multi:settings.multi,modality:settings.modality});
    const examined=withEvidence(pool,settings.evidence);
    const annual=byYear(pool,settings.evidence);
    const names=[...selected];
    summary.textContent=`전체 ${fmt(data.papers.length)}편`
      +(pool.length===data.papers.length?"":` · 조건에 해당 ${fmt(pool.length)}편`)
      +` · 기법 근거 확인 ${fmt(examined.length)}편`;
    const previous=document.activeElement;
    const previousControl=previous?.dataset.control;
    const previousValue=previous?.dataset.value;
    const enough=(p,name)=>hasMethod(p,name,settings.evidence);
    const combined=p=>names.length && (settings.combine==="and" ? names.every(name=>enough(p,name)) : names.some(name=>enough(p,name)));
    const measure=(k,n)=> settings.metric==="count" ? k : n ? k*100/n : NaN;
    const curves=names.map(name=>({name,values:annual.map(({known})=>measure(known.filter(p=>enough(p,name)).length,known.length))}));
    if(names.length>1) curves.push({name:settings.combine==="and"?"동시 교집합":"선택 기법 중 하나 이상",
      values:annual.map(({known})=>measure(known.filter(combined).length,known.length))});
    const controls=node("div","","analytic-controls");
    controls.append(switcher([["or","개별 비교 · OR"],["and","동시 교집합 · AND"]],settings.combine,
        value=>{settings.combine=value;updateExplore();},"기법 결합 조건"),
      switcher([["share","비율"],["count","논문 수"]],settings.metric,value=>{settings.metric=value;updateExplore();},"지표"));
    const chart=panel("연도별 기법 추이");
    const conditions=node("div","","explore-conditions");
    const chips=node("div","","condition-chips");
    chips.setAttribute("aria-label","선택한 기법");
    for(const [i,name] of names.entries()) {
      const chip=node("button",name+" ×","condition-chip");
      chip.type="button";
      chip.setAttribute("aria-label",`${name} 선택 해제`);
      chip.style.setProperty("--series-color",axisColor(i));
      chip.onclick=()=>{
        setTechnique(name,false);
        (content.querySelector(".condition-chip") ?? search).focus();
      };
      chips.append(chip);
    }
    if(names.length) conditions.append(chips);
    conditions.append(controls);
    const sections=[conditions,chart];
    if(!names.length) chart.append(node("p","기법을 선택하면 연도별 추이를 비교할 수 있습니다.","subtle"));
    else chart.append(seriesLegend(curves),drawSeries(curves,data.years,settings.metric,
      year=>{settings.year=year;updateExplore();},settings.year));
    const grid=node("table","","data-table");
    const body=tableHead(grid,["연도","조건에 해당","기법 근거 확인",...curves.map(curve=>curve.name)]);
    annual.forEach(({year,all,known},i) => {
      const yearButton=node("button",String(year));
      yearButton.onclick=()=>{settings.year=year;updateExplore();};
      const tr=row(body,"",[fmt(all.length),fmt(known.length),...curves.map(curve=>{
        const value=curve.values[i];
        return Number.isFinite(value)?(settings.metric==="share"?`${value.toFixed(1)}%`:fmt(value)):"—";
      })]);
      tr.firstChild.append(yearButton);
    });
    chart.append(node("p","비율의 분모는 선택 범위에서 기법 근거가 한 가지 이상 확인된 논문입니다. 기법별 건수는 중복될 수 있습니다.","subtle memo"));

    const focus=annual.find(x=>x.year===settings.year).known;
    const paired=focus.filter(paper=>effectiveMethods(paper,settings.evidence).length>1);
    const pairs=panel(`함께 쓰인 기법 · ${settings.year}`);
    const results=node("ul","","analytic-list");
    for(const [name,count] of combinations(paired,settings.evidence)) {
      const li=node("li");li.append(node("span",name),node("b",fmt(count)+"편"));results.append(li);
    }
    pairs.append(results.children.length?results:node("p","표시할 기법 조합이 없습니다.","subtle"));
    const matching=names.length?focus.filter(combined):focus;
    const evidence=panel(`${settings.year}년 논문과 근거 · ${fmt(matching.length)}편`);
    const evidenceYear=dropdown(data.years.map(y=>[y,y]),settings.year,v=>{settings.year=Number(v);updateExplore();});
    evidenceYear.dataset.control="evidence-year";
    evidenceYear.dataset.value="picker";
    evidence.append(labelled("연도",evidenceYear),evidencePreview(matching,selected,settings.evidence));
    if (names.length && matching.length) evidence.append(link("선택 논문을 지도에서 보기 →","map",
      {task:settings.multi?"multi":"",taskSet:[...tasks],year:settings.year,modality:settings.modality,
       evidence:settings.evidence,tech:names,join:settings.combine},null,true));
    const insights=node("div","","insight-grid");
    insights.append(pairs,evidence);
    sections.push(insights,tableContainer(grid));
    content.replaceChildren(...sections);
    if(previousControl && previousValue) {
      for(const control of content.querySelectorAll("[data-control]")) {
        if(control.dataset.control===previousControl && control.dataset.value===previousValue) {
          control.focus({preventScroll:true});
          break;
        }
      }
    }
  }

  layout.append(filters,content);
  wrapper.append(title,layout);
  updateExplore();
}

function renderDistribution() {
  const wrapper=el("distribution-view");
  const requestedTask=queryParams.get("task");
  const requestedMethod=queryParams.get("method");
  const states={year:data.years.map(String).includes(queryParams.get("year"))?queryParams.get("year"):"",metric:"share",axis:"",modality:"",evidence:"",
    task:requestedTask==="multi" || Object.hasOwn(data.tasks,requestedTask)?requestedTask:"",
    method:methodPreview.includes(requestedMethod)?requestedMethod:"Transformer"};

  function updateDistribution() {
    const previous=document.activeElement;
    const previousControl=previous?.dataset.control;
    const previousValue=previous?.dataset.value;
    const pool=cohort(data.papers,{year:states.year,modality:states.modality});
    const known=withEvidence(pool,states.evidence);
    const columns=(states.axis ? methodGroups.filter(x=>x.name===states.axis) : methodGroups).map(
      ({name,nodes})=>({category:name,names:nodes.map(x=>x.name).filter(name=>states.axis || methodPreview.includes(name))})
    ).filter(column=>column.names.length);
    const axes=columns.flatMap(column=>column.names);
    if (!axes.includes(states.method)) states.method=axes[0];
    const title=heading("과제 × 기법 분포",
      `${states.year || "2021–2026"} · 전체 ${fmt(data.papers.length)}편`
      +(pool.length===data.papers.length?"":` · 조건에 해당 ${fmt(pool.length)}편`)
      +` · 기법 근거 확인 ${fmt(known.length)}편`);
    const controls=node("div","","analytic-controls distribution-controls");
    const imageType=dropdown(modalityOptions(),states.modality,value=>{states.modality=value;updateDistribution();});
    imageType.dataset.control="영상 종류";
    imageType.dataset.value="picker";
    const evidenceFilter=dropdown(evidenceChoices,states.evidence,value=>{states.evidence=value;updateDistribution();});
    evidenceFilter.dataset.control="근거 범위";
    evidenceFilter.dataset.value="picker";
    controls.append(switcher([["","전체"],...data.years.map(year=>[String(year),String(year)])],states.year,
      value=>{states.year=value;updateDistribution();},"기간"),
      labelled("기법 계열",dropdown([["","대표 기법"],...methodGroups.map(x=>[x.name,x.name])],states.axis,
        value=>{states.axis=value;updateDistribution();})),
      labelled("영상 종류",imageType),
      labelled("근거 범위",evidenceFilter),
      switcher([["share","비율"],["count","논문 수"]],states.metric,value=>{states.metric=value;updateDistribution();},"지표"));
    const tasks=[["","전체 논문"],...Object.entries(data.tasks),["multi","다중 과제"]];
    const allRows=tasks.map(([id,label])=>{
      const all=id?cohort(pool,{tasks:id==="multi"?[]:[id],multi:id==="multi"}):pool;
      const observed=withEvidence(all,states.evidence);
      const cells=axes.map(name=>observed.filter(paper=>hasMethod(paper,name,states.evidence)));
      return {id,label,all,observed,cells};
    });
    const maxCount=Math.max(1,...allRows.flatMap(x=>x.cells.map(c=>c.length)));
    const matrix=panel();
    const matrixHeading=node("div","","matrix-header");
    const scale=node("div","","matrix-legend");
    const key=node("span",states.metric==="share"?"비율":"논문 수");
    scale.append(key);
    const levels=[0,.25,.5,.75,1];
    levels.forEach((step,i)=>{
      const sample=node("span","","matrix-swatch");
      sample.style.background=i===0 ? "#fff" : `rgba(0,74,198,${.07+.86*step})`;
      sample.setAttribute("aria-hidden","true");
      scale.append(sample);
    });
    scale.append(node("span",states.metric==="share"?"0–50%":"낮음–높음"));
    matrixHeading.append(node("h2","과제별 기법 비교"),scale);
    matrix.append(matrixHeading);
    const table=node("table","","data-table");
    const header=table.createTHead();
    const top=header.insertRow();
    for(const heading of ["과제","근거 확인 / 전체"]) {
      const th=node("th",heading);
      th.scope="col";
      th.rowSpan=2;
      top.append(th);
    }
    for(const {category,names} of columns) {
      const th=node("th",category);
      th.scope="colgroup";
      th.colSpan=names.length;
      top.append(th);
    }
    const labels=header.insertRow();
    const shorter={"Language / Vision-Language Model":"LLM / VLM","U-shaped Architecture":"U-Net·V-Net 계열",
      "State Space Model":"SSM","Test-Time Adaptation":"Test-time 적응"};
    const descriptions={"U-shaped Architecture":"U-Net, nnU-Net, U-Net++, V-Net 등을 포함하는 계열",
      "State Space Model":"State Space Model (Mamba 등)"};
    for(const name of axes) {
      const th=node("th",shorter[name] ?? name);
      th.scope="col";
      th.title=descriptions[name] ?? name;
      labels.append(th);
    }
    const rows=table.createTBody();
    for(const {id,label,all,observed,cells} of allRows) {
      row(rows,label,[`${fmt(observed.length)} / ${fmt(all.length)}`,...cells.map((cell,i)=>{
        const count=cell.length;
        const button=node("button",states.metric==="share"?pct(count,observed.length):observed.length?fmt(count):"—","matrix-cell");
        const share=observed.length?count/observed.length:0;
        const saturation=states.metric==="share"?Math.min(1,share/.5):count/maxCount;
        button.style.background=observed.length&&count?`rgba(0,74,198,${.07+.86*saturation})`:"#fff";
        button.style.color=saturation>.58?"white":"#141b2b";
        button.setAttribute("aria-label",`${label} × ${shorter[axes[i]] ?? axes[i]} · ${fmt(count)}편 / 근거 확인 ${fmt(observed.length)}편`);
        button.setAttribute("aria-pressed",String(states.task===id&&states.method===axes[i]));
        button.onclick=()=>{states.task=id;states.method=axes[i];updateDistribution();
          [...el("distribution-view").querySelectorAll(".matrix-cell")].find(item=>item.getAttribute("aria-pressed")==="true")?.focus();};
        return button;
      })]);
    }
    matrix.append(tableContainer(table),node("p","색이 짙을수록 값이 큽니다. 비율은 0–50%에서 색을 구분합니다. —는 기법 근거가 잡힌 분모가 없는 셀입니다.","subtle memo"));
    const chosen=allRows.find(row=>row.id===states.task);
    const papers=chosen.cells[axes.indexOf(states.method)];
    const aside=panel(`${chosen.label} × ${shorter[states.method] ?? states.method}`,"aside");
    aside.classList.add("distribution-detail");
    const query={task:states.task==="multi"?"multi":states.task,method:states.method,modality:states.modality,evidence:states.evidence};
    aside.append(node("strong",`${fmt(papers.length)} / ${fmt(chosen.observed.length)}편 (${pct(papers.length,chosen.observed.length)})`),
      node("p",`선택 범위 ${fmt(chosen.all.length)}편 · 근거 미확인 ${fmt(chosen.all.length-chosen.observed.length)}편`,"subtle"),
      link("6개년 추이 보기 →","explore",query),
      link(`논문 ${fmt(papers.length)}편 지도 보기 →`,"map",{...query,year:states.year},null,true),
      evidencePreview(papers,[states.method],states.evidence));
    const grid=node("div","","distribution-layout distribution-grid");grid.append(matrix,aside);
    wrapper.replaceChildren(title,controls,grid);
    if(previousControl && previousValue!==undefined) {
      for(const control of controls.querySelectorAll("[data-control]")) {
        if(control.dataset.control===previousControl && control.dataset.value===previousValue) {
          control.focus({preventScroll:true});
          break;
        }
      }
    }
  }
  updateDistribution();
}

function renderCriteria() {
  const wrapper=el("criteria-view");
  const known=withEvidence(data.papers,"").length;
  const title=heading("집계 기준","MICCAI 2021–2026 · " + fmt(data.papers.length) + "편");
  const stages=node("div","","criteria-grid");
  for (const [name,value,description] of [
    ["논문 자료",fmt(data.papers.length)+"편","수록된 제목과 저자 초록을 사용합니다."],
    ["연구 과제와 영상 종류",Object.keys(data.tasks).length+"개 과제","논문 하나에 여러 과제와 영상 종류가 붙을 수 있습니다."],
    ["기법 범위",methods.length+"종","제목과 초록의 제안·사용 문장을 확인합니다."],
    ["기법 근거",fmt(known)+"편","수록 자료에서 한 가지 이상 근거가 잡힌 논문입니다."],
  ]) {
    const card=panel();
    card.append(node("p",value,"subtle"),node("h2",name),node("p",description,"subtle"));
    stages.append(card);
  }
  const main=panel("기법 계열별 포함 기준");
  const grid=node("table","","data-table");
  const body=tableHead(grid,["기법 축","기법 예시","판정 기준"]);
  for (const [axis,examples,rule] of [
    ["모델 구조","Transformer, Swin, Mamba, U-Net","제목이나 방법을 설명하는 문장에서 확인한 기법을 표시합니다."],
    ["표현·생성·복원","Diffusion, Flow Matching, NeRF","분할 전후의 생성·복원 과정에서 실제 사용이 드러나는 표현을 살핍니다."],
    ["기반 모델·시스템","MedSAM, CLIP, Multi-Agent","모델이나 에이전트 구현 근거와 일반적인 용어 사용을 구분합니다."],
    ["학습·적응","FedAvg, Mean Teacher, Test-Time Adaptation","학습 방식과 적응 조건의 근거를 함께 확인합니다."],
  ]) row(body,axis,[examples,rule]);
  main.append(tableContainer(grid));
  const side=node("aside");
  const ratio=panel("비율과 논문 수");
  ratio.append(node("p","비율은 선택 범위에서 기법 근거가 한 가지 이상 잡힌 논문을 분모로 계산합니다.","subtle"),
    node("p","기법별 집계는 중복될 수 있습니다. 동일한 기법의 상위 태그 편수에는 하위 태그 편수가 포함됩니다.","subtle"));
  const sources=panel("근거 범위");
  sources.append(node("p","제목, 저자 초록, 본문 발췌를 구분해 표시합니다. 모호한 경우에는 원문과 근거 문장을 함께 확인할 수 있습니다.","subtle"));
  side.append(ratio,sources);
  const layout=node("div","","criteria-body");
  layout.append(main,side);
  const mapRules=el("map-method");
  mapRules.open=true;
  wrapper.append(title,stages,layout,mapRules);
}

if(currentView==="flow")renderFlow();
if(currentView==="explore")renderExplore();
if(currentView==="distribution")renderDistribution();
if(currentView==="criteria")renderCriteria();
if(location.hash==="#map-method")el("map-method").open=true;
el("criteria-link").addEventListener("click",()=>{el("map-method").open=true;});
