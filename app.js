(() => {
  const API = "https://openscreen-tmdb.berlinye163.workers.dev/tmdb";
  const CMS_PROXY = "https://openscreen-cms-proxy.berlinye163.workers.dev/cms";
  const CMS_ALLOWED_HOSTS = new Set(["api.guangsuapi.com","www.haohuazy.com","www.hongniuzy3.com","ikunzyapi.com","jyzyapi.com","cj.lzcaiji.com","caiji.moduapi.cc","api.niuniuzy.me","sdzyapi.com","api.ukuapi88.com","api.wujinapi.com","cj.yayazy.net","api.apiyhzy.com","suoniapi.com","lzizy1.com","49zy1.com","caiji.qhzyapi.com","kekezy1.com","www.feisuzyapi.com","hhzyapi.com","api.apibdzy.com","bfzyapi.com","360zy.com"]);
  function isCmsProxySupported(site){try{const u=new URL(site.api);return u.protocol==="https:"&&CMS_ALLOWED_HOSTS.has(u.hostname)&&(u.pathname==="/api.php/provide/vod"||u.pathname==="/api.php/provide/vod/")}catch{return false}}
  const IMG = "https://image.tmdb.org/t/p/";
  const $ = (id) => document.getElementById(id);
  const supportedRegions = ["US","CN","GB","JP","KR","CA","AU","DE","FR","IN","BR","MX"];
  function detectRegion(){try{const locales=[...(navigator.languages||[]),navigator.language].filter(Boolean);for(const locale of locales){const region=new Intl.Locale(locale).region;if(region && supportedRegions.includes(region))return region;}}catch{}return "US"}
  const state = { region: detectRegion(), page: "discover", filter: "all", items: [], query: "", selected: null, playback: { key: "", sources: [], loading: false, error: "", matchedTitle: "", selectedGroup: 0, selectedEpisode: -1 } };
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
  const TVBOX_KEY="openscreen_tvbox_sites";
  function getTvboxSites(){try{return JSON.parse(localStorage.getItem(TVBOX_KEY)||"[]").filter(s=>s&&s.api&&[0,1].includes(+s.type))}catch{return []}}
  function saveTvboxSites(s){localStorage.setItem(TVBOX_KEY,JSON.stringify(s))}
  function normTitle(v){return String(v||"").toLowerCase().replace(/（.*?）|\(.*?\)/g,"").replace(/[^a-z0-9\u3400-\u9fff]/g,"")}
  function scoreMatch(c,item){const names=[titleOf(item),item.original_title,item.original_name,item.name].filter(Boolean).map(normTitle),got=normTitle(c.title);let n=0;for(const x of names){if(x===got)n=Math.max(n,1);else if(x.length>2&&(got.includes(x)||x.includes(got)))n=Math.max(n,.82)}if(yearOf(item)!=="年份未知"&&c.year===yearOf(item))n=Math.min(1,n+.1);return n}
  function parseRecord(o,site){const g=(...keys)=>{for(const k of keys)if(o?.[k]!=null&&o[k]!=="")return o[k];return ""};const raw=String(g("vod_play_url","play_url","url")),groups=raw.split("$$$"),labels=String(g("vod_play_from","play_from")).split("$$$"),sources=[];groups.forEach((group,i)=>group.split("#").forEach((entry,j)=>{const p=entry.indexOf("$"),rawName=p>=0?entry.slice(0,p).trim():"",name=rawName&&rawName!=="第集"?rawName:"第"+String(j+1).padStart(2,"0")+"集",urlRaw=(p>=0?entry.slice(p+1):entry).trim(),url=(()=>{try{const d=decodeURIComponent(urlRaw);return /^https?:\/\//i.test(d)?d:urlRaw}catch{return urlRaw}})();if(/^https?:\/\//i.test(url))sources.push({name:labels[i]||"默认线路",sourceName:labels[i]||"默认线路",episode:name,quality:(name.match(/4k|2160p|1080p|720p|蓝光|超清|高清/i)||[])[0]||"",url,site:site.name})}));return {id:String(g("vod_id","id")),title:String(g("vod_name","name","title")),year:String(g("vod_year","year")),sources}}
  function parseCms(text,type,site){if(+type===0){const xml=new DOMParser().parseFromString(text,"text/xml");if(xml.querySelector("parsererror"))throw Error("XML 格式错误");return [...xml.querySelectorAll("video")].map(node=>{const o={};[...node.children].forEach(c=>o[c.tagName]=c.textContent||"");return parseRecord(o,site)})}const j=JSON.parse(text),candidates=[j?.list,j?.data?.list,j?.data?.vod,j?.data,j?.result?.list,j?.result?.data,j?.result];const rows=candidates.find(Array.isArray)||[];if(!Array.isArray(rows))throw Error("JSON 中没有影片列表");return rows.map(o=>parseRecord(o,site))}
  async function cmsFetch(site,params,signal){const u=new URL(CMS_PROXY);u.searchParams.set("url",site.api);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,String(v)));const r=await fetch(u,{signal,headers:{Accept:+site.type===0?"application/xml,text/xml":"application/json"}});if(!r.ok){let msg="CMS 代理 HTTP "+r.status;try{const j=await r.json();if(j.error)msg=j.error}catch{}throw Error(msg)}return r.text()}
  async function searchSite(site,item){if(!isCmsProxySupported(site))throw Error("该来源暂不在 CMS 代理白名单（仅支持白名单 HTTPS MacCMS 接口）");const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);try{const text=await cmsFetch(site,{ac:"videolist",wd:titleOf(item),pg:"1"},ctl.signal);return parseCms(text,site.type,site).map(x=>({...x,score:scoreMatch(x,item)})).filter(x=>x.score>=.55)}finally{clearTimeout(timer)}}
  function renderPlaybackRows(){const wrap=$("playbackSources"),status=$("playerStatus");if(!wrap)return;const s=state.playback.sources||[];const groups=[...new Map(s.map((x,i)=>[(x.site||"来源")+"::"+(x.sourceName||x.name||"默认线路"),{key:(x.site||"来源")+"::"+(x.sourceName||x.name||"默认线路"),site:x.site||"来源",name:x.sourceName||x.name||"默认线路",items:[]}])).values()];groups.forEach(g=>{g.items=s.map((x,i)=>({...x,_index:i})).filter(x=>(x.site||"来源")+"::"+(x.sourceName||x.name||"默认线路")===g.key)});if(state.playback.selectedGroup>=groups.length)state.playback.selectedGroup=0;const active=groups[state.playback.selectedGroup]||null;status.textContent=state.playback.loading?"正在并行搜索 TVBox 数据源…":s.length?"找到 "+groups.length+" 个播放线路、"+s.length+" 集（切换线路查看全部集数）":state.playback.error?"数据源检索失败，请查看下方诊断":"未找到可直接播放的媒体地址";if(!s.length){wrap.innerHTML='<div class="playback-empty">'+escapeHtml(state.playback.error||"没有可用直链。需要解析页、Spider 或登录的线路不会被当成直链。")+'</div>';return}wrap.innerHTML='<div class="playback-group-tabs">'+groups.map((g,i)=>'<button type="button" class="playback-group-tab '+(i===state.playback.selectedGroup?'active':'')+'" data-group-index="'+i+'"><span>'+escapeHtml(g.site)+'</span><small>'+escapeHtml(g.name)+' · '+g.items.length+' 集</small></button>').join("")+'</div><div class="playback-episode-heading"><b>'+escapeHtml(active.site+" · "+active.name)+'</b><span>共 '+active.items.length+' 集</span></div><div class="playback-episodes">'+active.items.map(x=>'<button type="button" class="playback-episode '+(state.playback.selectedEpisode===x._index?'active':'')+'" data-source-index="'+x._index+'"><span>'+escapeHtml(x.episode)+'</span><small>'+escapeHtml(x.quality||"在线播放")+'</small></button>').join("")+'</div>';wrap.querySelectorAll("[data-group-index]").forEach(b=>b.addEventListener("click",()=>{state.playback.selectedGroup=+b.dataset.groupIndex;state.playback.selectedEpisode=-1;renderPlaybackRows()}));wrap.querySelectorAll("[data-source-index]").forEach(b=>b.addEventListener("click",()=>{state.playback.selectedEpisode=+b.dataset.sourceIndex;renderPlaybackRows();playSource(s[+b.dataset.sourceIndex],+b.dataset.sourceIndex)}))}
  async function renderPlayback(item){const key=playbackKey(item);state.playback={key,sources:[],loading:true,error:""};renderPlaybackRows();const configured=getTvboxSites(),sites=configured.filter(isCmsProxySupported);if(!sites.length){state.playback.loading=false;state.playback.error=configured.length?"已配置来源暂不在代理白名单；目前仅支持白名单 HTTPS MacCMS API。":"尚未配置 TVBox type 0/1 数据源，请添加 CMS API 地址。";renderPlaybackRows();return}const results=await Promise.allSettled(sites.map(s=>searchSite(s,item)));if(state.playback.key!==key)return;const sources=[],errors=[];for(let i=0;i<results.length;i++){const r=results[i];if(r.status==="rejected"){errors.push(sites[i].name+": "+(r.reason?.name==="AbortError"?"请求超时":r.reason?.message==="Failed to fetch"?"浏览器跨域/CORS 或网络连接被拦截（Failed to fetch）":r.reason?.message||"请求失败"));continue}const best=r.value.sort((a,b)=>b.score-a.score)[0];if(best){let detail=best;if(detail.id){try{const text=await cmsFetch(sites[i],{ac:"detail",ids:detail.id});const rows=parseCms(text,sites[i].type,sites[i]);const full=rows.sort((a,b)=>scoreMatch(b,item)-scoreMatch(a,item))[0];if(full?.sources?.length)detail=full}catch{}}sources.push(...detail.sources.map(x=>({...x,site:sites[i].name,sourceName:x.sourceName||x.name||"默认线路"})))}}const unique=[...new Map(sources.map(s=>[s.url,s])).values()];state.playback={key,sources:unique,loading:false,error:unique.length?"":errors.slice(0,3).join("；")||"来源响应正常，但没有匹配到可播放直链",selectedGroup:0,selectedEpisode:-1};renderPlaybackRows()}
  async function playSource(source,index){
    const player=$("openScreenPlayer"),status=$("playerStatus");if(!player||!source)return;
    state.playback.selectedEpisode=index;renderPlaybackRows();
    player.pause();player.onended=null;
    if(window.openScreenHls){window.openScreenHls.destroy();window.openScreenHls=null}
    player.removeAttribute("src");player.load();
    const url=source.url, hls=/\.m3u8(?:$|[?#])/i.test(url)||/\.m3u8(?:%3f|%3F)/i.test(url);
    const setStatus=t=>{if(status)status.textContent=t};
    setStatus("正在连接："+source.site+" · "+source.episode);
    player.onerror=()=>{const e=player.error;const map={1:"播放被中止",2:"媒体网络请求失败（可能是来源站点或跨域限制）",3:"媒体解码失败（格式或编码不兼容）",4:"浏览器不支持该媒体格式或 MIME 类型"};setStatus("播放失败："+(map[e?.code]||"未知媒体错误")+"；请尝试同线路其他集或切换线路")};
    player.onwaiting=()=>setStatus("缓冲中…");
    player.onstalled=()=>setStatus("媒体传输停滞，正在等待来源响应…");
    player.onplaying=()=>setStatus("正在播放："+source.site+" · "+source.episode+(player.videoWidth?" · "+player.videoWidth+"×"+player.videoHeight:""));
    player.onloadedmetadata=()=>{if(!hls)setStatus("媒体已加载，等待播放…")};
    player.onended=()=>{const next=state.playback.sources[index+1];if(next&&(next.site===source.site)&&(next.sourceName===source.sourceName)){setStatus("本集结束，正在切换下一集…");playSource(next,index+1)}else setStatus("本集播放结束")};
    if(hls&&!player.canPlayType("application/vnd.apple.mpegurl")){
      try{
        if(!window.Hls)await new Promise((ok,no)=>{const urls=["https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js","https://unpkg.com/hls.js@1.5.18/dist/hls.min.js"];let n=0;const load=()=>{if(n>=urls.length){no(Error("HLS 播放组件加载失败（CDN 均不可达）"));return}const s=document.createElement("script");s.src=urls[n++];s.onload=ok;s.onerror=load;document.head.appendChild(s)};load()});
        if(!window.Hls.isSupported())throw Error("当前浏览器不支持 HLS/MSE");
        const h=new window.Hls({enableWorker:true,lowLatencyMode:false,backBufferLength:30,manifestLoadingTimeOut:15000,levelLoadingTimeOut:15000,fragLoadingTimeOut:20000});
        window.openScreenHls=h;h.on(window.Hls.Events.MEDIA_ATTACHED,()=>h.loadSource(url));
        h.on(window.Hls.Events.MANIFEST_PARSED,()=>{setStatus("HLS 清单加载成功，开始播放…");player.play().catch(()=>setStatus("清单已加载，请点击播放器播放按钮"))});
        h.on(window.Hls.Events.ERROR,(_,d)=>{
          if(!d.fatal){if(d.details==="bufferStalledError")setStatus("HLS 缓冲等待…");return}
          if(d.type===window.Hls.ErrorTypes.NETWORK_ERROR){setStatus("HLS 网络错误，正在尝试恢复…");h.startLoad();return}
          if(d.type===window.Hls.ErrorTypes.MEDIA_ERROR){setStatus("HLS 解码错误，正在尝试恢复…");h.recoverMediaError();return}
          setStatus("HLS 播放失败："+d.details+"（可能是媒体跨域、来源限制或清单失效）");h.destroy();window.openScreenHls=null
        });
        h.attachMedia(player);
      }catch(e){setStatus("HLS 初始化失败："+e.message)}
    }else{
      player.src=url;player.load();
      player.play().catch(()=>setStatus("媒体地址已提交，请点击播放器播放按钮；若仍失败请检查来源限制"))
    }
  }
  async function importCommunityTvbox(){const status=$("tvboxImportStatus"),feeds=[{name:"TVboxorg",url:"https://raw.githubusercontent.com/TVboxorg/TVbox/main/dist/official.json"},{name:"jiusanzhou",url:"https://raw.githubusercontent.com/jiusanzhou/tvbox/main/tvbox.json"}];if(status)status.textContent="正在读取两个开源 TVBox 项目的配置…";try{const results=await Promise.allSettled(feeds.map(async f=>{const r=await fetch(f.url,{headers:{Accept:"application/json"}});if(!r.ok)throw Error(f.name+" HTTP "+r.status);const j=await r.json();if(!Array.isArray(j.sites))throw Error(f.name+" 缺少 sites");return {feed:f.name,sites:j.sites}}));const existing=getTvboxSites(),known=new Set(existing.map(s=>s.api)),added=[],stats=[];for(let i=0;i<results.length;i++){const r=results[i];if(r.status!=="fulfilled"){stats.push(feeds[i].name+"读取失败");continue}const list=r.value.sites.filter(s=>[0,1].includes(+s.type)&&s.api&&s.searchable!==0&&s.enabled!==false&&isCmsProxySupported(s)).map(s=>({name:String(s.name||s.key||"TVBox来源").replace(/[🎬🐉👒🥗🥑🦁🐯⛱️🎹🕹️🛰️🦊🎏🦔🦜🦚┃·💫🐔🦅🌃🐮🌩️🐧🌀🐤]/g," ").trim().slice(0,40)||String(s.key||"TVBox来源"),api:String(s.api),type:+s.type}));let count=0;for(const s of list)if(!known.has(s.api)){known.add(s.api);added.push(s);count++}stats.push(r.value.feed+": "+list.length+" 个 CMS，新增 "+count+" 个")}saveTvboxSites([...existing,...added]);renderTvboxSettings();if(status)status.textContent=stats.join("；")+"。已跳过 Spider/Type 3；来源可用性和浏览器跨域仍需逐个实测。";if(state.selected)renderPlayback(state.selected)}catch(e){if(status)status.textContent="导入失败："+e.message+"。可检查网络或 CORS。"}}
  function renderTvboxSettings(){const box=$("tvboxSourceList");if(!box)return;const sites=getTvboxSites();box.innerHTML=sites.length?sites.map((s,i)=>'<div class="tvbox-source-item"><span><b>'+escapeHtml(s.name)+'</b><small>Type '+s.type+' · '+escapeHtml(s.api)+'</small></span><button type="button" data-del-site="'+i+'">移除</button></div>').join(""):'<p class="tvbox-help">尚未添加来源。</p>';box.querySelectorAll("[data-del-site]").forEach(b=>b.addEventListener("click",()=>{const a=getTvboxSites();a.splice(+b.dataset.delSite,1);saveTvboxSites(a);renderTvboxSettings();if(state.selected)renderPlayback(state.selected)}))}
  function bindTvboxSettings(){renderTvboxSettings();const imp=$("tvboxImportCommunity");if(imp&&!imp.dataset.bound){imp.dataset.bound="1";imp.addEventListener("click",importCommunityTvbox)}const f=$("tvboxSourceForm");if(!f||f.dataset.bound)return;f.dataset.bound="1";f.addEventListener("submit",e=>{e.preventDefault();const name=$("tvboxSourceName").value.trim()||"TVBox 来源",api=$("tvboxSourceApi").value.trim(),type=+$("tvboxSourceType").value;if(!/^https?:\/\//i.test(api)){toast("请输入有效的 HTTP(S) API 地址");return}const a=getTvboxSites();if(a.some(s=>s.api===api)){toast("来源已存在");return}const candidate={name,api,type};if(!isCmsProxySupported(candidate)){toast("暂不支持该来源：需为白名单 HTTPS MacCMS 接口");return}a.push(candidate);saveTvboxSites(a);f.reset();renderTvboxSettings();if(state.selected)renderPlayback(state.selected)})}
  async function openDetail(item,push=true){state.selected=item;if(push){const u=new URL(location.href);u.searchParams.set("detail",mediaType(item));u.searchParams.set("id",item.id);history.pushState({detail:true},"",u)}$("homePage").classList.add("hidden");$("detailPage").classList.remove("hidden");$("siteFooter").classList.add("hidden");const type=mediaType(item),back=item.backdrop_path?IMG+"original"+item.backdrop_path:"",poster=posterUrl(item.poster_path,"w500");$("detailPage").innerHTML='<div class="subpage-toolbar"><button id="detailBack" type="button">← 返回</button><span>OPENSCREEN / '+(type==="tv"?"SERIES":"MOVIE")+'</span></div><div class="cinema-detail"><div class="cinema-backdrop" '+(back?'style="background-image:linear-gradient(90deg,#0c0d11ed,#0c0d1138),linear-gradient(0deg,#101014 0%,transparent 52%),url('+back+')':'')+'></div><div class="cinema-main"><div class="cinema-copy"><div class="detail-type">'+(type==="tv"?"SERIES":"FEATURE FILM")+'</div><h2>'+escapeHtml(titleOf(item))+'</h2><div class="cinema-meta"><span>'+yearOf(item)+'</span><i></i><span>★ '+Number(item.vote_average||0).toFixed(1)+'</span></div><p class="cinema-overview">'+escapeHtml(item.overview||"正在加载简介…")+'</p></div></div><section class="openscreen-player-section"><div class="player-section-heading"><div><div class="cinema-section-label">WATCH NOW</div><h3>在线播放</h3><p>自动检索已配置的 TVBox 来源，视频由来源站点直接提供。</p></div><span class="player-local-tag">浏览器直连</span></div><video id="openScreenPlayer" controls playsinline preload="metadata"></video><div class="player-status" id="playerStatus">正在初始化…</div><div class="playback-sources" id="playbackSources"></div><details class="tvbox-settings"><summary class="tvbox-settings-summary"><span><b>数据源管理</b><small>导入、添加或移除 TVBox CMS 接口</small></span><span class="tvbox-settings-count">管理设置　⌄</span></summary><div class="tvbox-settings-body"><div class="tvbox-settings-heading"><b>TVBox 数据源</b><span>仅支持浏览器可直连的 Type 0 / Type 1</span></div><div class="tvbox-import-row"><button type="button" id="tvboxImportCommunity">导入社区 TVBox 数据源（两个仓库）</button><span id="tvboxImportStatus">导入公开 CMS 接口地址；导入不代表接口可访问，需通过浏览器检测。</span></div><form id="tvboxSourceForm"><input id="tvboxSourceName" placeholder="来源名称" maxlength="40"><input id="tvboxSourceApi" type="url" placeholder="https://example.com/api.php/provide/vod/" required><select id="tvboxSourceType"><option value="1">Type 1 · JSON</option><option value="0">Type 0 · XML</option></select><button type="submit">添加来源</button></form><div id="tvboxSourceList"></div><p class="tvbox-help">来源只保存在当前浏览器。若被 CORS、登录、Referer 或地区策略拦截，纯静态网页无法代替来源站点放行。</p></div></details></section><section class="cinema-support"><div class="cinema-support-main"><div class="cinema-cast-block"><div class="cinema-section-label">TOP CAST <span>主要演职员</span></div><div class="cinema-cast" id="detailCast">正在加载…</div></div><div class="cinema-stills" id="detailStills">正在加载…</div></div></section><div class="cinema-recommend"><div class="cinema-recommend-heading"><h3>你可能也喜欢</h3></div><div class="recommend-strip" id="detailRecommendations">正在加载…</div></div></div><section class="providers-section cinema-providers"><h3 class="providers-heading">在哪里观看</h3><p class="providers-note">'+regionNames[state.region]+'</p><div id="providerResults">正在查询…</div></section>';
  $("detailBack").addEventListener("click",()=>history.back());bindTvboxSettings();renderPlayback(item);
  try{const [details,watch,credits,images,recs]=await Promise.all([api("/"+type+"/"+item.id,{language:"zh-CN"}),api("/"+type+"/"+item.id+"/watch/providers"),api("/"+type+"/"+item.id+"/credits"),api("/"+type+"/"+item.id+"/images",{include_image_language:"zh,null,en"}),api("/"+type+"/"+item.id+"/recommendations",{language:"zh-CN"})]);if(state.selected?.id!==item.id)return;const cast=(credits.cast||[]).slice(0,4);$("detailCast").innerHTML=cast.length?cast.map(p=>'<div class="cast-person">'+(p.profile_path?'<img src="'+IMG+'w185'+p.profile_path+'" alt="">':'<span class="cast-avatar">✦</span>')+'<div><b>'+escapeHtml(p.name)+'</b><small>'+escapeHtml(p.character||"")+'</small></div></div>').join(""):"暂无演职员资料";const stills=(images.backdrops||[]).slice(0,3);$("detailStills").innerHTML=stills.length?stills.map(x=>'<img src="'+IMG+'w500'+x.file_path+'" alt="" loading="lazy">').join(""):(poster?'<img src="'+poster+'" alt="">':"");const related=(recs.results||[]).filter(x=>x.poster_path).slice(0,6);$("detailRecommendations").innerHTML=related.map(x=>'<button class="recommend-card" type="button"><img src="'+posterUrl(x.poster_path,"w342")+'" alt=""><span>'+escapeHtml(titleOf(x))+'</span><small>'+yearOf(x)+'</small></button>').join("")||"暂无相关推荐";$("detailRecommendations").querySelectorAll(".recommend-card").forEach((b,i)=>b.addEventListener("click",()=>openDetail(related[i])));const region=watch.results?.[state.region],providers=$("providerResults");if(!region)providers.textContent="暂未找到该地区观看平台信息";else{const groups=[["flatrate","订阅观看"],["free","免费观看"],["ads","含广告观看"],["rent","租赁"],["buy","购买"]];providers.innerHTML=groups.map(([k,label])=>region[k]?.length?'<div class="provider-group"><h4>'+label+'</h4><div class="provider-list">'+region[k].map(p=>'<a class="provider-item" href="'+escapeHtml(region.link||"https://www.justwatch.com/")+'" target="_blank" rel="noopener"><img src="'+IMG+'w92'+p.logo_path+'" alt=""><span>'+escapeHtml(p.provider_name)+'</span></a>').join("")+'</div></div>':"").join("")||"该地区暂无观看平台数据"}const genres=(details.genres||[]).map(g=>g.name).join(" / "),meta=document.querySelector(".cinema-meta");if(meta&&details.runtime)meta.insertAdjacentHTML("beforeend",'<i></i><span>'+details.runtime+' 分钟</span>')}catch(e){const p=$("providerResults");if(p)p.textContent=e.message}}
  function handleRoute(){const p=new URLSearchParams(location.search),id=p.get("id"),type=p.get("detail");if(type&&id&&["movie","tv"].includes(type)){api("/"+type+"/"+id,{language:"zh-CN"}).then(x=>openDetail(normalize(x,type),false)).catch(()=>loadPage())}else{$("detailPage").classList.add("hidden");$("homePage").classList.remove("hidden");$("siteFooter").classList.remove("hidden");loadPage()}}
  document.querySelectorAll(".nav-link").forEach(button=>button.addEventListener("click",()=>{state.page=button.dataset.page;state.query="";loadPage()}));
  document.querySelectorAll(".filter-tab").forEach(button=>button.addEventListener("click",()=>{state.filter=button.dataset.filter;document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b===button));renderCards(currentItems())}));
  $("searchForm").addEventListener("submit",e=>{e.preventDefault();state.query=$("searchInput").value.trim();state.page="discover";state.filter="all";document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));loadPage();document.querySelector(".content-section").scrollIntoView({behavior:"smooth"})});
  $("refreshButton").addEventListener("click",()=>{state.query="";loadPage()});
  window.addEventListener("popstate",handleRoute);
  handleRoute();
})();