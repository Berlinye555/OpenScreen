(() => {
  const API = "https://openscreen-tmdb.berlinye163.workers.dev/tmdb";
  const POMO_API = "https://openscreen-tmdb.berlinye163.workers.dev";
  const IMG = "https://image.tmdb.org/t/p/";
  const $ = (id) => document.getElementById(id);
  const supportedRegions = ["US","CN","GB","JP","KR","CA","AU","DE","FR","IN","BR","MX"];
  function detectRegion(){try{const locales=[...(navigator.languages||[]),navigator.language].filter(Boolean);for(const locale of locales){const region=new Intl.Locale(locale).region;if(region && supportedRegions.includes(region))return region;}}catch{}return "US"}
  const state = { region: detectRegion(), page: "discover", filter: "all", items: [], query: "", selected: null, playback: { key: "", sources: [], loading: false, error: "", matchedTitle: "" } };
  const regionNames = {US:"美国",CN:"中国",GB:"英国",JP:"日本",KR:"韩国",CA:"加拿大",AU:"澳大利亚",DE:"德国",FR:"法国",IN:"印度",BR:"巴西",MX:"墨西哥"};
  const detailModal = $("detailModal");

  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2300)}
  function setStatus(message, error=false){const el=$("statusMessage");el.innerHTML='<span class="status-dot"></span> '+escapeHtml(message);el.classList.toggle("error",error)}
  function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function titleOf(item){return item.title || item.name || item.original_title || item.original_name || "未命名作品"}
  function yearOf(item){const date=item.release_date || item.first_air_date || "";return date ? date.slice(0,4) : "年份未知"}
  function mediaType(item){return item.media_type || (item.first_air_date ? "tv" : "movie")}
  function posterUrl(path,size="w342"){return path ? IMG+size+path : ""}
  function normalize(item,type){return {...item,media_type:item.media_type || type}}
  async function api(path,params={}) {
    const url=new URL(API+path);Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    const res=await fetch(url,{headers:{Accept:"application/json"}});
    if(!res.ok){let message="TMDB 请求失败（"+res.status+"）";try{const body=await res.json();message=body.status_message||message}catch{}throw new Error(message)}
    return res.json();
  }
  function updateFeaturedHero(items){
    const hero=$("hero"),first=items.find(item=>item.backdrop_path)||items[0];
    const thumbs=$("heroThumbs");
    if(!hero||!first)return;
    if(first.backdrop_path)hero.style.backgroundImage='url("'+IMG+'original'+first.backdrop_path+'")';
    const heading=hero.querySelector("h1"),desc=hero.querySelector(".hero-copy>p");
    if(heading)heading.innerHTML='本周精选，<em>'+escapeHtml(titleOf(first))+'</em>';
    if(desc)desc.textContent=first.overview||"发现正在流行的电影与剧集，找到下一部值得观看的作品。";
    if(thumbs){
      const picks=items.filter(item=>item.backdrop_path||item.poster_path).slice(0,6);
      thumbs.innerHTML=picks.map((item,index)=>'<button class="hero-thumb" type="button" data-hero-index="'+index+'"><img loading="lazy" src="'+posterUrl(item.backdrop_path||item.poster_path,"w300")+'" alt=""><span>'+escapeHtml(titleOf(item))+'</span></button>').join("");
      thumbs.querySelectorAll("[data-hero-index]").forEach((button,index)=>button.addEventListener("click",()=>openDetail(picks[index])));
    }
  }
  function renderCards(items){
    const grid=$("movieGrid");grid.innerHTML="";
    $("emptyState").classList.toggle("hidden",items.length!==0);
    if(!items.length)return;
    items.forEach(item=>{
      const type=mediaType(item),card=document.createElement("article");card.className="movie-card";
      const poster=posterUrl(item.poster_path),rating=Number(item.vote_average||0).toFixed(1);
      card.innerHTML='<div class="poster-wrap">'+(poster?'<img loading="lazy" src="'+poster+'" alt="'+escapeHtml(titleOf(item))+' 海报">':'<div class="poster-placeholder">✳</div>')+
        '<span class="rating-pill">★ '+rating+'</span></div>'+
        '<div class="card-type">'+(type==="tv"?"TV SERIES":"MOVIE")+'</div><div class="card-title">'+escapeHtml(titleOf(item))+'</div><div class="card-meta">'+yearOf(item)+' · '+(item.vote_count||0).toLocaleString()+" 评分"+'</div>';
      card.addEventListener("click",()=>openDetail(item));
      grid.appendChild(card);
    });
  }
  function currentItems(){return state.items.filter(x=>state.filter==="all"||mediaType(x)===state.filter)}
  function updateHeading(){
    const map={discover:["EDITOR'S RADAR","正在流行","此刻大家都在看的电影与剧集"],movie:["THE MOVIE COLLECTION","电影精选","从热门新片到经典佳作"],tv:["SERIES TO EXPLORE","剧集精选","从热门新剧到经典剧集"]};
    const [k,t,s]=map[state.page]||map.discover;$("sectionKicker").textContent=k;$("sectionTitle").textContent=t;$("sectionSubtitle").textContent=s;
    document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===state.page));
    $("hero").classList.toggle("hidden",state.page!=="discover");
  }
  async function loadPage(){
    updateHeading();$("searchInput").value=state.query;
    setStatus("正在加载影视内容…");$("emptyState").classList.add("hidden");
    try{
      let data;
      if(state.query){data=await api("/search/multi",{query:state.query,include_adult:"false",language:"zh-CN",region:state.region});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      else if(state.page==="movie"){data=await api("/trending/movie/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"movie"))}
      else if(state.page==="tv"){data=await api("/trending/tv/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"tv"))}
      else{data=await api("/trending/all/week",{language:"zh-CN"});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      setStatus(state.query?'搜索到 '+state.items.length+' 个结果':"已更新 · "+state.items.length+" 部作品");
      if(!state.query&&state.page==="discover")updateFeaturedHero(state.items);
      renderCards(currentItems());
    }catch(error){setStatus(error.message,true);renderCards([]);}
  }
  function playbackKey(item){return mediaType(item)+":"+item.id}
  async function pomoRequest(path,params={}){
    const url=new URL(POMO_API+path);
    Object.entries(params).forEach(([key,value])=>url.searchParams.set(key,String(value)));
    const response=await fetch(url,{headers:{Accept:path==="/pomo/search"||path==="/pomo/detail"||path==="/pomo/play"?"text/html":"application/json"}});
    if(!response.ok){let detail="";try{const data=await response.json();detail=data.error||""}catch{}throw new Error(detail||"POMO 请求失败（"+response.status+"）")}
    return path==="/pomo/search"||path==="/pomo/detail"||path==="/pomo/play"?response.text():response.json();
  }
  function normalizeMatchTitle(value){return String(value||"").toLowerCase().replace(/（.*?）|\(.*?\)/g,"").replace(/[^a-z0-9\u3400-\u9fff]/g,"")}
  function parsePomoSearch(html){
    const doc=new DOMParser().parseFromString(html,"text/html"),found=[],seen=new Set();
    doc.querySelectorAll("main .grid a[href], main a[href] img").forEach(node=>{
      const link=node.matches("a[href]")?node:node.closest("a[href]");
      if(!link)return;
      const image=link.querySelector("img")||node;
      const href=link.getAttribute("href")||"";
      let id="";try{id=new URL(href,POMO_API).pathname.match(/\/(\d{1,12})\/?$/)?.[1]||""}catch{}
      if(!id||seen.has(id))return;
      seen.add(id);
      let card=link;
      for(let i=0;i<5&&card.parentElement;i++){if(card.querySelector("h2,h3,h4")){const heading=card.querySelector("h2,h3,h4");if(heading.textContent.trim().length>1)break}card=card.parentElement}
      const heading=card.querySelector("h2,h3,h4");
      const title=(heading?.textContent||image?.getAttribute("alt")||link.getAttribute("aria-label")||"").replace(/\s+/g," ").trim();
      const text=(card.textContent||"").replace(/\s+/g," ").trim();
      const year=(text.match(/\b(19|20)\d{2}\b/)||[])[0]||"";
      if(title)found.push({id,title,year,href:new URL(href,POMO_API).href});
    });
    return found;
  }
  function pomoMatchScore(candidate,item){
    const wanted=[titleOf(item),item.original_title,item.original_name,item.name].filter(Boolean).map(normalizeMatchTitle).filter(Boolean);
    const got=normalizeMatchTitle(candidate.title);
    let score=0;
    for(const title of wanted){
      if(!title||!got)continue;
      if(title===got)score=Math.max(score,1);
      else if(title.length>=3&&(got.includes(title)||title.includes(got)))score=Math.max(score,0.84);
      else{
        const common=[...new Set(title)].filter(ch=>got.includes(ch)).length;
        score=Math.max(score,common/Math.max(new Set(title).size,new Set(got).size));
      }
    }
    const year=yearOf(item);
    if(year!=="年份未知"&&candidate.year===year)score=Math.min(1,score+0.08);
    return score;
  }
  async function findPomoMatch(item){
    const keywords=[titleOf(item),item.original_title,item.original_name].filter((v,i,a)=>v&&a.indexOf(v)===i);
    const all=new Map();
    for(const keyword of keywords){
      try{
        const html=await pomoRequest("/pomo/search",{keyword});
        parsePomoSearch(html).forEach(candidate=>all.set(candidate.id,candidate));
      }catch{}
    }
    const candidates=[...all.values()].map(candidate=>({...candidate,score:pomoMatchScore(candidate,item)})).sort((a,b)=>b.score-a.score);
    if(!candidates.length)throw new Error("POMO 没有返回搜索结果");
    if(candidates[0].score<0.42)throw new Error("POMO 搜索到影片，但没有足够可靠的同名匹配");
    return candidates[0];
  }
  async function loadPomoPlayback(item,key){
    try{
      const match=await findPomoMatch(item);
      const detailHtml=await pomoRequest("/pomo/detail",{id:match.id});
      const detailDoc=new DOMParser().parseFromString(detailHtml,"text/html");
      const detailTitle=(detailDoc.querySelector(".x-dbjs-title")?.textContent||match.title).replace(/\s+/g," ").trim();
      const playLink=detailDoc.querySelector("a[href*='plugin=plyr_player']");
      let gid=match.id,playUrl="";
      if(playLink){try{playUrl=new URL(playLink.getAttribute("href"),"https://pomo.mom").href;gid=new URL(playUrl).searchParams.get("gid")||gid}catch{}}
      const playHtml=await pomoRequest("/pomo/play",playUrl?{url:playUrl}:{gid});
      const rawMatch=playHtml.match(/(?:const|let|var)?\s*(?:window\.)?rawData\s*=\s*(\[[\s\S]*?\])\s*;?/);
      if(!rawMatch){
        const pageTitle=playHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()||"无标题";
        const hints=["rawData","plyr_player","captcha","verify","login","current_logid"].filter(token=>playHtml.toLowerCase().includes(token.toLowerCase()));
        throw new Error("已匹配到《"+detailTitle+"》，但 POMO 播放页未返回选集变量（页面："+pageTitle+"；HTML "+playHtml.length+" 字符；标记："+(hints.join(", ")||"无")+")");
      }
      let rawData;
      try{rawData=JSON.parse(rawMatch[1])}catch{
        const quoted=rawMatch[1].match(/"(?:\\.|[^"\\])*"/g);
        if(quoted&&quoted.length)try{rawData=quoted.map(value=>JSON.parse(value))}catch{}
      }
      if(!Array.isArray(rawData)||!rawData.length)throw new Error("POMO 找到了选集变量，但其数据格式无法安全解析");
      const episodes=rawData.map((value,index)=>{
        const raw=String(value||""),split=raw.indexOf("$");
        return {name:(split>=0?raw.slice(0,split):"线路 "+(index+1)).trim(),url:(split>=0?raw.slice(split+1):raw).trim()};
      }).filter(x=>/^https?:\/\//i.test(x.url)).slice(0,12);
      if(!episodes.length)throw new Error("POMO 选集里没有可识别的在线播放地址");
      const resolved=await Promise.all(episodes.map(async episode=>{
        try{
          const data=await pomoRequest("/pomo/resolve",{gid,url:episode.url,...(playUrl?{playUrl}:{})});
          if(!data.url||!/^https?:\/\//i.test(data.url))return null;
          const quality=(episode.name.match(/4k|2160p|1080p|720p|蓝光|超清|高清/i)||[])[0]||"在线播放";
          return {name:episode.name||"POMO 在线线路",quality,url:data.url};
        }catch{return null}
      }));
      const sources=resolved.filter(Boolean);
      if(!sources.length)throw new Error("影片已匹配，但 POMO 解析器没有返回可用的视频地址");
      if(state.playback.key!==key)return;
      state.playback={key,sources,loading:false,error:"",matchedTitle:detailTitle};
      renderPlaybackRows(item);
    }catch(error){
      if(state.playback.key!==key)return;
      state.playback={key,sources:[],loading:false,error:error.message||"播放源匹配失败",matchedTitle:""};
      renderPlaybackRows(item);
    }
  }
  function renderPlaybackRows(item){
    const wrap=$("playbackSources"),status=$("playerStatus");
    if(!wrap)return;
    const sources=state.playback.sources||[];
    if(status){
      status.textContent=state.playback.loading?"正在 POMO 搜索影片并解析在线播放线路…":
        sources.length?"已匹配《"+state.playback.matchedTitle+"》 · "+sources.length+" 条线路，选择线路后播放":
        state.playback.error||"暂未匹配到可直接播放的线路";
    }
    wrap.innerHTML=sources.length?sources.map((source,index)=>'<div class="play-source-row"><button class="play-source-select '+(index===0?"active":"")+'" data-source-index="'+index+'"><span class="play-source-name">'+escapeHtml(source.name)+'</span><span class="play-source-quality">'+escapeHtml(source.quality)+'</span></button><button class="play-source-remove" data-remove-index="'+index+'" aria-label="移除线路">×</button></div>').join(""):
      '<div class="playback-empty">'+(state.playback.loading?"正在连接 POMO 资源库…":escapeHtml(state.playback.error||"暂无匹配的在线播放线路"))+'</div>'+(state.playback.error&&!state.playback.loading?'<button class="playback-retry" type="button" data-retry-playback>重新匹配</button>':"");
    wrap.querySelectorAll("[data-source-index]").forEach(button=>button.addEventListener("click",()=>playSource(sources[Number(button.dataset.sourceIndex)],Number(button.dataset.sourceIndex))));
    wrap.querySelectorAll("[data-remove-index]").forEach(button=>button.addEventListener("click",()=>{
      const index=Number(button.dataset.removeIndex);
      state.playback.sources=sources.filter((_,i)=>i!==index);
      renderPlaybackRows(item);
      if(!state.playback.sources.length){const player=$("openScreenPlayer");player.pause();player.removeAttribute("src");player.load();if(status)status.textContent="线路已清空"}
    }));
    const retry=wrap.querySelector("[data-retry-playback]");
    if(retry)retry.addEventListener("click",()=>{
      state.playback={key:playbackKey(item),sources:[],loading:true,error:"",matchedTitle:""};
      renderPlaybackRows(item);
      loadPomoPlayback(item,state.playback.key);
    });
  }
  function renderPlayback(item){
    const key=playbackKey(item);
    if(state.playback.key!==key){
      state.playback={key,sources:[],loading:true,error:"",matchedTitle:""};
      renderPlaybackRows(item);
      loadPomoPlayback(item,key);
    }else renderPlaybackRows(item);
  }
  async function playSource(source,index){
    const player=$("openScreenPlayer"),status=$("playerStatus");if(!player||!source)return;
    document.querySelectorAll(".play-source-select").forEach(button=>button.classList.toggle("active",Number(button.dataset.sourceIndex)===index));
    player.pause();if(window.openScreenHls){window.openScreenHls.destroy();window.openScreenHls=null}player.removeAttribute("src");player.load();status.textContent="正在加载 "+source.name+" · "+source.quality;
    const isHls=/\.m3u8(\?|#|$)/i.test(source.url);
    if(isHls && !player.canPlayType("application/vnd.apple.mpegurl")){
      try{
        if(!window.Hls){
          await new Promise((resolve,reject)=>{
            const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js";
            script.onload=resolve;script.onerror=()=>reject(new Error("HLS 播放组件加载失败"));document.head.appendChild(script);
          });
        }
        if(!window.Hls.isSupported())throw new Error("当前浏览器不支持 HLS 播放");
        window.openScreenHls=new window.Hls();window.openScreenHls.loadSource(source.url);window.openScreenHls.attachMedia(player);
        window.openScreenHls.on(window.Hls.Events.MANIFEST_PARSED,()=>{status.textContent="已加载 · "+source.quality+" · 点击播放";player.play().catch(()=>{})});
        window.openScreenHls.on(window.Hls.Events.ERROR,(_,data)=>{if(data.fatal)status.textContent="播放失败：该线路不可用或受到跨域限制，请切换线路"});
      }catch(error){status.textContent=error.message+"，请切换线路"}
    }else{
      player.src=source.url;player.load();
      player.onloadedmetadata=()=>{status.textContent="已加载 · "+source.quality+" · "+(player.videoWidth?player.videoWidth+"×"+player.videoHeight:"");};
      player.onerror=()=>{status.textContent="播放失败：地址无效、跨域限制或媒体格式不受支持，请切换线路"};
    }
  }
    async function openDetail(item){
    state.selected=item;detailModal.showModal();
    const type=mediaType(item),backdrop=item.backdrop_path?IMG+"original"+item.backdrop_path:"";
    const poster=posterUrl(item.poster_path,"w500");
    $("detailContent").innerHTML='<div class="cinema-detail">'+
      '<div class="cinema-backdrop" '+(backdrop?'style="background-image:linear-gradient(90deg,rgba(12,13,17,.98) 0%,rgba(12,13,17,.82) 43%,rgba(12,13,17,.24) 100%),linear-gradient(0deg,#101014 0%,transparent 52%),url('+backdrop+')':'')+'></div>'+
      '<div class="cinema-topline"><span class="cinema-brand">OPEN<span>SCREEN</span></span><button class="cinema-close" id="detailClose" aria-label="关闭">×</button></div>'+
      '<div class="cinema-main"><div class="cinema-copy"><div class="detail-type">'+(type==="tv"?"SERIES":"FEATURE FILM")+'</div><h2>'+escapeHtml(titleOf(item))+'</h2>'+
      '<div class="cinema-meta"><span>'+yearOf(item)+'</span><i></i><span>★ '+Number(item.vote_average||0).toFixed(1)+'</span><i></i><span>'+(type==="tv"?"剧集":"电影")+'</span></div>'+
      '<p class="cinema-overview">'+escapeHtml(item.overview||"暂无剧情简介。")+'</p>'+
      '<div class="cinema-actions"><span class="cinema-region">观看地区 · '+regionNames[state.region]+'</span></div></div></div>'+
      '<section class="openscreen-player-section"><div class="player-section-heading"><div><div class="cinema-section-label">WATCH NOW</div><h3>在线播放</h3><p>优先播放匹配到的线路；视频由来源站点直接提供。</p></div><span class="player-local-tag">播放区域</span></div><video id="openScreenPlayer" controls playsinline preload="metadata"></video><div class="player-status" id="playerStatus">暂无匹配的播放线路</div><div class="playback-sources" id="playbackSources"></div></section>'+
      '<section class="cinema-support"><div class="cinema-support-main"><div class="cinema-cast-block"><div class="cinema-section-label">TOP CAST <span>主要演职员</span></div><div class="cinema-cast" id="detailCast"><span class="cinema-muted">正在加载演职员…</span></div></div>'+
      '<div class="cinema-stills" id="detailStills"><div class="still-placeholder">正在加载剧照…</div></div></div></section>'+
      '<div class="cinema-recommend"><div class="cinema-recommend-heading"><div><div class="cinema-section-label">YOU MAY ALSO LIKE</div><h3>你可能也喜欢</h3></div><span class="cinema-muted">更多精彩作品</span></div><div class="recommend-strip" id="detailRecommendations"><span class="cinema-muted">正在加载相关推荐…</span></div></div>'+
      '</div><section class="providers-section cinema-providers"><h3 class="providers-heading">在哪里观看</h3><p class="providers-note">正版流媒体平台 · '+regionNames[state.region]+'</p><div id="providerResults"><div class="provider-empty">正在查询观看平台…</div></div></section>';
    renderPlayback(item);
    $("detailClose").addEventListener("click",()=>detailModal.close());
    try{
      const [details,watch,credits,images,recs]=await Promise.all([
        api("/"+type+"/"+item.id,{language:"zh-CN"}),
        api("/"+type+"/"+item.id+"/watch/providers"),
        api("/"+type+"/"+item.id+"/credits"),
        api("/"+type+"/"+item.id+"/images",{include_image_language:"zh,null,en"}),
        api("/"+type+"/"+item.id+"/recommendations",{language:"zh-CN"})
      ]);
      const cast=(credits.cast||[]).slice(0,4);
      $("detailCast").innerHTML=cast.length?cast.map(person=>'<div class="cast-person">'+(person.profile_path?'<img src="'+IMG+'w185'+person.profile_path+'" alt="">':'<span class="cast-avatar">✦</span>')+'<div><b>'+escapeHtml(person.name)+'</b><small>'+escapeHtml(person.character||"")+'</small></div></div>').join(""):'<span class="cinema-muted">暂无演职员资料</span>';
      const stills=(images.backdrops||[]).slice(0,3);
      $("detailStills").innerHTML=stills.length?stills.map(photo=>'<img src="'+IMG+'w500'+photo.file_path+'" alt="影片剧照" loading="lazy">').join(""):(poster?'<img src="'+poster+'" alt="影片海报">':'');
      const related=(recs.results||[]).filter(x=>x.poster_path).slice(0,6);
      $("detailRecommendations").innerHTML=related.length?related.map(x=>'<button class="recommend-card" data-id="'+x.id+'" data-type="'+type+'"><img src="'+posterUrl(x.poster_path,"w342")+'" alt=""><span>'+escapeHtml(titleOf(x))+'</span><small>'+yearOf(x)+'</small></button>').join(""):'<span class="cinema-muted">暂时没有相关推荐</span>';
      $("detailRecommendations").querySelectorAll(".recommend-card").forEach((button,i)=>button.addEventListener("click",()=>openDetail(related[i])));
      const region=watch.results?.[state.region],providers=$("providerResults");
      if(!region){providers.innerHTML='<div class="provider-empty">暂未找到该作品在'+regionNames[state.region]+'的观看平台信息。</div>'}
      else{
        const groups=[["flatrate","订阅观看"],["free","免费观看"],["ads","含广告观看"],["rent","租赁"],["buy","购买"]];let html="";
        groups.forEach(([key,label])=>{const list=region[key];if(!list?.length)return;html+='<div class="provider-group"><h4>'+label+'</h4><div class="provider-list">'+list.map(p=>'<a class="provider-item" href="'+escapeHtml(region.link||"https://www.justwatch.com/")+'" target="_blank" rel="noopener"><img loading="lazy" src="'+IMG+'w92'+p.logo_path+'" alt=""><span>'+escapeHtml(p.provider_name)+'</span></a>').join("")+'</div></div>'});
        providers.innerHTML=html||'<div class="provider-empty">该地区暂未提供观看平台数据。</div>';
        if(region.link){const note=document.createElement("p");note.className="providers-note";note.textContent="平台信息由 JustWatch 提供。";providers.appendChild(note)}
      }
      const genres=(details.genres||[]).map(g=>g.name).join(" / ");
      const meta=document.querySelector(".cinema-meta");if(meta){if(details.runtime)meta.insertAdjacentHTML("beforeend",'<i></i><span>'+details.runtime+' 分钟</span>');if(genres)meta.insertAdjacentHTML("beforeend",'<i></i><span>'+escapeHtml(genres)+'</span>')}
    }catch(error){$("providerResults").innerHTML='<div class="provider-empty">'+escapeHtml(error.message)+'</div>'}
  }
  document.querySelectorAll(".nav-link").forEach(button=>button.addEventListener("click",()=>{state.page=button.dataset.page;state.query="";loadPage()}));
  document.querySelectorAll(".filter-tab").forEach(button=>button.addEventListener("click",()=>{state.filter=button.dataset.filter;document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b===button));renderCards(currentItems())}));
  $("searchForm").addEventListener("submit",e=>{e.preventDefault();state.query=$("searchInput").value.trim();state.page="discover";state.filter="all";document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));loadPage();document.querySelector(".content-section").scrollIntoView({behavior:"smooth"})});
  $("refreshButton").addEventListener("click",()=>{state.query="";loadPage()});
  loadPage();
})();