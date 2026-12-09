"use strict";

// Derived directly from the paper map records so the four screens share a corpus.
const methodGroups = data.taxonomy;
const methods = data.methods;
const recent = data.years.at(-1);
const methodPreview = ["U-shaped Architecture","Transformer","Segment Anything",
  "Language / Vision-Language Model","Diffusion","Flow Matching","State Space Model","Agent",
  "Test-Time Adaptation","Federated Learning"];
const commonLineages = methodPreview.slice(0,6);
const fmt = n => number.format(n);
const pct = (k,n) => n ? `${(100*k/n).toFixed(1)}%` : "—";
const axisColor = i => palette[i % palette.length];
const evidenceChoices = [["","제목·초록·대체 텍스트"],["abstract","저자 초록 근거"],["title","제목 근거"],["body","본문 대체 근거"]];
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
  const section=node("div");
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
  const div=node("div","","actions");
  div.setAttribute("role","group");
  div.setAttribute("aria-label",name);
  for (const [value,label] of entries) {
    const button=node("button",label);
    button.type="button";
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

function drawSeries(series,labels,metric,choose,selectedYear) {
  const width=850,height=246,left=46,right=20,top=15,bottom=35;
  const values=series.flatMap(item => item.values.filter(Number.isFinite));
  const peak=Math.max(0,...values);
  const unit=peak>=50 ? 10 : peak>=10 ? 5 : peak>=3 ? 1 : metric==="share" ? .5 : 1;
  const max=Math.max(unit * 4,Math.ceil(peak / unit) * unit);
  const x=i => left+i*(width-left-right)/Math.max(1,labels.length-1);
  const y=value => height-bottom-value*(height-top-bottom)/max;
  const svg=svgElement("svg",{viewBox:`0 0 ${width} ${height}`,class:"svg-chart",role:"img",
    "aria-label": "연도별 기법 " + (metric==="share" ? "근거 확인 비율" : "논문 수")});
  for(let t=0;t<=4;t++) {
    const value=max*t/4;
    svg.append(svgElement("line",{x1:left,x2:width-right,y1:y(value),y2:y(value),stroke:"#dce4f3"}));
    svg.append(svgElement("text",{x:left-7,y:y(value)+4,"text-anchor":"end",fill:"#49566d","font-size":11},
      `${Number(value.toFixed(1))}${metric==="share" ? "%" : ""}`));
  }
  labels.forEach((year,i) => {
    if(Number(selectedYear)===year) svg.append(svgElement("line",{x1:x(i),x2:x(i),y1:top,y2:height-bottom,
      stroke:"#6e8ab7","stroke-dasharray":"3 4"}));
    svg.append(svgElement("text",{x:x(i),y:height-10,"text-anchor":"middle",fill:"#33466c","font-size":11},year));
  });
  series.forEach((item,j) => {
    let path="", previous=false;
    item.values.forEach((v,i) => {
      if (!Number.isFinite(v)) {previous=false;return;}
      path+=`${previous?" L":" M"}${x(i)} ${y(v)}`;
      previous=true;
    });
    if(path) svg.append(svgElement("path",{d:path,fill:"none",stroke:axisColor(j),"stroke-width":2.4,
      "stroke-dasharray":j % 3===1 ? "5 4" : j % 3===2 ? "2 3" : ""}));
    item.values.forEach((v,i) => {
      if(!Number.isFinite(v)) return;
      const point=svgElement("circle",{cx:x(i),cy:y(v),r:4.5,fill:"white",stroke:axisColor(j),"stroke-width":2});
      point.append(svgElement("title",{},`${labels[i]} · ${item.name} · ${Number(v.toFixed(1))}${metric==="share"?"%":"편"}`));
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
  const known=withEvidence(data.papers,"");
  const by=byYear(data.papers);
  const compound=known.filter(paper => effectiveMethods(paper).length>1);
  const multi=data.papers.filter(paper => paper.tasks.length>1);
  const hero=panel();
  hero.classList.add("hero");
  const summary=heading("MICCAI 2021–2026",`의료영상 AI의 기술 흐름과 논문 근거 · 전체 ${fmt(data.papers.length)}편`);
  const buttons=node("div","","actions");
  buttons.append(link("기법 탐색 →","explore",{},null,true),link("기법 분포","distribution"),link("논문 지도","map",{task:""}));
  hero.append(summary,buttons);
  const metrics=node("div","","statcards");
  for(const [name,value] of [["전체 수록",data.papers.length],["기법 근거 확인",known.length],
    ["여러 기법 근거 확인",compound.length],["다중 과제",multi.length]]) {
    const card=panel();card.append(node("strong",fmt(value)+"편"),node("p",name,"subtle"));metrics.append(card);
  }
  const chart=panel("기술 계보 비중 흐름");
  const curves=commonLineages.map(name => ({name,values:by.map(({known}) => known.length
    ? 100*known.filter(paper => hasMethod(paper,name)).length/known.length : NaN)}));
  chart.append(seriesLegend(curves),drawSeries(curves,data.years,"share"),
    node("p","연도별 기법 근거가 잡힌 논문 가운데 각 기법이 잡힌 비중입니다. 한 논문이 여러 계보에 포함될 수 있습니다.","subtle memo"));
  const table=panel("과제별로 자주 확인된 세부 기법");
  const eras=[[2021,2022],[2023,2024],[2025,2026]];
  const grid=node("table","","data-table");
  const body=tableHead(grid,["과제",...eras.map(([a,b]) => `${a}–${b}`)]);
  for (const [task,label] of Object.entries(data.tasks)) {
    row(body,label,eras.map(([start,end]) => {
      const counts=new Map();
      for(const paper of data.papers) {
        if(paper.year<start || paper.year>end || !paper.tasks.includes(task)) continue;
        for(const name of effectiveMethods(paper)) counts.set(name,(counts.get(name)??0)+1);
      }
      const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,2);
      if(!top.length) return "—";
      const cell=node("span");
      top.forEach(([name,count],i) => {
        if(i) cell.append(document.createTextNode(" · "));
        const anchor=node("a",`${name} ${fmt(count)}편`);
        anchor.href=mapUrl("explore",{task,method:name});
        cell.append(anchor);
      });
      return cell;
    }));
  }
  table.append(tableContainer(grid));
  const cards=node("div","","cards");
  for(const [name,view,description] of [["기법 탐색","explore","기법 조합과 연도별 추이"],["과제별 기법 분포","distribution","과제 × 기법 행렬"],["논문 지도","map","2D·3D 분포와 원문 근거"]]) {
    const a=node("a","","panel");
    a.href=mapUrl(view);
    a.append(node("strong",name+" →"),node("span",description,"subtle"));
    cards.append(a);
  }
  wrapper.append(hero,metrics,chart,table,cards);
}

function modalityOptions() {
  return [["","전체 모달리티"],...Object.entries(data.modalities)];
}

function check(label,checked,onChange,level=0) {
  const input=node("input");
  input.type="checkbox";input.checked=checked;input.onchange=() => onChange(input.checked);
  const wrapper=labelled(label,input);
  wrapper.prepend(input);
  wrapper.className=`level-${level}`;
  return wrapper;
}

function methodCheckboxes(items,container,selected,update,level=0) {
  for(const item of items) {
    container.append(check(item.name,selected.has(item.name),on => {
      if(on) selected.add(item.name);else selected.delete(item.name);
      update();
    },level));
    methodCheckboxes(item.children,container,selected,update,level+1);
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
    li.append(a,node("span",candidate ? `${candidate} · ${paper.tags[candidate].source}` : paper.source,"subtle"));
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
  const tasks=new Set(initialTask==="multi"?[]:initialTask && Object.hasOwn(data.tasks,initialTask)?[initialTask]:["segmentation"]);
  const selected=new Set(methods.includes(initialMethod)?[initialMethod]:["Transformer","Diffusion","Segment Anything"]);
  const settings={modality:data.modalities[queryParams.get("modality")] ? queryParams.get("modality") : "",
    year:recent,metric:"share",multi:initialTask==="multi",combine:"or",evidence:evidenceNames[queryParams.get("evidence")]?queryParams.get("evidence"):""};
  const layout=node("div","","analytic-layout");
  const filters=panel("필터");
  filters.classList.add("analytic-filters");
  const content=node("div");

  function section(name) {
    const group=node("fieldset");
    group.append(node("legend",name));
    filters.append(group);
    return group;
  }

  const taskChoice=section("연구 과제 · 여러 개 선택");
  for(const [id,label] of Object.entries(data.tasks)) taskChoice.append(check(label,tasks.has(id),enabled=>{
    if(enabled) tasks.add(id);else tasks.delete(id);updateExplore();
  }));
  taskChoice.append(check("다중 과제 논문만",settings.multi,on=>{settings.multi=on;updateExplore();}));
  section("영상 모달리티").append(dropdown(modalityOptions(),settings.modality,value=>{settings.modality=value;updateExplore();}));
  section("근거 범위").append(dropdown(evidenceChoices,settings.evidence,value=>{settings.evidence=value;updateExplore();}));
  const methodChoice=section("기법 계층");
  methodChoice.classList.add("method-choice");
  for(const category of methodGroups) {
    const detail=node("details");
    detail.open=category.name==="모델 구조";
    detail.append(node("summary",category.name));
    methodCheckboxes(category.nodes,detail,selected,updateExplore);
    methodChoice.append(detail);
  }

  function updateExplore() {
    const pool=cohort(data.papers,{tasks:[...tasks],multi:settings.multi,modality:settings.modality});
    const examined=withEvidence(pool,settings.evidence);
    const annual=byYear(pool,settings.evidence);
    const names=[...selected];
    const title=heading("복합 기법·과제 추이 탐색",
      `대상 ${fmt(pool.length)}편 중 기법 근거 확인 ${fmt(examined.length)}편 · 근거 미확인 ${fmt(pool.length-examined.length)}편`);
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
    const labels=node("p",names.length ? names.join(" · ") : "선택한 기법 없음","subtle");
    chart.append(labels,controls);
    if(!names.length) chart.append(node("p","왼쪽에서 기법을 선택하세요.","subtle"));
    else {
      chart.append(seriesLegend(curves),drawSeries(curves,data.years,settings.metric,
        year=>{settings.year=year;updateExplore();},settings.year));
      const grid=node("table","","data-table");
      const body=tableHead(grid,["연도","전체","근거 확인",...curves.map(curve=>curve.name)]);
      annual.forEach(({year,all,known},i) => {
        const yearButton=node("button",String(year));
        yearButton.onclick=()=>{settings.year=year;updateExplore();};
        const tr=row(body,"",[fmt(all.length),fmt(known.length),...curves.map(curve=>{
          const value=curve.values[i];
          return Number.isFinite(value)?(settings.metric==="share"?`${value.toFixed(1)}%`:fmt(value)):"—";
        })]);
        tr.firstChild.append(yearButton);
      });
      chart.append(tableContainer(grid));
    }
    chart.append(node("p","비율의 분모는 선택 범위에서 기법 근거가 한 가지 이상 확인된 논문입니다. 기법별 건수는 중복될 수 있습니다.","subtle memo"));

    const focus=annual.find(x=>x.year===settings.year).known;
    const paired=focus.filter(paper=>effectiveMethods(paper,settings.evidence).length>1);
    const pairs=panel(`동시 확인된 기법 조합 · ${settings.year}`);
    const results=node("ul","","analytic-list");
    for(const [name,count] of combinations(paired,settings.evidence)) {
      const li=node("li");li.append(node("span",name),node("b",fmt(count)+"편"));results.append(li);
    }
    pairs.append(results.children.length?results:node("p","표시할 기법 조합이 없습니다.","subtle"));
    const matching=focus.filter(combined);
    const evidence=panel(`${settings.year}년 논문과 근거 · ${fmt(matching.length)}편`);
    evidence.append(labelled("연도",dropdown(data.years.map(y=>[y,y]),settings.year,v=>{settings.year=Number(v);updateExplore();})),
      evidencePreview(matching,selected,settings.evidence));
    if (matching.length) evidence.append(link("선택 논문을 지도에서 보기 →","map",
      {task:settings.multi?"multi":"",taskSet:[...tasks],year:settings.year,modality:settings.modality,
       evidence:settings.evidence,tech:names,join:settings.combine},null,true));
    content.replaceChildren(title,chart,pairs,evidence);
  }

  layout.append(filters,content);
  wrapper.append(layout);
  updateExplore();
}

function renderDistribution() {
  const wrapper=el("distribution-view");
  const requestedTask=queryParams.get("task");
  const requestedMethod=queryParams.get("method");
  const states={year:String(recent),metric:"share",axis:"",modality:"",evidence:"",
    task:Object.hasOwn(data.tasks,requestedTask)?requestedTask:"segmentation",
    method:methodPreview.includes(requestedMethod)?requestedMethod:"Transformer"};

  function updateDistribution() {
    const pool=cohort(data.papers,{year:states.year,modality:states.modality});
    const known=withEvidence(pool,states.evidence);
    const axes=states.axis ? methodGroups.find(x=>x.name===states.axis).nodes.map(x=>x.name) : methodPreview;
    if (!axes.includes(states.method)) states.method=axes[0];
    const title=heading("과제 × 기법 분포",
      `${states.year || "2021–2026"} · 기법 근거 확인 ${fmt(known.length)} / 전체 ${fmt(pool.length)}편`);
    const controls=node("div","","analytic-controls");
    controls.append(labelled("기간",dropdown([["","전체 연도"],...data.years.map(year=>[year,year])],states.year,
      value=>{states.year=value;updateDistribution();})),
      labelled("기법 축",dropdown([["","대표 기법"],...methodGroups.map(x=>[x.name,x.name])],states.axis,
        value=>{states.axis=value;updateDistribution();})),
      labelled("모달리티",dropdown(modalityOptions(),states.modality,value=>{states.modality=value;updateDistribution();})),
      labelled("근거 범위",dropdown(evidenceChoices,states.evidence,value=>{states.evidence=value;updateDistribution();})),
      switcher([["share","비율"],["count","논문 수"]],states.metric,value=>{states.metric=value;updateDistribution();},"지표"));
    const tasks=[...Object.entries(data.tasks),["multi","다중 과제"]];
    const allRows=tasks.map(([id,label])=>{
      const all=cohort(pool,{tasks:id==="multi"?[]:[id],multi:id==="multi"});
      const observed=withEvidence(all,states.evidence);
      const cells=axes.map(name=>observed.filter(paper=>hasMethod(paper,name,states.evidence)));
      return {id,label,all,observed,cells};
    });
    const maxCount=Math.max(1,...allRows.flatMap(x=>x.cells.map(c=>c.length)));
    const matrix=panel("과제 × 기법 교차 집계");
    const table=node("table","","data-table");
    const rows=tableHead(table,["과제","근거 확인 / 전체",...axes]);
    for(const {id,label,all,observed,cells} of allRows) {
      row(rows,label,[`${fmt(observed.length)} / ${fmt(all.length)}`,...cells.map((cell,i)=>{
        const count=cell.length;
        const button=node("button",states.metric==="share"?pct(count,observed.length):observed.length?fmt(count):"—","matrix-cell");
        const share=observed.length?count/observed.length:0;
        const saturation=states.metric==="share"?Math.min(1,share/.5):count/maxCount;
        button.style.background=observed.length&&count?`rgba(0,74,198,${.07+.86*saturation})`:"#fff";
        button.style.color=saturation>.58?"white":"#141b2b";
        button.setAttribute("aria-label",`${label} × ${axes[i]} · ${fmt(count)}편 / 근거 확인 ${fmt(observed.length)}편`);
        button.setAttribute("aria-pressed",String(states.task===id&&states.method===axes[i]));
        button.onclick=()=>{states.task=id;states.method=axes[i];updateDistribution();
          [...el("distribution-view").querySelectorAll(".matrix-cell")].find(item=>item.getAttribute("aria-pressed")==="true")?.focus();};
        return button;
      })]);
    }
    matrix.append(tableContainer(table),node("p","색이 짙을수록 값이 큽니다. 비율은 0–50%에서 색을 구분합니다. —는 기법 근거가 잡힌 분모가 없는 셀입니다.","subtle memo"));
    const chosen=allRows.find(row=>row.id===states.task);
    const papers=chosen.cells[axes.indexOf(states.method)];
    const aside=panel(`${chosen.label} × ${states.method}`,"aside");
    const query={task:states.task==="multi"?"multi":states.task,method:states.method,modality:states.modality,evidence:states.evidence};
    aside.append(node("strong",`${fmt(papers.length)} / ${fmt(chosen.observed.length)}편 (${pct(papers.length,chosen.observed.length)})`),
      node("p",`해당 과제 ${fmt(chosen.all.length)}편 · 근거 미확인 ${fmt(chosen.all.length-chosen.observed.length)}편`,"subtle"),
      link("6개년 추이 보기 →","explore",query),
      link(`논문 ${fmt(papers.length)}편 지도 보기 →`,"map",{...query,year:states.year},null,true),
      evidencePreview(papers,[states.method],states.evidence));
    const grid=node("div","","distribution-layout");grid.append(matrix,aside);
    wrapper.replaceChildren(title,controls,grid);
  }
  updateDistribution();
}

if(currentView==="flow")renderFlow();
if(currentView==="explore")renderExplore();
if(currentView==="distribution")renderDistribution();
if(location.hash==="#map-method")el("map-method").open=true;
el("criteria-link").addEventListener("click",()=>{el("map-method").open=true;});
