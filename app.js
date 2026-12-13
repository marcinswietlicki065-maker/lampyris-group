(function(){
  'use strict';

  /* ---------- nagłówek: przezroczysty nad hero, pełny po przewinięciu ---------- */
  var head=document.getElementById('head');
  var mcta=document.getElementById('mobile-cta');
  var quizEl=document.getElementById('wycena');
  function onScroll(){
    var y=window.scrollY;
    if(head && !head.classList.contains('always-solid')) head.classList.toggle('solid',y>40);
    if(mcta && quizEl){
      var r=quizEl.getBoundingClientRect();
      var quizVisible=r.top<window.innerHeight && r.bottom>0;
      mcta.classList.toggle('show',y>500 && !quizVisible);
    }
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();

  /* ---------- menu mobilne / tablet ---------- */
  var burger=document.getElementById('burger'), drawer=document.getElementById('drawer'), closeBtn=document.getElementById('drawer-close');
  function setMenu(open){
    if(!drawer) return;
    drawer.classList.toggle('open',open);
    document.body.classList.toggle('menu-open',open);
    if(burger) burger.setAttribute('aria-expanded',open);
    if(open && closeBtn) closeBtn.focus(); else if(burger) burger.focus({preventScroll:true});
  }
  if(burger) burger.addEventListener('click',function(){setMenu(true)});
  if(closeBtn) closeBtn.addEventListener('click',function(){setMenu(false)});
  if(drawer) drawer.addEventListener('click',function(e){if(e.target.closest('a'))setMenu(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&drawer&&drawer.classList.contains('open'))setMenu(false)});
  window.addEventListener('resize',function(){if(window.innerWidth>=1024&&drawer&&drawer.classList.contains('open'))setMenu(false)});

  /* ---------- kopiowanie telefonu / e-maila ---------- */
  document.querySelectorAll('[data-copy]').forEach(function(b){
    b.addEventListener('click',function(){
      var el=document.getElementById(b.dataset.copy), t=el.textContent.trim();
      var done=function(){b.textContent='Skopiowano';setTimeout(function(){b.textContent='Kopiuj'},1600)};
      var fallback=function(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Zaznaczono'};
      try{navigator.clipboard.writeText(t).then(done,fallback)}catch(e){fallback()}
    });
  });

  /* ---------- formularz darmowej wyceny (lejek) ---------- */
  var quiz=quizEl; if(!quiz) return;
  var state={step:1,type:null,size:50,std:1};
  var steps=quiz.querySelectorAll('.q');
  var next=document.getElementById('q-next'), back=document.getElementById('q-back');
  var bar=document.getElementById('q-bar'), stepLbl=document.getElementById('q-step'), secure=document.getElementById('q-secure');
  var size=document.getElementById('q-size'), sizeOut=document.getElementById('q-size-out');
  var sizeLabel=document.getElementById('size-label'), sizeHint=document.getElementById('size-hint');
  var err=document.getElementById('q-err');
  var STD=['Standard','Komfort','Premium'];
  var PHONE='603 536 299';

  // stawki robocizny (ceny końcowe, bez VAT) [od, do] dla standardu Standard / Komfort / Premium
  var RATES={
    mieszkanie:{unit:'m²',min:20,max:150,def:50,label:'Ile metrów ma mieszkanie?',hint:'Powierzchnia podłogi, orientacyjnie.',r:[[550,700],[700,900],[900,1200]]},
    lazienka:{unit:'m²',min:2,max:15,def:5,label:'Ile metrów ma łazienka?',hint:'Typowa łazienka w bloku ma 3–5 m².',r:[[3000,3800],[3800,4800],[4800,6200]],floor:12000},
    strych:{unit:'m²',min:10,max:120,def:30,label:'Ile metrów ma strych?',hint:'Powierzchnia podłogi, orientacyjnie.',r:[[400,550],[550,700],[700,900]]},
    klatka:{unit:'pięter',min:1,max:12,def:4,label:'Ile kondygnacji ma klatka?',hint:'Parter liczymy jako pierwszą kondygnację.',r:[[3000,4000],[4000,5000],[5000,6500]]}
  };
  function fmt(n){return n.toLocaleString('pl-PL')+' zł'}
  function round(n){return Math.round(n/500)*500}
  function short(n){return n>=10000?(Math.round(n/1000)).toLocaleString('pl-PL')+' tys. zł':n.toLocaleString('pl-PL')+' zł'}
  function sizeText(){var c=RATES[state.type];return state.size+' '+(c?c.unit:'m²')}
  function estimate(std){
    if(std===undefined) std=state.std;
    var c=RATES[state.type], r=c.r[std], lo=r[0]*state.size, hi=r[1]*state.size;
    if(c.floor){lo=Math.max(lo,c.floor);hi=Math.max(hi,c.floor*1.25)}
    return [round(lo),round(hi)];
  }

  // Zgłoszenia trafiają do tabeli `leads` w Lovable Cloud (klucz publiczny, RLS pozwala tylko dopisywać).
  var LEADS_URL='https://c--928f564b-af97-43a0-8162-fa7778d83283-prod.lovable.cloud/rest/v1/leads';
  var LEADS_KEY='sb_publishable_bNxQzPb15-T1drZQ3kWLOA_xes8x0gZ';
  function submitLead(lead){
    var row={imie:lead.imie,telefon:lead.telefon,rodzaj:lead.rodzaj,wielkosc:lead.wielkosc,standard:lead.standard,miasto:lead.miasto,termin:lead.termin,opis:lead.opis||null};
    if(typeof window.swSubmitLead==='function') return window.swSubmitLead(row);
    return fetch(LEADS_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:LEADS_KEY,Prefer:'return=minimal'},body:JSON.stringify(row)})
      .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status)});
  }
  function track(name,data){ // przekazuje zdarzenia do analityki tylko po zgodzie (patrz cookies.js)
    if(window.swConsent && window.swConsent.has('analytics') && typeof window.gtag==='function') window.gtag('event',name,data||{});
  }
  function render(){
    steps.forEach(function(s){s.hidden=+s.dataset.step!==state.step});
    var shown=Math.min(state.step,4);
    bar.style.width=(state.step>=5?100:shown*25)+'%';
    stepLbl.textContent=state.step>=5?'Gotowe':'Krok '+shown+' z 4';
    back.disabled=state.step===1||state.step===5;
    next.hidden=state.step===5;
    next.disabled=state.step===1&&!state.type;
    next.textContent=state.step===4?'Poproś o wycenę':'Dalej';
    secure.hidden=state.step!==4;
    if(state.step===3 && state.type){
      quiz.querySelectorAll('.tile-price').forEach(function(el){
        var e=estimate(+el.dataset.price);
        el.textContent=e[0]>=10000?(Math.round(e[0]/1000)+'–'+Math.round(e[1]/1000)+' tys. zł'):(e[0].toLocaleString('pl-PL')+'–'+e[1].toLocaleString('pl-PL')+' zł');
      });
    }
    if(state.step===4){
      var names={mieszkanie:'Mieszkanie',lazienka:'Łazienka',strych:'Strych',klatka:'Klatka schodowa'};
      document.getElementById('q-summary').textContent=names[state.type]+', '+sizeText()+', standard '+STD[state.std]+'. Oddzwonimy w ciągu 24 godzin roboczych i umówimy bezpłatne oględziny.';
    }
  }
  function setType(v){
    state.type=v;
    quiz.querySelectorAll('[data-k="type"]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.v===v))});
    var c=RATES[v]; size.min=c.min; size.max=c.max; size.value=c.def; state.size=c.def;
    sizeLabel.textContent=c.label; sizeHint.textContent=c.hint; sizeOut.textContent=sizeText();
  }
  function setStd(i){
    state.std=i;
    quiz.querySelectorAll('[data-k="std"]').forEach(function(b){b.setAttribute('aria-pressed',String(+b.dataset.v===i))});
  }
  quiz.addEventListener('click',function(e){
    var t=e.target.closest('.tile'); if(!t) return;
    if(t.dataset.k==='type'){setType(t.dataset.v);state.step=2;track('quiz_type',{type:t.dataset.v})}
    else setStd(+t.dataset.v);
    render();
  });
  size.addEventListener('input',function(){state.size=+size.value;sizeOut.textContent=sizeText()});
  back.addEventListener('click',function(){if(state.step>1){state.step--;err.textContent='';render()}});
  next.addEventListener('click',function(){
    if(state.step<4){state.step++;render();if(state.step===4)track('quiz_contact_step');return}
    var name=document.getElementById('q-name'), phone=document.getElementById('q-phone'), rodo=document.getElementById('q-rodo');
    if(!name.value.trim()){err.textContent='Wpisz imię, żebyśmy wiedzieli, jak się do Ciebie zwracać.';name.focus();return}
    if(phone.value.replace(/\D/g,'').length<9){err.textContent='Wpisz numer telefonu (9 cyfr), żebyśmy mogli oddzwonić.';phone.focus();return}
    if(!rodo.checked){err.textContent='Zaznacz prośbę o kontakt i akceptację regulaminu, żebyśmy mogli oddzwonić.';rodo.focus();return}
    err.textContent='';
    var lead={_subject:'Prośba o darmową wycenę: '+state.type,imie:name.value.trim(),telefon:phone.value.trim(),rodzaj:state.type,wielkosc:sizeText(),
      standard:STD[state.std],miasto:document.getElementById('q-city').value,termin:document.getElementById('q-when').value,opis:document.getElementById('q-msg').value.trim().slice(0,1000)};
    next.disabled=true; next.textContent='Wysyłanie…';
    submitLead(lead)
      .then(function(){next.disabled=false;next.textContent='Poproś o wycenę';state.step=5;render();track('generate_lead',{type:state.type})})
      .catch(function(){err.textContent='Nie udało się wysłać. Zadzwoń pod '+PHONE+'.';next.disabled=false;next.textContent='Poproś o wycenę'});
  });
  document.querySelectorAll('[data-pick]').forEach(function(a){
    a.addEventListener('click',function(){
      setType(a.dataset.pick);
      if(a.dataset.std){setStd(+a.dataset.std);state.step=2}else state.step=2;
      render();
    });
  });
  render();
})();

/* ---------- pojawianie się sekcji przy przewijaniu ---------- */
(function(){
  if(!('IntersectionObserver' in window)) return;
  var sel='.sec-head,.svc,.pkg,.pain,.step,.about-visual,.about-text,.hoa-list li,.guarantee,.faq details,.price-wrap,.bath-img,.bath-text,.final-actions > *';
  var els=[].slice.call(document.querySelectorAll(sel));
  document.documentElement.classList.add('js');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){
    var sib=el.parentElement?[].slice.call(el.parentElement.children).indexOf(el):0;
    el.style.setProperty('--d',Math.min(sib,5)*0.08+'s');
    el.classList.add('reveal'); io.observe(el);
  });
})();
