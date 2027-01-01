/* ============================================================
   مكتبة الامتحانات — رفع امتحان من الجهاز + إرسال الملف
   - الملفات تترفع على Google Drive (فولدر «Infinity Exams») بصلاحية drive.file.
   - فهرس الامتحانات المرفوعة في ملف JSON على نفس الفولدر + كاش في المتصفح.
   - مفيش أي لمس لبيانات الطلبة/الحضور/الدرجات ولا لمفاتيح التخزين الموجودة.
   ============================================================ */
var EXAMUP=(function(){
  var FOLDER='Infinity Library', OLD='Infinity Exams', INDEX='infinity-exams-index.json', LS='infinity.examsUp', LSID='infinity.examsUpIds';
  var list=[], ids={folder:'',index:''}, loaded=false, busy=false, blobs={}, drvMap={};
  var GRADE_STAGE={primary6:'primary',prep1:'prep',prep2:'prep',prep3:'prep',sec1:'secondary'};
  var GRADE_AR={primary6:'سادسة ابتدائي',prep1:'أولى إعدادي',prep2:'تانية إعدادي',prep3:'تالتة إعدادي',sec1:'أولى ثانوي'};
  var SEC={exam:'الامتحانات',handout:'الملازم',review:'مراجعات',bank:'بنوك الأسئلة',assessment:'التقييمات'};
  var STAGE_AR={primary:'ابتدائي',prep:'إعدادي',secondary:'ثانوي'};
  var REV_AR={months:'شهور',night:'ليلة الامتحان',general:'عام'};
  var folders={}, FLS='infinity.examsFolders', TREEKEY='infinity.examsTree';

  function ar(n){ return String(n).replace(/[0-9]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function num(s){ var m=String(s||'').replace(/[٠-٩]/g,function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).match(/\d+/); return m?+m[0]:0; }
  function loadLocal(){
    try{ list=JSON.parse(localStorage.getItem(LS)||'[]')||[]; }catch(e){ list=[]; }
    try{ var j=JSON.parse(localStorage.getItem(LSID)||'{}'); ids.folder=j.folder||''; ids.index=j.index||''; }catch(e){}
    try{ folders=JSON.parse(localStorage.getItem(FLS)||'{}')||{}; }catch(e){ folders={}; }
    try{ var c=JSON.parse(localStorage.getItem('infinity.examsCtl')||'{}'); hidden=c.hidden||[]; metaOv=c.meta||{}; repl=c.replace||{}; }catch(e){}
    publish();
  }
  function saveLocal(){
    try{ localStorage.setItem(LS,JSON.stringify(list)); }catch(e){}
    try{ localStorage.setItem(LSID,JSON.stringify(ids)); }catch(e){}
    try{ localStorage.setItem('infinity.examsCtl',JSON.stringify({hidden:hidden,meta:metaOv,replace:repl})); }catch(e){}
    try{ localStorage.setItem(FLS,JSON.stringify(folders)); }catch(e){}
  }
  function publish(){ window.EXAM_UP=list.slice(); }

  /* ---------- Drive ---------- */
  function token(mode){ return Sync.getToken(mode||'silent'); }
  async function dapi(path,opts){
    opts=opts||{};
    var t=await token(opts.mode);
    var o={method:opts.method||'GET',headers:Object.assign({},opts.headers||{},{Authorization:'Bearer '+t})};
    if(opts.body) o.body=opts.body;
    var r=await fetch('https://www.googleapis.com'+path,o);
    if(r.status===401){ t=await token('user'); o.headers.Authorization='Bearer '+t; r=await fetch('https://www.googleapis.com'+path,o); }
    if(!r.ok) throw new Error('Drive '+r.status);
    return r;
  }
  async function ensureFolder(){
    if(ids.folder) return ids.folder;
    var names=[FOLDER,OLD];
    for(var i=0;i<names.length;i++){
      var q=encodeURIComponent("name='"+names[i]+"' and mimeType='application/vnd.google-apps.folder' and trashed=false");
      var r=await dapi('/drive/v3/files?q='+q+'&fields=files(id,name)&pageSize=5');
      var j=await r.json();
      var f=(j.files||[])[0];
      if(f){ ids.folder=f.id; saveLocal(); return f.id; }
    }
    var c=await dapi('/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:FOLDER,mimeType:'application/vnd.google-apps.folder'})});
    var cj=await c.json(); ids.folder=cj.id; saveLocal(); return cj.id;
  }

  /* ---------- شجرة الفولدرات: <القسم>/<المرحلة>/<الصف>/<الترم>/[<الوحدة>|<نوع المراجعة>] ---------- */
  function pathFor(rec){
    var segs=[];
    segs.push(SEC[rec.kind]||SEC.exam);
    segs.push(STAGE_AR[rec.stage]||'ابتدائي');
    segs.push(GRADE_AR[rec.grade]||String(rec.grade||''));
    segs.push(rec.term===2?'الترم الثاني':'الترم الأول');
    if(!rec.kind||rec.kind==='exam'){ segs.push('الوحدة '+ar(rec.unitNo||1)); }
    else if(rec.kind==='review'){ segs.push(REV_AR[rec.revType]||REV_AR.months); }
    return segs;
  }
  async function ensureChild(parentId,name){
    var key=parentId+'/'+name;
    if(folders[key]) return folders[key];
    var safe=String(name).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    var q=encodeURIComponent("name='"+safe+"' and '"+parentId+"' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false");
    var r=await dapi('/drive/v3/files?q='+q+'&fields=files(id,name)&pageSize=5');
    var j=await r.json(); var f=(j.files||[])[0];
    if(f){ folders[key]=f.id; saveLocal(); return f.id; }
    var c=await dapi('/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:String(name),mimeType:'application/vnd.google-apps.folder',parents:[parentId]})});
    var cj=await c.json(); folders[key]=cj.id; saveLocal(); return cj.id;
  }
  async function ensureTree(rec){
    var root=await ensureFolder();
    var segs=pathFor(rec||{}), cur=root;
    for(var i=0;i<segs.length;i++){ if(!segs[i]) continue; cur=await ensureChild(cur,segs[i]); }
    return cur;
  }
  async function findIndex(folderId){
    if(ids.index) return ids.index;
    var q=encodeURIComponent("name='"+INDEX+"' and '"+folderId+"' in parents and trashed=false");
    var r=await dapi('/drive/v3/files?q='+q+'&fields=files(id,name)&pageSize=5');
    var j=await r.json(); var f=(j.files||[])[0];
    if(f){ ids.index=f.id; saveLocal(); }
    return f?f.id:'';
  }
  async function pull(){
    try{
      var folderId=await ensureFolder();
      var id=await findIndex(folderId);
      if(!id) return;
      var r=await dapi('/drive/v3/files/'+id+'?alt=media');
      var j=await r.json();
      if(j&&Array.isArray(j.files)){ list=j.files; saveLocal(); publish(); loaded=true; }
      if(j&&j.drive){ drvMap=j.drive; }
      if(j&&Array.isArray(j.hidden)) hidden=j.hidden;
      if(j&&j.meta) metaOv=j.meta;
      if(j&&j.replace) repl=j.replace;
      if(j&&j.folders) folders=j.folders;
      applyIndex();
    }catch(e){ /* اتصال أو صلاحية — بنكمل بالكاش المحلي */ }
  }
  async function push(){
    var folderId=await ensureFolder();
    var id=await findIndex(folderId);
    var body=JSON.stringify({v:2,updatedAt:new Date().toISOString(),files:list,drive:drvMap,hidden:hidden,meta:metaOv,replace:repl});
    if(id){
      await dapi('/upload/drive/v3/files/'+id+'?uploadType=media',{method:'PATCH',mode:'user',
        headers:{'Content-Type':'application/json'},body:body});
      return;
    }
    var form=new FormData();
    form.append('metadata',new Blob([JSON.stringify({name:INDEX,parents:[folderId]})],{type:'application/json'}));
    form.append('file',new Blob([body],{type:'application/json'}));
    var r=await dapi('/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',mode:'user',body:form});
    var j=await r.json(); ids.index=j.id; saveLocal();
  }
  async function uploadPdf(file,folderId){
    var form=new FormData();
    form.append('metadata',new Blob([JSON.stringify({name:file.name,parents:[folderId]})],{type:'application/json'}));
    form.append('file',file);
    var r=await dapi('/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,name',{method:'POST',mode:'user',body:form});
    return await r.json();
  }
  async function driveBlob(id){
    if(blobs['d:'+id]) return blobs['d:'+id];
    var r=await dapi('/drive/v3/files/'+id+'?alt=media');
    var b=await r.blob(); blobs['d:'+id]=b; return b;
  }

  /* ---------- إضافة امتحان ---------- */
  function suggestTitle(name){
    return String(name||'').replace(/\.(pdf|docx?)$/i,'').replace(/[_\-]+/g,' ').replace(/\s+/g,' ').trim();
  }
  function sheet(html){
    var w=document.createElement('div');
    w.id='examup-wrap';
    w.style.cssText='position:fixed;inset:0;z-index:200;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,25,22,.45)';
    w.innerHTML='<div style="background:var(--card,#fff);width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:16px 14px calc(16px + env(safe-area-inset-bottom));max-height:92vh;overflow:auto">'+html+'</div>';
    w.addEventListener('click',function(ev){ if(ev.target===w) close(); });
    document.body.appendChild(w);
    return w;
  }
  function close(){ var w=document.getElementById('examup-wrap'); if(w) w.remove(); }

  function addSheet(kind){
    kind=(kind==='review'||kind==='handout'||kind==='bank'||kind==='assessment')?kind:'exam';
    var grades=Object.keys(GRADE_AR);
    var html=''
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
      +'<b style="font-size:15px">'+(kind==='assessment'?'إضافة تقييم للمكتبة':(kind==='bank'?'إضافة بنك أسئلة للمكتبة':(kind==='review'?'إضافة مراجعة للمكتبة':(kind==='handout'?'إضافة ملزمة للمكتبة':'إضافة امتحان للمكتبة'))))+'</b>'
      +'<button class="btn sm btn-ghost" id="exup-x">إغلاق</button></div>'
      +'<label class="tiny mut">الملف (PDF أو Word)</label>'
      +'<input id="exup-file" type="file" accept="application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:block;width:100%;margin:6px 0 12px;font-size:13px">'
      +(kind==='review'?'<label class="tiny mut">نوع المراجعة</label>'
        +'<select id="exup-rev" style="width:100%;margin:6px 0 12px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
        +'<option value="months">مراجعة شهور</option><option value="night">ليلة الامتحان</option><option value="general">مراجعة عامة</option></select>':'')
      +'<label class="tiny mut">العنوان</label>'
      +'<input id="exup-title" class="input" type="text" style="width:100%;margin:6px 0 12px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit" placeholder="اسم الامتحان">'
      +(kind==='assessment'?'<label class="tiny mut">المرحلة</label>'
        +'<select id="exup-stage" style="width:100%;margin:6px 0 12px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
        +'<option value="primary">ابتدائي</option><option value="prep" selected>إعدادي</option><option value="secondary">ثانوي</option></select>':'')
      +'<div style="display:flex;gap:8px;margin-bottom:12px">'
      +'<div style="flex:1"><label class="tiny mut">الصف</label>'
      +'<select id="exup-grade" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
      +grades.map(function(g){ return '<option value="'+g+'">'+GRADE_AR[g]+'</option>'; }).join('')+'</select></div>'
      +'<div style="flex:1"><label class="tiny mut">الترم</label>'
      +'<select id="exup-term" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
      +'<option value="1">الأول</option><option value="2">الثاني</option></select></div></div>'
      +'<div id="exup-examfields" style="display:'+((kind==='exam')?'flex':'none')+';gap:8px;margin-bottom:12px">'
      +'<div style="flex:1"><label class="tiny mut">الوحدة (رقم)</label>'
      +'<input id="exup-unit" type="number" min="1" max="12" value="1" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit"></div>'
      +'<div style="flex:1"><label class="tiny mut">الدروس</label>'
      +'<input id="exup-lessons" type="text" placeholder="١-٢" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit"></div></div>'
      +'<div id="exup-msg" class="tiny mut" style="margin-bottom:10px;line-height:1.7"></div>'
      +'<button class="btn btn-block" id="exup-go">ارفع وأضف للمكتبة</button>'
      +'<div class="tiny mut" style="margin-top:8px;line-height:1.7">الملف بيترفع على جوجل درايف بتاعك في فولدر «Infinity Exams»، وبيبان على أي جهاز داخل بنفس الحساب.</div>';
    sheet(html);
    var $id=function(i){ return document.getElementById(i); };
    $id('exup-x').onclick=close;
    if(kind==='assessment'){
      var stSel=$id('exup-stage'), gSel=$id('exup-grade');
      var byStage={primary:['primary6'],prep:['prep1','prep2','prep3'],secondary:['sec1']};
      function syncGrades(){
        var keep=byStage[stSel.value]||[];
        gSel.innerHTML=keep.map(function(g){ return '<option value="'+g+'">'+GRADE_AR[g]+'</option>'; }).join('');
      }
      stSel.addEventListener('change',syncGrades);
      syncGrades();
    }
    $id('exup-file').addEventListener('change',function(){
      var f=this.files&&this.files[0]; if(f&&!$id('exup-title').value) $id('exup-title').value=suggestTitle(f.name);
    });
    $id('exup-go').addEventListener('click',async function(){
      var btn=this, f=$id('exup-file').files&&$id('exup-file').files[0];
      var msg=$id('exup-msg');
      function say(t){ msg.innerHTML=t; }
      if(!f){ say('اختار ملف PDF الأول.'); return; }
      if(f.size>25*1024*1024){ say('الملف أكبر من ٢٥ ميجا — صغّره الأول.'); return; }
      btn.disabled=true; btn.textContent='بيرفع…';
      try{
        await token('user');
      }catch(e){
        say('محتاج تدخل بحساب جوجل الأول عشان الملف يترفع.<br><button class="btn sm" id="exup-auth">أكّد الدخول بجوجل</button>');
        var ab=$id('exup-auth'); if(ab) ab.onclick=async function(){ try{ await Sync.connect(); say('دخلت — دوس «ارفع» تاني.'); btn.disabled=false; btn.textContent='ارفع وأضف للمكتبة'; }catch(err){ say('مقدرتش أدخل: '+(err&&err.message||'')); } };
        btn.disabled=false; btn.textContent='ارفع وأضف للمكتبة'; return;
      }
      try{
        var unitNo=(kind==='exam')?Math.max(1,num($id('exup-unit').value)||1):0;
        var lessons=(kind==='exam')?$id('exup-lessons').value.trim():'';
        var grade=$id('exup-grade').value, term=+$id('exup-term').value;
        var revType=(kind==='review'?($id('exup-rev')?$id('exup-rev').value:'months'):'');
        say('بيجهّز فولدر المكتبة على درايف…');
        var folderId=await ensureTree({kind:kind,stage:GRADE_STAGE[grade]||'prep',grade:grade,term:term,unitNo:unitNo,revType:revType});
        say('بيرفع الملف على درايف…');
        var up=await uploadPdf(f,folderId);
        var rec={
          id:'up-'+up.id,
          stage:GRADE_STAGE[grade]||'prep',
          grade:grade, term:term,
          kind:kind,
          unitKey:(kind==='exam'?'unit'+unitNo:'doc'), unitNo:unitNo,
          revType:revType,
          unitLabel:(kind==='exam'?('الوحدة '+ar(unitNo)):''),
          lessons:lessons?String(lessons).split(/[^\d٠-٩]+/).filter(Boolean):[],
          lessonsLabel:lessons?('دروس '+ar(lessons)):'',
          topic:'', title_ar:$id('exup-title').value.trim()||suggestTitle(f.name), kindLabel:(kind==='assessment'?'تقييم':(kind==='bank'?'بنك أسئلة':(kind==='handout'?'ملزمة':(kind==='review'?'مراجعة':'امتحان')))),
          title:'', file:up.webViewLink||('https://drive.google.com/file/d/'+up.id+'/view'),
          driveId:up.id, origin:'uploaded', addedAt:new Date().toISOString(), bytes:f.size
        };
        list=list.filter(function(x){ return x.id!==rec.id; }).concat([rec]);
        saveLocal(); publish();
        say('بيسجّل في فهرس المكتبة…');
        try{ await push(); }catch(e){ say('الملف اترفع بس الفهرس مش اتسجل على درايف — هيبان على الجهاز ده بس لحد ما النت يرجع.'); }
        close();
        if(typeof toast==='function') toast('اتضاف للمكتبة');
        if(typeof route==='function') route();
      }catch(e){
        say('مقدرتش أرفع الملف: '+((e&&e.message)||'')+'<br>اتأكد من النت والصلاحية وجرب تاني.');
        btn.disabled=false; btn.textContent='ارفع وأضف للمكتبة';
      }
    });
  }

  /* ---------- إرسال ---------- */
  function prefetch(e){
    if(!e) return;
    if(e.driveId){ driveBlob(e.driveId).catch(function(){}); return; }
    if(blobs['s:'+e.id]) return;
    fetch(e.file).then(function(r){ return r.ok?r.blob():null; }).then(function(b){ if(b) blobs['s:'+e.id]=b; }).catch(function(){});
  }
  async function blobOf(e){
    if(e.driveId) return await driveBlob(e.driveId);
    if(blobs['s:'+e.id]) return blobs['s:'+e.id];
    var r=await fetch(e.file); if(!r.ok) throw new Error('fetch '+r.status);
    var b=await r.blob(); blobs['s:'+e.id]=b; return b;
  }
  function waBtn(e){
    return '<a class="btn btn-ghost btn-block" style="margin-top:8px" href="https://wa.me/?text='+encodeURIComponent(examTitle(e))+'" target="_blank" rel="noopener">افتح واتساب وابعت</a>';
  }
  async function share(e){
    var name=(examTitle(e)||'exam')+'.pdf';
    var btn=document.getElementById('exsend');
    /* الملف لو جاهز في الكاش: نشارك فورًا جوه نفس ضغطة المستر — من غير أي انتظار (مفيش popup) */
    var cached = e.driveId ? blobs['d:'+e.driveId] : blobs['s:'+e.id];
    if(cached){
      try{
        var f0=new File([cached],name,{type:'application/pdf'});
        if(navigator.canShare && navigator.canShare({files:[f0]})){ await navigator.share({files:[f0],title:examTitle(e)}); return; }
      }catch(err0){ if(err0&&err0.name==='AbortError') return; }
    }
    try{
      var blob=cached||await blobOf(e);
      var file=new File([blob],name,{type:'application/pdf'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        try{ await navigator.share({files:[file],title:examTitle(e)}); return; }
        catch(err){ if(err&&err.name==='AbortError') return; }
      }
      var url=URL.createObjectURL(blob);
      var a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); },5000);
      var box=document.getElementById('exsharewa');
      if(!box){
        box=document.createElement('div'); box.id='exsharewa';
        if(btn&&btn.parentNode) btn.parentNode.insertBefore(box,btn.nextSibling);
        else document.body.appendChild(box);
      }
      box.innerHTML=waBtn(e);
      if(typeof toast==='function') toast('الملف اتحمّل — دوس «افتح واتساب» وابعته');
    }catch(err){
      if(btn){ btn.disabled=false; }
      if(typeof toast==='function') toast('مش قادر أجهّز الملف — جرّب «تحميل الملف»');
    }
  }


  /* ---------- تحكم كامل: حذف / استبدال / تعديل تصنيف ---------- */
  var hidden=[], metaOv={}, repl={};

  function applyIndex(){
    var files=((window.EXAMS_DATA||{}).files)||[];
    files.concat(list).forEach(function(e){
      if(hidden.indexOf(e.id)>=0) e.__hidden=true; else e.__hidden=false;
      var m=metaOv[e.id];
      if(m){
        if(m.title_ar) e.title_ar=m.title_ar;
        if(m.grade){ e.grade=m.grade; }
        if(m.term) e.term=+m.term;
        if(m.unitNo){ e.unitNo=+m.unitNo; e.unitKey='unit'+m.unitNo; e.unitLabel='الوحدة '+ar(m.unitNo); }
        if(typeof m.lessonsLabel==='string'){ e.lessonsLabel=m.lessonsLabel; e.lessons=String(m.lessonsLabel).split(/[^\d٠-٩]+/).filter(Boolean); }
      }
      var r=repl[e.id];
      if(r){ e.file=r.link; e.driveId=r.driveId; e.driveLink=r.link; e.bytes=r.bytes||e.bytes; e.replaced=true; }
    });
  }
  function rerender(){ applyIndex(); if(typeof route==='function') route(); }

  function confirmDo(title,hint,label,fn){
    if(typeof confirmSheet==='function'){ confirmSheet({title:title,hint:hint,message:'',confirmLabel:label,onConfirm:fn}); }
    else if(window.confirm(title)){ fn(); }
  }

  async function del(rec){
    if(!rec) return;
    confirmDo('حذف من المكتبة','هيتشال من المكتبة'+(rec.driveId?' ومن درايفك':'')+' — مش هينفع ترجّعه.','احذف',async function(){
      try{
        if(rec.driveId){ try{ await dapi('/drive/v3/files/'+rec.driveId,{method:'DELETE',mode:'user'}); }catch(e){} }
        if(String(rec.id).indexOf('up-')===0){ list=list.filter(function(x){ return x.id!==rec.id; }); }
        else { hidden.push(rec.id); }
        saveLocal(); publish(); applyIndex();
        try{ await push(); }catch(e){}
        if(typeof toast==='function') toast('اتحذف من المكتبة');
        rerender();
      }catch(e){ if(typeof toast==='function') toast('مقدرتش أحذف — جرّب تاني'); }
    });
  }

  function pickFile(cb){
    var inp=document.createElement('input');
    inp.type='file'; inp.accept='application/pdf,.pdf,.docx';
    inp.style.display='none';
    inp.addEventListener('change',function(){ var f=inp.files&&inp.files[0]; if(f) cb(f); });
    document.body.appendChild(inp); inp.click();
  }

  function replaceFile(rec){
    if(!rec) return;
    confirmDo('استبدال الملف','اختار النسخة الجديدة — هيحل محل القديمة في نفس المكان.','اختار ملف',function(){
      pickFile(async function(f){
        try{
          if(typeof toast==='function') toast('بيرفع النسخة الجديدة…');
          var folderId=await ensureTree(rec);
          var up=await uploadPdf(f,folderId);
          var link=up.webViewLink||('https://drive.google.com/file/d/'+up.id+'/view');
          if(String(rec.id).indexOf('up-')===0){
            var r=list.filter(function(x){ return x.id===rec.id; })[0];
            if(r){ r.driveId=up.id; r.file=link; r.bytes=f.size; r.addedAt=new Date().toISOString(); }
          }else{
            repl[rec.id]={driveId:up.id,link:link,bytes:f.size,at:Date.now()};
          }
          saveLocal(); publish(); applyIndex();
          try{ await push(); }catch(e){}
          if(typeof toast==='function') toast('اتستبدل');
          rerender();
        }catch(e){ if(typeof toast==='function') toast('مقدرتش أرفع النسخة الجديدة'); }
      });
    });
  }

  function editMeta(rec){
    if(!rec) return;
    var grades=Object.keys(GRADE_AR);
    var html=''
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
      +'<b style="font-size:15px">تعديل التصنيف</b><button class="btn sm btn-ghost" id="exup-x">إغلاق</button></div>'
      +'<label class="tiny mut">العنوان</label>'
      +'<input id="ed-title" type="text" value="'+String(rec.title_ar||rec.title||'').replace(/"/g,'&quot;')+'" style="width:100%;margin:6px 0 12px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
      +'<div style="display:flex;gap:8px;margin-bottom:12px">'
      +'<div style="flex:1"><label class="tiny mut">الصف</label><select id="ed-grade" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
      +grades.map(function(g){ return '<option value="'+g+'"'+(g===rec.grade?' selected':'')+'>'+GRADE_AR[g]+'</option>'; }).join('')+'</select></div>'
      +'<div style="flex:1"><label class="tiny mut">الترم</label><select id="ed-term" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit">'
      +'<option value="1"'+(rec.term===1?' selected':'')+'>الأول</option><option value="2"'+(rec.term===2?' selected':'')+'>الثاني</option></select></div></div>'
      +((rec.kind&&rec.kind!=='exam')?'':'<div style="display:flex;gap:8px;margin-bottom:12px">'
        +'<div style="flex:1"><label class="tiny mut">الوحدة (رقم)</label><input id="ed-unit" type="number" min="1" max="12" value="'+(rec.unitNo||1)+'" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit"></div>'
        +'<div style="flex:1"><label class="tiny mut">الدروس</label><input id="ed-lessons" type="text" value="'+String(rec.lessonsLabel||'').replace(/"/g,'&quot;')+'" style="width:100%;margin-top:6px;padding:10px;border:1px solid var(--line,#e6e1d6);border-radius:10px;font:inherit"></div></div>')
      +'<button class="btn btn-block" id="ed-save">احفظ التعديل</button>';
    sheet(html);
    var $i=function(i){ return document.getElementById(i); };
    $i('exup-x').onclick=close;
    $i('ed-save').addEventListener('click',async function(){
      var patch={title_ar:$i('ed-title').value.trim(),grade:$i('ed-grade').value,term:+$i('ed-term').value};
      var u=$i('ed-unit'), l=$i('ed-lessons');
      if(u) patch.unitNo=Math.max(1,num(u.value)||1);
      if(l) patch.lessonsLabel=l.value.trim();
      if(String(rec.id).indexOf('up-')===0){
        var r=list.filter(function(x){ return x.id===rec.id; })[0];
        if(r){ r.title_ar=patch.title_ar||r.title_ar; r.grade=patch.grade; r.term=patch.term;
          if(patch.unitNo){ r.unitNo=patch.unitNo; r.unitKey='unit'+patch.unitNo; r.unitLabel='الوحدة '+ar(patch.unitNo); }
          if(typeof patch.lessonsLabel==='string'){ r.lessonsLabel=patch.lessonsLabel; r.lessons=patch.lessonsLabel.split(/[^\d٠-٩]+/).filter(Boolean); } }
      }else{
        metaOv[rec.id]=patch;
      }
      saveLocal(); publish(); applyIndex();
      close();
      try{ await push(); }catch(e){}
      if(typeof toast==='function') toast('اتحفظ التعديل');
      rerender();
    });
  }

  /* ---------- مزامنة أولية: رفع الامتحانات القديمة (٥١) على درايف مرة واحدة ---------- */
  var MIGKEY='infinity.examsMigrated';
  function migState(){ try{ return JSON.parse(localStorage.getItem(MIGKEY)||'{}'); }catch(e){ return {}; } }
  function migDone(){
    var m=migState();
    if(m.done) return true;
    if(m.at && (Date.now()-m.at)<86400000) return true;   /* محاولة واحدة في اليوم */
    return false;
  }
  function applyDrive(){ applyIndex(); }
  function applyDriveLegacy(){
    var files=((window.EXAMS_DATA||{}).files)||[];
    files.forEach(function(e){
      var d=drvMap[e.id];
      if(d&&!e.driveId){ e.driveId=d.id; e.driveLink=d.link||('https://drive.google.com/file/d/'+d.id+'/view'); }
    });
  }
  async function migrate(){
    if(migDone()) return;
    try{ if(!(Sync.auth&&Sync.auth().connected)) return; }catch(e){ return; }
    var files=((window.EXAMS_DATA||{}).files)||[];
    if(!files.length) return;
    var failed=0, folderId;
    try{ folderId=await ensureFolder(); }catch(e){ return; }
    for(var i=0;i<files.length;i++){
      var e=files[i];
      if(e.driveId){ drvMap[e.id]={id:e.driveId,link:e.driveLink}; continue; }
      try{
        var r=await fetch(e.file); if(!r.ok) throw new Error('f'+r.status);
        var blob=await r.blob();
        var nm=decodeURIComponent(e.file.split('/').pop());
        var target=folderId;
        try{ target=await ensureTree(e); }catch(err2){}
        var up=await uploadPdf(new File([blob],nm,{type:'application/pdf'}),target);
        e.driveId=up.id; e.driveLink=up.webViewLink||('https://drive.google.com/file/d/'+up.id+'/view');
        drvMap[e.id]={id:up.id,link:e.driveLink};
      }catch(err){ failed++; }
      if(i%4===3) await new Promise(function(res){ setTimeout(res,400); });
    }
    try{ await push(); }catch(err){}
    try{ localStorage.setItem(MIGKEY, JSON.stringify({done:failed===0,at:Date.now(),failed:failed})); }catch(err){}
  }

  /* ---------- نقل الملفات القديمة لشجرة الفولدرات (move مش نسخ) ---------- */
  function treeState(){ try{ return JSON.parse(localStorage.getItem(TREEKEY)||'{}'); }catch(e){ return {}; } }
  async function relocate(){
    var st=treeState();
    if(st.done) return;
    if(st.at && (Date.now()-st.at)<86400000) return;
    try{ if(!(Sync.auth&&Sync.auth().connected)) return; }catch(e){ return; }
    var items=list.filter(function(x){ return x.driveId; })
      .concat((((window.EXAMS_DATA||{}).files)||[]).filter(function(x){ return x.driveId; }));
    var moved=0, failed=0;
    for(var i=0;i<items.length;i++){
      var rec=items[i];
      try{
        var target=await ensureTree(rec);
        var r=await dapi('/drive/v3/files/'+rec.driveId+'?fields=id,parents',{mode:'user'});
        var j=await r.json();
        var ps=(j.parents||[]);
        if(!ps.length) continue;
        if(ps.length===1 && ps[0]===target) continue;
        await dapi('/drive/v3/files/'+rec.driveId+'?addParents='+target+'&removeParents='+ps.join(',')+'&fields=id,parents',{method:'PATCH',mode:'user'});
        moved++;
      }catch(err){ failed++; }
      if(i%3===2) await new Promise(function(res){ setTimeout(res,350); });
    }
    try{ localStorage.setItem(TREEKEY, JSON.stringify({done:failed===0,at:Date.now(),moved:moved,failed:failed})); }catch(err){}
  }

  /* ---------- boot ---------- */
  loadLocal();
  setTimeout(function(){
    try{ if(typeof Sync!=='undefined' && Sync.auth && Sync.auth().connected){ applyDrive(); pull().then(function(){ setTimeout(function(){ migrate().then(function(){ relocate(); },function(){ relocate(); }); },1200); }); } }catch(e){}
  },2500);

  return {list:function(){ return list; },addSheet:addSheet,migrate:migrate,relocate:relocate,ensureTree:ensureTree,pathFor:pathFor,pull:pull,driveOf:function(id){ return drvMap[id]||null; },del:del,replaceFile:replaceFile,editMeta:editMeta,share:share,prefetch:prefetch,pull:pull,close:close,
    stageOf:function(g){ return GRADE_STAGE[g]||'prep'; }};
})();
