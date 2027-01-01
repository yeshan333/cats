import {
  coats, environments, families, familyKeys, filterBreeds, hair, ids, languages, neighbors, number,
  records, publicURL, repoURL, search, size, sizes, type BreedId, type Family, type Filters
} from './collection.ts'
import { caption, cardTitle, credit, esc, external, favorite, footer, lang, modalHeader, native, pages, subtitle, t, thumb, title, tool } from './format.ts'
import { icon } from './icons.ts'
import { crops, questions,type Crop } from './navigation.ts'
import { anchor } from './anchors.ts'
import { mini } from './platform.ts'
declare const __FELIS_MINI__:boolean

export const emptyFilters=():Filters=>({q:'',coat:'',size:'',origin:'',saved:false})
const wrap=(body:string)=>`<div class="page">${body}</div>${footer()}`
const copy=()=>tool('copy','share',t('复制链接|Copy link'),'circle')
const searchBox=(key:string,v='')=>{
  const label=t('搜品种、毛色或来源地|Search by breed, coat or origin')
  return `<label class="query">${icon('search',19)}<input type="search" enterkeyhint="search" autocomplete="off" id="${key}" value="${esc(v)}" placeholder="${label}" aria-label="${label}"></label>`
}
function filter(key:string,label:string,current:string,menu:Record<string,string>){
  return `<label class="select"><select data-filter="${key}" aria-label="${label}"><option value="">${label}</option>
  ${Object.entries(menu).map(([k,v])=>`<option ${current===k?'selected':''} value="${esc(k)}">${t(v)}</option>`).join('')}</select>${icon('down',16)}</label>`
}
function empty(inSaved:boolean){
  return `<div class="empty">${icon(inSaved?'heart':'search',29)}<h2>${inSaved?t('还没有收藏|No favourites yet'):t('没有找到匹配的品种|No matches')}</h2>
  <p>${inSaved?t('在喜欢的猫咪旁点一下爱心，就能在这里再见到它。|Tap a heart to keep a favourite here.'):t('试试「英短」「长毛」或「蓝灰」。|Try “long”, “blue” or “Siamese”.')}</p></div>`
}
export const batch=mini?12:ids.length
function more(count:number,limit:number,action:string){
  return count<=limit?'':`<button class="secondary load-more" data-do="${action}:${limit+batch}">${t('查看更多|Show more')} · ${limit} / ${count}</button>`
}
export function results(filters:Filters,saved:Set<BreedId>,limit=batch){
  const pool=filterBreeds(filters,saved)
  const filtered=filters.coat||filters.size||filters.q||filters.origin||filters.saved
  return `<div class="results"><span role="status">${pool.length} / ${ids.length} ${t('个品种|breeds')}</span>
    ${filtered?`<button data-do="clear">${icon('reset',16)}${t('清空筛选|Clear filters')}</button>`:''}</div>
    ${pool.length?`<div class="catalog-grid">${pool.slice(0,limit).map(id=>{
      const d=records[id]
      return `<article class="catalog-card"><span class="serial">Nº ${number(id)}</span>${favorite(id,saved.has(id))}
        <button class="card-portrait" data-do="open:${id}"><span>${thumb(id)}</span>${caption(id)}<em>${subtitle(id)}</em></button>
        <div class="tags"><span>${t(d.origin)}</span><span>${t(hair(id))}</span></div>
      </article>`
    }).join('')}</div>${more(pool.length,limit,'catalog-more')}`:empty(filters.saved&&!saved.size)}`
}
export function catalog(filters:Filters,saved:Set<BreedId>,limit=batch){
  return wrap(`${cardTitle('BREED COLLECTION',t(pages.catalog),`<button class="secondary only" data-do="only" aria-pressed="${filters.saved}">${icon('heart',18,filters.saved)}${t('我的收藏|Favourites')} ${saved.size}</button>`)}
  <div class="filters">${searchBox('filter',filters.q)}
    ${filter('coat',t('全部毛长|All coats'),filters.coat,coats)}
    ${filter('size',t('全部体型|All sizes'),filters.size,sizes)}
    ${filter('origin',t('全部来源地|All origins'),filters.origin,environments.reduce<Record<string,string>>((menu,s)=>{menu[s]=s;return menu},{}))}
  </div><div id="matches">${results(filters,saved,limit)}</div>`)
}
export function lookup(q:string,purpose:string,excluded?:BreedId,limit=batch) {
  const found=search(q,ids.filter(id=>id!==excluded))
  return found.length?found.slice(0,limit).map(id=>`<button class="result" data-do="${purpose}:${id}">
    ${thumb(id)}<span><strong>${title(id)}</strong><small>${subtitle(id)}</small></span>
    <span>${t(records[id].origin)} · ${t(hair(id))}</span>${icon('right',16)}</button>`).join('')+more(found.length,limit,'lookup-more'):empty(false)
}
export function picker(purpose:string,excluded?:BreedId){
  return `${modalHeader(t(purpose==='open'?'搜索品种|Search breeds':'挑选品种|Choose a breed'))}
  ${searchBox('keyword')}<div id="lookup" class="scroll-dialog">${lookup('',purpose,excluded)}</div>`
}

const themeNotes:Record<Family,string>={
  points:'看脸、耳、脚和尾巴。这些地方温度略低，重点色猫在这里长出更深的毛色。|Look at the mask, ears, feet and tail. In pointed cats the cooler extremities develop deeper colour.',
  blue:'养猫人说的「蓝」是一种带冷调的灰。试着比较不同猫脸颊上的光泽和绒感。|Cat fanciers use “blue” for a cool shade of grey. Compare the sheen and density of the cheek fur.',
  ruff:'从下巴沿着脖子往下看。围脖的厚度会随季节、年龄和个体发生变化。|Trace the coat from chin to shoulders. The fullness of a ruff varies with age, season and individual.',
  spotted:'斑点有实心的，也有包着浅色中心的玫瑰斑。沿两肋看，最容易辨认它们的走向。|Spots can be solid or form rosettes around paler centres. Read the pattern along the flanks.',
  tabby:'从前额的 M 纹一路看到体侧。鱼骨般的细条和回旋的大纹路都属于虎斑。|Start with the forehead M and follow the pattern along the side. Both narrow mackerel stripes and broad whorls are tabby patterns.',
  wave:'从胡须看到背脊。卷毛有波浪、松卷和硬弯等不同的触感，成因也各不相同。|Follow the coat from whiskers to back. Look for waves, loose curls and wiry bends with different origins.',
  white:'有的猫像戴着白手套，有的只在头尾留下一点颜色。单看白色面积还分不清品种。|Some cats wear white gloves, others have colour just on their heads and tails. White coverage alone cannot identify a breed.',
  silk:'贴身短毛会顺着身体的曲线反光，肩头和大腿外侧尤其明显。|A close coat catches the light along the contours of the body, especially over shoulders and thighs.',
  ticking:'把视线从整片花纹移到一根毛上。分段着色和只有毛尖带色，形成两种不同的光泽。|Look beyond the pattern. A shaft with several colour bands reflects light differently from one with just the tip shaded.',
  unusual:'耳朵可能后卷或前折，尾巴有长有短。看档案时，也请留意这些外形背后的健康信息。|Ears can curl back or fold forward and tails vary in length. Check the profiles for welfare concerns linked to some traits.',
  sparse:'近看皮肤表面，有的地方还有细细的绒毛，有的地方能直接看到皮肤。|Look closely for fine down in some places and visible skin in others.'
}
function node(id:BreedId,x:number,y:number,center=false){
  return `<button class="node ${center?'center':''}" style="left:${x}%;top:${y}%" data-do="${center?'open':'focus'}:${id}"><span>${thumb(id,false)}</span>
    <b>${title(id)}</b></button>`
}
export function atlas(id:BreedId,key:Family) {
  const list=neighbors(id,key)
  const nodes=list.map((item,i)=>{
    const theta=2*Math.PI*i/list.length
    return {item,x:50+39*Math.sin(theta),y:50-37*Math.cos(theta)}
  })
  const links=nodes.map(({x,y})=>`<path d="M50 50L${x} ${y}" />`).join('')
  const themes=familyKeys.map(k=>`<button data-do="theme:${k}" aria-pressed="${key===k}">${t(families[k])}</button>`).join('')
  return wrap(`${cardTitle('TRAIT ATLAS',t(pages.map),copy())}
    <div class="atlas-layout"><div class="atlas-info">
    <div class="chips">${themes}</div>
    <div class="atlas-caption"><h2>${t(families[key])}</h2><p>${t(themeNotes[key])}</p>
    <p class="fine">${t('连线代表共同的观察主题，不表示血缘关系。点外围的猫可换到中心。|Links indicate shared traits, not ancestry. Tap an outer cat to bring it to the centre.')}</p></div>
    <button class="primary" data-do="open:${id}">${title(id)} ${icon('arrow',18)}</button>
    </div>
    <div class="atlas" data-total="${nodes.length}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38"/>${links}</svg>
      ${nodes.map(({item,x,y})=>node(item,x,y)).join('')}${node(id,50,50,true)}
    </div></div>`)
}

// Frame each face on its own eye line. The viewing scale stays identical
// across both panels to keep the changes in coat pattern easy to see.
export function focalPoint(id:BreedId) {
  const data=records[id]
  const nose=data.marks.findIndex(([p])=>p==='nose')
  if(nose>=0){
    const [x,y]=anchor(id,nose)
    return [x,y-3]
  }
  const eye=data.marks.findIndex(([p])=>p==='eye')
  if(eye>=0){
    const [x,y]=anchor(id,eye)
    return [x+(eye===1?6:-6),y+1]
  }
  return id==='manx'?[31,21]:[37,21]
}
export function compare(a:BreedId,b:BreedId,crop:Crop) {
  const pair=[a,b]
  const tile=(id:BreedId,i:number)=>`<article class="compare-card">
    <button class="swap" data-do="replace:${i}" aria-label="${t('更换品种|Change breed')} · ${title(id)}">${title(id)} ${icon('down',17)}</button>
    <span class="second-name">${subtitle(id)}</span>
    <button class="pair-image" data-do="portrait:${id}" aria-label="${t('放大展览肖像|Enlarge portrait')} · ${title(id)}">
      <span style="--cx:${50-focalPoint(id)[0]}%;--cy:${50-focalPoint(id)[1]}%"><img src="assets/gallery/${id}.webp" alt="${title(id)}"></span>
    </button>
    <button class="link" data-do="profile:${id}">${t('查看品种档案|Breed profile')}${icon('arrow',16)}</button>
  </article>`
  const row=(label:string,content:(id:BreedId)=>string)=>`<tr><th scope="row">${t(label)}</th>${pair.map(id=>`<td>${content(id)}</td>`).join('')}</tr>`
  return wrap(`<div class="compare" data-crop="${crop}">${cardTitle('SIDE BY SIDE',t(pages.compare),copy())}
    <div class="crops" role="group" aria-label="${t('同步观察|Compare details')}">${Object.entries(crops).map(([k,v])=>
      `<button data-do="crop:${k}" aria-pressed="${k===crop}">${t(v)}</button>`).join('')}</div>
    <div class="pair">${pair.map(tile).join('')}${tool('swap','compare',t('交换位置|Swap places'),'circle')}</div>
    <table><thead><tr><td></td>${pair.map(id=>`<th scope="col">${title(id)}</th>`).join('')}</tr></thead><tbody>
    ${row('来源地|Origin',id=>t(records[id].origin))}
    ${row('毛长|Coat',id=>t(hair(id)))}
    ${row('体型|Size',id=>t(size(id)))}
    ${row('辨识要点|Traits',id=>records[id].marks.map(([,key,note])=>`<div><b>${t(key)}</b>${t(note)}</div>`).join(''))}
    ${row('相处|Temperament',id=>t(records[id].mood))}
    ${row('照护|Care',id=>t(records[id].care))}
    ${row('实拍|Photo',id=>`<button class="comparison-photo" data-do="bigphoto:${id}"><img src="assets/photos/${id}.webp" alt="${title(id)}"></button>${credit(id)}`)}
    </tbody></table></div>`)
}
export const newQuiz=()=>({items:questions(),answers:[] as BreedId[],index:0})
export function quiz(game:ReturnType<typeof newQuiz>) {
  const {items,answers,index}=game
  const item=items[index]
  const score=items.filter(({id},i)=>id===answers[i]).length
  const heading=cardTitle('GUESS THE BREED',t(pages.quiz),`<span class="score">${icon('paw',18)} ${score} / ${items.length}</span>`)
  if(!item)return wrap(`${heading}<section class="finish"><span class="kicker">${t('本轮成绩|Your score')}</span>
    <h2>${score} / ${items.length}</h2>
    <div class="recap">${items.map(({id},i)=>`<button data-do="profile:${id}">${thumb(id)}
      <strong>${title(id)}</strong><small>${answers[i]===id?icon('check',18):'× '+title(answers[i])}</small></button>`).join('')}</div>
    <button class="primary" data-do="again">${icon('shuffle',18)}${t('再来一轮|Play again')}</button></section>`)
  const {id,options}=item
  const answer=answers[index]
  const d=records[id]
  return wrap(`${heading}<div class="quiz">
    <figure><img src="assets/photos/${id}.webp" alt="${answer?title(id):t('待辨认的猫咪实拍|Cat to identify')}"><figcaption>${answer?credit(id):t('实拍照片来自 Wikimedia Commons，答题后可查看署名。|Photo from Wikimedia Commons. Credits follow your answer.')}</figcaption></figure>
    <div class="question"><span class="kicker">0${index+1} ─ 0${items.length}</span>
    <h2>${t('猜猜我是谁|Which breed am I?')}</h2>
    <p>${icon('hint',19)} ${t(d.origin)} · ${t(hair(id))} · ${t(size(id))}</p>
    <div class="options">${options.map((opt,i)=>`<button data-do="answer:${opt}" ${answer?'disabled':''} class="${answer?opt===id?'correct':opt===answer?'wrong':'':''}">
      <span>${String.fromCharCode(65+i)}</span>${title(opt)}${answer&&opt===id?icon('check'):opt===answer?icon('close'):''}</button>`).join('')}</div>
    ${answer?`<div class="answer" role="status"><strong>${answer===id?t('答对了|Correct'):t('答案是|Answer')} · ${title(id)}</strong><p>${t(d.lead)}</p>
      <button class="primary" data-do="continue">${index===items.length-1?t('看成绩|See results'):t('下一题|Next')}${icon('arrow',17)}</button></div>`:''}
    </div>
  </div>`)
}

export function menu(page:string,translateOnly=false){
  return modalHeader(translateOnly?t('切换语言|Language'):t('猫咪博物馆|Felis Museum'))+
    `<div class="scroll-dialog menu-items">${translateOnly?'':Object.entries(pages).map(([key,v])=>
      `<button data-do="page:${key}">${t(v)}${page===key?icon('paw',17):icon('right',16)}</button>`).join('')+
      `<button data-do="about">${t('关于本馆与资料来源|About and sources')}${icon('info',16)}</button><hr>`}
      ${Object.entries(languages).map(([key,v])=>`<button lang="${key}" data-do="lang:${key}">${v}${key===lang?icon('check',19):''}</button>`).join('')}</div>`
}
export function about() {
  return `${modalHeader(t('关于本馆|About Felis Museum'),'FELIS MUSEUM')}
    <div class="scroll-dialog about">
    <p>${t('从瞳孔的光泽到尾尖的花纹，这里收录了 48 个猫咪品种的肖像、三维猫像和实拍照片。|Explore the eyes, coats and tails of 48 cat breeds in portraits, sculptures and photographs.')}</p>
    <h3>${t('三种观察方式|Three ways to look')}</h3>
    <p>${t('每张 AI 展览肖像呈现一种毛色。我们在肖像上标定眼睛、鼻头、耳尖和四肢，再用这些位置和毛色生成立体猫像。侧面和背部由程序推算，个体外观会有差异。|Each AI portrait depicts one coat. We map the eyes, nose, ear tips and limbs to build a 3D model with that coat. The side and back are inferred. Individual cats vary.')}</p>
    <p>${mini?t('实拍照片来自维基共享资源，调整尺寸后转为 WebP。作者和许可见图注，原图出处见下方清单。|Wikimedia Commons photos are resized and encoded as WebP. See captions for credits and the list below for sources.'):t('实拍照片来自维基共享资源。每张照片下方列出作者、原图和许可，本站仅调整尺寸并转为 WebP，原许可保留。|Photographs from Wikimedia Commons are resized and converted to WebP. Each credit links to the source and licence. The original licence applies.')}</p>
    <p>${t('美国卷耳猫的耳形参考了下方照片。肖像、缩略图、三维毛色贴图和该猫的渲染图沿用照片的许可。|The American Curl ear shape references the photograph below. Its portrait, thumbnail, mapped coat and rendered views share the same licence.')}</p>${credit('american-curl')}
    <h3>${t('资料来源|Reference desk')}</h3>
    <p>${t('每份档案都有资料链接。不同协会对品种名称、毛长和历史的记载存在差异。健康与照护内容供一般学习，个体问题请咨询兽医。|References accompany each profile. Registries differ on names, coat length and breed history. For individual health concerns, consult a veterinarian.')}</p>
    <div class="sources">${external('https://cfa.org/breeds/','CFA')}${external('https://tica.org/ticas-breeds/browse-all-breeds/','TICA')}${external(repoURL+'/blob/main/data/credits.json',t('照片署名表|Photo credits'))}</div>
    <h3>${t('制作|Colophon')}</h3>
    ${typeof __FELIS_MINI__!=='undefined'&&__FELIS_MINI__?`<p>Felis Museum · yeshan333 / cats · Three.js</p>
    <p class="fine">${t('资料和照片署名随包提供。收藏和偏好使用小工具本地缓存，缓存不可用时只在本次浏览有效。|Credits are included offline. Favourites and settings are session-only if device storage is unavailable.')}</p>
    <details><summary>${t('查看出处与许可|Sources and licences')}</summary><pre>${document.querySelector('#credits')!.innerHTML}</pre></details>`:`
    <div class="sources">${external(publicURL+'turntable.mp4',t('12 秒看猫像转台|12-second turntable'))}${external(publicURL+'sculptures.webp',t('猫像版本对照|Model comparison'))}</div>
    <div class="sources">${external(repoURL,'yeshan333 / cats')}${external('https://threert.dev/','ThreeRT')}${external('https://threejs.org/','Three.js')}${external(repoURL+'/releases/latest',t('下载离线版|Offline edition'))}
    ${native?'':external('threert://github.com/yeshan333/cats',t('在 ThreeRT 中打开|Open in ThreeRT'))}</div>
    <p class="fine">${t('收藏和语言偏好保存在当前设备。|Favourites and language preferences stay on this device.')}${native?t(' 点击外部链接可复制地址。| Select an external link to copy it.'):''}</p>`}</div>`
}
