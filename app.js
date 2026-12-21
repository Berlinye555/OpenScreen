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
  function renderExternalSources(item){
    const title=titleOf(item),type=mediaType(item)==="tv"?"剧集":"电影";
    const sites=[
      {name:"奈菲影视",domain:"nfyingshi.com",url:"https://nfyingshi.com/",desc:"影视分类与在线播放站"},
      {name:"奈飞工厂",domain:"netflixgc.com",url:"https://netflixgc.com/",desc:"电影与剧集资源入口"},
      {name:"独播库",domain:"duboku.info",url:"https://duboku.info/",desc:"剧集与影视分类"},
      {name:"FreeOK",domain:"gd-gdb.com",url:"https://gd-gdb.com/",desc:"电影、剧集与综艺"},
      {name:"IBVIO",domain:"libvio.lat",url:"https://libvio.lat/",desc:"影视内容导航"},
      {name:"山水资源",domain:"shanshui.xin",url:"https://shanshui.xin/",desc:"影视资源相关站点"},
      {name:"POMO",domain:"pomo.mom",url:"https://pomo.mom/",desc:"高清电影索引与发现"}
    ];
    const grid=$("externalSourceResults");if(!grid)return;
    grid.innerHTML=sites.map(site=>{
      const search="https://www.google.com/search?q="+encodeURIComponent("site:"+site.domain+" "+title);
      return '<article class="external-source-card"><div class="external-source-top"><b>'+escapeHtml(site.name)+'</b><span>'+type+'</span></div><p>'+escapeHtml(site.desc)+'</p><div class="external-source-actions"><a href="'+site.url+'" target="_blank" rel="noopener noreferrer">打开站点 ↗</a><a href="'+search+'" target="_blank" rel="noopener noreferrer">搜索《'+escapeHtml(title)+'》 ↗</a></div></article>';
    }).join("");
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
      '</div><section class="providers-section cinema-providers"><h3 class="providers-heading">在哪里观看</h3><p class="providers-note">正版流媒体平台 · '+regionNames[state.region]+'</p><div id="providerResults"><div class="provider-empty">正在查询观看平台…</div></div></section><section class="external-sources-section"><div class="external-sources-heading"><div><div class="cinema-section-label">THIRD-PARTY DISCOVERY</div><h3>第三方影视站点</h3></div><span class="cinema-muted">站外访问 · 请自行确认内容来源与版权</span></div><div class="external-source-grid" id="externalSourceResults"></div><p class="external-sources-note">这些入口只提供站点导航和片名搜索，不代表站点拥有作品版权。OpenScreen 不抓取或托管第三方视频地址。</p></section>';
    renderExternalSources(item);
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