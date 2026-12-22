(() => {
  const API = "https://openscreen-tmdb.berlinye163.workers.dev/tmdb";
  const IMG = "https://image.tmdb.org/t/p/";
  const $ = (id) => document.getElementById(id);
  const supportedRegions = ["US","CN","GB","JP","KR","CA","AU","DE","FR","IN","BR","MX"];
  function detectRegion(){try{const locales=[...(navigator.languages||[]),navigator.language].filter(Boolean);for(const locale of locales){const region=new Intl.Locale(locale).region;if(region && supportedRegions.includes(region))return region;}}catch{}return "US"}
  const state = { region: detectRegion(), page: "discover", filter: "all", items: [], query: "", selected: null, saved: readSaved() };
  const regionNames = {US:"美国",CN:"中国",GB:"英国",JP:"日本",KR:"韩国",CA:"加拿大",AU:"澳大利亚",DE:"德国",FR:"法国",IN:"印度",BR:"巴西",MX:"墨西哥"};
  const detailModal = $("detailModal");

  function readSaved(){try{return JSON.parse(localStorage.getItem("openscreen_saved") || "[]")}catch{return []}}
  function saveSaved(){localStorage.setItem("openscreen_saved",JSON.stringify(state.saved))}
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2300)}
  function setStatus(message, error=false){const el=$("statusMessage");el.innerHTML='<span class="status-dot"></span> '+escapeHtml(message);el.classList.toggle("error",error)}
  function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function titleOf(item){return item.title || item.name || item.original_title || item.original_name || "未命名作品"}
  function yearOf(item){const date=item.release_date || item.first_air_date || "";return date ? date.slice(0,4) : "年份未知"}
  function mediaType(item){return item.media_type || (item.first_air_date ? "tv" : "movie")}
  function posterUrl(path,size="w342"){return path ? IMG+size+path : ""}
  function isSaved(item){return state.saved.some(x=>x.id===item.id && x.type===mediaType(item))}
  function normalize(item,type){return {...item,media_type:item.media_type || type}}
  async function api(path,params={}) {
    const url=new URL(API+path);Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    const res=await fetch(url,{headers:{Accept:"application/json"}});
    if(!res.ok){let message="TMDB 请求失败（"+res.status+"）";try{const body=await res.json();message=body.status_message||message}catch{}throw new Error(message)}
    return res.json();
  }
  function renderCards(items){
    const grid=$("movieGrid");grid.innerHTML="";
    $("emptyState").classList.toggle("hidden",items.length!==0);
    if(!items.length)return;
    items.forEach(item=>{
      const type=mediaType(item),saved=isSaved(item),card=document.createElement("article");card.className="movie-card";
      const poster=posterUrl(item.poster_path),rating=Number(item.vote_average||0).toFixed(1);
      card.innerHTML='<div class="poster-wrap">'+(poster?'<img loading="lazy" src="'+poster+'" alt="'+escapeHtml(titleOf(item))+' 海报">':'<div class="poster-placeholder">✳</div>')+
        '<span class="rating-pill">★ '+rating+'</span><button class="save-button '+(saved?"saved":"")+'" aria-label="'+(saved?"取消收藏":"加入收藏")+'" title="'+(saved?"取消收藏":"加入收藏")+'">'+(saved?"♥":"＋")+'</button></div>'+
        '<div class="card-type">'+(type==="tv"?"TV SERIES":"MOVIE")+'</div><div class="card-title">'+escapeHtml(titleOf(item))+'</div><div class="card-meta">'+yearOf(item)+' · '+(item.vote_count||0).toLocaleString()+" 评分"+'</div>';
      card.addEventListener("click",()=>openDetail(item));
      card.querySelector(".save-button").addEventListener("click",e=>{e.stopPropagation();toggleSaved(item)});
      grid.appendChild(card);
    });
  }
  function toggleSaved(item){
    const type=mediaType(item),index=state.saved.findIndex(x=>x.id===item.id&&x.type===type);
    if(index>=0){state.saved.splice(index,1);toast("已从清单移除")}else{state.saved.unshift({id:item.id,type,title:titleOf(item),poster_path:item.poster_path,release_date:item.release_date,first_air_date:item.first_air_date,vote_average:item.vote_average,overview:item.overview});toast("已加入我的清单")}
    saveSaved();renderCards(currentItems());
  }
  function currentItems(){if(state.page==="watchlist")return state.saved.filter(x=>state.filter==="all"||mediaType(x)===state.filter);return state.items.filter(x=>state.filter==="all"||mediaType(x)===state.filter)}
  function updateHeading(){
    const map={discover:["EDITOR'S RADAR","正在流行","此刻大家都在看的电影与剧集"],movie:["THE MOVIE COLLECTION","电影精选","从热门新片到经典佳作"],tv:["SERIES TO EXPLORE","剧集精选","找到下一部值得追的剧"],watchlist:["YOUR PERSONAL LIBRARY","我的清单","你收藏的电影与剧集"]};
    const [k,t,s]=map[state.page];$("sectionKicker").textContent=k;$("sectionTitle").textContent=t;$("sectionSubtitle").textContent=s;
    document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===state.page));
    $("filterTabs").classList.toggle("hidden",state.page==="watchlist");
    $("hero").classList.toggle("hidden",state.page!=="discover");
  }
  async function loadPage(){
    updateHeading();$("searchInput").value=state.query;
    if(state.page==="watchlist"){setStatus("已收藏 "+state.saved.length+" 部作品");renderCards(currentItems());return}
    setStatus("正在加载影视内容…");$("emptyState").classList.add("hidden");
    try{
      let data;
      if(state.query){data=await api("/search/multi",{query:state.query,include_adult:"false",language:"zh-CN",region:state.region});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      else if(state.page==="movie"){data=await api("/trending/movie/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"movie"))}
      else if(state.page==="tv"){data=await api("/trending/tv/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"tv"))}
      else{data=await api("/trending/all/week",{language:"zh-CN"});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      setStatus(state.query?'搜索到 '+state.items.length+' 个结果':"已更新 · "+state.items.length+" 部作品");
      renderCards(currentItems());
    }catch(error){setStatus(error.message,true);renderCards([]);}
  }
  function playbackKey(item){return mediaType(item)+":"+item.id}
  function readPlaybackSources(item){try{return JSON.parse(localStorage.getItem("openscreen_sources_"+playbackKey(item))||"[]")}catch{return []}}
  function savePlaybackSources(item,sources){localStorage.setItem("openscreen_sources_"+playbackKey(item),JSON.stringify(sources))}
  function renderPlayback(item){
    const sources=readPlaybackSources(item),wrap=$("playbackSources");
    if(!wrap)return;
    wrap.innerHTML=sources.length?sources.map((source,index)=>'<div class="play-source-row"><button class="play-source-select '+(index===0?"active":"")+'" data-source-index="'+index+'"><span class="play-source-name">'+escapeHtml(source.name)+'</span><span class="play-source-quality">'+escapeHtml(source.quality)+'</span></button><button class="play-source-remove" data-remove-index="'+index+'" aria-label="删除线路">×</button></div>').join(""):'<div class="playback-empty">还没有播放线路。添加你有权使用的 MP4、WebM 或 HLS 播放地址。</div>';
    const player=$("openScreenPlayer");
    if(player && sources.length && !player.dataset.initialized){player.dataset.initialized="1";playSource(sources[0],0)}
    wrap.querySelectorAll("[data-source-index]").forEach(button=>button.addEventListener("click",()=>playSource(sources[Number(button.dataset.sourceIndex)],Number(button.dataset.sourceIndex))));
    wrap.querySelectorAll("[data-remove-index]").forEach(button=>button.addEventListener("click",()=>{
      const removedIndex=Number(button.dataset.removeIndex),next=sources.filter((_,i)=>i!==removedIndex);savePlaybackSources(item,next);renderPlayback(item);
      if(!next.length){const player=$("openScreenPlayer");player.pause();player.removeAttribute("src");player.load();$("playerStatus").textContent="线路已移除"}else{const nextIndex=Math.min(removedIndex,next.length-1);playSource(next[nextIndex],nextIndex)}
    }));
    const form=$("addPlaybackSource");
    if(form)form.onsubmit=event=>{
      event.preventDefault();
      const url=$("playbackUrl").value.trim(),name=$("playbackName").value.trim()||("线路 "+(sources.length+1)),quality=$("playbackQuality").value;
      let parsed;try{parsed=new URL(url)}catch{toast("请输入有效的播放地址");return}
      if(parsed.protocol!=="https:"){toast("目前只接受 HTTPS 播放地址");return}
      if(!/\.(m3u8|mp4|webm)(\?|#|$)/i.test(parsed.pathname+parsed.search+parsed.hash)){toast("地址需为可直接访问的 m3u8、MP4 或 WebM 文件");return}
      sources.push({url:parsed.href,name,quality});savePlaybackSources(item,sources);renderPlayback(item);playSource(sources[sources.length-1],sources.length-1);form.reset();$("playbackQuality").value="1080P";toast("播放线路已添加到本机");
    };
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
      '<div class="cinema-actions"><button class="primary-button" id="detailSave">'+(isSaved(item)?"♥ 已收藏":"＋ 加入清单")+'</button><span class="cinema-region">观看地区 · '+regionNames[state.region]+'</span></div>'+
      '<div class="cinema-cast-block"><div class="cinema-section-label">TOP CAST <span>主要演职员</span></div><div class="cinema-cast" id="detailCast"><span class="cinema-muted">正在加载演职员…</span></div></div></div>'+
      '<div class="cinema-stills" id="detailStills"><div class="still-placeholder">正在加载剧照…</div></div></div>'+
      '<div class="cinema-recommend"><div class="cinema-recommend-heading"><div><div class="cinema-section-label">YOU MAY ALSO LIKE</div><h3>你可能也喜欢</h3></div><span class="cinema-muted">更多精彩作品</span></div><div class="recommend-strip" id="detailRecommendations"><span class="cinema-muted">正在加载相关推荐…</span></div></div>'+
      '</div><section class="providers-section cinema-providers"><h3 class="providers-heading">在哪里观看</h3><p class="providers-note">正版流媒体平台 · '+regionNames[state.region]+'</p><div id="providerResults"><div class="provider-empty">正在查询观看平台…</div></div></section><section class="openscreen-player-section"><div class="player-section-heading"><div><div class="cinema-section-label">MULTI-SOURCE PLAYER</div><h3>在线播放</h3><p>切换已添加的播放线路；视频由来源站点直接提供，不经过 OpenScreen 服务器。</p></div><span class="player-local-tag">本机线路库</span></div><video id="openScreenPlayer" controls playsinline preload="metadata"></video><div class="player-status" id="playerStatus">尚未添加播放线路</div><div class="playback-sources" id="playbackSources"></div><form class="add-playback-source" id="addPlaybackSource"><div class="add-source-title">添加播放线路</div><div class="add-source-fields"><input id="playbackName" type="text" maxlength="24" placeholder="线路名称，例如：官方线路"><input id="playbackUrl" type="url" required placeholder="HTTPS 的 m3u8 / MP4 / WebM 地址"><select id="playbackQuality"><option>4K</option><option selected>1080P</option><option>720P</option><option>480P</option><option>未知</option></select><button type="submit">添加线路</button></div><small>仅添加你拥有使用权或获准嵌入的直连媒体地址。线路保存在当前浏览器，不上传到 OpenScreen 服务器。</small></form></section>';
    renderPlayback(item);
    $("detailClose").addEventListener("click",()=>detailModal.close());
    $("detailSave").addEventListener("click",()=>{toggleSaved(item);$("detailSave").textContent=isSaved(item)?"♥ 已收藏":"＋ 加入清单"});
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
  $("goWatchlist").addEventListener("click",()=>{state.page="watchlist";state.query="";loadPage();document.querySelector(".content-section").scrollIntoView({behavior:"smooth"})});
  loadPage();
})();