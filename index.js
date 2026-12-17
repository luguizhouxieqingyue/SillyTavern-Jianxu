function mountJianxu(win, css='',frame=null){
 const d=win.document, key='jianxu.layout.v1', singleton='__jianxuController';
 const mode=css?'helper':'extension';
 const prev=win[singleton];
 if(mode==='helper'&&prev?.mode==='extension')return ()=>{};
 // Old helper frames can fire pagehide after their replacement has started.
 if(prev)prev.cleanup();
 else win.__jianxuLayout?.cleanup?.();
 const owner={mode,cleanup:null};
 const frameWatch=frame?new win.MutationObserver(()=>{if(!frame.isConnected)owner.cleanup?.()}):null;
 const labels={'ai-config-button':'预设与参数','sys-settings-button':'模型连接','advanced-formatting-button':'高级格式','WI-SP-button':'世界书','user-settings-button':'用户设置','backgrounds-button':'背景','extensions-settings-button':'扩展设置','persona-management-button':'人设','rightNavHolder':'角色与群聊',option_toggle_AN:'作者注释',option_toggle_CFG:'CFG 缩放',option_toggle_logprobs:'词元概率',option_start_new_chat:'新建聊天',option_select_chat:'管理聊天',option_close_chat:'关闭聊天',option_delete_mes:'删除消息',option_continue:'继续生成',option_regenerate:'重新生成',option_impersonate:'代替用户回复',option_new_bookmark:'创建分支',option_convert_to_group:'转为群聊',option_back_to_main:'返回主线'};
 const areas={menu:'三横菜单',wand:'魔法棒',top:'顶栏',extensions:'扩展'};
 const get=id=>d.getElementById(id);
 function el(tag,cls,text){const n=d.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
 const style=css?el('style','',css):null;if(style)d.head.append(style);
 let conf={},local=true;
 try{const x=JSON.parse(win.localStorage.getItem(key)||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))conf=x}catch{local=false}
 function save(){try{win.localStorage.setItem(key,JSON.stringify(conf));local=true}catch{local=false}}
 // Keep old per-column settings for rollback. Prefix duplicate identifiers by their native source.
 if(!conf.extensions){
   const collect=field=>['left','right'].flatMap(side=>{
     const values=conf[side]?.[field];
     return Array.isArray(values)?values.map(id=>side+':'+id):[];
   });
   conf.extensions={hidden:collect('hidden'),order:collect('order')};
 }
 const entry=el('button','menu_button jx-entry','简序 · 菜单整理');entry.id='jianxu-entry';entry.type='button';
 const wandEntry=el('div','list-group-item flex-container flexGap5 interactable');
 wandEntry.id='jianxu-wand-entry';wandEntry.tabIndex=0;wandEntry.setAttribute('role','button');
 wandEntry.append(el('i','extensionsMenuExtensionButton fa-solid fa-sliders'),el('span','','简序 · 菜单整理'));
 const dialog=el('dialog');dialog.id='jianxu-panel';dialog.setAttribute('aria-label','简序 · 菜单整理');
 dialog.innerHTML='<header><strong>简序</strong><span>菜单整理</span><button data-cmd="close" aria-label="关闭">完成</button></header><nav></nav><button class="jx-switch" role="switch" aria-checked="false" type="button" data-cmd="wandEntry" hidden><span>在魔法棒显示简序入口</span><i aria-hidden="true"></i></button><button class="jx-switch" role="switch" aria-checked="true" type="button" data-cmd="extras" hidden><span>隐藏已弃用的扩展 API</span><i aria-hidden="true"></i></button><button class="jx-switch" role="switch" aria-checked="true" type="button" data-cmd="sliderTip" hidden><span>隐藏预设页滑块提示和问号</span><i aria-hidden="true"></i></button><div class="jx-tools"><input type="search" placeholder="搜索当前区域" aria-label="搜索当前区域"><button data-cmd="filter">已隐藏</button></div><small role="status"></small><section></section><footer><button data-cmd="refresh">重新识别</button><button data-cmd="restore">全部显示</button><button data-cmd="reset">还原本页</button></footer>';
 d.body.append(dialog);
 const q=s=>dialog.querySelector(s),list=q('section'),search=q('input'),status=q('small');
 let tab='menu',filter=false,groups={},raf=0,dead=false,last='';
 const marked=new Map(), observer=new win.MutationObserver(schedule);
 function mark(node,attr,val=''){
   if(!marked.has(node))marked.set(node,new Set());
   marked.get(node).add(attr);node.setAttribute(attr,val)
 }
 // Keep existing inline settings intact when a skin is changed or the tool is disabled.
 const undoStyles=[];
 function force(node,prop,val){
   const style=node.style,before=style.getPropertyValue(prop),priority=style.getPropertyPriority(prop);
   style.setProperty(prop,val,'important');
   undoStyles.push(()=>{if(style.getPropertyValue(prop)===val&&style.getPropertyPriority(prop)==='important'){
     if(before)style.setProperty(prop,before,priority);else style.removeProperty(prop);
   }});
 }
 function hide(n){mark(n,'data-jx-off');force(n,'display','none')}
 function flatten(n){mark(n,'data-jx-contents');force(n,'display','contents')}
 function extras(){
   const panel=get('rm_extensions_block')||get('extensions_settings')?.parentElement;
   if(!panel)return;
   const slots=[get('extensions_autoconnect'),get('extensions_url'),get('extensions_api_key'),get('extensions_connect'),get('extensions_status')];
   const rows=new Set();
   for(const input of slots){
     if(!input||!panel.contains(input))continue;
     let row=input;
     while(row.parentElement&&row.parentElement!==panel&&!row.parentElement.matches('.extensions_block,#extensions_settings,#extensions_settings2'))row=row.parentElement;
     if(row===panel||row.matches('#extensions_settings,#extensions_settings2')||row.querySelector('.inline-drawer-header,#extensions_settings,#extensions_settings2,#extensions_details,#jianxu-entry'))continue;
     rows.add(row);
   }
   for(const row of rows){
     const line=row.previousElementSibling;
     if(line?.matches('hr'))hide(line);
     hide(row);
   }
 }
 function clear(){while(undoStyles.length)undoStyles.pop()();for(const [n,attrs] of marked)for(const a of attrs)n.removeAttribute(a);marked.clear()}
 function schedule(){if(!raf&&!dead)raf=win.requestAnimationFrame(()=>{raf=0;scan()})}
 function scan(){
   if(dead)return;
   observer.disconnect();clear();
   const roots={menu:d.querySelector('#options .options-content')||get('options'),wand:get('extensionsMenu'),top:get('top-settings-holder'),left:get('extensions_settings'),right:get('extensions_settings2')};
   const host=roots.left||roots.right;
   const columns=[roots.left,roots.right].filter(Boolean);
   const parent=host?.parentElement;
   if(parent&&parent!==d.body)observer.observe(parent,{childList:true});
   if(conf.hideSliderTip!==false)mark(d.documentElement,'data-jx-hide-slider-tip');
   if(conf.hideExtras!==false)extras();
   if(columns.length===2&&parent&&parent!==d.body&&columns.every(c=>c.parentElement===parent)){
     // Flatten only the layout boxes. Original parents, listeners and plugin selectors stay intact.
     mark(parent,'data-jx-stack');
     if(!parent.matches('.drawer-content'))force(parent,'display','flex');
     force(parent,'flex-direction','column');force(parent,'flex-wrap','nowrap');
     for(const col of columns)flatten(col);
   }else for(const col of columns)mark(col,'data-jx-stack');
   if(host&&entry.parentNode!==host)host.prepend(entry);
   if(conf.showWand===true&&roots.wand){
     if(wandEntry.parentNode!==roots.wand)roots.wand.append(wandEntry);
   }else if(wandEntry.parentNode)wandEntry.remove();
   if(!roots.menu||!roots.wand||!host||!roots.top)observer.observe(d.body,{childList:true});
   if(!host)observer.observe(get('rm_extensions_block')||get('extensions-settings-button')||d.body,{childList:true,subtree:true});
   for(const [area,root]of Object.entries(roots)){
     const rows=groups[area]=[],seen=new Map(),isSettings=['left','right'].includes(area);
     if(!root)continue;
     observer.observe(root,{childList:true});
     function inspect(n,wrapper,heading,identity){
       if(n===entry||n.matches('input,select,textarea,script,style,hr,template,link,br,form,[role=separator]'))return;
       let title=n;
       if(area==='top'){
         title=n.matches('button,.drawer-toggle')?n:n.querySelector(':scope > .drawer-toggle');
         if(!title)return;
       }else if(heading)title=heading;
       else if(isSettings){
         const headers=n.matches('.inline-drawer-header')?[n]:Array.from(n.querySelectorAll('.inline-drawer-header')).filter(h=>!n.contains(h.closest('.inline-drawer-content')));
         if(headers.length>1){
           // Several independent drawers can share one extension slot (e.g. image generation).
           const drawers=headers.map(h=>h.closest('.inline-drawer')||h.parentElement);
           if(drawers.every(x=>x!==n&&n.contains(x)&&!drawers.some(y=>y!==x&&x.contains(y)))&&new Set(drawers).size===headers.length){
             const shells=new Set();
             for(const x of drawers)for(let a=x.parentElement;a&&a!==root;a=a.parentElement)shells.add(a);
             for(const a of shells){flatten(a);observer.observe(a,{childList:true})}
             drawers.forEach((x,i)=>{
               const h=headers[i],stable=x.id||h.id||h.querySelector('[data-i18n]')?.dataset.i18n||h.textContent.trim();
               inspect(x,null,h,i===0&&n.id?n.id:(n.id||'slot')+'/'+stable);
             });
             return;
           }
         }
         if(!headers.length)return;
         title=headers[0];
       }else if(n.querySelector('input,select,textarea')&&!n.matches('button,a,[role=menuitem],.list-group-item'))return;
       const text=area==='top'?'':(title.querySelector('b,span')?.textContent?.trim()||title.textContent.trim());
       const label=String(labels[n.id]||text||title.title||title.getAttribute('aria-label')||title.querySelector('[title]')?.title||n.id||'').replace(/\s+/g,' ').trim().slice(0,100);
       if(!label)return;
       const base=identity||n.id||title.id||((wrapper?.id||'')+'@'+(title.getAttribute('data-i18n')||title.querySelector('[data-i18n]')?.getAttribute('data-i18n')||label));
       const count=(seen.get(base)||0)+1;seen.set(base,count);
       const locked=n===wandEntry||n.id==='extensions-settings-button'||n.contains(get('extensions_settings'))||n.contains(get('extensions_settings2'));
       rows.push({n,id:base+'#'+count,label:label+(count>1?' · '+count:''),locked,wrapper});
     }
     const wrappers=[];
     for(const n of root.children){
       if(area==='wand'&&n.matches('.extension_container')){
         observer.observe(n,{childList:true});wrappers.push(n);
         for(const child of n.children)inspect(child,n);
       }else inspect(n);
     }
     if(isSettings){
       for(const row of rows)row.id=area+':'+row.id;
       for(const slot of root.children)if(slot!==entry&&slot.matches('div,section,details'))observer.observe(slot,{childList:true});
       continue;
     }
     const cfg=conf[area]||{},hidden=new Set(Array.isArray(cfg.hidden)?cfg.hidden:[]);
     const ranks=new Map((Array.isArray(cfg.order)?cfg.order:[]).map((id,i)=>[id,i]));
     rows.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
     if(ranks.size){
       if(area!=='top'){
         mark(root,'data-jx-column');
         for(const w of wrappers)if(!w.hidden&&!w.classList.contains('displayNone')&&!w.style.display)mark(w,'data-jx-pass');
       }
       if(area==='menu')for(const line of root.querySelectorAll(':scope > hr'))mark(line,'data-jx-off');
     }
     rows.forEach((r,i)=>{
       r.hidden=!r.locked&&hidden.has(r.id);
       if(r.hidden)mark(r.n,'data-jx-off');
       if(ranks.size){
         mark(r.n,'data-jx-sort',String(i+1));
         if(r.wrapper&&!r.wrapper.hasAttribute('data-jx-pass')&&!r.wrapper.hasAttribute('data-jx-sort'))mark(r.wrapper,'data-jx-sort',String(i+1));
       }
     });
   }
   const unified=groups.extensions=[];
   const config=conf.extensions||{};
   const ranks=new Map((config.order||[]).map((id,i)=>[id,i]));
   const hidden=new Set(config.hidden||[]);
   for(const side of ['left','right']){
     const part=groups[side];delete groups[side];
     if(!config.unified)part.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
     unified.push(...part);
   }
   if(config.unified)unified.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
   unified.forEach((row,i)=>{
     row.hidden=hidden.has(row.id);
     if(row.hidden)hide(row.n);
     else if(win.getComputedStyle(row.n).display==='contents')force(row.n,'display','block');
     force(row.n,'order',String(i+1));
     mark(row.n,'data-jx-sort',String(i+1));
   });
   const max=Math.max(0,...Object.values(groups).map(g=>g.length));
   if(orderStyle.dataset.count!==String(max)){
     orderStyle.dataset.count=max;
     orderStyle.textContent=Array.from({length:max},(_,i)=>'[data-jx-sort="'+(i+1)+'"]{order:'+(i+1)+'!important}').join('\n');
   }
   if(dialog.open)render();
 }
 const orderStyle=el('style');d.head.append(orderStyle);
 function render(force=false){
   const rows=groups[tab]||[],needle=search.value.toLowerCase().trim();
   const sig=JSON.stringify([tab,needle,filter,local,rows.map(r=>[r.id,r.label,r.hidden,r.locked])]);
   if(!force&&last===sig)return;last=sig;
   const sw=q('.jx-switch');sw.hidden=tab!=='wand';sw.setAttribute('aria-checked',String(conf.showWand===true));
   const extra=q('[data-cmd=extras]');extra.hidden=tab!=='extensions';extra.setAttribute('aria-checked',String(conf.hideExtras!==false));
   const tip=q('[data-cmd=sliderTip]');
   tip.hidden=tab!=='top';
   tip.setAttribute('aria-checked',String(conf.hideSliderTip!==false));
   const scroll=list.scrollTop;
   const nav=q('nav');nav.replaceChildren();
   for(const [id,name]of Object.entries(areas)){
     const b=el('button','',name);b.dataset.tab=id;b.setAttribute('aria-pressed',String(tab===id));nav.append(b);
   }
   const count=rows.filter(r=>r.hidden).length;
   const fb=q('[data-cmd=filter]');fb.textContent='已隐藏 '+count;fb.setAttribute('aria-pressed',String(filter));
   status.textContent=local?'共 '+rows.length+' 项 · 点序号跳到指定位置，改动自动保存':'当前浏览器无法保存，改动仅本次有效';
   if(local&&tab==='extensions')status.textContent='共 '+rows.length+' 项 · 点序号可移动到任意位置';
   list.replaceChildren();
   rows.forEach((r,index)=>{
     if((filter&&!r.hidden)||!r.label.toLowerCase().includes(needle))return;
     const row=el('div','jx-row');row.dataset.index=index;
     const pos=el('button','jx-position',index+1);pos.dataset.cmd='position';pos.setAttribute('aria-label',r.label+' 的位置');

     row.append(pos,el('span','',r.label));
     for(const [cmd,label,off]of [['up','↑',index===0],['down','↓',index===rows.length-1],['hide',r.locked?'入口':r.hidden?'恢复':'隐藏',r.locked]]){
       const b=el('button','',label);b.dataset.cmd=cmd;b.disabled=off;
       b.setAttribute('aria-label',r.label+({up:'上移',down:'下移'}[cmd]||label));row.append(b);
     }
     if(r.hidden)row.classList.add('jx-muted');list.append(row);
   });
   if(!list.childElementCount)list.append(el('p','',!rows.length?'尚未识别到选项，打开对应菜单后点「重新识别」。':filter&&!count?'本页没有隐藏项':'没有匹配项'));
   list.scrollTop=scroll;
 }
 function commit(){save();scan();render(true)}
 function move(i,j){
   const ids=groups[tab].map(r=>r.id);
   if(j<0||j>=ids.length||i===j)return;
   ids.splice(j,0,...ids.splice(i,1));const cfg=conf[tab]??={};
   if(tab==='extensions'){
     const present=new Set(ids),previous=cfg.order||[];
     // Reserve positions for temporarily absent extensions.
     let cursor=0;
     cfg.order=previous.map(id=>present.has(id)?ids[cursor++]:id).concat(ids.slice(cursor));
     cfg.unified=true;
   }else cfg.order=ids;
   commit();
   list.querySelector('[data-index="'+j+'"]')?.scrollIntoView?.({block:'nearest'});
 }
 wandEntry.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();wandEntry.click()}};
 wandEntry.onclick=entry.onclick=()=>{scan();if(!dialog.open)dialog.showModal();render(true);q('header button').focus()};
 search.oninput=()=>{list.scrollTop=0;render()};

 dialog.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const {cmd,tab:next}=b.dataset;
   if(next){tab=next;filter=false;search.value='';list.scrollTop=0;scan();return}
   if(cmd==='sliderTip'){conf.hideSliderTip=conf.hideSliderTip===false;commit();return}
   if(cmd==='extras'){conf.hideExtras=conf.hideExtras===false;commit();return}
   if(cmd==='wandEntry'){conf.showWand=conf.showWand!==true;commit();return}
   if(cmd==='close'){dialog.close();return}
   if(cmd==='refresh'){scan();render(true);return}
   if(cmd==='filter'){filter=!filter;list.scrollTop=0;render();return}
   if(cmd==='reset'){if(!win.confirm('还原「'+areas[tab]+'」的顺序和显示状态？'))return;if(tab==='extensions')conf.extensions={};else delete conf[tab];filter=false;search.value='';commit();return}
   if(cmd==='restore'){if(conf[tab])conf[tab].hidden=[];filter=false;search.value='';commit();return}
   const i=Number(b.parentElement.dataset.index),r=groups[tab][i];if(!r)return;
   if(cmd==='position'){
     const answer=win.prompt('把「'+r.label+'」移到第几位？请输入 1 到 '+groups[tab].length,String(i+1));
     if(answer===null)return;
     const n=Number(answer);
     if(!Number.isInteger(n)||n<1||n>groups[tab].length){status.textContent='请输入 1 到 '+groups[tab].length+' 之间的整数';return}
     move(i,n-1);return;
   }
   if(cmd==='hide'&&!r.locked){
     const cfg=conf[tab]??={},hidden=new Set(cfg.hidden||[]);
     if(r.hidden)hidden.delete(r.id);else hidden.add(r.id);
     cfg.hidden=[...hidden];commit();
   }else if(cmd==='down'||cmd==='up')move(i,i+(cmd==='up'?-1:1));
 };
 function opening(e){if(e.target.closest?.('#extensionsMenuButton,#options_button,#extensions-settings-button'))schedule()}
 d.addEventListener('click',opening,true);
 const cleanup=()=>{
   if(dead)return;
   dead=true;frameWatch?.disconnect();observer.disconnect();win.cancelAnimationFrame(raf);clear();
   d.removeEventListener('click',opening,true);entry.remove();wandEntry.remove();dialog.remove();style?.remove();orderStyle.remove();
   if(win[singleton]===owner)delete win[singleton];
   if(win.__jianxuLayout===owner)delete win.__jianxuLayout;
 };
 owner.cleanup=cleanup;
 win[singleton]=owner;
 win.__jianxuLayout=owner;
 if(frameWatch)for(let n=frame.parentNode;n;n=n.parentNode)frameWatch.observe(n,{childList:true});
 try{scan()}catch(err){cleanup();throw err}
 return cleanup;
}
let release;
export function onEnable(){
 if(!document.body){document.addEventListener('DOMContentLoaded',onEnable,{once:true});return}
 release??=mountJianxu(window);
}
export function onDisable(){
 document.removeEventListener('DOMContentLoaded',onEnable);
 release?.();release=null;
}
onEnable();

