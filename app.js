(() => {
  const API = "https://api.themoviedb.org/3";
  const IMG = "https://image.tmdb.org/t/p/";
  const $ = (id) => document.getElementById(id);
  const supportedRegions = ["US","CN","GB","JP","KR","CA","AU","DE","FR","IN","BR","MX"];
  function detectRegion(){try{const locales=[...(navigator.languages||[]),navigator.language].filter(Boolean);for(const locale of locales){const region=new Intl.Locale(locale).region;if(region && supportedRegions.includes(region))return region;}}catch{}return "US"}
  const state = { token: localStorage.getItem("openscreen_tmdb_token") || "", region: detectRegion(), page: "discover", filter: "all", items: [], query: "", selected: null, saved: readSaved() };
  const regionNames = {US:"美国",CN:"中国",GB:"英国",JP:"日本",KR:"韩国",CA:"加拿大",AU:"澳大利亚",DE:"德国",FR:"法国",IN:"印度",BR:"巴西",MX:"墨西哥"};
  const settingsModal = $("settingsModal"), detailModal = $("detailModal");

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
    if(!state.token) throw new Error("请先配置 TMDB API Read Access Token。");
    const url=new URL(API+path);Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    const res=await fetch(url,{headers:{Authorization:"Bearer "+state.token,Accept:"application/json"}});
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
    if(!state.token){setStatus("配置 TMDB Token 后即可加载影视内容");renderCards([]);$("emptySettingsButton").textContent="配置 API Token";return}
    setStatus("正在加载影视内容…");$("emptyState").classList.add("hidden");
    try{
      let data;
      if(state.query){data=await api("/search/multi",{query:state.query,include_adult:"false",language:"zh-CN",region:state.region});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      else if(state.page==="movie"){data=await api("/trending/movie/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"movie"))}
      else if(state.page==="tv"){data=await api("/trending/tv/week",{language:"zh-CN"});state.items=(data.results||[]).map(x=>normalize(x,"tv"))}
      else{data=await api("/trending/all/week",{language:"zh-CN"});state.items=(data.results||[]).filter(x=>["movie","tv"].includes(x.media_type))}
      setStatus(state.query?'搜索到 '+state.items.length+' 个结果':"已更新 · "+state.items.length+" 部作品");
      renderCards(currentItems());
    }catch(error){setStatus(error.message,true);renderCards([]);if(/token|认证|authentication|unauthorized/i.test(error.message))settingsModal.showModal()}
  }
  async function openDetail(item){
    state.selected=item;detailModal.showModal();
    const type=mediaType(item),poster=posterUrl(item.poster_path,"w500");
    $("detailContent").innerHTML='<div class="detail-hero"><div>'+(poster?'<img class="detail-poster" src="'+poster+'" alt="">':'')+'</div><div class="detail-info"><div class="detail-type">'+(type==="tv"?"TELEVISION SERIES":"FEATURE FILM")+'</div><h2>'+escapeHtml(titleOf(item))+'</h2><div class="detail-meta">'+yearOf(item)+'　·　★ '+Number(item.vote_average||0).toFixed(1)+'</div><p class="detail-overview">'+escapeHtml(item.overview||"暂无简介。")+'</p><div class="detail-actions"><button class="primary-button" id="detailSave">'+(isSaved(item)?"♥ 已收藏":"＋ 加入清单")+'</button></div></div></div><section class="providers-section"><h3 class="providers-heading">在哪里观看</h3><p class="providers-note">当前地区："+regionNames[state.region]+" · 正版流媒体平台信息</p><div id="providerResults"><div class="provider-empty">正在查询观看平台…</div></div></section>';
    $("detailSave").addEventListener("click",()=>{toggleSaved(item);$("detailSave").textContent=isSaved(item)?"♥ 已收藏":"＋ 加入清单"});
    try{
      const [details,watch]=await Promise.all([api("/"+type+"/"+item.id,{language:"zh-CN"}),api("/"+type+"/"+item.id+"/watch/providers")]);
      const region=watch.results?.[state.region];const providers=$("providerResults");
      if(!region){providers.innerHTML='<div class="provider-empty">暂未找到该作品在'+regionNames[state.region]+'的观看平台信息。你可以尝试切换地区。</div>';return}
      const groups=[["flatrate","订阅观看"],["free","免费观看"],["ads","含广告观看"],["rent","租赁"],["buy","购买"]];
      let html="";
      groups.forEach(([key,label])=>{const list=region[key];if(!list?.length)return;html+='<div class="provider-group"><h4>'+label+'</h4><div class="provider-list">'+list.map(p=>'<a class="provider-item" href="'+escapeHtml(region.link||"https://www.justwatch.com/")+'" target="_blank" rel="noopener"><img loading="lazy" src="'+IMG+'w92'+p.logo_path+'" alt=""><span>'+escapeHtml(p.provider_name)+'</span></a>').join("")+'</div></div>'});
      providers.innerHTML=html||'<div class="provider-empty">该地区暂未提供观看平台数据。</div>';
      if(region.link){const note=document.createElement("p");note.className="providers-note";note.innerHTML='平台信息由 JustWatch 提供。<a href="'+escapeHtml(region.link)+'" target="_blank" rel="noopener" style="color:var(--accent)">前往查看 ↗</a>';providers.appendChild(note)}
      if(details.runtime)$("detailContent").querySelector(".detail-meta").textContent+= "　·　"+details.runtime+" 分钟";
    }catch(error){$("providerResults").innerHTML='<div class="provider-empty">'+escapeHtml(error.message)+'</div>'}
  }
  function openSettings(){$("tokenInput").value=state.token;settingsModal.showModal()}
  document.querySelectorAll(".nav-link").forEach(button=>button.addEventListener("click",()=>{state.page=button.dataset.page;state.query="";loadPage()}));
  document.querySelectorAll(".filter-tab").forEach(button=>button.addEventListener("click",()=>{state.filter=button.dataset.filter;document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b===button));renderCards(currentItems())}));
  $("searchForm").addEventListener("submit",e=>{e.preventDefault();state.query=$("searchInput").value.trim();state.page="discover";state.filter="all";document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));loadPage();document.querySelector(".content-section").scrollIntoView({behavior:"smooth"})});
  $("refreshButton").addEventListener("click",()=>{state.query="";loadPage()});
  $("settingsButton").addEventListener("click",openSettings);$("emptySettingsButton").addEventListener("click",openSettings);
  $("saveTokenButton").addEventListener("click",()=>{const token=$("tokenInput").value.trim();if(!token){toast("请先粘贴 API Read Access Token");return}state.token=token;localStorage.setItem("openscreen_tmdb_token",token);settingsModal.close();toast("Token 已保存在当前浏览器");loadPage()});
  $("clearTokenButton").addEventListener("click",()=>{state.token="";localStorage.removeItem("openscreen_tmdb_token");$("tokenInput").value="";settingsModal.close();toast("已清除本地 Token");loadPage()});
  $("goWatchlist").addEventListener("click",()=>{state.page="watchlist";state.query="";loadPage();document.querySelector(".content-section").scrollIntoView({behavior:"smooth"})});
  if(!state.token){setStatus("首次使用：点击右上角设置，添加免费的 TMDB API Token");renderCards([]);$("emptySettingsButton").textContent="配置 API Token"}
  else loadPage();
})();