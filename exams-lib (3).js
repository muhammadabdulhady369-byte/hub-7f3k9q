/* ============================================================
   مكتبة الامتحانات — قسم إضافي في Infinity Hub
   قراءة فقط: مبيلمسش بيانات الطلبة ولا الحضور ولا الدرجات ولا مفاتيح التخزين.
   البيانات في exams-data.js: {term, files:[{...}]}
   كل امتحان ليه origin: past (امتحان قديم) أو generated (من «توليد امتحان»).
   ============================================================ */

var EXAM_STAGE_AR={primary:'ابتدائي',prep:'إعدادي',secondary:'ثانوي'};
var EXAM_GRADE_AR={primary6:'سادسة ابتدائي',prep1:'أولى إعدادي',prep2:'تانية إعدادي',prep3:'تالتة إعدادي',sec1:'أولى ثانوي'};
var EXAM_STAGE_ORDER={primary:1,prep:2,secondary:3};
var EXAM_GRADE_ORDER={primary6:1,prep1:2,prep2:3,prep3:4,sec1:5};

var EXAM={
  term:((window.EXAMS_DATA||{}).term)||1,
  all:function(){ return (((window.EXAMS_DATA||{}).files)||[]).concat((window.EXAM_UP||[]).filter(function(x){return x.kind!=='handout'&&x.kind!=='review'&&x.kind!=='bank'&&x.kind!=='assessment';})).filter(function(e){ return !e.__hidden; }); },
  docs:function(){ return (window.EXAM_UP||[]).filter(function(x){return x.kind==='handout';}).filter(function(e){ return !e.__hidden; }); },
  reviews:function(){ return (window.EXAM_UP||[]).filter(function(x){return x.kind==='review';}).filter(function(e){ return !e.__hidden; }); },
  assess:function(){ return (window.EXAM_UP||[]).filter(function(x){return x.kind==='assessment';}).filter(function(e){ return !e.__hidden; }); },
  banks:function(){ return (window.EXAM_UP||[]).filter(function(x){return x.kind==='bank';}).filter(function(e){ return !e.__hidden; }); },
  of:function(term){ var t=term||EXAM.term; return EXAM.all().filter(function(e){ return e.term===t; }); },
  get:function(id){ return EXAM.all().concat(EXAM.docs()).concat(EXAM.reviews()).concat(EXAM.banks()).concat(EXAM.assess()).filter(function(e){ return e.id===id; })[0]||null; },
  terms:function(){ var m={}; EXAM.all().forEach(function(e){ m[e.term]=(m[e.term]||0)+1; }); return m; },
  ar:function(s){ return String(s==null?'':s).replace(/[0-9]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; }); },
  originAr:function(o){ return o==='generated'?'مولّد من التطبيق':(o==='uploaded'?'مرفوع من الجهاز':'امتحان قديم'); }
};

function examTitle(e){ return EXAM.ar(e.title_ar||e.title||''); }
function examHay(e){
  return [e.title_ar,e.title,e.topic,e.unitLabel,e.lessonsLabel,EXAM_GRADE_AR[e.grade],EXAM_STAGE_AR[e.stage],
          (e.lessons||[]).join(' '),e.id].join(' ').replace(/[٠-٩]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
}
function examSearch(q){
  var s=String(q||'').replace(/[٠-٩]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  s=normAr(s);
  if(!s) return [];
  return EXAM.of().concat(EXAM.docs()).concat(EXAM.reviews()).concat(EXAM.banks()).concat(EXAM.assess()).filter(function(e){ return normAr(examHay(e)).indexOf(s)>=0; });
}

function examLessonsCompact(list){
  var parts=[];
  list.forEach(function(e){
    var s=String(e.lessonsLabel||'').replace(/^(دروس|درس)\s+/,'');
    if(s && parts.indexOf(s)<0) parts.push(s);
  });
  if(!parts.length) return '';
  if(parts.length===1) return list[0].lessonsLabel||parts[0];
  return 'دروس '+parts.join(' · ');
}

function examRow(e,showGrade){
  var meta=[];
  if(showGrade) meta.push(EXAM_GRADE_AR[e.grade]||e.grade);
  meta.push(e.unitLabel);
  if(e.lessonsLabel) meta.push(e.lessonsLabel);
  var badges='';
  if(e.origin==='generated') badges+='<span class="pill gold">مولّد</span>';
  if(e.origin==='uploaded') badges+='<span class="pill">مرفوع</span>';
  if(e.conflict) badges+='<span class="pill amber">مراجعة</span>';
  return '<a class="exrow" href="#/exams/e/'+esc(e.id)+'">'
    +'<div class="t"><b>'+esc(examTitle(e))+'</b>'
    +'<small>'+esc(meta.join(' · '))+'</small>'
    +(e.topic?'<small class="extopic">'+esc(e.topic)+'</small>':'')
    +(badges?'<div class="exbadges">'+badges+'</div>':'')
    +'</div><svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
}

function examTermsBar(){
  var t=EXAM.terms(), cur=EXAM.term;
  var btn=function(n,label){
    var c=t[n]||0;
    return '<button data-exterm="'+n+'" aria-pressed="'+(cur===n)+'"'+(c?'':' disabled')+'>'
      +label+(c?' · '+EXAM.ar(c):' · قريبًا')+'</button>';
  };
  return '<div class="exseg">'+btn(1,'الترم الأول')+btn(2,'الترم الثاني')+'</div>';
}

function examHomeBody(){
  var list=EXAM.of();
  if(!list.length) return '<div class="card"><div class="empty">مفيش امتحانات للترم ده لسه.</div></div>';
  var byStage={};
  list.forEach(function(e){ (byStage[e.stage]=byStage[e.stage]||[]).push(e); });
  return Object.keys(byStage).sort(function(a,b){ return EXAM_STAGE_ORDER[a]-EXAM_STAGE_ORDER[b]; }).map(function(s){
    var items=byStage[s], grades={};
    items.forEach(function(e){ grades[e.grade]=(grades[e.grade]||0)+1; });
    var gnames=Object.keys(grades).sort(function(a,b){ return EXAM_GRADE_ORDER[a]-EXAM_GRADE_ORDER[b]; })
      .map(function(g){ return EXAM_GRADE_AR[g]||g; }).join(' · ');
    return '<a class="card gcard" href="#/exams/s/'+s+'">'
      +'<div class="gcount"><b>'+EXAM.ar(items.length)+'</b><small>امتحان</small></div>'
      +'<div class="gmain"><div class="gname">'+esc(EXAM_STAGE_AR[s]||s)+'</div>'
      +'<div class="gmeta"><span>'+esc(gnames)+'</span></div></div>'
      +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
  }).join('');
}

function viewExamHome(){
  setTab('exams'); setCrumb('مكتبة الامتحانات');
  var list=EXAM.of();
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">مكتبة الامتحانات</h1>'
    +'<div class="page-sub">'+EXAM.ar(list.length)+' امتحان · '+(EXAM.term===1?'الترم الأول':'الترم الثاني')+' · مقسّمة مرحلة ← صف ← وحدة</div></div></div>'
    +examSeg('exams')
    +'<button class="btn btn-block" id="exadd" style="margin-bottom:10px">+ إضافة امتحان من جهازك</button>'
    +examTermsBar()
    +'<div class="searchbar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
    +'<input id="exq" type="search" placeholder="ابحث باسم الامتحان أو الوحدة أو الدرس" autocomplete="off"></div>'
    +'<div id="exres">'+examHomeBody()+'</div>'
    +'<div class="tiny mut" style="margin-top:14px;line-height:1.7">الترم الأول بس دلوقتي. أول ما تضيف امتحانات الترم الثاني هتظهر هنا بنفس الشكل.</div>';
  var add=$('#exadd'); if(add) add.addEventListener('click',function(){ EXAMUP.addSheet('exam'); });
  examSegWire();
  var inp=$('#exq');
  if(inp) inp.addEventListener('input',function(){
    var q=inp.value.trim();
    if(q.length<2){ $('#exres').innerHTML=examHomeBody(); return; }
    var hits=examSearch(q).slice(0,60);
    $('#exres').innerHTML=hits.length
      ? '<div class="card">'+hits.map(function(e){ return examRow(e,true); }).join('')+'</div>'
      : '<div class="card"><div class="empty">مفيش نتايج لـ«'+esc(q)+'»</div></div>';
  });
  $$('[data-exterm]').forEach(function(b){
    b.addEventListener('click',function(){
      if(b.disabled) return;
      EXAM.term=+b.dataset.exterm; route();
    });
  });
}

function examNav(parts){
  return '<div class="exnav">'
    +parts.map(function(p){ return ' <span>‹</span> '+(p[1]?'<a href="'+p[1]+'">'+esc(p[0])+'</a>':esc(p[0])); }).join('')
    +'</div>';
}

function viewExamStage(stage){
  setTab('exams'); setCrumb(EXAM_STAGE_AR[stage]||'مكتبة الامتحانات');
  var items=EXAM.of().filter(function(e){ return e.stage===stage; });
  if(!items.length){ view.innerHTML='<div class="empty">مفيش امتحانات هنا.</div>'; return; }
  var grades={};
  items.forEach(function(e){ grades[e.grade]=(grades[e.grade]||0)+1; });
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">'+esc(EXAM_STAGE_AR[stage]||stage)+'</h1>'
    +'<div class="page-sub">'+EXAM.ar(items.length)+' امتحان</div></div></div>'
    +examNav([['المكتبة','#/exams'],[EXAM_STAGE_AR[stage]||stage,'']])
    +Object.keys(grades).sort(function(a,b){ return EXAM_GRADE_ORDER[a]-EXAM_GRADE_ORDER[b]; }).map(function(g){
      var units={};
      items.filter(function(e){ return e.grade===g; }).forEach(function(e){ units[e.unitKey]=(units[e.unitKey]||0)+1; });
      return '<a class="card gcard" href="#/exams/g/'+g+'">'
        +'<div class="gcount"><b>'+EXAM.ar(grades[g])+'</b><small>امتحان</small></div>'
        +'<div class="gmain"><div class="gname">'+esc(EXAM_GRADE_AR[g]||g)+'</div>'
        +'<div class="gmeta"><span>'+EXAM.ar(Object.keys(units).length)+' وحدة</span></div></div>'
        +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
    }).join('');
}

function viewExamGrade(grade){
  setTab('exams'); setCrumb(EXAM_GRADE_AR[grade]||'مكتبة الامتحانات');
  var items=EXAM.of().filter(function(e){ return e.grade===grade; });
  if(!items.length){ view.innerHTML='<div class="empty">مفيش امتحانات هنا.</div>'; return; }
  var groups={};
  items.forEach(function(e){ (groups[e.unitKey]=groups[e.unitKey]||{n:e.unitNo,label:e.unitLabel,list:[]}).list.push(e); });
  var keys=Object.keys(groups).sort(function(a,b){ return groups[a].n-groups[b].n || groups[a].label.localeCompare(groups[b].label); });
  var st=items[0].stage;
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">'+esc(EXAM_GRADE_AR[grade]||grade)+'</h1>'
    +'<div class="page-sub">'+EXAM.ar(items.length)+' امتحان · '+EXAM.ar(keys.length)+' وحدة</div></div></div>'
    +examNav([['المكتبة','#/exams'],[EXAM_STAGE_AR[st]||st,'#/exams/s/'+st],[EXAM_GRADE_AR[grade]||grade,'']])
    +keys.map(function(k){
      var g=groups[k];
      return '<a class="card gcard" href="#/exams/u/'+grade+'/'+k+'">'
        +'<div class="gcount"><b>'+EXAM.ar(g.list.length)+'</b><small>امتحان</small></div>'
        +'<div class="gmain"><div class="gname">'+esc(g.label)+'</div>'
        +'<div class="gmeta"><span>'+esc(examLessonsCompact(g.list))+'</span></div></div>'
        +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
    }).join('');
}

function viewExamUnit(grade,unitKey){
  setTab('exams');
  var items=EXAM.of().filter(function(e){ return e.grade===grade && e.unitKey===unitKey; });
  if(!items.length){ view.innerHTML='<div class="empty">مفيش امتحانات هنا.</div>'; return; }
  var label=items[0].unitLabel, st=items[0].stage;
  setCrumb(label+' · '+EXAM_GRADE_AR[grade]);
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">'+esc(label)+'</h1>'
    +'<div class="page-sub">'+esc(EXAM_GRADE_AR[grade]||grade)+' · '+EXAM.ar(items.length)+' امتحان</div></div></div>'
    +examNav([['المكتبة','#/exams'],[EXAM_STAGE_AR[st]||st,'#/exams/s/'+st],[EXAM_GRADE_AR[grade]||grade,'#/exams/g/'+grade],[label,'']])
    +'<div class="card">'+items.map(function(e){ return examRow(e,false); }).join('')+'</div>';
}

function viewExamDetail(id){
  setTab('exams');
  var e=EXAM.get(id);
  if(!e){ view.innerHTML='<div class="empty">الامتحان مش موجود في المكتبة.</div>'; return; }
  setCrumb(examTitle(e));
  var rows=''
    +'<div class="kv"><span class="lbl">المرحلة</span><b>'+esc(EXAM_STAGE_AR[e.stage]||e.stage)+'</b></div>'
    +'<div class="kv"><span class="lbl">الصف</span><b>'+esc(EXAM_GRADE_AR[e.grade]||e.grade)+'</b></div>'
    +'<div class="kv"><span class="lbl">الترم</span><b>'+(e.term===1?'الترم الأول':'الترم الثاني')+'</b></div>'
    +((e.kind==='handout'||e.kind==='review'||e.kind==='bank'||e.kind==='assessment')?'':'<div class="kv"><span class="lbl">الوحدة</span><b>'+esc(e.unitLabel)+'</b></div>'
      +'<div class="kv"><span class="lbl">الدروس</span><b>'+esc(e.lessonsLabel||'—')+'</b></div>'
      +(e.topic?'<div class="kv"><span class="lbl">موضوع الدرس</span><b>'+esc(e.topic)+'</b></div>':''))
    +'<div class="kv"><span class="lbl">المصدر</span><b>'+esc(EXAM.originAr(e.origin))+'</b></div>';
  view.innerHTML=''
    +((e.kind==='handout'||e.kind==='review'||e.kind==='bank'||e.kind==='assessment')
      ? examNav([['المكتبة','#/exams'],[e.kind==='bank'?'بنوك الأسئلة':(e.kind==='review'?'مراجعات':(e.kind==='assessment'?'التقييمات':'الملازم')),(e.kind==='bank'?'#/exams/packs':(e.kind==='review'?'#/exams/reviews':(e.kind==='assessment'?'#/exams/assess':'#/exams/handouts')))],[examTitle(e),'']])
      : examNav([['المكتبة','#/exams'],[EXAM_STAGE_AR[e.stage]||e.stage,'#/exams/s/'+e.stage],[EXAM_GRADE_AR[e.grade]||e.grade,'#/exams/g/'+e.grade],[e.unitLabel,'#/exams/u/'+e.grade+'/'+e.unitKey]]))
    +'<div class="page-head"><div><h1 class="page-title" style="font-size:17px">'+esc(examTitle(e))+'</h1>'
    +'<div class="page-sub">'+esc(EXAM_GRADE_AR[e.grade]||'')+((e.kind==='handout'||e.kind==='review'||e.kind==='bank'||e.kind==='assessment')?'':' · '+esc(e.unitLabel)+(e.lessonsLabel?' · '+esc(e.lessonsLabel):''))+'</div></div></div>'
    +(e.conflict?'<div class="exwarn">ملاحظة للمراجعة: '+esc(e.conflict)+'</div>':'')
    +'<div class="card">'+rows+'</div>'
    +'<a class="btn btn-block" href="'+esc(e.file)+'" target="_blank" rel="noopener">فتح الامتحان (PDF)</a>'
    +'<a class="btn btn-ghost btn-block" style="margin-top:8px" href="'+esc(e.file)+'" download>تحميل الملف</a>'
    +'<button class="btn btn-block" id="exsend" style="margin-top:8px">ابعت الامتحان (واتساب وغيره)</button>'
    +(e.driveLink?'<a class="btn btn-ghost btn-block" style="margin-top:8px" href="'+esc(e.driveLink)+'" target="_blank" rel="noopener">نسخة على درايف</a>':'')
    +'<div style="display:flex;gap:8px;margin-top:10px">'
    +'<button class="btn sm btn-ghost" style="flex:1" id="exedit">تعديل التصنيف</button>'
    +'<button class="btn sm btn-ghost" style="flex:1" id="exrepl">استبدال الملف</button>'
    +'<button class="btn sm btn-ghost" style="flex:1;color:var(--brick)" id="exdel">حذف</button>'
    +'</div>'
    +'<div class="tiny mut" style="margin-top:8px;line-height:1.7">بيفتح في تاب جديد بعارض الـPDF. لو مش فاتح، استخدم «تحميل الملف».</div>'
    +'<iframe class="pdfbox" src="'+esc(e.file)+'" title="معاينة الامتحان" loading="lazy"></iframe>';
  var sb=$('#exsend'); if(sb) sb.addEventListener('click',function(){ EXAMUP.share(e); });
  var eb=$('#exedit'); if(eb) eb.addEventListener('click',function(){ EXAMUP.editMeta(e); });
  var rb=$('#exrepl'); if(rb) rb.addEventListener('click',function(){ EXAMUP.replaceFile(e); });
  var db=$('#exdel'); if(db) db.addEventListener('click',function(){ EXAMUP.del(e); });
  if(window.EXAMUP) EXAMUP.prefetch(e);
}

function viewExamHandouts(){
  setTab('exams'); setCrumb('الملازم');
  var docs=EXAM.docs();
  var body='';
  if(!docs.length){
    body='<div class="card"><div class="empty">مفيش ملازم لسه — ارفع ملزمة من زرار «+ إضافة» فوق.</div></div>';
  }else{
    var byG={};
    docs.forEach(function(d){ (byG[d.grade]=byG[d.grade]||[]).push(d); });
    body=Object.keys(byG).map(function(g){
      return '<div class="tiny mut" style="margin:10px 2px 6px;font-weight:700">'+esc(EXAM_GRADE_AR[g]||g)+'</div>'
        +'<div class="card">'+byG[g].map(function(d){
          return '<a class="exrow" href="#/exams/e/'+esc(d.id)+'">'
            +'<div class="t"><b>'+esc(examTitle(d))+'</b>'
            +'<small>'+esc(d.file&&/\.docx?$/i.test(d.file)?'Word':'PDF')+(d.bytes?' · '+Math.round(d.bytes/1024)+' كيلو':'')+(d.term?' · '+(d.term===1?'الترم الأول':'الترم الثاني'):'')+'</small></div>'
            +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
        }).join('')+'</div>';
    }).join('');
  }
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">الملازم</h1>'
    +'<div class="page-sub">'+EXAM.ar(docs.length)+' ملزمة · ارفعها من جهازك وافتحها أو ابعتها من أي جهاز</div></div></div>'
    +examSeg('handouts')
    +'<button class="btn btn-block" id="exadd2" style="margin-bottom:10px">+ إضافة ملزمة من جهازك</button>'
    +body;
  examSegWire();
  var add=document.getElementById('exadd2'); if(add) add.addEventListener('click',function(){ EXAMUP.addSheet('handout'); });
}


function viewExamReviews(type){
  setTab('exams'); setCrumb('مراجعات');
  type=type||'months';
  var TYPES=[['months','شهور'],['night','ليلة امتحان'],['general','عام']];
  var all=EXAM.reviews();
  var list=all.filter(function(d){ return (d.revType||'months')===type; });
  var sub='<div class="exseg" style="margin-bottom:12px">'+TYPES.map(function(p){
      var n=all.filter(function(d){ return (d.revType||'months')===p[0]; }).length;
      return '<button data-rev="'+p[0]+'" aria-pressed="'+(type===p[0])+'">'+p[1]+'</button>';
    }).join('')+'</div>';
  var body=list.length
    ? '<div class="card">'+list.map(function(d){
        return '<a class="exrow" href="#/exams/e/'+esc(d.id)+'">'
          +'<div class="t"><b>'+esc(examTitle(d))+'</b>'
          +'<small>'+esc(d.file&&/\.docx?$/i.test(d.file)?'Word':'PDF')+(d.bytes?' · '+Math.round(d.bytes/1024)+' كيلو':'')+(d.term?' · '+(d.term===1?'الترم الأول':'الترم الثاني'):'')+'</small></div>'
          +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
      }).join('')+'</div>'
    : '<div class="card"><div class="empty">مفيش مراجعات هنا لسه — ارفع واحدة من الزرار فوق.</div></div>';
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">مراجعات</h1>'
    +'<div class="page-sub">'+EXAM.ar(all.length)+' مراجعة · شهور / ليلة امتحان / عام</div></div></div>'
    +examSeg('reviews')+sub
    +'<button class="btn btn-block" id="exadd3" style="margin-bottom:10px">+ إضافة مراجعة من جهازك</button>'
    +body;
  examSegWire();
  $$('[data-rev]').forEach(function(b){ b.addEventListener('click',function(){ location.hash='#/exams/reviews/'+b.dataset.rev; }); });
  var add=document.getElementById('exadd3'); if(add) add.addEventListener('click',function(){ EXAMUP.addSheet('review'); });
}

function viewExams(parts){
  parts=parts||[];
  if(parts[0]==='packs') return viewExamBanks();
  if(parts[0]==='handouts') return viewExamHandouts();
  if(parts[0]==='reviews') return viewExamReviews(parts[1]||'months');
  if(parts[0]==='assess') return viewExamAssess(parts[1],parts[2]);
  if(parts[0]==='pack'&&parts[1]) return viewExamBanks();
  if(parts[0]==='e'&&parts[1]) return viewExamDetail(parts[1]);
  if(parts[0]==='s'&&parts[1]) return viewExamStage(parts[1]);
  if(parts[0]==='g'&&parts[1]) return viewExamGrade(parts[1]);
  if(parts[0]==='u'&&parts[1]&&parts[2]) return viewExamUnit(parts[1],parts[2]);
  return viewExamHome();
}


function examSeg(cur){
  var n=EXAM.of().length, d=EXAM.docs().length, rv=EXAM.reviews().length, bn=EXAM.banks().length, as=EXAM.assess().length;
  return '<div class="exseg" style="margin-bottom:12px">'
    +'<button data-seg="exams" aria-pressed="'+(cur==='exams')+'">الامتحانات · '+EXAM.ar(n)+'</button>'
    +'<button data-seg="handouts" aria-pressed="'+(cur==='handouts')+'">الملازم'+(d?' · '+EXAM.ar(d):'')+'</button>'
    +'<button data-seg="assess" aria-pressed="'+(cur==='assess')+'">التقييمات'+(as?' · '+EXAM.ar(as):'')+'</button>'
    +'<button data-seg="reviews" aria-pressed="'+(cur==='reviews')+'">مراجعات'+(rv?' · '+EXAM.ar(rv):'')+'</button>'
    +'<button data-seg="packs" aria-pressed="'+(cur==='packs')+'">بنوك الأسئلة'+(bn?' · '+EXAM.ar(bn):'')+'</button>'
    +'</div>';
}
function examSegWire(){
  $$('[data-seg]').forEach(function(b){
    b.addEventListener('click',function(){
      var to=b.dataset.seg;
      location.hash = (to==='packs'?'#/exams/packs':(to==='handouts'?'#/exams/handouts':(to==='reviews'?'#/exams/reviews':(to==='assess'?'#/exams/assess':'#/exams'))));
    });
  });
}

/* ============================================================
   التقييمات — مرحلة ← صف بس (مفيش وحدات ولا دروس)، الملفات على مستوى الصف.
   ============================================================ */
function examAssessRow(d){
  return '<a class="exrow" href="#/exams/e/'+esc(d.id)+'">'
    +'<div class="t"><b>'+esc(examTitle(d))+'</b>'
    +'<small>'+esc(d.file&&/\.docx?$/i.test(d.file)?'Word':'PDF')+(d.bytes?' · '+Math.round(d.bytes/1024)+' كيلو':'')+(d.term?' · '+(d.term===1?'الترم الأول':'الترم الثاني'):'')+'</small></div>'
    +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
}
function viewExamAssess(stage,grade){
  setTab('exams');
  var all=EXAM.assess();
  if(!stage){
    setCrumb('التقييمات');
    var byS={};
    all.forEach(function(d){ (byS[d.stage]=byS[d.stage]||[]).push(d); });
    var stages=Object.keys(byS).sort(function(a,b){ return (EXAM_STAGE_ORDER[a]||9)-(EXAM_STAGE_ORDER[b]||9); });
    view.innerHTML=''
      +'<div class="page-head"><div><h1 class="page-title">التقييمات</h1>'
      +'<div class="page-sub">'+EXAM.ar(all.length)+' تقييم · مرحلة ← صف</div></div></div>'
      +examSeg('assess')
      +'<button class="btn btn-block" id="exadd5" style="margin-bottom:10px">+ إضافة تقييم من جهازك</button>'
      +(stages.length?stages.map(function(st){
          var items=byS[st], grades={};
          items.forEach(function(d){ grades[d.grade]=(grades[d.grade]||0)+1; });
          var gnames=Object.keys(grades).sort(function(a,b){ return (EXAM_GRADE_ORDER[a]||9)-(EXAM_GRADE_ORDER[b]||9); })
            .map(function(g){ return EXAM_GRADE_AR[g]||g; }).join(' · ');
          return '<a class="card gcard" href="#/exams/assess/'+st+'">'
            +'<div class="gcount"><b>'+EXAM.ar(items.length)+'</b><small>تقييم</small></div>'
            +'<div class="gmain"><div class="gname">'+esc(EXAM_STAGE_AR[st]||st)+'</div>'
            +'<div class="gmeta"><span>'+esc(gnames)+'</span></div></div>'
            +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
        }).join('')
        :'<div class="card"><div class="empty">مفيش تقييمات لسه — ارفع تقييم من زرار «+ إضافة» فوق.</div></div>');
    examSegWire();
    var add=document.getElementById('exadd5'); if(add) add.addEventListener('click',function(){ EXAMUP.addSheet('assessment'); });
    return;
  }
  if(!grade){
    setCrumb('التقييمات · '+(EXAM_STAGE_AR[stage]||stage));
    var items=all.filter(function(d){ return d.stage===stage; });
    var grades={};
    items.forEach(function(d){ grades[d.grade]=(grades[d.grade]||0)+1; });
    var gs=Object.keys(grades).sort(function(a,b){ return (EXAM_GRADE_ORDER[a]||9)-(EXAM_GRADE_ORDER[b]||9); });
    view.innerHTML=''
      +'<div class="page-head"><div><h1 class="page-title">'+esc(EXAM_STAGE_AR[stage]||stage)+'</h1>'
      +'<div class="page-sub">'+EXAM.ar(items.length)+' تقييم</div></div></div>'
      +examNav([['المكتبة','#/exams'],['التقييمات','#/exams/assess'],[EXAM_STAGE_AR[stage]||stage,'']])
      +(gs.length?gs.map(function(g){
          return '<a class="card gcard" href="#/exams/assess/'+stage+'/'+g+'">'
            +'<div class="gcount"><b>'+EXAM.ar(grades[g])+'</b><small>تقييم</small></div>'
            +'<div class="gmain"><div class="gname">'+esc(EXAM_GRADE_AR[g]||g)+'</div></div>'
            +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
        }).join('')
        :'<div class="empty">مفيش تقييمات هنا.</div>');
    return;
  }
  setCrumb((EXAM_GRADE_AR[grade]||grade)+' · التقييمات');
  var list=all.filter(function(d){ return d.stage===stage && d.grade===grade; });
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">'+esc(EXAM_GRADE_AR[grade]||grade)+'</h1>'
    +'<div class="page-sub">'+EXAM.ar(list.length)+' تقييم</div></div></div>'
    +examNav([['المكتبة','#/exams'],['التقييمات','#/exams/assess'],[EXAM_STAGE_AR[stage]||stage,'#/exams/assess/'+stage],[EXAM_GRADE_AR[grade]||grade,'']])
    +(list.length?'<div class="card">'+list.map(examAssessRow).join('')+'</div>'
      :'<div class="card"><div class="empty">مفيش تقييمات هنا لسه.</div></div>');
}

/* ============================================================
   بنوك الأسئلة — تاب جوّه مكتبة الامتحانات
   رفع ملفات (PDF / Word) زي الملازم بالظبط، بنفس الفورم والتصنيف والبحث.
   الملفات بتترفع على درايف في فولدر «Infinity Library».
   ============================================================ */
function viewExamBanks(){
  setTab('exams'); setCrumb('بنوك الأسئلة');
  var docs=EXAM.banks();
  var body='';
  if(!docs.length){
    body='<div class="card"><div class="empty">مفيش بنوك أسئلة لسه — ارفع بنك من زرار «+ إضافة» فوق.</div></div>';
  }else{
    var byG={};
    docs.forEach(function(d){ (byG[d.grade]=byG[d.grade]||[]).push(d); });
    body=Object.keys(byG).sort(function(a,b){ return (EXAM_GRADE_ORDER[a]||9)-(EXAM_GRADE_ORDER[b]||9); }).map(function(g){
      return '<div class="tiny mut" style="margin:10px 2px 6px;font-weight:700">'+esc(EXAM_GRADE_AR[g]||g)+'</div>'
        +'<div class="card">'+byG[g].map(function(d){
          return '<a class="exrow" href="#/exams/e/'+esc(d.id)+'">'
            +'<div class="t"><b>'+esc(examTitle(d))+'</b>'
            +'<small>'+esc(d.file&&/\.docx?$/i.test(d.file)?'Word':'PDF')+(d.bytes?' · '+Math.round(d.bytes/1024)+' كيلو':'')+(d.term?' · '+(d.term===1?'الترم الأول':'الترم الثاني'):'')+'</small></div>'
            +'<svg class="chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>';
        }).join('')+'</div>';
    }).join('');
  }
  view.innerHTML=''
    +'<div class="page-head"><div><h1 class="page-title">بنوك الأسئلة</h1>'
    +'<div class="page-sub">'+EXAM.ar(docs.length)+' بنك · ارفعه من جهازك وافتحه أو ابعته من أي جهاز</div></div></div>'
    +examSeg('packs')
    +'<button class="btn btn-block" id="exadd4" style="margin-bottom:10px">+ إضافة بنك أسئلة من جهازك</button>'
    +body;
  examSegWire();
  var add=document.getElementById('exadd4'); if(add) add.addEventListener('click',function(){ EXAMUP.addSheet('bank'); });
}
