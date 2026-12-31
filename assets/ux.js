/* Explicit product telemetry only. No link query strings, input text, files or user-generated data. */
(() => {
  const local = location.hostname==='localhost'||location.hostname==='127.0.0.1';
  const root=location.hostname==='utkarshanand.github.io'?location.pathname.replace(/^\/otherwise(?=\/|$)/,''):location.pathname;
  function route(path){
    const value=path.replace(/^\/otherwise(?=\/|$)/,'').replace(/\/index\.html$/,'/').replace(/^\/|\/$/g,'');
    if(!value)return ['otherwise','home'];
    if(/^felt\/studio(?:\/|\.html|$)/.test(value))return ['felt','studio'];
    if(/^intent-signal\/apps\/intent\//.test(value))return ['intent','demo'];
    if(/^intent-signal\/apps\/signal\//.test(value))return ['signal','demo'];
    if(/^dreamscatcher\/demo/.test(value))return ['dreamscatcher','demo'];
    if(/^gallery\/afterimage/.test(value))return ['afterimage','gallery'];
    if(/^last-seen\/what-im-building/.test(value))return ['last_seen','what_im_building'];
    if(/^case-studies\//.test(value))return ['otherwise','case_study'];
    if(/^elsewhere\/investigations\//.test(value))return ['elsewhere','investigation'];
    const first=value.split('/')[0];
    if(first==='intent-signal')return ['intent','landing'];
    if(first==='last-seen')return ['last_seen','landing'];
    if(['felt','dreamscatcher','elsewhere','intent','signal'].includes(first))return [first,'landing'];
    if(['notes','about','explorations','gallery','case-studies'].includes(first))return ['otherwise',first==='case-studies'?'case_studies':first];
    return ['otherwise','other'];
  }
  const [app,surface]=route(root);
  window.OtherwiseUXQueue=window.OtherwiseUXQueue||[];
  function track(event,props={}){
    const payload={app,surface,...props};
    if(window.OtherwiseUX)window.OtherwiseUX.track(event,payload);
    else if(window.OtherwiseUXQueue.length<100)window.OtherwiseUXQueue.push([event,payload]);
  }
  window.owTrack=track;
  const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';
  script.src='https://lastseen.earth/ux-analytics.js';document.head.append(script);
  track('$pageview');
  const began=performance.now();let visibleStart=document.hidden?null:began,active=0;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&visibleStart!==null){active+=performance.now()-visibleStart;visibleStart=null;}
    else if(!document.hidden&&visibleStart===null)visibleStart=performance.now();
  });
  window.addEventListener('pagehide',()=>{
    track('$pageleave',{duration_ms:Math.min(3600000,Math.round(active+(visibleStart===null?0:performance.now()-visibleStart)))});
  },{once:true});
  const sectionDefs={'#desk-project':'desk','#studio-projects':'around_house','.feeling':'lately','.home-case':'case_studies','#about':'about'};
  function attach(){
    // Avoid recording browsing in editor areas when analytics is explicitly disabled.
    const footer=document.querySelector('footer');
    if(footer){
      const control=document.createElement('button');control.type='button';
      control.style.cssText='font:inherit;background:none;color:inherit;border:0;text-decoration:underline;cursor:pointer;';
      function label(){let off=false;try{off=localStorage.getItem('otherwise-analytics-opt-out')==='1'}catch{};control.textContent=off?'Analytics off · enable':'Privacy · analytics opt-out';}
      label();
      control.title='We measure coarse interactions, not your creative content. Toggle optional analytics on this site.';
      control.addEventListener('click',()=>{try{const off=localStorage.getItem('otherwise-analytics-opt-out')==='1';localStorage.setItem('otherwise-analytics-opt-out',off?'0':'1');label();if(off)location.reload()}catch{}});
      footer.append(control);
    }
    if('IntersectionObserver'in window){
      const io=new IntersectionObserver(entries=>{
        for(const e of entries)if(e.isIntersecting){track('ow_section_seen',{section:e.target.dataset.uxSection});io.unobserve(e.target);}
      },{threshold:.35});
      for(const [selector,section] of Object.entries(sectionDefs)){const element=document.querySelector(selector);if(element){element.dataset.uxSection=section;io.observe(element);}}
    }
    // Intent, Signal, DreamsCatcher and gallery: track only specific safe control IDs as attempts.
    const actions=app==='intent'&&surface==='demo'?{start:'start',skip:'other',review:'review',save:'save',edit:'edit','handoff-action':'handoff'}:
      app==='signal'&&surface==='demo'?{find:'search'}:
      app==='dreamscatcher'&&surface==='demo'?{play:'play',newProject:'new',save:'save',export:'export',songImport:'import_audio',footageImport:'import_video',captionAdd:'add_caption'}:{};
    document.addEventListener('click',e=>{
      const target=e.target instanceof Element?e.target:null;if(!target)return;
      const ctl=target.closest('button[id],a[id]');if(ctl&&actions[ctl.id])track('ow_product_action',{action:actions[ctl.id],stage:'start'});
      const anchor=target.closest('a[href]');if(!anchor)return;
      let url;try{url=new URL(anchor.href,location.href)}catch{return}
      if(!['http:','https:'].includes(url.protocol))return;
      const internal=['otherwise.house','www.otherwise.house','utkarshanand.github.io',location.hostname].includes(url.hostname);
      const [destApp,destSurface]=url.hostname==='lastseen.earth'?['last_seen','landing']:internal?route(url.pathname):['other','outbound'];
      const section=anchor.closest('#desk-project')?'desk':anchor.closest('#studio-projects')?'around_house':anchor.closest('.feeling')?'lately':anchor.closest('header')?'menu':anchor.closest('footer')?'footer':anchor.closest('.home-case')?'case_studies':'other';
      track('ow_destination_selected',{destination:destApp,stage:destSurface,section});
    },{capture:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();
})();
