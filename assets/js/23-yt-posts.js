/* Reddit-style Blogger YouTube post list — v1.2.160 */
(function(){
  if(window.__ytPosts)return; window.__ytPosts=1;
  /* 홈 랜딩은 techlifeworld.com 전용. shutupquick.com / deepstronglove.com은
     홈(/)으로 들어오거나 홈 버튼을 누를 때마다 최근 글 10개 중 하나를 무작위로 골라
     그 글로 이동한다(같은 글이 연속으로 나오지 않게만 한다).
     (techlifeworld.com 동작은 변경하지 않음) */
  var JT_NO_LANDING=/(^|\.)(shutupquick|deepstronglove)\.com$/i.test(location.hostname);
  var JT_LATEST_KEY='jt-latest-post';
  var JT_HOME_KEY='jt-home-rotation';
  var JT_HOME_POOL_MS=600000;
  var JT_HOME_POOL_SIZE=10;
  function jtReadLatest(){
    try{
      var o=JSON.parse(localStorage.getItem(JT_LATEST_KEY)||'null');
      if(o&&o.href&&Date.now()-o.t<600000)return o.href;
    }catch(e){}
    return '';
  }
  function jtSaveLatest(href){
    if(!href)return;
    try{localStorage.setItem(JT_LATEST_KEY,JSON.stringify({href:href,t:Date.now()}));}catch(e){}
  }
  function jtReadHomePool(){
    try{
      var o=JSON.parse(localStorage.getItem(JT_HOME_KEY)||'null');
      if(o&&o.hrefs&&o.hrefs.length)return o;
    }catch(e){}
    return null;
  }
  function jtWriteHomePool(pool){
    try{localStorage.setItem(JT_HOME_KEY,JSON.stringify(pool));}catch(e){}
  }
  function jtSamePage(href){
    try{return new URL(href,location.href).pathname===location.pathname;}catch(e){return false;}
  }
  /* 최근 글 목록에서 무작위로 한 글을 고른다. 바로 전에 보여 준 글과 지금 보고 있는 글은 피한다. */
  function jtRandomHomeHit(pool){
    var list=(pool&&pool.hrefs)||[],len=list.length;
    if(!len)return null;
    var i=Math.floor(Math.random()*len),tries=0;
    while(tries++<len-1&&((len>1&&list[i]===pool.last)||jtSamePage(list[i])))i=(i+1)%len;
    return {href:list[i],i:i};
  }
  function jtRotateHome(pool){
    var hit=jtRandomHomeHit(pool);
    if(!hit)return '';
    jtWriteHomePool({hrefs:pool.hrefs,t:pool.t||Date.now(),last:hit.href});
    return hit.href;
  }
  /* 홈 버튼이 향할 무작위 글. 캐시된 목록이 없거나 오래됐으면 '' */
  function jtHomeHref(){
    var pool=jtReadHomePool();
    if(!pool||Date.now()-(pool.t||0)>=JT_HOME_POOL_MS)return '';
    return jtRotateHome(pool);
  }
  /* 첫 피드 페이지에서 최근 글 목록을 다시 채운다(직전 글 기억은 유지). */
  function jtStoreHomePool(entries){
    var prev=jtReadHomePool(),hrefs=[];
    for(var i=0;i<entries.length&&hrefs.length<JT_HOME_POOL_SIZE;i++){
      var h=jtEntryHref(entries[i]);
      if(h&&hrefs.indexOf(h)<0)hrefs.push(h);
    }
    if(hrefs.length)jtWriteHomePool({hrefs:hrefs,t:Date.now(),last:prev?prev.last:''});
  }
  function jtApplyLatestLinks(href){
    if(!JT_NO_LANDING)return;
    var target=jtHomeHref()||href;
    if(!target)return;
    var q=document.querySelector('#jtQuickNav .jt-qn-btn');
    if(q)q.href=target;
    var as=document.querySelectorAll('.rd3-nav a');
    for(var i=0;i<as.length;i++){
      var a=as[i],t=(a.textContent||'').trim().toLowerCase();
      if(a.getAttribute('href')==='/'||t==='home')a.href=target;
    }
  }
  /* 홈 버튼·메뉴의 Home 링크는 누를 때마다 새로 무작위 글을 고른다. */
  function jtIsHomeLink(a){
    if(!a||!a.closest)return false;
    if(a.closest('#jtQuickNav'))return true;
    if(a.closest('.rd3-nav')){
      var t=(a.textContent||'').trim().toLowerCase();
      return t==='home'||a.getAttribute('href')==='/';
    }
    return false;
  }
  function initRandomHome(){
    if(!JT_NO_LANDING||window.__jtRandomHome)return;
    window.__jtRandomHome=1;
    document.addEventListener('click',function(e){
      var a=e.target&&e.target.closest?e.target.closest('a'):null;
      if(!a||!jtIsHomeLink(a))return;
      if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      /* 목록이 없으면 '/'로 보낸다 — 그 페이지의 리다이렉트가 무작위 글을 고른다. */
      var target=jtHomeHref()||'/';
      e.preventDefault();
      location.href=target;
    },true);
  }
  function jtEntryHref(e){
    var links=(e&&e.link)||[];
    for(var i=0;i<links.length;i++){if(links[i].rel==='alternate')return https(links[i].href);}
    return '';
  }
  if(JT_NO_LANDING&&(location.pathname==='/'||location.pathname==='/p/home.html')){
    var homePool=jtReadHomePool();
    if(homePool&&Date.now()-(homePool.t||0)<JT_HOME_POOL_MS){
      location.replace(jtRotateHome(homePool));
      return;
    }
    var staleHit=homePool?jtRandomHomeHit(homePool):null;
    var homeFallback=(staleHit&&staleHit.href)||(location.pathname==='/p/home.html'?'/':'');
    var latestTimer=setTimeout(function(){if(homeFallback)location.replace(homeFallback);},8000);
    fetch('/feeds/posts/default?alt=json&max-results='+JT_HOME_POOL_SIZE,{cache:'no-store'})
      .then(function(r){return r.json();})
      .then(function(j){
        clearTimeout(latestTimer);
        var entries=(j.feed&&j.feed.entry)||[];
        var hrefs=[];
        for(var i=0;i<entries.length;i++){
          var h=jtEntryHref(entries[i]);
          if(h&&hrefs.indexOf(h)<0)hrefs.push(h);
        }
        if(hrefs.length){
          jtSaveLatest(hrefs[0]);
          var fresh={hrefs:hrefs,t:Date.now(),last:homePool?homePool.last:''};
          location.replace(jtRotateHome(fresh));
        }else if(homeFallback)location.replace(homeFallback);
      })
      ['catch'](function(){clearTimeout(latestTimer);if(homeFallback)location.replace(homeFallback);});
    if(location.pathname==='/p/home.html')return;
  }
  if(location.pathname==='/p/home.html'&&!JT_NO_LANDING)document.documentElement.classList.add('jt-home-page');
  if(location.pathname==='/'&&!window.__jtHomeRedirect){
    window.__jtHomeRedirect=1;
    if(!JT_NO_LANDING){location.replace('/p/home.html');return;}
  }
  function ready(fn){if(document.readyState!=='loading'){fn();}else{document.addEventListener('DOMContentLoaded',fn);}}
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function https(u){return (typeof u==='string'&&u.indexOf('http://')===0)?('https://'+u.slice(7)):u;}
  function thumbUrl(u){
    if(!u)return '';
    return u.replace(/\/s\d+(-c)?\//,'/w160-h90-c/').replace(/=s\d+(-c)?$/,'=w160-h90-c');
  }
  function dateText(s){
    var d=new Date(s);
    if(isNaN(d.getTime()))return '';
    return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0');
  }
  function initTheme(){
    var key='jt-theme',saved=null;
    try{saved=localStorage.getItem(key);}catch(e){}
    var mode=(saved==='dark'||saved==='light')?saved:((window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light');
    var btn=document.getElementById('jtThemeToggle');
    if(!btn){
      btn=document.createElement('button');
      btn.id='jtThemeToggle';
      btn.type='button';
      document.body.appendChild(btn);
    }
    function apply(m){
      document.documentElement.setAttribute('data-theme',m);
      var dark=m==='dark';
      btn.textContent=dark?'☀':'☾';
      btn.setAttribute('aria-pressed',dark?'true':'false');
      btn.setAttribute('aria-label',dark?'라이트 모드로 전환':'다크 모드로 전환');
      btn.title=dark?'라이트 모드로 전환':'다크 모드로 전환';
      jtFixInlineTextColors();
    }
    btn.onclick=function(){
      var next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
      apply(next);
      try{localStorage.setItem(key,next);}catch(e){}
    };
    apply(mode);
    /* 저장된 선택이 없을 때 OS 테마가 바뀌면 따라간다 */
    if(window.matchMedia){
      var mq=window.matchMedia('(prefers-color-scheme: dark)');
      var onSystemTheme=function(e){
        var s=null;try{s=localStorage.getItem(key);}catch(err){}
        if(s==='dark'||s==='light')return;
        apply(e.matches?'dark':'light');
      };
      if(mq.addEventListener)mq.addEventListener('change',onSystemTheme);
      else if(mq.addListener)mq.addListener(onSystemTheme);
    }
  }
  /* ===== 다크 모드: 손으로 쓴 글·붙여넣은 본문의 안 보이는 글자색 보정 =====
     Google Docs·Gemini 등에서 붙여넣은 HTML 은 color:#1f1f1f 같은 인라인 글자색을 남긴다.
     인라인 색은 상속보다 우선하므로 .post-body 의 다크 색이 먹지 않아 다크 배경 위에서 글자가 사라진다.
     실제 배경과의 대비를 계산해 3:1 미만일 때만 테마 본문색으로 바꾸고,
     라이트 모드로 돌아가면 원래 값으로 되돌린다. 배경이 밝은 인용·코드·표 칸은 건드리지 않는다. */
  var JT_FIX_ATTR='data-jt-fix-color',JT_FIX_TEXT='#e6e8eb',JT_FIX_MIN=3;
  function jtRgb(v){
    var m=/^rgba?\(([^)]+)\)$/.exec(String(v||'').replace(/\s+/g,''));
    if(!m)return null;
    var p=m[1].split(','),r=parseFloat(p[0]),g=parseFloat(p[1]),b=parseFloat(p[2]);
    if(isNaN(r)||isNaN(g)||isNaN(b))return null;
    return [r,g,b,p.length>3?parseFloat(p[3]):1];
  }
  function jtLum(c){
    var f=function(x){x=x/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);};
    return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);
  }
  function jtContrast(a,b){
    var x=jtLum(a)+0.05,y=jtLum(b)+0.05;
    return x>y?x/y:y/x;
  }
  /* 글자 뒤에 실제로 깔린 첫 불투명 배경 */
  function jtBackdrop(el){
    var node=el;
    while(node&&node.nodeType===1){
      var c=jtRgb(getComputedStyle(node).backgroundColor);
      if(c&&c[3]>0.5)return c;
      node=node.parentElement;
    }
    return jtRgb(getComputedStyle(document.body).backgroundColor)||[255,255,255,1];
  }
  function jtFixInlineTextColors(){
    var dark=document.documentElement.getAttribute('data-theme')==='dark';
    var list=document.querySelectorAll('.post-body [style],.post-body[style],#jtStaticHost [style],#jtInfiniteFeed .post-body [style]');
    for(var i=0;i<list.length;i++){
      var el=list[i],orig=el.getAttribute(JT_FIX_ATTR);
      if(!dark){
        if(orig!==null){el.style.setProperty('color',orig);el.removeAttribute(JT_FIX_ATTR);}
        continue;
      }
      if(orig!==null)continue;                 /* 이미 보정한 요소 */
      var inline=el.style.color;               /* 인라인 선언이 있을 때만 대상 */
      if(!inline)continue;
      var fg=jtRgb(getComputedStyle(el).color);
      if(!fg)continue;
      if(jtContrast(fg,jtBackdrop(el))>=JT_FIX_MIN)continue;
      el.setAttribute(JT_FIX_ATTR,inline);
      el.style.setProperty('color',JT_FIX_TEXT,'important');
    }
  }
  function initInlineTextColorFix(){
    jtFixInlineTextColors();
    window.addEventListener('load',jtFixInlineTextColors);
    setTimeout(jtFixInlineTextColors,600);
    setTimeout(jtFixInlineTextColors,2200);
    if(window.MutationObserver){
      var t=0;
      new MutationObserver(function(){
        if(t)return;
        t=setTimeout(function(){t=0;jtFixInlineTextColors();},200);
      }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
    }
  }
  function initQuickNav(){
    if(document.getElementById('jtQuickNav'))return;
    var nav=document.createElement('nav');
    nav.id='jtQuickNav';
    nav.setAttribute('class','');
    nav.setAttribute('aria-label','빠른 이동');
    var home=document.createElement('a');
    home.className='jt-qn-btn';
    home.href=JT_NO_LANDING?(jtHomeHref()||jtReadLatest()||'/'):'/';
    home.title='홈';
    home.setAttribute('aria-label','홈');
    home.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>';
    var top=document.createElement('button');
    top.type='button';
    top.className='jt-qn-btn';
    top.title='맨 위로';
    top.setAttribute('aria-label','맨 위로');
    top.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
    function sync(){
      if(window.scrollY<180){top.classList.add('is-dim');}else{top.classList.remove('is-dim');}
    }
    top.onclick=function(){
      var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
    };
    nav.appendChild(home);nav.appendChild(top);
    document.body.appendChild(nav);
    jtApplyLatestLinks(jtReadLatest());
    window.addEventListener('scroll',sync,{passive:true});
    sync();
  }
  /* 퀵내비·테마 버튼을 추천·인기글 오른쪽에 붙인다 (좁은 화면은 기존 우측 고정 유지) */
  function dockQuickControls(){
    var nav=document.getElementById('jtQuickNav');
    var toggle=document.getElementById('jtThemeToggle');
    if(!nav)return;
    var ref=document.getElementById('ytPosts')||document.querySelector('.sidebar-container');
    /* fixed 요소의 right는 스크롤바를 제외한 폭 기준이므로 clientWidth를 쓴다 */
    var vw=document.documentElement.clientWidth||window.innerWidth;
    function reset(){nav.style.right='';if(toggle)toggle.style.right='';}
    if(!ref||vw<1240){reset();return;}
    var r=ref.getBoundingClientRect();
    if(!r.width){reset();return;}
    var left=r.right+10;
    var navGap=vw-left-(nav.offsetWidth||56);
    if(navGap>=8)nav.style.right=Math.round(navGap)+'px';else nav.style.right='';
    if(toggle){
      var tGap=vw-left-(toggle.offsetWidth||42);
      if(tGap>=8)toggle.style.right=Math.round(tGap)+'px';else toggle.style.right='';
    }
  }
  function bindDockControls(){
    if(window.__jtDockBound)return;
    window.__jtDockBound=1;
    window.addEventListener('resize',dockQuickControls);
    window.addEventListener('load',dockQuickControls);
    var n=0;
    var iv=setInterval(function(){dockQuickControls();if(++n>=10)clearInterval(iv);},500);
  }
  function lazyPostImages(scope){
    var imgs=(scope||document).querySelectorAll('.post-body img');
    for(var i=0;i<imgs.length;i++){
      var im=imgs[i];
      if(!im.getAttribute('loading'))im.setAttribute('loading','lazy');
      if(!im.getAttribute('decoding'))im.setAttribute('decoding','async');
    }
  }
  function watchPostImages(){
    lazyPostImages(document);
    var feed=document.getElementById('jtInfiniteFeed');
    if(!feed||!window.MutationObserver||feed.__jtLazyObs)return;
    feed.__jtLazyObs=1;
    new MutationObserver(function(){lazyPostImages(feed);}).observe(feed,{childList:true,subtree:true});
  }
  /* /search : 라벨 필터 + 번호 페이지네이션 */
  function initSearchApp(){
    var path=location.pathname;
    if(path!=='/search'&&path.indexOf('/search/label/')!==0)return;
    if(document.getElementById('jtSearchApp'))return;
    var anchor=document.querySelector('.blog-posts')||document.getElementById('blog-pager')||document.querySelector('.status-msg-body');
    if(!anchor||!anchor.parentNode)return;

    var app=el('div');app.id='jtSearchApp';
    var bar=el('div','jt-sp-bar');
    var status=el('p','jt-sp-status');
    var list=el('div','jt-sp-list');
    var pager=el('nav','jt-sp-pager');
    pager.setAttribute('aria-label','페이지 이동');
    app.appendChild(bar);app.appendChild(status);app.appendChild(list);app.appendChild(pager);
    anchor.parentNode.insertBefore(app,anchor);

    var qs=new URLSearchParams(location.search);
    var labelFromPath='';
    var lm=path.match(/^\/search\/label\/(.+)$/);
    if(lm){try{labelFromPath=decodeURIComponent(lm[1]);}catch(e){labelFromPath=lm[1];}}
    var state={
      q:(qs.get('q')||'').trim(),
      label:(labelFromPath||qs.get('label')||'').trim(),
      page:parseInt(qs.get('page'),10)||1,
      per:20
    };

    function plain(s){
      return String(s||'')
        .replace(/<style[\s\S]*?<\/style>/gi,' ')
        .replace(/<script[\s\S]*?<\/script>/gi,' ')
        .replace(/<[^>]*>/g,' ')
        .replace(/&nbsp;/gi,' ')
        .replace(/&amp;/gi,'&')
        .replace(/&lt;/gi,'<')
        .replace(/&gt;/gi,'>')
        .replace(/&quot;/gi,'"')
        .replace(/&#0?39;/g,"'")
        .replace(/\s+/g,' ')
        .trim();
    }
    /* 유튜브 숏코드/링크에서 영상 ID 추출 */
    function ytVideoId(s){
      var m=String(s||'').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
      return m?m[1]:'';
    }
    /* 카드 요약문에서 숏코드/마크다운 표식을 제거 */
    function cleanSnip(s){
      return plain(s)
        .replace(/\[youtube[^\]]*\]/gi,' ')
        .replace(/\[\/?md\]/gi,' ')
        .replace(/\[\/?rede?\]/gi,' ')
        .replace(/\s+/g,' ')
        .trim();
    }
    function cut(s,n){return s.length>n?s.slice(0,n-1).trim()+'…':s;}
    function bigThumb(u){
      if(!u)return '';
      return https(u).replace(/\/s\d+(-c)?\//,'/w400-h225-c/').replace(/=s\d+(-c)?$/,'=w400-h225-c');
    }
    /* 피드에 media$thumbnail이 없어도 본문 첫 이미지를 카드 썸네일로 사용 */
    function firstImage(html){
      var m=String(html||'').match(/<img[^>]*\s(?:data-src|src)=["']([^"']+)["']/i);
      return m?m[1]:'';
    }
    function normalize(e){
      var links=e.link||[],href='';
      for(var i=0;i<links.length;i++){if(links[i].rel==='alternate'){href=https(links[i].href);break;}}
      if(!href)return null;
      var cats=[];
      (e.category||[]).forEach(function(c){
        var t=String(c.term||'').trim();
        if(t&&cats.indexOf(t)===-1)cats.push(t);
      });
      var raw=(e.content&&e.content.$t)||(e.summary&&e.summary.$t)||'';
      var mediaThumb=(e.media$thumbnail&&e.media$thumbnail.url)||'';
      /* 썸네일이 없는 유튜브 글은 영상 썸네일(mqdefault, 16:9)을 사용한다 */
      var vid=ytVideoId(raw);
      var imgThumb=mediaThumb?'':firstImage(raw);
      var mapAddr=jtMapAddress(raw);
      return {
        href:href,
        title:plain(e.title&&e.title.$t)||'게시물',
        snip:cut(cleanSnip(raw)||cleanSnip(e.summary&&e.summary.$t),140),
        cats:cats,
        date:dateText(e.published&&e.published.$t),
        thumb:mediaThumb?bigThumb(mediaThumb):(vid?'https://i.ytimg.com/vi/'+vid+'/mqdefault.jpg':(imgThumb?bigThumb(imgThumb):(mapAddr?jtMapThumb(mapAddr):'')))
      };
    }

    var all=[],labelMap={};
    function matches(p){
      if(state.label){
        var want=state.label.toLowerCase(),hit=false;
        for(var i=0;i<p.cats.length;i++){if(p.cats[i].toLowerCase()===want){hit=true;break;}}
        if(!hit)return false;
      }
      if(state.q){
        var q=state.q.toLowerCase();
        if((p.title+' '+p.snip+' '+p.cats.join(' ')).toLowerCase().indexOf(q)===-1)return false;
      }
      return true;
    }
    function syncUrl(){
      var ps=[];
      if(state.q)ps.push('q='+encodeURIComponent(state.q));
      if(state.label)ps.push('label='+encodeURIComponent(state.label));
      if(state.page>1)ps.push('page='+state.page);
      try{history.replaceState(null,'','/search'+(ps.length?'?'+ps.join('&'):''));}catch(e){}
    }
    function go(p){
      state.page=p;
      render();
      syncUrl();
      try{app.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){window.scrollTo(0,app.offsetTop-16);}
    }
    function pageNumbers(cur,total){
      var out=[],win=5,i;
      if(total<=win+2){
        for(i=1;i<=total;i++)out.push(i);
        return out;
      }
      var start=Math.max(1,cur-2),end=Math.min(total,start+win-1);
      start=Math.max(1,end-win+1);
      if(start>1){out.push(1);if(start>2)out.push('…');}
      for(i=start;i<=end;i++)out.push(i);
      if(end<total){if(end<total-1)out.push('…');out.push(total);}
      return out;
    }
    function makeItem(p){
      var a=el('a','jt-sp-item');
      a.href=p.href;
      if(p.thumb){
        var box=el('span','jt-sp-thumb');
        var img=el('img');
        img.alt='';
        img.loading='lazy';
        img.decoding='async';
        img.onerror=function(){box.classList.add('is-empty');};
        img.src=p.thumb;
        box.appendChild(img);
        a.appendChild(box);
      }
      var body=el('span','jt-sp-body');
      body.appendChild(el('span','jt-sp-title',p.title));
      if(p.snip)body.appendChild(el('span','jt-sp-snip',p.snip));
      var meta=[p.date].concat(p.cats.slice(0,2)).filter(Boolean).join(' · ');
      if(meta)body.appendChild(el('span','jt-sp-meta',meta));
      a.appendChild(body);
      return a;
    }
    function renderChips(){
      bar.innerHTML='';
      var arr=[];
      for(var k in labelMap){if(labelMap.hasOwnProperty(k))arr.push(labelMap[k]);}
      arr.sort(function(a,b){return b.count-a.count;});
      var chips=[{name:'',label:'전체',count:all.length}];
      arr.forEach(function(o){chips.push(o);});
      chips.forEach(function(c){
        var b=el('button','jt-sp-chip');
        b.type='button';
        b.appendChild(document.createTextNode(c.label));
        b.appendChild(el('small',null,String(c.count)));
        var on=(state.label||'').toLowerCase()===(c.name||'').toLowerCase();
        if(on)b.classList.add('is-on');
        b.setAttribute('aria-pressed',on?'true':'false');
        b.addEventListener('click',function(){
          state.label=c.name;
          state.page=1;
          renderChips();
          render();
          syncUrl();
        });
        bar.appendChild(b);
      });
    }
    function renderPager(total){
      pager.innerHTML='';
      function addBtn(text,disabled,current,onClick,aria){
        var b=el('button','jt-sp-pg',text);
        b.type='button';
        if(disabled)b.disabled=true;
        if(current){b.classList.add('is-on');b.setAttribute('aria-current','page');}
        if(aria)b.setAttribute('aria-label',aria);
        if(onClick&&!disabled&&!current)b.addEventListener('click',onClick);
        pager.appendChild(b);
      }
      addBtn('이전',state.page<=1,false,function(){go(state.page-1);},'이전 페이지');
      pageNumbers(state.page,total).forEach(function(n){
        if(n==='…'){pager.appendChild(el('span','jt-sp-gap','…'));return;}
        addBtn(String(n),false,n===state.page,function(){go(n);},n+' 페이지');
      });
      addBtn('다음',state.page>=total,false,function(){go(state.page+1);},'다음 페이지');
    }
    function render(){
      var filtered=all.filter(matches);
      var total=Math.max(1,Math.ceil(filtered.length/state.per));
      if(state.page>total)state.page=total;
      if(state.page<1)state.page=1;
      var from=(state.page-1)*state.per;
      var slice=filtered.slice(from,from+state.per);
      list.innerHTML='';
      if(!slice.length){
        list.appendChild(el('p','jt-sp-empty',state.q?('"'+state.q+'" 검색 결과가 없습니다.'):'표시할 글이 없습니다.'));
      }else{
        slice.forEach(function(p){list.appendChild(makeItem(p));});
      }
      var st='총 '+filtered.length+'개의 글';
      if(state.label)st+=' · '+state.label;
      if(state.q)st+=' · "'+state.q+'"';
      status.textContent=st;
      renderPager(total);
    }

    /* summary 피드에는 본문 이미지가 없어 썸네일이 비므로 default(전체) 피드를 사용한다. */
    fetch('/feeds/posts/default?alt=json&max-results=150',{credentials:'same-origin'})
      .then(function(r){if(!r.ok)throw 0;return r.json();})
      ['catch'](function(){
        return fetch('https://reddit-blogspot-edge.pages.dev/api/blogger-feed?max=150')
          .then(function(r){if(!r.ok)throw 0;return r.json();});
      })
      .then(function(data){
        var entries=(data.feed&&data.feed.entry)||[];
        all=entries.map(normalize).filter(Boolean);
        all.forEach(function(p){
          p.cats.forEach(function(c){
            var k=c.toLowerCase();
            if(!labelMap[k])labelMap[k]={name:c,label:c,count:0};
            labelMap[k].count++;
          });
        });
        document.documentElement.classList.add('jt-search-app');
        renderChips();
        render();
      })
      ['catch'](function(){
        status.textContent='목록을 불러오지 못했습니다. 아래 기본 목록을 이용해 주세요.';
      });
  }
  function fetchFeed(start,max){
    var qs='?alt=json&max-results='+max+(start>1?'&start-index='+start:'');
    return fetch('/feeds/posts/default'+qs,{credentials:'same-origin'})
      .then(function(r){if(!r.ok)throw 0;return r.json();})
      ['catch'](function(){
        return fetch('https://reddit-blogspot-edge.pages.dev/api/blogger-feed?max='+max)
          .then(function(r){if(!r.ok)throw 0;return r.json();});
      });
  }
  /* 접힌 [rede] 폴드나 '더보기' 긴 글 안인지 확인한다. 접힌 영역은 완전히 보일 때만 자동재생한다. */
  function jtInCollapsed(el){
    var h=el&&el.parentNode;
    while(h&&h!==document.body){
      if(h.classList){
        if((h.classList.contains('ify-fold')||h.classList.contains('jt-expandable'))&&!h.classList.contains('is-open'))return true;
      }
      if(h.tagName==='DETAILS'&&!h.open)return true;
      h=h.parentNode;
    }
    return false;
  }
  function initExpanders(){
    /* v1.2.135: techlifeworld.com 에서도 동작한다(예전에는 JT_NO_LANDING 이 필요했다). */
    if(!document.body.classList.contains('item-view'))return;
    var LIMIT=900;
    function apply(b){
      if(b.__jtExpand)return;
      if(b.querySelector('.jt-landing'))return;
      /* 무한스크롤 클론도 이 '더보기'가 담당한다(중복 접기 버튼 없음). */
      /* [rede]/[rade] 수동 접기가 있으면 긴 글 자동 '더보기'를 추가하지 않는다.
         두 개의 더보기/접기 버튼이 겹쳐 보이는 문제를 막고, 접기 밖 본문은
         max-height 로 잘리지 않게 한다. (fold 는 나중에 렌더링될 수 있어 텍스트로 검사) */
      if(b.querySelector('.ify-fold'))return;
      if(/\[(?:\/)?(?:rede|rade)\]/i.test(b.innerHTML))return;
      if(b.getBoundingClientRect().height<LIMIT)return;
      b.__jtExpand=1;
      b.classList.add('jt-expandable');
      /* 자동재생이 먼저 시작된 경우에도 접힌 글 안에서는 즉시 정지한다. */
      var preVids=b.querySelectorAll('.jt-yt-embed');
      for(var pv=0;pv<preVids.length;pv++)if(window.__jtPauseYtBox)window.__jtPauseYtBox(preVids[pv]);
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='jt-expand-btn';
      btn.textContent='더보기';
      btn.setAttribute('aria-expanded','false');
      btn.addEventListener('click',function(){
        var open=b.classList.toggle('is-open');
        btn.textContent=open?'접기':'더보기';
        btn.setAttribute('aria-expanded',open?'true':'false');
        if(!open){
          /* 접은 글 안의 영상은 즉시 정지하고 포스터로 되돌린다. */
          var vids=b.querySelectorAll('.jt-yt-embed');
          for(var vi=0;vi<vids.length;vi++)if(window.__jtPauseYtBox)window.__jtPauseYtBox(vids[vi]);
          var top=b.getBoundingClientRect().top+window.pageYOffset-16;
          window.scrollTo({top:top,behavior:'smooth'});
        }else if(window.__jtRescanYt){
          window.__jtRescanYt();
          if(window.__jtRefreshMaps)window.__jtRefreshMaps(b);
        }
      });
      if(b.parentNode)b.parentNode.insertBefore(btn,b.nextSibling);
    }
    function scan(){
      var bodies=document.querySelectorAll('.post-body.entry-content');
      for(var i=0;i<bodies.length;i++)apply(bodies[i]);
    }
    scan();
    setTimeout(scan,600);
    setTimeout(scan,1600);
    window.addEventListener('load',scan);
    if(window.MutationObserver){
      var timer=0;
      new MutationObserver(function(){
        if(timer)return;
        timer=setTimeout(function(){timer=0;scan();},250);
      }).observe(document.body,{childList:true,subtree:true});
    }
  }
  /* 본문 이미지의 원본 새창/확대 링크(앵커)를 제거한다. */
  function guardImageClicks(){
    var imgs=document.querySelectorAll('.post-body img, .jt-inf-post img');
    for(var i=0;i<imgs.length;i++){
      var img=imgs[i],a=img.parentNode;
      while(a&&a!==document.body&&a.tagName!=='A')a=a.parentNode;
      if(!a||a===document.body)continue;
      if(a.closest&&a.closest('.jt-landing'))continue;
      if(a.className&&/(^|\s)(jt-|yt-)/.test(a.className))continue;
      if(a.classList.contains('jt-yt-poster')||a.classList.contains('jt-yt-thumb')||a.querySelector('iframe,video'))continue;
      var href=a.getAttribute('href')||'';
      if(!/\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(href)&&href.indexOf('blogger.googleusercontent.com')<0&&href.indexOf('.r2.dev')<0)continue;
      if(a.parentNode)a.parentNode.replaceChild(img,a);
    }
  }
  /* 뷰포트에서 절반 이상 벗어난 동영상은 자동 정지한다. */
  function initViewportPlaybackGuard(){
    /* v1.2.118: iframe을 지우면 재생 위치가 초기화되므로 일시정지만 한다. */
    function stopBox(box){
      if(window.__jtPauseYtBox)window.__jtPauseYtBox(box);
    }
    var ticking=false;
    function check(){
      ticking=false;
      var vh=window.innerHeight||document.documentElement.clientHeight;
      var boxes=document.querySelectorAll('.jt-yt-embed');
      for(var i=0;i<boxes.length;i++){
        var box=boxes[i];
        if(!box.getAttribute('data-loaded')&&!box.querySelector('iframe'))continue;
        /* 클립 사각형 기준이라 접힌 영역에 완전히 보이는 영상은 계속 재생된다. */
        var info=ratioOf(box,vh);
        if(!info||info.ratio<0.5)stopBox(box);
      }
      var hovered=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover');
      for(var h=0;h<hovered.length;h++){
        var hr=hovered[h].getBoundingClientRect();
        var hv=Math.min(hr.bottom,vh)-Math.max(hr.top,0);
        var hratio=hr.height>0?Math.max(0,hv)/hr.height:0;
        if(hratio<0.5){
          var frames=hovered[h].querySelectorAll('iframe');
          for(var fi=0;fi<frames.length;fi++)frames[fi].remove();
          hovered[h].classList.remove('is-yt-hover');
        }
      }
    }
    function schedule(){
      if(ticking)return;
      ticking=true;
      if(window.requestAnimationFrame)requestAnimationFrame(check);
      else setTimeout(check,60);
    }
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    document.addEventListener('visibilitychange',function(){
      if(!document.hidden)return;
      var boxes=document.querySelectorAll('.jt-yt-embed');
      for(var i=0;i<boxes.length;i++)stopBox(boxes[i]);
      var hovFrames=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover iframe');
      for(var j=0;j<hovFrames.length;j++)hovFrames[j].remove();
      var hovItems=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover');
      for(var k=0;k<hovItems.length;k++)hovItems[k].classList.remove('is-yt-hover');
    });
    check();
  }
  function initImageClickGuard(){
    guardImageClicks();
    setTimeout(guardImageClicks,800);
    setTimeout(guardImageClicks,2000);
    window.addEventListener('load',guardImageClicks);
    if(window.MutationObserver){
      var t=0;
      new MutationObserver(function(){
        if(t)return;
        t=setTimeout(function(){t=0;guardImageClicks();},300);
      }).observe(document.body,{childList:true,subtree:true});
    }
  }
  ready(function(){
    initTheme();
    initInlineTextColorFix();
    initQuickNav();
    initRandomHome();
    dockQuickControls();
    bindDockControls();
    initExpanders();
    initImageClickGuard();
    initViewportPlaybackGuard();
    initSearchApp();
    if(location.pathname==='/p/home.html')return;
    setTimeout(watchPostImages,800);
    var root=document.getElementById('ytPosts');
    if(!root)return;
    var head=el('div','yt-head');
    head.appendChild(document.createTextNode('추천·인기 글'));
    var count=el('span','yt-count','LIVE');
    head.appendChild(count);
    root.appendChild(head);
    var viewport=el('div','yt-viewport');
    var list=el('div','yt-list');
    viewport.appendChild(list);
    root.appendChild(viewport);

    /* v1.2.143: 한 화면에 10개를 보여주고, 휠/키로 캐러셀처럼 넘긴다(끝에 닿으면 다음 페이지를 더 불러온다). */
    var RAIL_VISIBLE=10;
    var seen={},nextStart=1,loading=false,exhausted=false,idx=0,step=66,visible=RAIL_VISIBLE;
    var relatedCtx={labels:[],tokens:[]};

    /* 현재 글의 라벨/제목을 모아 유사 글 점수에 사용한다. */
    function loadRelatedContext(){
      var labels=[],tokens=[];
      function addLabel(v){
        v=String(v||'').trim().toLowerCase();
        if(v&&v.length<40&&labels.indexOf(v)<0)labels.push(v);
      }
      var ls=document.querySelectorAll('.post-labels a, .post-labels .label');
      for(var i=0;i<ls.length;i++)addLabel(ls[i].textContent);
      function addTitle(t){
        t=String(t||'').replace(/\s*[|·].*$/,'').trim();
        var stop={the:1,and:1,for:1,with:1,this:1,that:1,from:1,into:1,using:1,based:1,how:1,what:1,are:1,was:1,its:1,you:1,not:1,대한:1,위한:1,사용:1,방법:1};
        var m=t.toLowerCase().match(/[가-힣a-z0-9]{2,}/g)||[];
        for(var k=0;k<m.length&&tokens.length<10;k++){
          var w=m[k];
          if(stop[w]||tokens.indexOf(w)>=0)continue;
          tokens.push(w);
        }
      }
      addTitle(document.title);
      var base=fetch('/feeds/posts/default?alt=json&path='+encodeURIComponent(location.pathname),{credentials:'same-origin'})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(j){
          var e=j&&j.feed&&j.feed.entry&&j.feed.entry[0];
          if(e){
            (e.category||[]).forEach(function(c){addLabel(c.term);});
            addTitle(e.title&&e.title.$t);
          }
        })
        ['catch'](function(){});
      var timeout=new Promise(function(res){setTimeout(function(){res(null);},2500);});
      return Promise.race([base,timeout]).then(function(){return {labels:labels,tokens:tokens};});
    }

    function entryScore(e){
      var cats=e.category||[],s=0;
      for(var i=0;i<cats.length;i++){
        var term=String(cats[i].term||'').trim().toLowerCase();
        if(relatedCtx.labels.indexOf(term)>=0)s+=5;
        if(term==='cad')s+=1;
      }
      var t=String((e.title&&e.title.$t)||'').toLowerCase();
      if(t){for(var k=0;k<relatedCtx.tokens.length;k++){if(t.indexOf(relatedCtx.tokens[k])>=0)s+=2;}}
      var src=(e.content&&e.content.$t)||(e.summary&&e.summary.$t)||t||'';
      if(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)/i.test(src))s+=1;
      return s;
    }

    function makeItem(e){
      var categories=e.category||[];
      var catLower=[];
      for(var ci=0;ci<categories.length;ci++)catLower.push(String(categories[ci].term||'').trim().toLowerCase());
      var hasCad=catLower.indexOf('cad')>=0;
      var ytSource=(e.content&&e.content.$t)||(e.summary&&e.summary.$t)||(e.title&&e.title.$t)||'';
      var ytMatch=ytSource.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/i);
      var ytId=ytMatch?ytMatch[1]:((ytSource.match(/\[youtube\s+link\s*=\s*["']([^"']+)["']/i)||[])[1]||'');
      if(ytId){
        var ytLink=ytId;
        var linkIdMatch=ytLink.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
        ytId=linkIdMatch?linkIdMatch[1]:(/^[A-Za-z0-9_-]{11}$/.test(ytLink)?ytLink:'');
      }
      var links=e.link||[],href='';
      for(var k=0;k<links.length;k++){if(links[k].rel==='alternate'){href=https(links[k].href);break;}}
      if(!href||seen[href])return null;
      if(href.split('#')[0]===location.href.split('#')[0])return null;
      seen[href]=1;
      var cat=(e.category&&e.category[0]&&e.category[0].term)||'';
      var title=(e.title&&e.title.$t||'').trim()||cat||'게시물';
      var date=dateText(e.published&&e.published.$t);
      var mediaThumb=(e.media$thumbnail&&e.media$thumbnail.url)||'';
      var imgThumb='';
      if(!mediaThumb&&!ytId){
        var im=ytSource.match(/<img[^>]*\s(?:data-src|src)=["']([^"']+)["']/i);
        if(im)imgThumb=im[1];
      }
      var mapAddr=jtMapAddress(ytSource);
      var thumb='';
      if(ytId)thumb='https://i.ytimg.com/vi/'+ytId+'/default.jpg';
      else if(mediaThumb||imgThumb)thumb=thumbUrl(mediaThumb||imgThumb);
      else if(mapAddr)thumb=jtMapThumb(mapAddr);

      var a=el('a','yt-item');
      a.href=href;
      var box=el('span','yt-thumb');
      if(thumb){
        var img=el('img');
        box.classList.add('is-loading');
        function loaded(){
          box.classList.remove('is-loading');
          box.classList.add('is-loaded');
        }
        img.onload=loaded;
        img.onerror=function(){
          img.style.display='none';
          box.classList.remove('is-loading');
          box.classList.add('yt-thumb-empty');
        };
        img.alt=title;
        img.loading='lazy';
        img.decoding='async';
        img.setAttribute('fetchpriority','low');
        img.src=thumb;
        box.appendChild(img);
        if(img.complete&&img.naturalWidth)loaded();
        if(ytId){
          /* 0.8초 이상 머문 경우에만 미리보기 자동재생 (스쳐 지나가는 호버는 무시) */
          var hoverTimer=null;
          a.addEventListener('mouseenter',function(){
            if(a.classList.contains('is-yt-hover')||hoverTimer)return;
            hoverTimer=setTimeout(function(){
              hoverTimer=null;
              if(a.classList.contains('is-yt-hover'))return;
              /* 동시 재생 금지: 본문 동영상은 일시정지하고(위치 유지) 미리보기를 띄운다. */
              if(window.__jtPauseAllYt)window.__jtPauseAllYt();
              else{
                var jtAct=document.querySelectorAll('.jt-yt-embed iframe');
                for(var jai=0;jai<jtAct.length;jai++)jtAct[jai].remove();
              }
              var prevHover=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover');
              for(var ph=0;ph<prevHover.length;ph++){
                var pf=prevHover[ph].querySelectorAll('iframe');
                for(var pfi=0;pfi<pf.length;pfi++)pf[pfi].remove();
                prevHover[ph].classList.remove('is-yt-hover');
              }
              a.classList.add('is-yt-hover');
              var frame=document.createElement('iframe');
              frame.src='https://www.youtube-nocookie.com/embed/'+ytId+'?autoplay=1&mute=1&loop=1&playlist='+ytId+'&controls=0&modestbranding=1&rel=0&playsinline=1&cc_load_policy=0';
              frame.title=title+' 무음 미리보기';
              frame.setAttribute('allow','autoplay; encrypted-media; picture-in-picture');
              frame.setAttribute('allowfullscreen','');
              frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
              box.appendChild(frame);
            },800);
          });
          a.addEventListener('mouseleave',function(){
            if(hoverTimer){clearTimeout(hoverTimer);hoverTimer=null;}
            a.classList.remove('is-yt-hover');
            var frames=box.querySelectorAll('iframe');
            for(var fi=0;fi<frames.length;fi++)frames[fi].remove();
          });
        }
      }else{
        box.classList.add('yt-thumb-empty');
      }
      var info=el('span','yt-info');
      info.appendChild(el('span','yt-title',title));
      info.appendChild(el('span','yt-meta',[date,cat].filter(Boolean).join(' · ')));
      /* 카드 표면은 내부 span 에 그린다(테마의 <a> !important 규칙 우회) */
      var card=el('span','yt-card');
      card.appendChild(box);card.appendChild(info);
      a.appendChild(card);
      return a;    }

    function measure(){
      var first=list.firstElementChild;
      var h=first?first.getBoundingClientRect().height:70;
      step=(h||70)+2;
    }

    function setPos(i,animate){
      list.style.transition=animate?'transform .55s cubic-bezier(.22,.9,.3,1)':'none';
      list.style.transform='translateY('+(-i*step)+'px)';
    }

    function addEntries(entries,cb){
      var i=0,added=0;
      function step(){
        while(i<entries.length){
          var a=makeItem(entries[i++]);
          if(!a)continue;
          list.appendChild(a);added++;
          measure();
          setTimeout(step,40);
          return;
        }
        measure();
        if(cb)cb(added);
      }
      step();
    }

    function loadMore(cb){
      if(loading||exhausted){if(cb)cb();return;}
      loading=true;
      fetchFeed(nextStart,20).then(function(data){
        var entries=(data.feed&&data.feed.entry)||[];
        if(!entries.length){
          exhausted=true;loading=false;
          if(cb)cb();
          return;
        }
        if(nextStart===1&&entries[0]){
          var latestHref=jtEntryHref(entries[0]);
          jtSaveLatest(latestHref);
          jtStoreHomePool(entries);
          jtApplyLatestLinks(latestHref);
        }
        nextStart+=entries.length;
        entries.sort(function(a,b){return entryScore(b)-entryScore(a);});
        addEntries(entries,function(added){
          loading=false;
          if(cb)cb();
        });
      })['catch'](function(){
        loading=false;
        if(cb)cb();
      });
    }

    function outCurrent(){
      var cur=list.children[idx];
      if(cur){
        cur.classList.add('is-out');
        setTimeout(function(){cur.classList.remove('is-out');},700);
      }
    }

    function advance(){
      if(loading)return;
      var n=list.children.length;
      if(!n){loadMore(function(){setPos(0,false);});return;}
      var max=Math.max(0,n-visible);
      if(idx<max){
        outCurrent();
        idx++;
        setPos(idx,true);
      }else if(!exhausted){
        loadMore(function(){advance();});
      }
      /* 목록 끝에서는 처음으로 되돌지 않는다. 휠·키보드 모두 더 내려갈 곳이 없으면 멈춘다. */
    }

    function retreat(){
      if(loading||idx<=0)return;
      idx--;
      setPos(idx,true);
    }

    root.addEventListener('wheel',function(e){
      if(!e.deltaY)return;
      var max=Math.max(0,list.children.length-visible);
      /* 목록 끝/처음에서는 preventDefault 하지 않아 페이지 스크롤이 이어진다. */
      if(e.deltaY>0){if(list.children.length&&idx>=max&&exhausted)return;}
      else if(idx<=0)return;
      e.preventDefault();
      if(e.deltaY>0)advance();else retreat();
    },{passive:false});

    /* 휠이 없는 입력(터치·키보드)에서도 같은 목록을 끝까지 볼 수 있어야 한다.
       터치 기기는 위 @media 블록에서 뷰포트 네이티브 스크롤로 전환되므로
       여기서는 키보드 이동과 스크롤 바닥에서의 추가 로딩을 맡는다. */
    root.setAttribute('tabindex','0');
    root.setAttribute('role','region');
    root.setAttribute('aria-label','추천·인기 글 목록');
    /* 터치 기기에서는 transform 이동이 꺼져 있으므로(네이티브 스크롤) 키 입력도 스크롤로 보낸다. */
    function scrollMode(){
      var o=getComputedStyle(viewport).overflowY;
      return o==='auto'||o==='scroll';
    }
    root.addEventListener('keydown',function(e){
      if(e.target!==root||e.altKey||e.ctrlKey||e.metaKey)return;
      var n=list.children.length,max=Math.max(0,n-visible);
      var down=e.key==='ArrowDown'||e.key==='PageDown'||(e.key===' '&&!e.shiftKey);
      var up=e.key==='ArrowUp'||e.key==='PageUp'||(e.key===' '&&e.shiftKey);
      if(down||up){
        e.preventDefault();
        if(scrollMode()){
          var d=(e.key==='PageDown'||e.key==='PageUp')?Math.round(viewport.clientHeight*0.9):step;
          viewport.scrollTop+=(down?d:-d);
        }else if(down){
          advance();
        }else{
          retreat();
        }
      }else if(e.key==='Home'||e.key==='End'){
        e.preventDefault();
        if(scrollMode()){
          viewport.scrollTop=(e.key==='Home')?0:viewport.scrollHeight;
        }else{
          idx=(e.key==='Home')?0:max;
          setPos(idx,true);
        }
      }
    });
    viewport.addEventListener('scroll',function(){
      if(viewport.scrollHeight-viewport.scrollTop-viewport.clientHeight<320)loadMore();
    },{passive:true});

    measure();
    loadRelatedContext().then(function(ctx){
      relatedCtx=ctx;
      loadMore(function(){setPos(0,false);measure();});
    });
  });

  /* [map "주소"] / [map "A", "B"] / [map url="My Maps embed URL"] 해석. */
  function jtMapSpec(text){
    var s=String(text||'');
    var inside=s.replace(/^\s*\[map\b/i,'').replace(/\]\s*$/,'')
      .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
    var urlM=inside.match(/\burl\s*=\s*["']([^"']+)["']/i);
    if(urlM){
      var u=urlM[1].trim();
      if(/^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps(?:[\/?]|$)/i.test(u)){
        return {url:u,places:[]};
      }
      return null;
    }
    var places=[],re=/["']([^"']+)["']/g,m;
    while((m=re.exec(inside))){
      var v=m[1].trim();
      if(v)places.push(v);
    }
    if(!places.length){
      var bare=inside.trim();
      if(bare)places.push(bare);
    }
    return places.length?{url:'',places:places}:null;
  }
  function jtMapAddress(text){
    var spec=jtMapSpec(text);
    if(!spec)return '';
    return spec.url?'지도':(spec.places[0]||'');
  }
  function jtMapAttr(spec){
    return jtEscapeAttr(JSON.stringify(spec));
  }
  function jtXmlEscape(s){
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  /* 지도 숏코드 글의 목록/검색 썸네일: 외부 API 없이 주소 핀 SVG를 만든다. */
  function jtMapThumb(addr){
    var label=String(addr||'').trim();
    if(label.length>28)label=label.slice(0,27)+'\u2026';
    var svg='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">'
      +'<rect width="320" height="180" fill="#e7efe9"/>'
      +'<path d="M0 52h320M0 128h320M74 0v180M246 0v180" stroke="#f8fbf9" stroke-width="12"/>'
      +'<path d="M0 96c70-26 140 18 320-14" stroke="#ffffff" stroke-width="16" fill="none"/>'
      +'<path d="M0 96c70-26 140 18 320-14" stroke="#cfdcd3" stroke-width="2" fill="none"/>'
      +'<path d="M160 44c-14 0-25 11-25 25 0 18 25 39 25 39s25-21 25-39c0-14-11-25-25-25z" fill="#e5484d"/>'
      +'<circle cx="160" cy="69" r="8" fill="#ffffff"/>'
      +'<text x="160" y="156" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="600" fill="#33413a">'+jtXmlEscape(label)+'</text>'
      +'</svg>';
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  function jtEscapeAttr(s){
    return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  window.__jtPrepareYouTubeShortcodes=function(source){
    var pattern=/\[youtube\s+link\s*=\s*["']([^"']+)["']\s*\]/gi;
    var shortsLink=/\[shorts\s+link\s*=\s*["']([^"']+)["']\s*\]/gi;
    var shortsPlain=/\[shorts\s+["']([^"']+)["']'?\s*\]/gi;
    var mapCode=/\[map[^\]\n]{0,300}\]/gi;
    function ytIdFromUrl(value){
      var m=String(value||'').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
      if(!m)m=String(value||'').match(/^([A-Za-z0-9_-]{11})$/);
      return m?m[1]:'';
    }
    function ytDiv(id,shorts){
      return shorts?'<div class="jt-yt-embed jt-shorts" data-yt="'+id+'" data-shorts="1"></div>':'<div class="jt-yt-embed" data-yt="'+id+'"></div>';
    }
    var out=String(source).replace(pattern,function(full,link){
      link=String(link||'').trim();
      var id=ytIdFromUrl(link);
      if(!id)return full;
      return '\n'+ytDiv(id,/\/shorts\//i.test(link))+'\n';
    });
    out=out.replace(shortsLink,function(full,link){
      var id=ytIdFromUrl(String(link||'').trim());
      return id?'\n'+ytDiv(id,true)+'\n':full;
    });
    out=out.replace(shortsPlain,function(full,link){
      var id=ytIdFromUrl(String(link||'').trim());
      return id?'\n'+ytDiv(id,true)+'\n':full;
    });
    return out.replace(mapCode,function(full){
      var spec=jtMapSpec(full);
      return spec?'\n<div class="jt-map-embed" data-map="'+jtMapAttr(spec)+'"></div>\n':full;
    });
  };

  (function(){
    if(window.__jtMarkdown)return; window.__jtMarkdown=1;
    var pending=[],markedLoading=false;
    function toText(html){
      html=html.replace(/<\s*br\s*\/?\s*>/gi,'\n')
        .replace(/<\s*\/\s*(p|div|h[1-6]|li|blockquote|tr|section|article)\s*>/gi,'\n')
        .replace(/<[^>]*>/g,'');
      var ta=document.createElement('textarea');
      ta.innerHTML=html;
      return ta.value.replace(/\r/g,'');
    }
    function appendHtml(container,html){
      var t=document.createElement('div');t.innerHTML=html||'';
      while(t.firstChild)container.appendChild(t.firstChild);
    }
    function buildFold(html){
      var fold=document.createElement('div');fold.className='ify-fold';
      var inner=document.createElement('div');inner.className='ify-fold-inner';inner.innerHTML=html||'';
      var imgs=inner.querySelectorAll('img');
      for(var i=0;i<imgs.length;i++){
        var im=imgs[i],src=im.getAttribute('src');
        if(src){im.setAttribute('data-src',src);im.removeAttribute('src');}
        im.setAttribute('loading','lazy');im.setAttribute('decoding','async');
      }
      fold.appendChild(inner);
      var more=document.createElement('div');more.className='ify-fold-more';
      var btn=document.createElement('button');btn.type='button';btn.className='ify-fold-btn';
      btn.setAttribute('aria-expanded','false');btn.textContent='더보기';
      btn.addEventListener('click',function(){
        var open=fold.className.indexOf('is-open')<0;
        fold.className=open?'ify-fold is-open':'ify-fold';
        btn.setAttribute('aria-expanded',open?'true':'false');
        btn.textContent=open?'접기':'더보기';
        if(open){
          var lazy=inner.querySelectorAll('img[data-src]');
          for(var k=0;k<lazy.length;k++){
            lazy[k].setAttribute('src',lazy[k].getAttribute('data-src'));
            lazy[k].removeAttribute('data-src');
          }
        }else{
          /* 접힌 폴드 안의 영상은 자동재생하지 않는다. */
          var vids=inner.querySelectorAll('.jt-yt-embed');
          for(var vi=0;vi<vids.length;vi++)if(window.__jtPauseYtBox)window.__jtPauseYtBox(vids[vi]);
        }
        if(open&&window.__jtRescanYt)window.__jtRescanYt();
        if(open&&window.__jtRefreshMaps)window.__jtRefreshMaps(inner);
      });
      more.appendChild(btn);fold.appendChild(more);
      return fold;
    }
    function jtFixTimeStamps(src){
      /* YouTube 인용 표기 [[00:01](url)]는 표준 Markdown이 아니어서 바깥 대괄호가 글자로 남는다.
         안쪽 링크만 남기고, 링크가 벗겨진 [[00:01]]은 시간 텍스트만 남긴다. */
      return String(src||'')
        .replace(/\[\[(\d{1,2}:\d{2}(?::\d{2})?)\]\(([^)\s]+)\)\]/g,'[$1]($2)')
        .replace(/\[\[(\d{1,2}:\d{2}(?::\d{2})?)\]\]/g,'$1');
    }
    /* v1.2.147: 숏코드를 마크다운보다 먼저 <div>로 바꾸면 강조/기울임 안에 든 숏코드가
       `****` 같은 빈 태그로 남고, 들여쓰기 된 본문은 코드블록이 되어 숏코드가 글자로 보인다.
       그래서 숏코드는 불투명 토큰으로 바꿔 마크다운을 통과시키고, 파싱이 끝난 DOM에서
       실제 임베드로 되돌린다. 코드블록/인라인 코드 안의 숏코드는 글자 그대로 둔다. */
    var EMBED_TOKEN='\u0001jtemb';
    var SHORTCODE_RE=/\[(map|youtube|shorts)\b[^\]\n]{0,400}\]/gi;
    function stashShortcodes(src,store){
      var fence=/```[\s\S]*?```|~~~[\s\S]*?~~~/g,out='',last=0,m;
      var take=function(chunk){
        if(!chunk)return '';
        var out=chunk.replace(SHORTCODE_RE,function(full){
          var html=window.__jtPrepareYouTubeShortcodes?window.__jtPrepareYouTubeShortcodes(full):full;
          if(!html||html===full)return full;
          store.push({html:html,text:full});
          return EMBED_TOKEN+(store.length-1)+'\u0001';
        });
        /* 강조 표시가 숏코드만 감싸면 빈 굵게(****)/기운 글씨가 남으므로 표시를 걷어낸다. */
        return out.replace(/(\*\*|__|~~|\*|_)\s*(\u0001jtemb\d+\u0001)\s*\1/g,'$2');
      };
      while((m=fence.exec(src))!==null){
        out+=take(src.slice(last,m.index))+m[0];
        last=fence.lastIndex;
      }
      return out+take(src.slice(last));
    }
    /* HTML 들여쓰기에서 온 공통 앞 여백을 걷어낸다(4칸 이상이면 코드블록이 된다).
       펜스 코드블록 안과 상대 들여쓰기는 건드리지 않는다. */
    function dedentSrc(src){
      var lines=String(src||'').split('\n'),i,fenced=[],min=-1;
      var fence=false;
      for(i=0;i<lines.length;i++){
        if(/^\s*(```|~~~)/.test(lines[i])){fence=!fence;fenced[i]=true;continue;}
        if(fence||!lines[i].trim())continue;
        /* 숏코드 줄은 어차피 블록 임베드로 바뀌므로 들여쓰기 기준에서 뺸다. */
        if(/^\s*\[(map|youtube|shorts)\b/i.test(lines[i]))continue;
        var m=lines[i].match(/^[ \t]+/),w=m?m[0].replace(/\t/g,'    ').length:0;
        if(min<0||w<min)min=w;
      }
      if(min<=0)return src;
      for(i=0;i<lines.length;i++){
        if(fenced[i])continue;
        var lead=lines[i].match(/^[ \t]*/)[0].replace(/\t/g,'    ').length;
        if(!lines[i].trim()){lines[i]='';continue;}
        lines[i]=lines[i].replace(new RegExp('^[ \\t]{0,'+Math.min(lead,min)+'}'),'');
      }
      return lines.join('\n');
    }
    /* 임베드는 블록으로 다룬다: <p> 안에 혼자 있으면 문단을 벗겨내고,
       강조/링크 껍데기만 남으면 그 껍데기를 풀어 준다. */
    function tidyEmbeds(container,store){
      var embeds=container.querySelectorAll('.jt-map-embed,.jt-yt-embed');
      for(var i=0;i<embeds.length;i++){
        var el=embeds[i],up=el.parentNode;
        while(up&&up!==container&&/^(STRONG|B|EM|I|A|SPAN)$/.test(up.tagName)&&!up.textContent.replace(/[\s\u00a0]+/g,'')){
          var outer=up.parentNode;
          if(!outer)break;
          while(up.firstChild)outer.insertBefore(up.firstChild,up);
          outer.removeChild(up);
          up=el.parentNode;
        }
        var p=el.parentNode;
        if(!p||p===container||p.nodeType!==1||!/^(P|H[1-6])$/.test(p.tagName))continue;
        var onlySelf=true,kids=p.childNodes;
        for(var k=0;k<kids.length;k++){
          var n=kids[k];
          if(n===el)continue;
          if(n.nodeType===3&&n.nodeValue.replace(/[\s\u00a0]+/g,'')!=='')onlySelf=false;
          else if(n.nodeType===1&&!/^BR$/.test(n.tagName))onlySelf=false;
          if(!onlySelf)break;
        }
        if(onlySelf){
          p.parentNode.insertBefore(el,p);
          p.parentNode.removeChild(p);
          continue;
        }
        /* 문장 중간의 지도/영상: 문단을 앞뒤로 나눠 임베드를 블록으로 넣는다. */
        if(p.tagName!=='P'||!p.parentNode)continue;
        var lead=document.createElement('p'),tail=document.createElement('p'),node;
        while(p.firstChild&&p.firstChild!==el)lead.appendChild(p.firstChild);
        while(el.nextSibling)tail.appendChild(el.nextSibling);
        node=p.parentNode;
        if(lead.textContent.replace(/[\s\u00a0]+/g,'')||lead.querySelector('img,br,video,table,pre'))node.insertBefore(lead,p);
        node.insertBefore(el,p);
        if(tail.textContent.replace(/[\s\u00a0]+/g,'')||tail.querySelector('img,br,video,table,pre'))node.insertBefore(tail,el.nextSibling);
        node.removeChild(p);
      }
    }
    function placeEmbeds(container,store){
      if(!store.length)return;
      var re=new RegExp(EMBED_TOKEN+'(\\d+)\u0001','g');
      var walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT,null),list=[],n;
      while((n=walker.nextNode()))list.push(n);
      for(var i=0;i<list.length;i++){
        var text=list[i],v=text.nodeValue;
        if(v.indexOf(EMBED_TOKEN)<0)continue;
        var inCode=text.parentNode&&text.parentNode.nodeType===1&&text.parentNode.closest
          &&text.parentNode.closest('pre,code');
        var frag=document.createDocumentFragment(),last=0,m;
        re.lastIndex=0;
        while((m=re.exec(v))!==null){
          if(m.index>last)frag.appendChild(document.createTextNode(v.slice(last,m.index)));
          var item=store[+m[1]];
          if(!item){last=re.lastIndex;continue;}
          if(inCode){frag.appendChild(document.createTextNode(item.text));last=re.lastIndex;continue;}
          var box=document.createElement('div');
          box.innerHTML=item.html;
          while(box.firstChild)frag.appendChild(box.firstChild);
          last=re.lastIndex;
        }
        if(last<v.length)frag.appendChild(document.createTextNode(v.slice(last)));
        text.parentNode.replaceChild(frag,text);
      }
      tidyEmbeds(container,store);
    }
    function jtImgUrls(text){
      var urls=[],seen={};
      var md=/!\[[^\]]*\]\(([^)\s]+)\)/g,m;
      while((m=md.exec(text))!==null){var u=m[1].trim();if(u&&!seen[u]){seen[u]=1;urls.push(u);}}
      var html=/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi;
      while((m=html.exec(text))!==null){var u=m[1].trim();if(u&&!seen[u]){seen[u]=1;urls.push(u);}}
      return urls;
    }
    /* v1.2.157: 이미지 주소는 data-src 로만 두고(초기 네트워크 요청 없음), 카루셀이 뷰포트에
       들어올 때 마운트가 실제 src 로 바꾼다. 1장짜리 [imgcal] 도 카루셀 없이 그대로 보인다. */
    function jtImgcalHtml(urls){
      if(!urls||!urls.length)return '';
      var clean=urls.map(function(u){return String(u).replace(/"/g,'&quot;');});
      var slides=clean.map(function(u){return '<div class="jt-imgcal-slide"><img data-src="'+u+'" alt="" decoding="async"></div>';}).join('');
      var nav='';
      var thumbs='';
      if(clean.length>1){
        nav='<button type="button" class="jt-imgcal-prev" aria-label="이전">‹</button><button type="button" class="jt-imgcal-next" aria-label="다음">›</button>';
        thumbs='<div class="jt-imgcal-thumbs">'+clean.map(function(u,i){return '<button type="button" class="jt-imgcal-thumb" data-i="'+i+'" aria-label="'+(i+1)+' / '+clean.length+'"><img data-src="'+u+'" alt="" decoding="async"></button>';}).join('')+'</div>';
      }
      return '\n<div class="jt-imgcal" data-count="'+clean.length+'"><div class="jt-imgcal-frame"><div class="jt-imgcal-track">'+slides+'</div>'+nav+'</div>'+thumbs+'</div>\n';
    }
    function jtImgcalTransform(src){
      return String(src||'').replace(/\[imgcal\]([\s\S]*?)\[\/imgcal\]/gi,function(m,inner){
        var urls=jtImgUrls(inner);
        return urls.length?jtImgcalHtml(urls):'';
      });
    }
    /* 숏코드 확장기(run())도 같은 수집·렌더 함수를 쓴다(중복 구현 방지). */
    window.__jtImgUrls=jtImgUrls;
    window.__jtImgcalHtml=jtImgcalHtml;
    window.__jtImgcalTransform=jtImgcalTransform;
    function renderInto(container,src){
      src=jtFixTimeStamps(src);
      var store=[];
      src=dedentSrc(src);
      src=jtImgcalTransform(src);
      src=stashShortcodes(src,store);
      var re=/\[r[ea]de\]([\s\S]*?)\[\/r[ea]de\]/gi,last=0,m;
      container.innerHTML='';
      while((m=re.exec(src))!==null){
        if(m.index>last)appendHtml(container,window.marked.parse(src.slice(last,m.index)));
        container.appendChild(buildFold(window.marked.parse(m[1])));
        last=re.lastIndex;
      }
      if(last<src.length)appendHtml(container,window.marked.parse(src.slice(last)));
      placeEmbeds(container,store);
    }
    function addCopy(root){
      var pres=root.querySelectorAll('pre');
      for(var i=0;i<pres.length;i++)(function(pre){
        if(pre.getAttribute('data-copy'))return;
        pre.setAttribute('data-copy','1');
        var box=document.createElement('div');box.className='md-code';
        pre.parentNode.insertBefore(box,pre);box.appendChild(pre);
        var btn=document.createElement('button');btn.type='button';btn.className='md-copy';btn.textContent='복사';
        btn.addEventListener('click',function(){
          var text=pre.textContent;
          var done=function(){btn.textContent='복사됨';setTimeout(function(){btn.textContent='복사';},1500);};
          if(navigator.clipboard&&navigator.clipboard.writeText){
            navigator.clipboard.writeText(text).then(done,function(){copyFallback(text,done);});
          }else copyFallback(text,done);
        });
        box.appendChild(btn);
      })(pres[i]);
    }
    function copyFallback(text,done){
      var ta=document.createElement('textarea');ta.value=text;
      ta.style.position='fixed';ta.style.top='-9999px';document.body.appendChild(ta);ta.select();
      try{document.execCommand('copy');if(done)done();}catch(e){}
      document.body.removeChild(ta);
    }
    function renderPending(){
      if(!pending.length)return;
      if(!(window.marked&&window.marked.parse)){
        if(markedLoading)return;
        markedLoading=true;
        var script=document.createElement('script');
        script.src='https://cdn.jsdelivr.net/npm/marked/marked.min.js';
        script.async=true;
        script.onload=function(){markedLoading=false;renderPending();};
        script.onerror=function(){markedLoading=false;};
        document.body.appendChild(script);
        return;
      }
      var jobs=pending;pending=[];
      for(var k=0;k<jobs.length;k++){
        var job=jobs[k];
        if(job.wrap){
          var wrap=document.createElement('div');wrap.className='markdown';
          job.el.innerHTML='';job.el.classList.add('md-ready');job.el.appendChild(wrap);
          renderInto(wrap,job.src);addCopy(job.el);
        }else{
          renderInto(job.el,job.src);addCopy(job.el);
        }
      }
      wrapTables();
      if(window.__jtMountImgcals)window.__jtMountImgcals();
      if(window.__jtRunYouTubeShortcodes)window.__jtRunYouTubeShortcodes();
    }
    /* v1.2.122: [md] ... [/md] 사이만 Markdown으로 렌더한다.
       - 짝이 맞는 [md]...[/md]가 하나라도 있으면 그 안쪽만 렌더하고 바깥 HTML은 그대로 둔다.
         여러 블록이 있어도 블록마다 따로 렌더하며, 본문 어디에 있어도 동작한다.
       - [/md] 없이 [md]만 있는 글(auto_blogger가 넣는 기존 형식)은 v1.2.121과 같이
         본문 전체를 렌더한다. 기존 글 모양이 바뀌지 않게 하기 위한 호환 경로다.
       - 짝이 맞지 않는 마커는 화면에 글자로 남지 않도록 지운다. */
    var MD_TOKEN_RE=/\[\s*\/?\s*md\s*\]/gi;
    var MD_TOKEN_SRC='\\[\\s*(\\/?)\\s*md\\s*\\]';
    function stripNbspLines(src){
      var lines=String(src||'').split('\n');
      for(var i=0;i<lines.length;i++)lines[i]=lines[i].replace(/^[\u00a0]+/,'');
      return lines.join('\n');
    }
    /* 본문 텍스트 노드를 이어 붙여 마커의 절대 위치를 찾는다(태그 사이에 끼어도 안전). */
    function textIndex(body){
      var walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT,null);
      var nodes=[],text='',n;
      while((n=walker.nextNode())){nodes.push({node:n,start:text.length});text+=n.nodeValue;}
      return {nodes:nodes,text:text};
    }
    function pointAt(index,nodes){
      for(var i=nodes.length-1;i>=0;i--){
        if(index>=nodes[i].start){
          var len=nodes[i].node.nodeValue.length;
          return {node:nodes[i].node,offset:Math.min(Math.max(index-nodes[i].start,0),len)};
        }
      }
      return nodes.length?{node:nodes[0].node,offset:0}:null;
    }
    function mdMarkers(body){
      var idx=textIndex(body),re=new RegExp(MD_TOKEN_SRC,'gi'),m;
      var pairs=[],stray=[],open=null;
      while((m=re.exec(idx.text))!==null){
        var tok={start:m.index,end:m.index+m[0].length};
        if(!m[1]){
          if(open)stray.push(open);
          open=tok;
        }else if(open){
          pairs.push({contentStart:open.end,contentEnd:tok.start,end:tok.end});
          open=null;
        }else stray.push(tok);
      }
      if(open)stray.push(open);
      return {pairs:pairs,stray:stray,nodes:idx.nodes};
    }
    /* el 안에서 skip 하나만 뺐을 때 빈 블록인지. 빈 <p>는 레이아웃 여백만 남으므로 정리 대상. */
    function blankBlock(el,skip){
      if(!el||el.nodeType!==1)return false;
      if(!/^(P|DIV|SECTION|H[1-6]|LI|BLOCKQUOTE)$/.test(el.tagName))return false;
      var kids=el.childNodes,i,n;
      for(i=0;i<kids.length;i++){
        n=kids[i];
        if(n===skip)continue;
        if(n.nodeType===3){if(n.nodeValue.replace(/[\s\u00a0]+/g,'')!=='')return false;continue;}
        if(n.nodeType!==1)continue;
        if(/^BR$/.test(n.tagName))continue;
        if(/^(IMG|IFRAME|VIDEO|AUDIO|TABLE|PRE|HR)$/.test(n.tagName))return false;
        if(n.className==='markdown')return false;
        if(n.textContent.replace(/[\s\u00a0]+/g,'')!=='')return false;
        if(n.querySelector('img,iframe,video,audio,table,pre,hr'))return false;
      }
      return true;
    }
    /* 마커가 문단 하나를 다 차지한 경우 <p><div class="markdown"> 같은 잘못된 중첩이 생기므로
       빈 껍데기 블록은 벗겨내고, 마커 때문에 남은 빈 문단도 지운다. */
    function liftWrap(wrap){
      var guard=0,el=wrap.parentNode;
      while(el&&el!==document.body&&el.nodeType===1&&guard++<6&&blankBlock(el,wrap)){
        var up=el.parentNode;
        if(!up)break;
        up.insertBefore(wrap,el);up.removeChild(el);el=wrap.parentNode;
      }
      var prev=wrap.previousElementSibling,next=wrap.nextElementSibling;
      if(prev&&!prev.className&&blankBlock(prev,null)&&prev.parentNode)prev.parentNode.removeChild(prev);
      if(next&&!next.className&&blankBlock(next,null)&&next.parentNode)next.parentNode.removeChild(next);
    }
    /* 구간 안에 남아 있는 인라인 HTML은 Markdown으로 되돌린다.
       그대로 텍스트만 뽑으면 굵게/링크/이미지가 사라지기 때문이다. */
    function inlineToMarkdown(html){
      return String(html||'')
        .replace(/<img\b[^>]*?\bsrc\s*=\s*(["'])([\s\S]*?)\1[^>]*>/gi,function(m,q,url){return url?'![]('+url+')':'';})
        .replace(/<a\b[^>]*?\bhref\s*=\s*(["'])([\s\S]*?)\1[^>]*>([\s\S]*?)<\/a>/gi,function(m,q,href,label){
          label=String(label||'').replace(/<[^>]*>/g,'').trim();
          return label?'['+label+']('+href+')':href;
        })
        /* v1.2.147: 지도/영상 div 를 지우면 <b></b> 처럼 빈 껍데기가 남는데,
           그대로 **를 붙이면 `****` 가 글자로 보인다. 내용이 있을 때만 강조를 만든다. */
        .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi,function(m,t,inner){
          return inner.replace(/<[^>]*>/g,'').trim()?'**'+inner+'**':inner;
        })
        .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi,function(m,t,inner){
          return inner.replace(/<[^>]*>/g,'').trim()?'*'+inner+'*':inner;
        });
    }
    /* v1.2.142: 숏코드 확장기(run)가 먼저 [map]/[youtube]를 div로 바꿔 둔 경우,
       마크다운 변환은 태그를 모두 지우므로 지도/영상이 통째로 사라졌다. 원문 숏코드로 되돌린다. */
    function restoreShortcodes(root){
      var maps=root.querySelectorAll('.jt-map-embed');
      for(var i=0;i<maps.length;i++){
        var spec=null;
        try{spec=JSON.parse(maps[i].getAttribute('data-map')||'');}catch(e){spec=null;}
        var token='';
        if(spec&&spec.url){token='[map url="'+spec.url+'"]';}
        else if(spec&&spec.places&&spec.places.length){
          var quoted=[];
          for(var p=0;p<spec.places.length;p++)quoted.push('"'+spec.places[p]+'"');
          token='[map '+quoted.join(', ')+']';
        }
        if(token&&maps[i].parentNode)maps[i].parentNode.replaceChild(document.createTextNode('\n'+token+'\n'),maps[i]);
      }
      var yts=root.querySelectorAll('.jt-yt-embed');
      for(var k=0;k<yts.length;k++){
        var id=yts[k].getAttribute('data-yt');
        if(!id)continue;
        var shorts=yts[k].classList.contains('jt-shorts')||yts[k].getAttribute('data-shorts')==='1';
        var t=shorts?'[shorts link="https://www.youtube.com/shorts/'+id+'"]':'[youtube link="https://www.youtube.com/watch?v='+id+'"]';
        if(yts[k].parentNode)yts[k].parentNode.replaceChild(document.createTextNode('\n'+t+'\n'),yts[k]);
      }
      var links=root.querySelectorAll('.jt-map-fallback');
      for(var f=0;f<links.length;f++){if(links[f].parentNode)links[f].parentNode.removeChild(links[f]);}
    }
    function renderRegion(region,info){
      var a=pointAt(region.contentStart,info.nodes),b=pointAt(region.contentEnd,info.nodes);
      if(!a||!b)return;
      var range=document.createRange();
      try{range.setStart(a.node,a.offset);range.setEnd(b.node,b.offset);}catch(e){return;}
      var holder=document.createElement('div');
      try{holder.appendChild(range.cloneContents());}catch(e){return;}
      restoreShortcodes(holder);
      var src=stripNbspLines(toText(inlineToMarkdown(holder.innerHTML))).replace(MD_TOKEN_RE,'');
      var wrap=document.createElement('div');
      wrap.className='markdown';
      try{range.deleteContents();range.insertNode(wrap);}catch(e){return;}
      liftWrap(wrap);
      if(src.replace(/[\s\u00a0]+/g,'')===''){
        if(wrap.parentNode)wrap.parentNode.removeChild(wrap);
        return;
      }
      pending.push({el:wrap,src:src});
    }
    function dropStrayMarkers(body){
      var walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT,null),list=[],n,i;
      while((n=walker.nextNode()))list.push(n);
      for(i=0;i<list.length;i++){
        var v=list[i].nodeValue;
        if(!v||v.indexOf('[')<0)continue;
        var cleaned=v.replace(MD_TOKEN_RE,'').replace(/\[\s*\/?\s*imgcal\s*\]/gi,'');
        if(cleaned!==v)list[i].nodeValue=cleaned;
      }
    }
    function wrapTables(){
      var tables=document.querySelectorAll('.post-body table');
      for(var i=0;i<tables.length;i++){
        var t=tables[i],parent=t.parentNode;
        if(!parent||!parent.classList||parent.classList.contains('jt-table-wrap'))continue;
        var wrap=document.createElement('div');
        wrap.className='jt-table-wrap';
        parent.insertBefore(wrap,t);
        wrap.appendChild(t);
      }
    }
    function scan(){
      wrapTables();
      var bodies=document.querySelectorAll('.post-body');
      for(var b=0;b<bodies.length;b++){
        var body=bodies[b];
        if(body.__jtMarkdownScanned)continue;
        body.__jtMarkdownScanned=true;
        var nodes=body.querySelectorAll('.markdown');
        if(nodes.length){
          for(var i=0;i<nodes.length;i++)pending.push({el:nodes[i],src:toText(nodes[i].innerHTML)});
          continue;
        }
        var info=mdMarkers(body);
        if(info.pairs.length){
          for(var p=info.pairs.length-1;p>=0;p--)renderRegion(info.pairs[p],info);
          dropStrayMarkers(body);
          continue;
        }
        var text=toText(body.innerHTML),lines=text.split('\n'),idx=0,hasMd=false;
        /* [/md] 없이 [md]만 있는 글: 어느 줄에 있든 그 글 전체를 Markdown으로 렌더한다. */
        for(idx=0;idx<lines.length;idx++){
          // Blogger가 문단 앞 공백을 &nbsp;로 바꿔 두므로 줄 앞 NBSP는 지운다(제목/표 인식).
          lines[idx]=lines[idx].replace(/^[\u00a0]+/,'');
          if(lines[idx].trim().toLowerCase()==='[md]')hasMd=true;
        }
        if(hasMd){
          var mdLines=[];
          for(idx=0;idx<lines.length;idx++){
            if(lines[idx].trim().toLowerCase()==='[md]')continue;
            mdLines.push(lines[idx].replace(MD_TOKEN_RE,''));
          }
          pending.push({el:body,src:jtImgcalTransform(mdLines.join('\n')),wrap:true});
        }else if(/\[r[ea]de\][\s\S]*?\[\/r[ea]de\]/i.test(text)){
          pending.push({el:body,src:jtImgcalTransform(lines.join('\n')),wrap:true});
        }else{
          dropStrayMarkers(body);
        }
      }
      renderPending();
    }
    ready(function(){
      scan();
      if(window.MutationObserver&&document.body){
        new MutationObserver(function(){
          scan();
          if(window.__jtRunYouTubeShortcodes)window.__jtRunYouTubeShortcodes();
        }).observe(document.body,{childList:true,subtree:true});
      }
    });
  })();

  (function(){
    if(window.__jtYouTube)return; window.__jtYouTube=1;
    var activePlaybackBox=null;
    function ytId(value){
      value=String(value||'').trim();
      var match=value.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
      if(match)return match[1];
      match=value.match(/^([A-Za-z0-9_-]{11})$/);
      return match?match[1]:'';
    }
    /* v1.2.118: 재생 주인은 항상 하나다. 정지는 iframe 삭제가 아니라 일시정지이므로
       재생 위치가 유지되고, 다시 중앙에 오면 그 위치에서 이어재생한다. */
    var CENTER_START=0.6, CENTER_KEEP=0.5, DWELL_MS=500, RELOCK_MS=800;
    function frameOf(box){
      return box?box.querySelector('iframe.jt-yt-frame'):null;
    }
    function ytCommand(frame,func){
      if(!frame||!frame.contentWindow)return;
      try{frame.contentWindow.postMessage(JSON.stringify({event:'command',func:func,args:[]}),'*');}catch(e){}
    }
    /* iframe 자체를 없애는 유일한 정리 경로(메모리 보호용). */
    function stopPlayback(box){
      if(!box)return;
      box.removeAttribute('data-loaded');
      box.removeAttribute('data-paused');
      box.classList.remove('ready');
      var frames=box.querySelectorAll('iframe');
      for(var i=0;i<frames.length;i++)frames[i].remove();
      box.__jtPausedAt=Date.now();
      if(activePlaybackBox===box)activePlaybackBox=null;
    }
    /* 일시정지: iframe은 그대로 두고 멈춘 뒤 포스터를 덮는다(재생 위치 유지). */
    function pauseBox(box){
      if(!box)return;
      var frame=frameOf(box);
      if(!frame)return;
      /* 방금 만든 플레이어는 아직 명령을 받지 못하므로 제거하고 포스터로 되돌린다. */
      if(Date.now()-(box.__jtLoadedAt||0)<1500){
        stopPlayback(box);
        return;
      }
      ytCommand(frame,'pauseVideo');
      var retry=function(){
        if(box.getAttribute('data-paused')&&frameOf(box)===frame)ytCommand(frame,'pauseVideo');
      };
      setTimeout(retry,250);
      setTimeout(retry,1000);
      box.setAttribute('data-loaded','1');
      box.setAttribute('data-paused','1');
      box.__jtPausedAt=Date.now();
      box.classList.remove('ready');
      if(activePlaybackBox===box)activePlaybackBox=null;
    }
    function pauseAllPlaybacks(except){
      var boxes=document.querySelectorAll('.jt-yt-embed');
      for(var i=0;i<boxes.length;i++){
        if(boxes[i]===except)continue;
        if(frameOf(boxes[i]))pauseBox(boxes[i]);
      }
    }
    /* 다른 모듈(뷰포트 가드, 호버 미리보기)이 같은 규칙을 쓰도록 노출한다. */
    window.__jtPauseAllYt=function(){pauseAllPlaybacks(null);};
    window.__jtPauseYtBox=function(box){if(box)pauseBox(box);};
    function stopHoverPreviews(){
      var frames=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover iframe');
      for(var i=0;i<frames.length;i++)frames[i].remove();
      var items=document.querySelectorAll('#ytPosts .yt-item.is-yt-hover');
      for(var k=0;k<items.length;k++)items[k].classList.remove('is-yt-hover');
    }
    function playBox(box,id,userInitiated){
      if(!box||!id||!document.documentElement.contains(box))return false;
      pauseAllPlaybacks(box);
      stopHoverPreviews();
      activePlaybackBox=box;
      box.removeAttribute('data-paused');
      box.setAttribute('data-loaded','1');
      if(userInitiated){box.__jtUserPinned=Date.now();box.__jtManual=1;}
      var frame=frameOf(box);
      if(frame){
        box.classList.add('ready');
        ytCommand(frame,'playVideo');
        return true;
      }
      var origin='';
      try{origin=location.origin;}catch(e){}
      frame=document.createElement('iframe');
      frame.className='jt-yt-frame';
      frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&mute=1&loop=1&playlist='+id+'&playsinline=1&rel=0&modestbranding=1&cc_load_policy=0&enablejsapi=1'+(origin?'&origin='+encodeURIComponent(origin):'');
      frame.title='YouTube video';
      frame.setAttribute('frameborder','0');
      frame.setAttribute('allow','accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      frame.setAttribute('allowfullscreen','');
      frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
      frame.setAttribute('loading','lazy');
      box.__jtLoadedAt=Date.now();
      frame.onload=function(){
        if(activePlaybackBox===box)box.classList.add('ready');
      };
      box.appendChild(frame);
      return true;
    }
    function mount(box){
      var id=box.getAttribute('data-yt');
      if(!id)return;
      var isShorts=box.classList.contains('jt-shorts')||box.getAttribute('data-shorts')==='1';
      var loaded=box.getAttribute('data-loaded');
      if(box.__jtYtMounted)return;
      if(loaded){
        box.removeAttribute('data-loaded');
        box.classList.remove('ready');
        var oldFrames=box.querySelectorAll('iframe');
        for(var fi=0;fi<oldFrames.length;fi++)oldFrames[fi].remove();
      }
      box.__jtYtMounted=1;
      var thumb=document.createElement('img');
      thumb.className='jt-yt-thumb';
      var thumbSources=[
        'https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg',
        'https://i.ytimg.com/vi/'+id+'/sddefault.jpg',
        'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'
      ];
      var thumbSourceIndex=0;
      thumb.src=thumbSources[thumbSourceIndex];
      thumb.alt='YouTube 동영상 썸네일';
      thumb.loading='lazy';
      thumb.decoding='async';
      thumb.referrerPolicy='no-referrer';
      /* maxres가 없는 영상은 120×90 회색 이미지가 200으로 오므로 크기로 판별해 다음 해상도로 넘어간다. */
      thumb.onload=function(){
        if(thumbSourceIndex<thumbSources.length-1&&thumb.naturalWidth<=120){
          thumbSourceIndex++;
          thumb.src=thumbSources[thumbSourceIndex];
        }
      };
      thumb.onerror=function(){
        thumbSourceIndex++;
        if(thumbSourceIndex<thumbSources.length)thumb.src=thumbSources[thumbSourceIndex];
        else thumb.style.display='none';
      };
      var play=document.createElement('button');
      play.type='button';
      play.className='jt-yt-play';
      play.setAttribute('aria-label','YouTube 동영상 재생');
      play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
      play.addEventListener('click',function(){playBox(box,id,true);});
      box.appendChild(thumb);
      box.appendChild(play);
      /* 중앙 진입 자동재생은 initCenterAutoplay()가 담당한다. */
    }
    /* 넘치는 조상(접힌 [rede] 폴드, 더보기 본문)의 경계로 잘라 실제로 보이는 높이만 센다.
       v1.2.138: 접힌 상태에서도 화면에 완전히 보이면 자동재생하기 위한 계산. */
    function clipRectOf(box){
      var r=box.getBoundingClientRect();
      var top=r.top,bottom=r.bottom;
      var node=box.parentNode;
      while(node&&node.nodeType===1&&node!==document.documentElement){
        var cs=getComputedStyle(node);
        if(cs.overflowY!=='visible'){
          var pr=node.getBoundingClientRect();
          var bt=parseFloat(cs.borderTopWidth)||0,bb=parseFloat(cs.borderBottomWidth)||0;
          top=Math.max(top,pr.top+bt);bottom=Math.min(bottom,pr.bottom-bb);
        }
        node=node.parentNode;
      }
      return {top:top,bottom:bottom};
    }
    function ratioOf(box,vh){
      var r=box.getBoundingClientRect();
      if(!r.height)return null;
      var c=clipRectOf(box);
      var vis=Math.min(c.bottom,vh)-Math.max(c.top,0);
      if(vis<0)vis=0;
      return {ratio:Math.max(0,vis)/r.height,center:Math.abs((r.top+r.bottom)/2-vh/2)};
    }
    /* 화면 밖 플레이어가 3개를 넘을 때만 iframe을 정리한다. */
    function prunePlaybacks(vh){
      var boxes=document.querySelectorAll('.jt-yt-embed');
      var alive=[];
      for(var i=0;i<boxes.length;i++){if(frameOf(boxes[i]))alive.push(boxes[i]);}
      for(var k=0;k<alive.length&&alive.length>3;k++){
        var box=alive[k];
        if(box===activePlaybackBox)continue;
        var info=ratioOf(box,vh);
        if(info&&info.ratio>0)continue;
        stopPlayback(box);
        alive.splice(k,1);
        k--;
      }
    }
    /* 중앙에 가장 가까운 영상 1개만 재생하고, 나머지는 모두 일시정지한다. */
    function initCenterAutoplay(){
      var ticking=false;
      function clearTimers(){
        var all=document.querySelectorAll('.jt-yt-embed');
        for(var i=0;i<all.length;i++){
          if(all[i].__jtCenterTimer){clearTimeout(all[i].__jtCenterTimer);all[i].__jtCenterTimer=null;}
        }
      }
      function scan(){
        ticking=false;
        if(document.visibilityState==='hidden')return;
        var vh=window.innerHeight||document.documentElement.clientHeight;
        if(activePlaybackBox&&!document.documentElement.contains(activePlaybackBox))activePlaybackBox=null;
        /* 사용자가 직접 누른 영상은 다음 스크롤 전까지 그대로 둔다. */
        if(activePlaybackBox&&activePlaybackBox.__jtUserPinned)return;
        var boxes=document.querySelectorAll('.jt-yt-embed[data-yt]');
        var best=null,bestInfo=null;
        for(var i=0;i<boxes.length;i++){
          var box=boxes[i];
          if(!box.getAttribute('data-yt'))continue;
          /* 접힌 폴드/더보기 안이라도 화면에 완전히 보이면 재생 후보다. */
          var need=jtInCollapsed(box)?0.98:CENTER_START;
          var info=ratioOf(box,vh);
          if(!info||info.ratio<need)continue;
          /* 방금 멈춘 영상은 잠시 후보에서 빼 두 영상이 번갈아 깜빡이지 않게 한다. */
          if(box.__jtPausedAt&&Date.now()-box.__jtPausedAt<RELOCK_MS)continue;
          if(!bestInfo||info.center<bestInfo.center-2||(Math.abs(info.center-bestInfo.center)<=2&&info.ratio>bestInfo.ratio)){
            best=box;bestInfo=info;
          }
        }
        if(best){
          if(best!==activePlaybackBox){
            if(frameOf(best)){
              playBox(best,best.getAttribute('data-yt'),false);
            }else if(!best.__jtCenterTimer){
              best.__jtCenterTimer=setTimeout(function(){
                best.__jtCenterTimer=null;
                if(!document.documentElement.contains(best))return;
                var later=ratioOf(best,window.innerHeight||document.documentElement.clientHeight);
                var needLater=jtInCollapsed(best)?0.98:CENTER_START;
                if(!later||later.ratio<needLater)return;
                playBox(best,best.getAttribute('data-yt'),false);
              },DWELL_MS);
            }
          }
        }else{
          clearTimers();
          var all=document.querySelectorAll('.jt-yt-embed');
          for(var t=0;t<all.length;t++){
            var ti=ratioOf(all[t],vh);
            if(ti&&ti.ratio<CENTER_KEEP&&frameOf(all[t]))pauseBox(all[t]);
          }
        }
        prunePlaybacks(vh);
      }
      function schedule(){
        if(ticking)return;
        ticking=true;
        if(window.requestAnimationFrame)requestAnimationFrame(scan);
        else setTimeout(scan,60);
      }
      window.addEventListener('scroll',function(){
        if(activePlaybackBox)activePlaybackBox.__jtUserPinned=0;
        schedule();
      },{passive:true});
      window.addEventListener('resize',schedule);
      if(window.MutationObserver&&document.body){
        new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
      }
      schedule();
      window.__jtRescanYt=schedule;
    }
    /* v1.2.157: 카루셀 지연 로딩/썸네일.
       - img 에는 data-src 만 두고, 카루셀이 뷰포트(+250px)에 들어올 때 현재·이웃 슬라이드와
         썸네일 전체를 로드한다(뒤쪽 썸네일이 빈칸으로 남지 않도록).
       - 자동 넘김(4초 간격 슬라이드쇼)은 사용하지 않는다. 이동은 화살표·썸네일·스와이프만.
       - 1장짜리 [imgcal] 도 같은 경로로 로드되므로(화살표·썸네일 없음) 항상 보인다. */
    function mountImgcal(el){
      if(!el||el.__jtImgcal)return;el.__jtImgcal=1;
      var track=el.querySelector('.jt-imgcal-track');
      if(!track)return;
      var slides=track.children,n=slides.length;
      if(!n)return;
      var thumbs=el.querySelectorAll('.jt-imgcal-thumb');
      var prev=el.querySelector('.jt-imgcal-prev'),next=el.querySelector('.jt-imgcal-next');
      var idx=0,active=false;
      function loadImg(node){
        if(!node)return;
        var src=node.getAttribute('data-src');
        if(src&&!node.getAttribute('src')){node.setAttribute('src',src);node.removeAttribute('data-src');}
      }
      function loadSlide(i){var s=slides[(i%n+n)%n];if(s)loadImg(s.querySelector('img'));}
      function loadThumb(i){var t=thumbs[i];if(t)loadImg(t.querySelector('img'));}
      /* 화면에 들어올 때 현재·이웃 슬라이드와 썸네일 전부를 채운다(같은 URL이라 캐시를 공유한다).
         앞쪽만 채우던 시절에는 뒤쪽 썸네일이 빈칸으로 남았다. */
      function warm(){
        loadSlide(idx);loadSlide(idx+1);loadSlide(idx-1);
        for(var t=0;t<thumbs.length;t++)loadThumb(t);
      }
      function paint(){
        for(var t=0;t<thumbs.length;t++)thumbs[t].classList.toggle('is-on',(+thumbs[t].getAttribute('data-i'))===idx);
      }
      function slideW(){return track.clientWidth||el.clientWidth||1;}
      function go(i,instant){
        idx=((i%n)+n)%n;
        var w=slideW();
        if(instant){
          var old=track.style.scrollBehavior;
          track.style.scrollBehavior='auto';track.scrollLeft=idx*w;track.style.scrollBehavior=old;
        }else{
          try{track.scrollTo({left:idx*w,behavior:'smooth'});}catch(e){track.scrollLeft=idx*w;}
        }
        paint();loadSlide(idx);loadSlide(idx+1);
      }
      /* 자동 넘김 없음: 이동은 화살표·썸네일·스와이프로만 일어난다. */
      if(prev)prev.addEventListener('click',function(){go(idx-1);});
      if(next)next.addEventListener('click',function(){go(idx+1);});
      for(var t=0;t<thumbs.length;t++)(function(t){
        thumbs[t].addEventListener('click',function(){go(+thumbs[t].getAttribute('data-i')||0);});
      })(t);
      /* 스와이프/스크롤로 이동해도 썸네일 강조·이미지 로드가 따라간다. */
      var st=null;
      track.addEventListener('scroll',function(){
        clearTimeout(st);
        st=setTimeout(function(){
          var i=Math.round(track.scrollLeft/slideW());
          if(i!==idx){idx=((i%n)+n)%n;paint();}
          loadSlide(idx);loadSlide(idx+1);
        },120);
      },{passive:true});
      if('IntersectionObserver' in window){
        var io=new IntersectionObserver(function(entries){
          for(var e=0;e<entries.length;e++){
            var en=entries[e];
            if(en.target!==el)continue;
            if(en.isIntersecting){if(!active){active=true;warm();paint();}}
            else if(active){active=false;}
          }
        },{rootMargin:'250px 0px',threshold:0});
        io.observe(el);
        /* 콜백이 늦게 오는 경우(숨은 탭에서 렌더된 경우 등)를 대비해 지금 화면 안에 있으면 바로 채운다. */
        var vb=el.getBoundingClientRect();
        var vh2=document.documentElement.clientHeight||window.innerHeight;
        if(vb.top<vh2+250&&vb.bottom>-250){active=true;warm();}
      }else{
        active=true;warm();paint();
      }
      paint();
    }
    window.__jtMountImgcals=function(){
      var els=document.querySelectorAll('.jt-imgcal');
      for(var i=0;i<els.length;i++)mountImgcal(els[i]);
    };
    /* 숏코드가 제목(h1~h6)처럼 잘림(clamp) 스타일 안에 들어간 경우 임베드를 밖으로 꺼낸다 */
    function unclipEmbed(box){
      var h=box.parentNode;
      while(h&&h!==document.body){
        if(h.classList&&h.classList.contains('post-body'))return;
        if(/^(H1|H2|H3|H4|H5|H6)$/.test(h.tagName))break;
        h=h.parentNode;
      }
      if(!h||h===document.body)return;
      if(!h.textContent.replace(/\s+/g,'')){
        h.parentNode.insertBefore(box,h);
        h.parentNode.removeChild(h);
        return;
      }
      h.style.setProperty('max-height','none','important');
      h.style.setProperty('overflow','visible','important');
      h.style.setProperty('-webkit-line-clamp','unset','important');
      h.style.setProperty('display','block','important');
    }
    /* 지도 iframe 은 display:none 이나 0px 박스에서 로드하면 Google Maps 가 빈 화면으로 굳는다.
       박스가 실제 크기를 가질 때 src 를 넣고, 보이는 시점(폴드 펼치기·스크롤)에 다시 확인한다. */
    function revealMap(mb){
      var fr=mb.__jtMapFrame;
      if(!fr||!mb.__jtMapSrc||fr.getAttribute('src'))return;
      var r=mb.getBoundingClientRect();
      if(!(r.width>0&&r.height>0))return;
      fr.setAttribute('src',mb.__jtMapSrc);
    }
    var mapObserver=null;
    if(window.IntersectionObserver){
      mapObserver=new IntersectionObserver(function(list){
        for(var i=0;i<list.length;i++){
          if(!list[i].isIntersecting)continue;
          mapObserver.unobserve(list[i].target);
          revealMap(list[i].target);
        }
      },{rootMargin:'300px 0px'});
    }
    window.__jtRefreshMaps=function(root){
      var sc=root&&root.querySelectorAll?root:document;
      var ms=sc.querySelectorAll('.jt-map-embed');
      for(var i=0;i<ms.length;i++)revealMap(ms[i]);
    };
    function run(){
      var bodies=document.querySelectorAll('.post-body');
      var paragraph=/<p>\s*\[youtube\s+link\s*=\s*["']([^"']+)["']\s*\]\s*<\/p>/gi;
      /* 제목/스팬 등 태그로 감싸진 숏코드도 처리: 대괄호 전체를 잡은 뒤 태그를 제거해 ID 추출 */
      var shortcode=/\[youtube[^\]]{0,400}\]/gi;
      var shortsCode=/\[shorts[^\]]{0,400}\]/gi;
      var mapCode=/\[map[^\]\n]{0,300}\]/gi;
      for(var b=0;b<bodies.length;b++){
        var body=bodies[b];
        /* 홈 랜딩(.jt-landing)은 위젯이 만든 UI이므로 숏코드 치환 대상에서 제외한다.
           제목 데이터에 남은 [youtube ...] 문자열을 숏코드로 오인해 innerHTML을
           다시 쓰면 랜딩 DOM이 재생성되어 공개(reveal) 옵저버가 끊긴다. */
        if(body.querySelector('.jt-landing'))continue;
        if(body.getAttribute('data-yt-scanned')&&body.innerHTML.indexOf('[youtube')===-1&&body.innerHTML.indexOf('[shorts')===-1&&body.innerHTML.indexOf('[map')===-1&&body.innerHTML.indexOf('[imgcal')===-1)continue;
        var html=body.innerHTML,found=false;
        /* v1.2.147: 코드블록/인라인 코드 안의 숏코드는 예시이므로 지도·영상으로 바꾸지 않는다. */
        var codes=[];
        html=html.replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi,function(m){
          codes.push(m);return '\u0000JTC'+(codes.length-1)+'\u0000';
        });
        /* v1.2.148: [md] 영역은 마크다운 단계에서 처리한다(이미지 카루셀 포함).
           여기서 먼저 바꿔 버리면 마크다운 변환 때 div가 벗겨지면서 카루셀 구조가 깨진다. */
        var mdRegions=[];
        html=html.replace(/\[\s*md\s*\][\s\S]*?\[\s*\/\s*md\s*\]/gi,function(m){
          mdRegions.push(m);return '\u0000JTM'+(mdRegions.length-1)+'\u0000';
        });
        html=html.replace(paragraph,function(full,link){
          var id=ytId(link);if(!id)return full;
          found=true;
          var shorts=/\/shorts\//i.test(link);
          return shorts?'<div class="jt-yt-embed jt-shorts" data-yt="'+id+'" data-shorts="1"></div>':'<div class="jt-yt-embed" data-yt="'+id+'"></div>';
        });
        html=html.replace(shortcode,function(full){
          var plainText=full.replace(/<[^>]*>/g,' ');
          var lm=plainText.match(/link\s*=\s*["']([^"']+)["']/i)||plainText.match(/https?:\/\/[^\s"'<\]]+/i);
          var url=lm?(lm[1]||lm[0]):'';
          var id=url?ytId(url):'';
          if(!id)return full;
          found=true;
          var shorts=/\/shorts\//i.test(url);
          return shorts?'<div class="jt-yt-embed jt-shorts" data-yt="'+id+'" data-shorts="1"></div>':'<div class="jt-yt-embed" data-yt="'+id+'"></div>';
        });
        html=html.replace(shortsCode,function(full){
          var plainText=full.replace(/<[^>]*>/g,' ');
          var lm=plainText.match(/link\s*=\s*["']([^"']+)["']/i)||plainText.match(/["']([^"']+)["']/)||plainText.match(/https?:\/\/[^\s"'<\]]+/i);
          var url=lm?(lm[1]||lm[0]):'';
          var id=url?ytId(url):'';
          if(!id)return full;
          found=true;
          return '<div class="jt-yt-embed jt-shorts" data-yt="'+id+'" data-shorts="1"></div>';
        });
        html=html.replace(mapCode,function(full){
          var spec=jtMapSpec(full.replace(/<[^>]*>/g,' '));
          if(!spec)return full;
          found=true;return '<div class="jt-map-embed" data-map="'+jtMapAttr(spec)+'"></div>';
        });
        html=html.replace(/\[imgcal\]([\s\S]*?)\[\/imgcal\]/gi,function(m,inner){
          var urls=window.__jtImgUrls?window.__jtImgUrls(inner):[];
          if(!urls.length)return m;
          found=true;return window.__jtImgcalHtml(urls);
        });
        if(codes.length)html=html.replace(/\u0000JTC(\d+)\u0000/g,function(m,i){return codes[+i];});
        if(mdRegions.length)html=html.replace(/\u0000JTM(\d+)\u0000/g,function(m,i){return mdRegions[+i];});
        if(found){
          body.innerHTML=html;
          body.setAttribute('data-yt-scanned','1');
          var em=body.querySelectorAll('.jt-yt-embed');
          for(var e2=0;e2<em.length;e2++)unclipEmbed(em[e2]);
        }
      }
      var boxes=document.querySelectorAll('.jt-yt-embed');
      for(var i=0;i<boxes.length;i++)mount(boxes[i]);
      if(window.__jtMountImgcals)window.__jtMountImgcals();
      var maps=document.querySelectorAll('.jt-map-embed');
      for(var mi=0;mi<maps.length;mi++){
        var mb=maps[mi];
        if(mb.__jtMap)continue;
        var raw=mb.getAttribute('data-map')||'';
        var spec=null;
        try{spec=JSON.parse(raw);}catch(e){spec=null;}
        if(!spec||(!spec.url&&!(spec.places&&spec.places.length))){
          spec=raw?{url:'',places:[raw]}:null;
        }
        if(!spec)continue;
        var places=spec.places||[];
        var noteText=spec.url?'Google My Maps':(places.length>1?places.join(' · '):places[0]);
        mb.__jtMap=1;
        var note=document.createElement('span');
        note.className='jt-map-note';
        note.textContent=noteText;
        mb.appendChild(note);
        var fr=document.createElement('iframe');
        var srcUrl=spec.url||(places.length>1
          ? 'https://maps.google.com/maps?saddr='+encodeURIComponent(places[0])
            +'&daddr='+places.slice(1).map(encodeURIComponent).join('+to:')
            +'&output=embed&hl=ko'
          : 'https://maps.google.com/maps?q='+encodeURIComponent(places[0])+'&t=m&z=13&hl=ko&ie=UTF8&iwloc=&output=embed');
        fr.className='jt-map-frame';
        fr.loading='eager';
        fr.referrerPolicy='no-referrer-when-downgrade';
        fr.allowFullscreen=true;
        fr.title=noteText+' 지도';
        mb.appendChild(fr);
        mb.__jtMapFrame=fr;
        mb.__jtMapSrc=srcUrl;
        revealMap(mb);
        if(!fr.getAttribute('src')&&mapObserver)mapObserver.observe(mb);
        if(!(mb.nextElementSibling&&mb.nextElementSibling.classList&&mb.nextElementSibling.classList.contains('jt-map-fallback'))){
          var link=document.createElement('a');
          link.className='jt-map-fallback';
          if(spec.url){
            link.href=spec.url;
            link.textContent='Google My Maps 열기';
          }else if(places.length>1){
            link.href='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(places[0])
              +'&destination='+encodeURIComponent(places[places.length-1])
              +'&waypoints='+places.slice(1,-1).map(encodeURIComponent).join('%7C');
            link.textContent='Google 지도 경로 열기';
          }else{
            link.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(places[0]);
            link.textContent='Google 지도에서 열기';
          }
          link.target='_blank';
          link.rel='noopener';
          if(mb.parentNode)mb.parentNode.insertBefore(link,mb.nextSibling);
        }
      }
    }
    window.__jtRunYouTubeShortcodes=run;
    ready(run);
    window.addEventListener('load',run);
    setTimeout(run,1200);
    initCenterAutoplay();
    if(window.MutationObserver&&document.body){
      new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
    }
  })();

  (function(){
    if(window.__jtSeo)return; window.__jtSeo=1;
    var ORIGIN='https://www.techlifeworld.com';
    /* 실제 접속 도메인: JSON-LD·canonical 폴백이 다른 도메인에서 techlifeworld를 가리키지 않도록 한다. */
    var SELF_ORIGIN=/^https?:$/.test(location.protocol)?location.protocol+'//'+location.host:ORIGIN;
    /* 도메인별 브랜딩: 같은 CDN 자산을 세 블로그가 공유하므로 hostname으로 문구를 고른다. */
    var BRAND={name:'JUST TECH',altName:'테크라이프월드',
      homeTitle:'JUST TECH | 산업 자동화·로봇·설비 기술 아카이브',
      homeDesc:'로봇·조립·검사·포장 설비까지 산업 자동화 현장의 설계·제작·적용 사례와 기술 자료를 정리한 JUST TECH 블로그입니다.',
      fallbackDesc:'산업 자동화·로봇·설비 기술 자료를 기록하는 JUST TECH 블로그입니다.',
      itemDesc:' 관련 산업 자동화 기술 자료와 적용 사례를 정리한 JUST TECH 글입니다.',
      aboutDesc:'JUST TECH의 산업 자동화·로봇·생산설비 설계/제작 경험과 기술 아카이브를 소개합니다.',
      contactDesc:'산업 자동화·로봇·조립·검사·포장 설비의 설계와 제작 상담 안내입니다.'};
    var BRANDS=[
      {re:/(^|\.)shutupquick\.com$/i,name:'삶의 지혜',altName:'shutupquick.com',
        homeTitle:'삶의 지혜 | 삶에 도움이 되는 지혜와 팁',
        homeDesc:'살아가면서 필요한 지혜와 생활 속 요령, 짧은 조언을 모아 정리한 삶의 지혜 블로그입니다.',
        fallbackDesc:'삶에 도움이 되는 지혜와 생활 팁을 기록하는 삶의 지혜 블로그입니다.',
        itemDesc:' 관련 삶의 지혜와 생활 팁을 정리한 글입니다.',
        aboutDesc:'삶의 지혜 블로그가 다루는 주제와 이야기를 소개합니다.',
        contactDesc:'삶의 지혜 블로그 문의 안내입니다.'},
      {re:/(^|\.)deepstronglove\.com$/i,name:'일상의 즐거움',altName:'deepstronglove.com',
        homeTitle:'일상의 즐거움 | 매일의 소소한 이야기',
        homeDesc:'평범한 일상에서 발견하는 즐거움과 소소한 이야기, 취미와 관심사를 기록하는 일상의 즐거움 블로그입니다.',
        fallbackDesc:'일상의 즐거움과 소소한 이야기를 기록하는 블로그입니다.',
        itemDesc:' 관련 일상의 즐거움과 소소한 이야기를 담은 글입니다.',
        aboutDesc:'일상의 즐거움 블로그가 기록하는 이야기를 소개합니다.',
        contactDesc:'일상의 즐거움 블로그 문의 안내입니다.'}
    ];
    for(var bi=0;bi<BRANDS.length;bi++){if(BRANDS[bi].re.test(location.hostname)){BRAND=BRANDS[bi];break;}}
    window.__jtBrand=BRAND;
    var SITE=BRAND.name;
    var HOME_TITLE=BRAND.homeTitle;
    var HOME_DESC=BRAND.homeDesc;
    var FALLBACK_DESC=BRAND.fallbackDesc;
    if(/\.blogspot\.com$/i.test(location.hostname)){
      var bsTarget=ORIGIN+location.pathname+location.search;
      var bsCanonical=document.querySelector('link[rel="canonical"]');
      if(bsCanonical)bsCanonical.setAttribute('href',bsTarget);
      else{var bsLink=document.createElement('link');bsLink.rel='canonical';bsLink.href=bsTarget;(document.head||document.getElementsByTagName('head')[0]).appendChild(bsLink);}
      var bsRobots=document.querySelector('meta[name="robots"]');
      if(!bsRobots){bsRobots=document.createElement('meta');bsRobots.setAttribute('name','robots');(document.head||document.getElementsByTagName('head')[0]).appendChild(bsRobots);}
      bsRobots.setAttribute('content','noindex, nofollow');
      location.replace(bsTarget);
      return;
    }
    function head(){return document.head||document.getElementsByTagName('head')[0];}
    /* 파비콘: 테마 XML을 수정할 수 없으므로 head에 직접 주입한다. */
    (function(){
      var base='https://cdn.jsdelivr.net/gh/kimjundong7080-crypto/reddit-blogspot-cdn@v1/assets/img/';
      /* 사이트별 파비콘: shutupquick/deepstronglove는 전용 아이콘 폴더를 쓴다. */
      var brandIcon='';
      var hostName=String(location.hostname||'').toLowerCase();
      if(hostName==='shutupquick.com'||hostName.slice(-16)==='.shutupquick.com')brandIcon='favicon/shutupquick/';
      else if(hostName==='deepstronglove.com'||hostName.slice(-19)==='.deepstronglove.com')brandIcon='favicon/deepstronglove/';
      var old=head().querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]');
      for(var i=0;i<old.length;i++)if(old[i].parentNode)old[i].parentNode.removeChild(old[i]);
      function add(rel,type,file,sizes){
        var l=document.createElement('link');
        l.rel=rel;if(type)l.type=type;l.href=base+brandIcon+file;if(sizes)l.sizes=sizes;
        head().appendChild(l);
      }
      add('icon','image/svg+xml','favicon.svg','any');
      add('icon','image/png','favicon-32.png','32x32');
      add('icon','image/png','favicon-16.png','16x16');
      add('icon','image/x-icon','favicon.ico','16x16 32x32 48x48');
      add('apple-touch-icon','image/png','apple-touch-icon.png','180x180');
      var tc=head().querySelector('meta[name="theme-color"]');
      if(!tc){tc=document.createElement('meta');tc.setAttribute('name','theme-color');head().appendChild(tc);}
      if(!tc.getAttribute('content'))tc.setAttribute('content','#1f7a5c');
    })();
    function fillMeta(attr,key,value){
      if(!value)return;
      var m=head().querySelector('meta['+attr+'="'+key+'"]');
      if(!m){m=document.createElement('meta');m.setAttribute(attr,key);head().appendChild(m);}
      if(!(m.getAttribute('content')||'').trim())m.setAttribute('content',value);
    }
    function setMeta(attr,key,value){
      if(!value)return;
      var m=head().querySelector('meta['+attr+'="'+key+'"]');
      if(!m){m=document.createElement('meta');m.setAttribute(attr,key);head().appendChild(m);}
      m.setAttribute('content',value);
    }
    function clean(s){
      return String(s||'')
        .replace(/<[^>]*>/g,' ')
        .replace(/&nbsp;|&#160;/gi,' ')
        .replace(/&amp;/gi,'&')
        .replace(/&lt;/gi,'<')
        .replace(/&gt;/gi,'>')
        .replace(/&quot;/gi,'"')
        .replace(/&#39;/gi,"'")
        .replace(/\[(?:\/)?(?:md|rede|rade)\]/gi,' ')
        .replace(/\[youtube[^\]]*\]/gi,' ')
        .replace(/```[\s\S]*?```/g,' ')
        .replace(/\s+/g,' ')
        .trim();
    }
    function cut(s,max){
      s=clean(s);
      if(s.length<=max)return s;
      var t=s.slice(0,max),i=Math.max(t.lastIndexOf('다.'),t.lastIndexOf('. '));
      if(i<max*0.55)i=t.lastIndexOf(' ');
      if(i>max*0.55)t=t.slice(0,i);
      return t.replace(/[\s,·]+$/,'')+'.';
    }
    function bodyText(){
      var b=document.querySelector('.post-body');
      if(!b)return '';
      var c=b.cloneNode(true),drop=c.querySelectorAll('script,style,iframe,.jt-yt-embed,.ify-fold-more,.jt-landing');
      for(var i=0;i<drop.length;i++)if(drop[i].parentNode)drop[i].parentNode.removeChild(drop[i]);
      return c.textContent||'';
    }
    function ogImage(){
      var m=head().querySelector('meta[property="og:image"]'),u=m&&(m.getAttribute('content')||'');
      if(u)return u;
      var yt=document.querySelector('.jt-yt-embed[data-yt]');
      var id=yt&&yt.getAttribute('data-yt');
      if(!id){
        var fr=document.querySelector('.post-body iframe[src*="youtube"]');
        var mm=fr&&fr.src.match(/(?:embed\/|v=)([A-Za-z0-9_-]{11})/);
        id=mm&&mm[1];
      }
      if(id)return 'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';
      var img=document.querySelector('.post-body img, .jt-project-media img');
      return img&&img.src?img.src:SELF_ORIGIN+'/favicon.ico';
    }
    function putLd(id,data){
      var el=document.getElementById(id);
      if(!el){el=document.createElement('script');el.type='application/ld+json';el.id=id;head().appendChild(el);}
      el.textContent=JSON.stringify(data);
    }
    var isHome=location.pathname==='/p/home.html'||location.pathname==='/';
    var isSearchPage=location.pathname==='/search';
    var isArchivePage=/^\/\d{4}\/\d{2}\/?$/.test(location.pathname);
    /* 정적 페이지(/p/*.html)는 posts 피드에 없으므로
       item-view 로 취급하지 않는다. (불필요한 feeds/posts 404 방지) */
    var isStaticPage=!!(document.documentElement&&document.documentElement.classList.contains('jt-static-page'))
      ||(/^\/p\/[^/]+\.html$/.test(location.pathname)&&location.pathname!=='/p/home.html');
    var isItem=!!(document.body&&document.body.classList.contains('item-view'))&&!isStaticPage;
    var rawTitle=(document.title||'').replace(/\s+/g,' ').trim();
    var SITE_RE=new RegExp('\\s*\\|\\s*'+SITE.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$');
    var headline=rawTitle.replace(SITE_RE,'')||SITE;
    if(isHome){
      document.title=HOME_TITLE;
    }else if(isSearchPage){
      document.title='검색 | '+SITE;
    }else if(isArchivePage){
      var am=location.pathname.match(/(\d{4})\/(\d{2})/);
      document.title=(am?am[1]+'년 '+parseInt(am[2],10)+'월 아카이브':'아카이브')+' | '+SITE;
    }else if((isItem||isStaticPage)&&rawTitle&&rawTitle.indexOf(SITE)<0){
      document.title=rawTitle+' | '+SITE;
    }
    if(!head().querySelector('meta[name="robots"]')){
      if(isSearchPage||isArchivePage)fillMeta('name','robots','noindex, follow');
    }
    if(!head().querySelector('meta[name="robots"]')&&(isItem||isHome)){
      fillMeta('name','robots','index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
    }
    fillMeta('property','og:site_name',SITE);
    fillMeta('property','og:locale','ko_KR');
    fillMeta('name','twitter:card','summary_large_image');
    if(isHome){
      document.title=HOME_TITLE;
      setMeta('name','description',HOME_DESC);
      setMeta('property','og:description',HOME_DESC);
      fillMeta('property','og:type','website');
      fillMeta('name','twitter:title',HOME_TITLE);
      setMeta('name','twitter:description',HOME_DESC);
      setMeta('property','og:title',HOME_TITLE);
      var homeImage='https://cdn.jsdelivr.net/gh/kimjundong7080-crypto/reddit-blogspot-cdn@v1/assets/img/home/poster-1.jpg';
      if(!head().querySelector('meta[property="og:image"]'))setMeta('property','og:image',homeImage);
      if(!head().querySelector('meta[name="twitter:image"]'))setMeta('name','twitter:image',homeImage);
      putLd('jt-ld-website',{'@context':'https://schema.org','@graph':[
        {'@type':'WebSite','@id':SELF_ORIGIN+'/#website','url':SELF_ORIGIN+'/p/home.html','name':SITE,
          'alternateName':BRAND.altName,'description':HOME_DESC,'inLanguage':'ko',
          'publisher':{'@id':SELF_ORIGIN+'/#organization'},
          'potentialAction':{'@type':'SearchAction',
            'target':{'@type':'EntryPoint','urlTemplate':SELF_ORIGIN+'/search?q={search_term_string}'},
            'query-input':'required name=search_term_string'}},
        {'@type':'Organization','@id':SELF_ORIGIN+'/#organization','name':SITE,'url':SELF_ORIGIN+'/p/home.html',
          'description':FALLBACK_DESC}
      ]});
    }else if(isItem){
      var canonical=(document.querySelector('link[rel=canonical]')||{}).href||(SELF_ORIGIN+location.pathname);
      var initialDesc=cut(bodyText(),150)||(headline+BRAND.itemDesc);
      setMeta('name','description',initialDesc);
      setMeta('property','og:description',initialDesc);
      setMeta('name','twitter:description',initialDesc);
      fillMeta('property','og:type','article');
      fillMeta('name','twitter:title',headline);
      if(!head().querySelector('meta[property="og:image"]'))setMeta('property','og:image',ogImage());
      if(!head().querySelector('meta[name="twitter:image"]'))setMeta('name','twitter:image',ogImage());
      function renderArticle(extra){
        extra=extra||{};
        var desc=extra.desc||initialDesc;
        var graph=[{
          '@type':'BlogPosting','@id':canonical+'#article',
          'mainEntityOfPage':{'@type':'WebPage','@id':canonical},
          'headline':headline,'description':desc,'image':[ogImage()],'inLanguage':'ko',
          'author':{'@type':'Organization','name':SITE,'url':SELF_ORIGIN+'/p/home.html'},
          'publisher':{'@type':'Organization','name':SITE,'url':SELF_ORIGIN+'/p/home.html'},
          'isPartOf':{'@type':'Blog','name':SITE,'url':SELF_ORIGIN+'/p/home.html'}
        }];
        if(extra.published)graph[0].datePublished=extra.published;
        if(extra.updated)graph[0].dateModified=extra.updated;
        if(extra.section)graph[0].articleSection=extra.section;
        graph.push({'@type':'BreadcrumbList','itemListElement':[
          {'@type':'ListItem','position':1,'name':'홈','item':SELF_ORIGIN+'/p/home.html'},
          {'@type':'ListItem','position':2,'name':headline,'item':canonical}
        ]});
        putLd('jt-ld-article',{'@context':'https://schema.org','@graph':graph});
      }
      renderArticle({});
      var postPath=location.pathname;
      try{postPath=decodeURIComponent(postPath);}catch(e){}
      fetch('/feeds/posts/default?alt=json&path='+encodeURIComponent(postPath),{credentials:'same-origin'})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(j){
          var e=j&&j.feed&&j.feed.entry&&j.feed.entry[0];
          if(!e)return;
          var cats=(e.category||[]).map(function(c){return c.term;}).filter(Boolean);
          var desc=cut(e.summary&&e.summary.$t,150)||initialDesc;
          setMeta('name','description',desc);
          setMeta('property','og:description',desc);
          setMeta('name','twitter:description',desc);
          renderArticle({
            published:e.published&&e.published.$t,
            updated:e.updated&&e.updated.$t,
            desc:desc,
            section:cats[0]||''
          });
        })['catch'](function(){});
    }else{
      var path=location.pathname;
      var pageTitle=document.title||SITE;
      var pageDesc=path==='/p/about.html'
        ? BRAND.aboutDesc
        : (path==='/p/contact-us.html'||path==='/p/contact.html')
          ? BRAND.contactDesc
          : FALLBACK_DESC;
      setMeta('name','description',pageDesc);
      setMeta('property','og:description',pageDesc);
      setMeta('name','twitter:description',pageDesc);
      setMeta('property','og:title',pageTitle);
      fillMeta('name','twitter:title',pageTitle);
      fillMeta('property','og:type','website');
      var fallbackImage='https://cdn.jsdelivr.net/gh/kimjundong7080-crypto/reddit-blogspot-cdn@v1/assets/img/home/poster-1.jpg';
      if(!head().querySelector('meta[property="og:image"]'))setMeta('property','og:image',fallbackImage);
      if(!head().querySelector('meta[name="twitter:image"]'))setMeta('name','twitter:image',fallbackImage);
      if(isStaticPage&&!head().querySelector('meta[name="robots"]')){
        var privatePage=path==='/p/resume.html'||path==='/p/contact-us.html'||path==='/p/contact.html';
        setMeta('name','robots',privatePage?'noindex, follow':'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
      }
    }
  })();

  (function(){
    if(window.__jtStaticPage)return; window.__jtStaticPage=1;
    var BRAND_NAME=(window.__jtBrand&&window.__jtBrand.name)||'JUST TECH';
    /* about.html은 사이트마다 다른 소개 글을 쓴다(없는 호스트는 기존 Blogger 페이지 그대로). */
    var ABOUT_FILE=/(^|\.)shutupquick\.com$/i.test(location.hostname)?'pages/about-shutupquick.html'
      :/(^|\.)deepstronglove\.com$/i.test(location.hostname)?'pages/about-deepstronglove.html':'';
    var PAGES={
      '/p/about.html':ABOUT_FILE?{file:ABOUT_FILE,title:'About | '+BRAND_NAME,label:'소개',frame:'소개 페이지',index:true}:null,
      '/p/resume.html':{file:'pages/resume.html',title:'이력서 | '+BRAND_NAME,label:'이력서',frame:'이력서',resume:true},
      '/p/contact-us.html':{file:'pages/contact.html',title:'Contact | '+BRAND_NAME,label:'문의',frame:'문의 페이지',css:'html,body{min-height:0 !important;height:auto !important}body{align-items:flex-start !important;padding:24px !important}'},
      '/p/contact.html':{file:'pages/contact.html',title:'Contact | '+BRAND_NAME,label:'문의',frame:'문의 페이지',css:'html,body{min-height:0 !important;height:auto !important}body{align-items:flex-start !important;padding:24px !important}'}
    };
    var page=PAGES[location.pathname];
    if(!page||!window.fetch)return;
    var BASE='https://cdn.jsdelivr.net/gh/kimjundong7080-crypto/reddit-blogspot-cdn@v1/';
    var RAW='https://raw.githubusercontent.com/kimjundong7080-crypto/reddit-blogspot-cdn/main/';
    var FILE_URL=BASE+page.file;
    function ready(fn){if(document.readyState!=='loading'){fn();}else{document.addEventListener('DOMContentLoaded',fn);}}
    function staticHost(){
      var el=document.getElementById('jtStaticHost');
      if(!el){
        el=document.createElement('div');
        el.id='jtStaticHost';
        var area=document.getElementById('page_body')||document.querySelector('.main_content_container')||document.body;
        area.insertBefore(el,area.firstChild);
      }
      return el;
    }
    function mount(html){
      var box=staticHost();
      if(page.css)html=html.indexOf('</head>')>=0?html.replace('</head>','<style>'+page.css+'</style></head>'):('<style>'+page.css+'</style>'+html);
      var frame=document.createElement('iframe');
      frame.setAttribute('title',page.frame);
      frame.setAttribute('scrolling','no');
      frame.style.height='1200px';
      frame.srcdoc=html;
      frame.addEventListener('load',function(){
        function fit(){
          try{
            var doc=frame.contentDocument;
            if(!doc)return;
            var body=doc.body;
            var h=body?body.getBoundingClientRect().height:0;
            if(!h||h<200)h=doc.documentElement.scrollHeight;
            if(h>200)frame.style.height=(h+8)+'px';
          }catch(e){}
        }
        fit();setTimeout(fit,400);setTimeout(fit,1400);
        try{frame.contentWindow.addEventListener('resize',fit);}catch(e){}
      });
      box.appendChild(frame);
    }
    ready(function(){
      /* 빈 Blogger 페이지(status-msg-body)나, 본문에 <div id="jt-page-boot"> 마커만 둔 페이지에서 동작한다. */
      if(!document.getElementById('jt-page-boot')){
        if(document.querySelector('.post-body.entry-content'))return;
        if(!document.querySelector('.status-msg-body'))return;
      }
      /* soft 404 방지: 404 상태 페이지에서는 robots를 index로 바꾸지 않는다.
         (resume/contact도 noindex 유지, About만 index.로 바꾸려는 목적이므로 404이면 건너뜀) */
      document.documentElement.classList.add('jt-static-page');
      if(page.resume)document.documentElement.classList.add('jt-resume-page');
      document.title=page.title;
      // About(index)만 noindex 상태를 index로 올리고, 404 상태 페이지에서는 이대로 둔다(숫자를 붙이는 soft 404 방지).
      if(page.index&&!document.querySelector('.status-msg-body')){
        var ix=document.querySelector('meta[name="robots"]');
        if(ix)ix.setAttribute('content','index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
      }else if(!document.querySelector('meta[name="robots"]')){
        var rb=document.createElement('meta');rb.setAttribute('name','robots');rb.setAttribute('content','noindex, follow');
        (document.head||document.getElementsByTagName('head')[0]).appendChild(rb);
      }
      fetch(FILE_URL,{cache:'no-cache'})
        .then(function(r){if(!r.ok)throw 0;return r.text();})
        ['catch'](function(){return fetch(RAW+page.file).then(function(r){if(!r.ok)throw 0;return r.text();});})
        .then(mount)
        ['catch'](function(){
          staticHost().innerHTML='<p style="padding:32px;text-align:center">'+page.label+' 페이지를 불러오지 못했습니다. <a href="'+FILE_URL+'">원본 열기</a></p>';
        });
    });
  })();

  /* contact iframe auto-fit runaway guard:
     inner body min-height:100vh + 100vh-tracking height + resize->fit feedback
     made the frame grow forever ("page keeps scrolling down"). Neutralize the
     viewport-based min-height, top-align content, and set a stable height. */
  (function(){
    if(location.pathname.indexOf('/p/contact')!==0)return;
    var host=document.getElementById('jtStaticHost');
    if(!host)return;
    function applyStyle(doc){
      if(!doc)return false;
      var s=doc.getElementById('jtContactFit');
      if(!s){
        var head=doc.head||doc.documentElement;
        if(!head)return false;
        s=doc.createElement('style');
        s.id='jtContactFit';
        s.textContent='html,body{height:auto !important;min-height:0 !important}body{align-items:flex-start !important;padding:24px !important;box-sizing:border-box}';
        head.appendChild(s);
        return true;
      }
      return false;
    }
    function fit(frame){
      try{
        var doc=frame.contentDocument;
        if(!doc||!doc.documentElement)return;
        applyStyle(doc);
        var body=doc.body;
        var h=body?Math.max(body.scrollHeight,body.getBoundingClientRect().height):0;
        if(!h||h<200)h=doc.documentElement.scrollHeight;
        if(h>200){
          var next=Math.ceil(h+8);
          if(Math.abs((parseFloat(frame.style.height)||0)-next)>1)frame.style.height=next+'px';
        }
      }catch(e){}
    }
    function bind(frame){
      if(!frame||frame.__jtContactFit)return;
      frame.__jtContactFit=1;
      var run=function(){fit(frame);};
      frame.addEventListener('load',function(){
        run();
        [100,350,800,1500,3000].forEach(function(d){setTimeout(run,d);});
      });
      [120,400,900].forEach(function(d){setTimeout(run,d);});
    }
    function scan(){
      var frames=host.querySelectorAll('iframe');
      for(var i=0;i<frames.length;i++)bind(frames[i]);
    }
    scan();
    if(window.MutationObserver)new MutationObserver(scan).observe(host,{childList:true,subtree:true});
    var n=0,iv=setInterval(function(){scan();if(++n>=12)clearInterval(iv);},500);
  })();
})();

  /* 404: 기본 Blogger 안내 대신 홈/검색/최근 글로 안내한다. */
  (function(){
    if(window.__jt404)return; window.__jt404=1;
    if(!document.querySelector('.status-msg-body'))return;
    var path=location.pathname;
    if(path==='/search'||path.indexOf('/search/label/')===0)return;
    if(path==='/p/home.html'||path==='/')return;
    if(path==='/p/resume.html'||path==='/p/contact-us.html'||path==='/p/contact.html'||path==='/p/about.html')return;
    function ready(fn){if(document.readyState!=='loading'){fn();}else{document.addEventListener('DOMContentLoaded',fn);}}
    function head(){return document.head||document.getElementsByTagName('head')[0];}
    function setMeta(attr,key,value){
      var m=head().querySelector('meta['+attr+'="'+key+'"]');
      if(!m){m=document.createElement('meta');m.setAttribute(attr,key);head().appendChild(m);}
      m.setAttribute('content',value);
    }
    ready(function(){
      var box=document.querySelector('.status-msg-body');
      if(!box)return;
      box.innerHTML='<div class="jt-404">'
        +'<p class="jt-404-code">404</p>'
        +'<h1>페이지를 찾을 수 없습니다</h1>'
        +'<p>주소가 변경되었거나 삭제된 페이지입니다. 아래에서 원하는 글을 찾아보세요.</p>'
        +'<div class="jt-404-actions"><a class="jt-404-btn primary" href="/">홈으로</a><a class="jt-404-btn" href="/search">글 검색</a></div>'
        +'<ul class="jt-404-recent" aria-label="최근 글"></ul>'
        +'</div>';
      var notFoundName=(window.__jtBrand&&window.__jtBrand.name)||'JUST TECH';
      var title='페이지를 찾을 수 없음 | '+notFoundName;
      document.title=title;
      setMeta('property','og:title',title);
      setMeta('name','twitter:title',title);
      setMeta('name','description','요청한 페이지를 찾을 수 없습니다. '+notFoundName+' 홈이나 검색에서 원하는 글을 찾아보세요.');
      setMeta('property','og:description','요청한 페이지를 찾을 수 없습니다. '+notFoundName+' 홈이나 검색에서 원하는 글을 찾아보세요.');
      setMeta('name','robots','noindex, follow');
      var ul=box.querySelector('.jt-404-recent');
      if(!ul)return;
      fetch('/feeds/posts/default?alt=json&max-results=6',{credentials:'same-origin'})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(j){
          var entries=(j&&j.feed&&j.feed.entry)||[],shown=0;
          for(var i=0;i<entries.length&&shown<3;i++){
            var e=entries[i],title=(e.title&&e.title.$t||'').replace(/\s+/g,' ').trim();
            if(!title||/\[youtube/i.test(title))continue;
            var href='',links=e.link||[];
            for(var k=0;k<links.length;k++){if(links[k].rel==='alternate'){href=links[k].href;break;}}
            if(!href)continue;
            var li=document.createElement('li'),a=document.createElement('a');
            a.href=href;a.textContent=title;li.appendChild(a);ul.appendChild(li);shown++;
          }
          if(!shown)ul.style.display='none';
        })
        ['catch'](function(){ul.style.display='none';});
    });
  })();
  /* ===== 글 끝 댓글: '댓글 쓰기 / 보이기' (YouTube 스타일) =====
     네이티브 Blogger 댓글을 그대로 쓴다. 쓰기는 comment/frame iframe, 목록은 댓글 피드(JSONP). */
  (function(){
    if(window.__jtCmts)return; window.__jtCmts=1;
    function ready(fn){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fn);else fn();}
    var COLORS=['#c0392b','#0a7d5a','#1a73e8','#7a5c1b','#8e44ad','#0b6f8a','#b3562a','#4b5563'];
    function colorFor(name){var h=0,n=String(name||'');for(var i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))%997;return COLORS[h%COLORS.length];}
    function initial(name){var n=String(name||'?').trim();return n?n.charAt(0).toUpperCase():'?';}
    function ago(iso){
      var d=new Date(iso);if(isNaN(d))return '';
      var diff=(Date.now()-d.getTime())/1000;
      if(diff<60)return '방금 전';
      if(diff<3600)return Math.floor(diff/60)+'분 전';
      if(diff<86400)return Math.floor(diff/3600)+'시간 전';
      if(diff<2592000)return Math.floor(diff/86400)+'일 전';
      return d.getFullYear()+'. '+(d.getMonth()+1)+'. '+d.getDate()+'.';
    }
    function item(entry){
      var author=(entry.author&&entry.author[0])||{};
      var name=(author.name&&author.name.$t)||'익명';
      var av=author.thumbnail&&author.thumbnail.url;
      var row=document.createElement('div');row.className='jt-cmt-item';
      var pic=document.createElement('div');pic.className='jt-cmt-avatar';
      if(av){var img=document.createElement('img');img.src=av;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';pic.appendChild(img);}
      else{pic.style.background=colorFor(name);pic.textContent=initial(name);}
      var main=document.createElement('div');main.className='jt-cmt-main';
      var meta=document.createElement('div');meta.className='jt-cmt-meta';
      var nm=document.createElement('span');nm.className='jt-cmt-name';nm.textContent=name;
      var tm=document.createElement('span');tm.className='jt-cmt-time';tm.textContent=ago(entry.published&&entry.published.$t);
      meta.appendChild(nm);meta.appendChild(tm);
      var txt=document.createElement('div');txt.className='jt-cmt-text';
      txt.innerHTML=(entry.content&&entry.content.$t)||'';
      var links=txt.querySelectorAll('a');
      for(var i=0;i<links.length;i++){links[i].target='_blank';links[i].rel='noopener';}
      main.appendChild(meta);main.appendChild(txt);
      row.appendChild(pic);row.appendChild(main);
      return row;
    }
    function build(host,post){
      var section=document.createElement('section');
      section.className='jt-cmt';
      var head=document.createElement('div');head.className='jt-cmt-head';
      var title=document.createElement('h2');title.className='jt-cmt-title';
      var countEl=document.createElement('span');countEl.className='jt-cmt-count';
      var native=document.getElementById('comments');
      countEl.textContent=(native&&native.getAttribute('data-num-comments'))||'0';
      title.appendChild(document.createTextNode('댓글 '));title.appendChild(countEl);
      var actions=document.createElement('div');actions.className='jt-cmt-actions';
      var writeBtn=document.createElement('button');writeBtn.type='button';
      writeBtn.className='jt-cmt-btn jt-cmt-write';writeBtn.textContent='댓글 쓰기';
      writeBtn.setAttribute('aria-expanded','false');
      var showBtn=document.createElement('button');showBtn.type='button';
      showBtn.className='jt-cmt-btn jt-cmt-show';showBtn.textContent='보이기';
      showBtn.setAttribute('aria-expanded','false');
      actions.appendChild(writeBtn);actions.appendChild(showBtn);
      head.appendChild(title);head.appendChild(actions);
      var form=document.createElement('div');form.className='jt-cmt-form';form.hidden=true;
      var list=document.createElement('div');list.className='jt-cmt-list';list.hidden=true;
      section.appendChild(head);section.appendChild(form);section.appendChild(list);
      if(host.parentNode)host.parentNode.insertBefore(section,host.nextSibling);
      /* 폼이 열려 있으면 라벨은 '쓰기 취소', 닫혀 있으면 '댓글 쓰기'. (상태 변수를 명시해 혼동 방지) */
      var writeOpen=false;
      function syncWrite(){
        form.hidden=!writeOpen;
        writeBtn.classList.toggle('is-on',writeOpen);
        writeBtn.setAttribute('aria-expanded',writeOpen?'true':'false');
        writeBtn.textContent=writeOpen?'쓰기 취소':'댓글 쓰기';
        writeBtn.title=writeOpen?'댓글 쓰기 닫기':'댓글 쓰기';
      }
      writeBtn.addEventListener('click',function(){
        if(!writeOpen&&!form.firstChild){
          var fr=document.createElement('iframe');
          fr.src='https://www.blogger.com/comment/frame/'+post.blogId+'?po='+post.postId+'&hl=ko&skin=contempo&isAmp=false';
          fr.title='댓글 쓰기';fr.loading='lazy';
          form.appendChild(fr);
        }
        writeOpen=!writeOpen;
        syncWrite();
        if(writeOpen&&section.scrollIntoView)section.scrollIntoView({block:'start',behavior:'smooth'});
      });
      var loaded=false;
      function finish(entries,total){
        list.innerHTML='';
        if(!entries||!entries.length){
          var empty=document.createElement('div');empty.className='jt-cmt-empty';
          empty.textContent='아직 댓글이 없습니다. 첫 댓글을 남겨 보세요.';
          list.appendChild(empty);
        }else{
          for(var i=0;i<entries.length;i++)list.appendChild(item(entries[i]));
        }
        if(total)countEl.textContent=total;
        else if(entries)countEl.textContent=String(entries.length);
      }
      function loadList(){
        if(loaded)return;loaded=true;
        list.innerHTML='';
        var msg=document.createElement('div');msg.className='jt-cmt-empty';msg.textContent='댓글을 불러오는 중…';
        list.appendChild(msg);
        var cb='__jtCmt'+Date.now().toString(36)+Math.floor(Math.random()*1e4);
        var script=document.createElement('script'),done=false;
        function settle(entries,total){
          if(done)return;done=true;
          try{delete window[cb];}catch(e){window[cb]=null;}
          if(script.parentNode)script.parentNode.removeChild(script);
          finish(entries,total);
        }
        window[cb]=function(data){
          var feed=(data&&data.feed)||{};
          settle(feed.entry||[],(feed.openSearch$totalResults&&feed.openSearch$totalResults.$t)||0);
        };
        script.src='https://www.blogger.com/feeds/'+post.blogId+'/'+post.postId+'/comments/default?alt=json-in-script&max-results=50&callback='+cb;
        script.onerror=function(){settle(null,0);};
        setTimeout(function(){if(!done)settle(null,0);},9000);
        document.head.appendChild(script);
      }
      var listOpen=false;
      showBtn.addEventListener('click',function(){
        listOpen=!listOpen;
        list.hidden=!listOpen;
        showBtn.textContent=listOpen?'숨기기':'보이기';
        showBtn.title=listOpen?'댓글 숨기기':'댓글 보이기';
        showBtn.classList.toggle('is-on',listOpen);
        showBtn.setAttribute('aria-expanded',listOpen?'true':'false');
        if(listOpen)loadList();
      });
    }
    function init(){
      if(!document.body.classList.contains('item-view'))return;
      var body=document.querySelector('.post-body');
      if(!body||body.closest('#jtInfiniteFeed'))return;
      if(document.querySelector('.jt-cmt'))return;
      var host=body.closest('.post-body-container')||body.closest('.post-outer')||body;
      fetch('/feeds/posts/default?alt=json&path='+encodeURIComponent(location.pathname),{credentials:'same-origin'})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(j){
          var entry=j&&j.feed&&j.feed.entry&&j.feed.entry[0];
          var id=(entry&&entry.id&&entry.id.$t)||'';
          var m=id.match(/blog-([0-9]+)[.]post-([0-9]+)/);
          if(!m)return;
          build(host,{blogId:m[1],postId:m[2]});
        })
        ['catch'](function(){});
    }
    ready(init);
  })();
