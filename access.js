'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const get = (key, fallback) => {try {return JSON.parse(localStorage.getItem('sanad:access:'+key)) ?? fallback;} catch {return fallback;}};
  const save = (key, value) => {try{localStorage.setItem('sanad:access:'+key, JSON.stringify(value));return true;}catch{return false;}};
  const sayStatus = (id,msg) => {$(id).textContent=msg;};
  let ownedSpeech=null, recog=null, mode=null;
  function speak(text, status='a-read-status', rate=1, lang='ar-EG') {
    if(!text.trim()) {sayStatus(status,'اكتب نصًا أولًا.');return;}
    if(!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)){sayStatus(status,'النطق غير مدعوم على هذا المتصفح.');return;}
    if(ownedSpeech) {ownedSpeech=null; speechSynthesis.cancel();}
    const u=new SpeechSynthesisUtterance(text.trim()); u.lang=lang; u.rate=rate;
    const voices=speechSynthesis.getVoices(), langPrefix=lang.slice(0,2);
    const voice=voices.find(v=>v.lang.toLowerCase()===lang.toLowerCase()) || voices.find(v=>v.lang.toLowerCase().startsWith(langPrefix));
    if(voice)u.voice=voice;
    ownedSpeech=u;
    u.onend=()=>{if(ownedSpeech===u){ownedSpeech=null;sayStatus(status,'انتهت القراءة.');}};
    u.onerror=()=>{if(ownedSpeech===u){ownedSpeech=null;sayStatus(status,'تعذّر تشغيل القراءة؛ تحقق من أصوات الجهاز.');}};
    sayStatus(status,voice?'جارٍ النطق…':'جارٍ النطق؛ قد لا يتوفر صوت مطابق للغة على الجهاز.');
    try{speechSynthesis.speak(u);}catch{ownedSpeech=null;sayStatus(status,'تعذّر تشغيل النطق.');}
  }
  function stopSpeech(){if(ownedSpeech){ownedSpeech=null;speechSynthesis.cancel();}sayStatus('a-read-status','توقفت القراءة.');}
  const read=()=>speak($('a-text').value,'a-read-status',Number($('a-rate').value));
  const clock=()=>speak(new Intl.DateTimeFormat('ar-EG',{dateStyle:'full',timeStyle:'short'}).format(new Date()));
  const next=()=>speak(window.RafiqAccess?.nextDose() || 'افتح قسم مواعيد الدواء لإضافة مواعيدك.');
  $('a-read').onclick=read; $('a-stop').onclick=stopSpeech; $('a-clock').onclick=clock; $('a-next').onclick=next;
  $('a-file').onchange=async()=>{const f=$('a-file').files[0];if(!f)return;if(f.size>1000000){sayStatus('a-read-status','الحد الأقصى للملف 1 ميغابايت.');return;}try{$('a-text').value=await f.text();sayStatus('a-read-status','تم فتح الملف النصي.');}catch{sayStatus('a-read-status','تعذّر فتح الملف.');}};
  $('a-reply-speak').onclick=()=>speak($('a-reply').value,'a-reply-status');
  $('a-copy').onclick=async()=>{try{await navigator.clipboard.writeText([$('a-caption').value,$('a-reply').value].filter(Boolean).join('\n'));sayStatus('a-reply-status','تم نسخ النص.');}catch{sayStatus('a-reply-status','تعذّر النسخ تلقائيًا؛ حدّد النص وانسخه يدويًا.');}};
  $('a-clear').onclick=()=>{$('a-caption').value='';$('a-reply').value='';$('a-interim').textContent='';sayStatus('a-reply-status','تم مسح النص.');};
  function normalize(s){return s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\u064B-\u065F]/g,'').replace(/[.،؟!]/g,'').trim();}
  function command(text){const t=normalize(text); const cmds=[['الرئيسيه','home'],['الصفحه الرئيسيه','home'],['الوصول','access'],['مساعد الوصول','access'],['الاشاره','sign'],['مترجم الاشاره','sign'],['الدواء','meds'],['مواعيد الدواء','meds']];const found=cmds.find(([phrase])=>phrase===t || 'افتح '+phrase===t);if(found){location.hash='#/'+found[1];return 'تم فتح القسم المطلوب.';} if(['الوقت','اقرا الوقت','الساعه'].includes(t)){clock();return 'قراءة الوقت.';} if(['الجرعه القادمه','اقرا الجرعه القادمه'].includes(t)){next();return 'قراءة الجرعة القادمة.';} if(t==='اقرا النص'){read();return 'قراءة النص.';} if(['توقف','ايقاف'].includes(t)){stopSpeech();return 'إيقاف القراءة.';}return 'الأمر غير معروف. جرّب أحد الأوامر المكتوبة.';}
  function buttons(active){$('a-listen').disabled=active;$('a-command').disabled=active;$('a-listen-stop').disabled=!(active&&mode==='caption');$('a-command-stop').disabled=!(active&&mode==='command');}
  function start(kind){
    if(recog)return;
    const R=window.SpeechRecognition||window.webkitSpeechRecognition;
    const status=kind==='caption'?'a-listen-status':'a-command-status';
    if(!R){sayStatus(status,'التعرف الصوتي غير مدعوم هنا. يمكنك استخدام الكتابة أو تجربة Chrome على جهاز يدعمه.');return;}
    let r;try{r=new R();r.lang=kind==='caption'?$('a-lang').value:'ar-EG';r.continuous=kind==='caption';r.interimResults=kind==='caption';}catch{sayStatus(status,'تعذّر تهيئة الميكروفون.');return;}
    recog=r;mode=kind;buttons(true);let failed=false;
    r.onstart=()=>sayStatus(status,'الميكروفون يعمل الآن.');
    r.onresult=e=>{if(recog!==r)return;let interim='';for(let i=e.resultIndex;i<e.results.length;i++){let part=e.results[i][0].transcript;if(e.results[i].isFinal){if(kind==='caption'){$('a-caption').value+=($('a-caption').value?' ':'')+part.trim();}else{sayStatus(status,'سمعت: '+part+' — '+command(part));}}else interim+=part;}if(kind==='caption')$('a-interim').textContent=interim;};
    r.onerror=e=>{failed=true;sayStatus(status,({ 'not-allowed':'لم يُمنح إذن الميكروفون.','audio-capture':'لا يتوفر ميكروفون.','no-speech':'لم يُلتقط كلام. حاول مرة أخرى.','network':'تعذر الاتصال بخدمة التعرف.'}[e.error]||'توقف التعرف على الكلام.'));};
    r.onend=()=>{if(recog===r){recog=null;mode=null;buttons(false);$('a-interim').textContent='';if(!failed&&kind==='caption')sayStatus(status,'توقف الاستماع. يمكنك بدء جلسة أخرى.');}};
    try{r.start();sayStatus(status,'جارٍ طلب إذن الميكروفون…');}catch{recog=null;mode=null;buttons(false);sayStatus(status,'تعذّر تشغيل الميكروفون.');}
  }
  function stopRec(abort=false){if(recog){try{abort?recog.abort():recog.stop();}catch{}}}
  $('a-listen').onclick=()=>start('caption');$('a-command').onclick=()=>start('command');$('a-listen-stop').onclick=()=>stopRec();$('a-command-stop').onclick=()=>stopRec();
  window.addEventListener('hashchange',()=>{if(location.hash!=='#/access')stopRec(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRec(true);});
  const saved=get('card',null);if(saved && typeof saved.message==='string'){$('a-message').value=saved.message;$('a-contact').value=typeof saved.phone==='string'?saved.phone:'';}
  $('a-save-card').onclick=()=>sayStatus('a-card-status',save('card',{message:$('a-message').value,phone:$('a-contact').value})?'تم الحفظ على هذا الجهاز.':'تعذّر الحفظ المحلي.');
  $('a-delete-card').onclick=()=>{try{localStorage.removeItem('sanad:access:card');}catch{}$('a-message').value='من فضلك، أحتاج إلى مساعدتك. تواصل معي بطريقة واضحة ومناسبة.';$('a-contact').value='';sayStatus('a-card-status','تم مسح البيانات من البطاقة.');};
  const dlg=$('a-card-dialog');
  $('a-show-card').onclick=()=>{const message=$('a-message').value.trim()||'من فضلك، أحتاج إلى مساعدتك.';const phone=$('a-contact').value.trim();$('a-card-message').textContent=message;$('a-card-phone').textContent=phone?'رقم الشخص الموثوق: '+phone:'';const valid=/^\+?[\d\s()-]{5,25}$/.test(phone);$('a-call').hidden=!valid;if(valid)$('a-call').href='tel:'+phone.replace(/[^\d+]/g,'');else $('a-call').removeAttribute('href');dlg.showModal();};
  $('a-card-close').onclick=()=>dlg.close();$('a-card-speak').onclick=()=>speak($('a-card-message').textContent,'a-card-status');
  function visual(on){document.documentElement.dataset.visualAlert=on?'on':'off';$('a-visual').checked=on;}
  visual(get('visual',true)!==false);$('a-visual').onchange=()=>{visual($('a-visual').checked);save('visual',$('a-visual').checked);};
  $('a-visual-test').onclick=()=>{if($('a-test-banner')){$('a-test-banner').remove();return;}const b=document.createElement('div');b.id='a-test-banner';b.className='a-test-alert';b.setAttribute('role','alert');b.textContent='تجربة: حان موعد الدواء — هذا تنبيه تجريبي فقط.';const close=document.createElement('button');close.className='btn';close.textContent='إغلاق التنبيه';close.onclick=()=>{b.remove();$('a-visual-test').focus();};b.appendChild(close);$('a-visual-status').before(b);close.focus();};
  $('a-vibrate-test').onclick=()=>{let ok=false;try{ok=typeof navigator.vibrate==='function'&&navigator.vibrate([300,150,300]);}catch{}sayStatus('a-visual-status',ok?'أُرسل طلب الاهتزاز إلى الجهاز.':'الاهتزاز غير مدعوم أو غير متاح.');};
  document.querySelectorAll('[data-access-jump]').forEach(el=>el.addEventListener('click',()=>{setTimeout(()=>{const h=$('access-'+el.dataset.accessJump)?.querySelector('h2');h?.focus();h?.scrollIntoView({block:'start'});},150);}));
})();
