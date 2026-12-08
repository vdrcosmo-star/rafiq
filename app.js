'use strict';
/* ============================================================
   رفيق — المنطق
   الجزء الأول: منطق نقي (قابل للاختبار بدون DOM)
   الجزء الثاني: الواجهة
   ============================================================ */

const Logic = (() => {
  /* ---------- أدوات ---------- */
  const norm = (s) => String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/\s+/g, ' ')
    .trim();

  /* ---------- قاموس الإشارات (تجريبي) ---------- */
  const SIGNS = [
    { id: 'hello', pat: '11111', word: 'مرحباً', emoji: '✋', how: 'افتح كفك بالكامل وأصابعك مفرودة' },
    { id: 'yes', pat: '00000', word: 'نعم', emoji: '✊', how: 'اقبض يدك قبضة مغلقة' },
    { id: 'thanks', pat: '10000', word: 'شكراً', emoji: '👍', how: 'ارفع إبهامك فقط' },
    { id: 'wait', pat: '01000', word: 'لحظة من فضلك', emoji: '☝️', how: 'ارفع السبابة فقط' },
    { id: 'peace', pat: '01100', word: 'سلام', emoji: '✌️', how: 'ارفع السبابة والوسطى على شكل V' },
    { id: 'call', pat: '10001', word: 'اتصل بي', emoji: '🤙', how: 'افرد الإبهام والخنصر فقط' },
    { id: 'love', pat: '11001', word: 'أحبك', emoji: '🤟', how: 'افرد الإبهام والسبابة والخنصر' },
    { id: 'help', pat: '01110', word: 'أحتاج مساعدة', emoji: '🆘', how: 'ارفع السبابة والوسطى والبنصر' },
  ];

  /* تحويل معالم اليد (21 نقطة من MediaPipe) إلى نمط أصابع: إبهام، سبابة، وسطى، بنصر، خنصر */
  function fingerPattern(lm) {
    if (!lm || lm.length < 21) return null;
    const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const palm = d(0, 9);
    if (!palm || palm < 0.05) return null; // اليد بعيدة أو غير واضحة
    const ext = (tip, pip) => d(tip, 0) > d(pip, 0) * 1.15;
    const thumb = d(4, 5) > palm * 0.6;
    return [thumb, ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18)].map((b) => (b ? '1' : '0')).join('');
  }
  const signFor = (pattern) => SIGNS.find((s) => s.pat === pattern) || null;

  /* ---------- بيانات الفرز ---------- */
  const CATS = {
    paper: { n: 'ورق وكرتون', i: '📄', hex: '#2563eb', bin: 'حاوية الورق' },
    plastic: { n: 'بلاستيك', i: '🧴', hex: '#eab308', bin: 'حاوية البلاستيك' },
    glass: { n: 'زجاج', i: '🍾', hex: '#16a34a', bin: 'حاوية الزجاج' },
    metal: { n: 'معادن', i: '🥫', hex: '#64748b', bin: 'حاوية المعادن' },
    organic: { n: 'عضوية', i: '🍎', hex: '#92400e', bin: 'حاوية العضوي / سماد' },
    ewaste: { n: 'إلكترونيات وبطاريات', i: '🔋', hex: '#dc2626', bin: 'نقطة تجميع خاصة' },
    hazard: { n: 'مواد خطرة', i: '☣️', hex: '#7c3aed', bin: 'نقطة تجميع خاصة' },
    textile: { n: 'ملابس وأقمشة', i: '👕', hex: '#db2777', bin: 'تبرّع / حاوية الملابس' },
    general: { n: 'مخلفات عامة', i: '🗑️', hex: '#374151', bin: 'الحاوية العامة' },
  };

  // [الاسم، الأيقونة، الفئة، طريقة التجهيز والتخلص، فكرة لإعادة الاستخدام]
  const WASTE = [
    ['زجاجة مياه بلاستيك', '🧴', 'plastic', 'أفرغها واشطفها واضغطها ثم أعد الغطاء.', 'أصيص زرع، حصالة، أو منظّم أقلام.'],
    ['كيس بلاستيك', '🛍️', 'plastic', 'اجمعها نظيفة وجافة داخل كيس واحد.', 'أعد استخدامها كأكياس قمامة أو للتسوّق.'],
    ['علبة عصير كرتون', '🧃', 'general', 'يصعب فصل طبقاتها؛ اسأل أقرب مركز تدوير عن استقبالها.', 'اقطعها وصنع منها حافظة أقلام.'],
    ['جريدة أو مجلة', '📰', 'paper', 'احتفظ بها جافة وغير ملوثة بالطعام.', 'ورق تغليف أو تلميع الزجاج.'],
    ['كرتونة', '📦', 'paper', 'افردها وأزل الأشرطة اللاصقة وأبقها جافة.', 'صندوق تخزين أو ألعاب للأطفال.'],
    ['كتب ودفاتر قديمة', '📚', 'paper', 'تبرّع بها أولاً، وإلا ضعها مع الورق.', 'تبرّع للمكتبات والمدارس.'],
    ['كوب ورقي للقهوة', '☕', 'general', 'بطانته البلاستيكية تمنع تدويره غالباً؛ أفرغه وضعه في العام.', 'أصيص لشتلات صغيرة.'],
    ['علبة بيتزا مدهونة بالزيت', '🍕', 'general', 'اقطع الجزء النظيف للورق، والمتّسخ للعام.', 'استخدم الجزء النظيف كأوراق رسم.'],
    ['زجاجة زجاج', '🍾', 'glass', 'اشطفها وانزع الغطاء. لا تحتاج لنزع الملصق.', 'مزهرية أو حامل شمعة أو عبوة عصير منزلي.'],
    ['برطمان مربى', '🫙', 'glass', 'اشطفه ونظّفه جيداً قبل الرمي.', 'تخزين التوابل والحبوب.'],
    ['زجاج مكسور أو مرايا', '🪞', 'general', 'لُفّه بورق سميك واكتب عليه «زجاج مكسور» لحماية عمال النظافة.', 'لا يُنصح بإعادة استخدامه.'],
    ['علبة مشروبات غازية', '🥫', 'metal', 'أفرغها واضغطها لتوفير المساحة.', 'أصيص أو حامل أقلام.'],
    ['علبة معلبات (تونة / فول)', '🥫', 'metal', 'اشطفها وأبقِ الغطاء مثنياً للداخل بحذر.', 'حامل شموع أو أدوات مكتبية.'],
    ['ورق ألومنيوم', '🧻', 'metal', 'نظّفه من الطعام وكوّره في كرة كبيرة.', 'لتنظيف أسطح الشوايات.'],
    ['قشر فاكهة وخضار', '🍌', 'organic', 'اجمعه بعيداً عن البلاستيك؛ مناسب للسماد.', 'سماد طبيعي للنباتات.'],
    ['بقايا طعام', '🍲', 'organic', 'تخلّص من السوائل أولاً ثم ضعها في العضوي.', 'تحويلها لسماد منزلي (كومبوست).'],
    ['بقايا قهوة وشاي', '☕', 'organic', 'مناسبة للعضوي أو للسماد مباشرة.', 'تسميد النباتات وطرد الحشرات.'],
    ['قشر بيض', '🥚', 'organic', 'اسحقه قبل الرمي.', 'مصدر كالسيوم لتربة النباتات.'],
    ['بطارية AA / AAA', '🔋', 'ewaste', 'لا ترمها مع القمامة. اجمعها في علبة واسأل عن مراكز التجميع أو متاجر الإلكترونيات.', 'استخدم بطاريات قابلة للشحن مستقبلاً.'],
    ['موبايل قديم', '📱', 'ewaste', 'امسح بياناتك أولاً ثم سلّمه لمركز تدوير إلكترونيات أو وكيل.', 'تبرّع به أو حوّله لكاميرا مراقبة منزلية.'],
    ['شاحن وكابلات', '🔌', 'ewaste', 'اجمعها وسلّمها مع النفايات الإلكترونية.', 'نظّم بها الأسلاك أو تبرّع بالصالح منها.'],
    ['أجهزة كهربائية صغيرة', '🔧', 'ewaste', 'اسأل عن مراكز إصلاح أو تدوير قبل رميها.', 'قد يمكن إصلاحها أو بيع قطعها.'],
    ['لمبة موفرة (فلورسنت)', '💡', 'hazard', 'تحتوي على الزئبق؛ لا تكسرها وسلّمها لنقطة تجميع.', 'لا يُنصح بإعادة الاستخدام.'],
    ['زيت طعام مستعمل', '🛢️', 'hazard', 'لا تصبّه في المجاري. اجمعه في زجاجة محكمة وسلّمه لجهة تجميع الزيوت.', 'يُحوَّل إلى وقود حيوي عبر الجهات المتخصصة.'],
    ['علبة دهان أو سبراي', '🎨', 'hazard', 'اتركها مغلقة وسلّمها لنقطة تجميع المواد الخطرة.', 'تبرّع بالدهان الزائد لجيرانك.'],
    ['أدوية منتهية', '💊', 'hazard', 'لا ترمها في المرحاض. اسأل الصيدلية عن استقبالها.', 'لا يُنصح بإعادة الاستخدام.'],
    ['ملابس قديمة', '👕', 'textile', 'تبرّع بالصالح منها لجمعية أو أسرة محتاجة.', 'قصّها لقطع تنظيف أو حقائب قماش.'],
    ['حذاء قديم', '👟', 'textile', 'تبرّع به إن كان صالحاً.', 'أصيص زرع مبتكر.'],
    ['حفاضات', '🍼', 'general', 'اربطها في كيس مغلق قبل الرمي.', '—'],
    ['كمامات وقفازات', '😷', 'general', 'اقطع الأربطة واربطها في كيس مغلق.', '—'],
    ['مناديل ورقية مستعملة', '🧻', 'general', 'تُرمى في العامة لأنها ملوثة.', '—'],
    ['كوب فوم (ستايروفوم)', '🥤', 'general', 'غالباً لا يُعاد تدويره؛ قلّل استخدامه واختر بدائل.', 'استبدله بكوب قابل لإعادة الاستخدام.'],
  ].map(([name, emoji, cat, how, reuse]) => ({ name, emoji, cat, how, reuse }));

  function searchWaste(q, cat) {
    const nq = norm(q);
    return WASTE.filter((w) => (cat === 'all' || w.cat === cat) &&
      (!nq || norm(w.name).includes(nq) || norm(CATS[w.cat].n).includes(nq) || norm(w.how).includes(nq)));
  }

  return { norm, SIGNS, signFor, fingerPattern, CATS, WASTE, searchWaste };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Logic;

/* ============================================================
   الواجهة
   ============================================================ */
if (typeof document !== 'undefined') {
  (function () {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const store = {
      get(k, d) { try { const v = localStorage.getItem('sanad:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem('sanad:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    };
    const root = document.documentElement;
    function downloadFile(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});

    function announce(msg) {
      const el = $('#live');
      el.textContent = '';
      setTimeout(() => { el.textContent = msg; }, 60);
    }
    function toast(msg) {
      const d = document.createElement('div');
      d.className = 'toast';
      d.textContent = msg;
      $('#toasts').appendChild(d);
      setTimeout(() => d.remove(), 3600);
    }
    function speak(text) {
      if (!('speechSynthesis' in window)) return false;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ar-SA';
        u.rate = 0.95;
        const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ar'));
        if (v) u.voice = v;
        speechSynthesis.speak(u);
        return true;
      } catch (e) { return false; }
    }

    /* ===================== الإعدادات ===================== */
    const prefs = Object.assign({ theme: 'auto', scale: 1, motion: false, voice: true, sound: true, repeat: 10, maxAlerts: 4, snooze: 10, volume: 85, vibrate: true, tone: 'alarm', duration: 30 }, store.get('prefs', {}));
    const mqDark = matchMedia('(prefers-color-scheme: dark)');
    const mqMotion = matchMedia('(prefers-reduced-motion: reduce)');

    function applyPrefs() {
      const t = prefs.theme === 'auto' ? (mqDark.matches ? 'dark' : 'light') : prefs.theme;
      root.setAttribute('data-theme', t);
      root.style.setProperty('--fs', prefs.scale);
      root.setAttribute('data-motion', prefs.motion || mqMotion.matches ? 'reduced' : 'full');
      const meta = $('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'dark' ? '#0a111e' : t === 'contrast' ? '#000000' : '#00746f');
      $('#scale-val').textContent = Math.round(prefs.scale * 100) + '%';
      const tt = $('#theme-toggle');
      if (tt) {
        const isDark = t === 'dark';
        tt.setAttribute('aria-pressed', String(isDark));
        tt.setAttribute('aria-label', isDark ? 'العودة إلى الوضع الفاتح' : 'تفعيل الوضع الداكن');
        tt.title = isDark ? 'الوضع الفاتح' : 'الوضع الداكن';
      }
      $$('input[name="theme"]').forEach((r) => { r.checked = r.value === prefs.theme; });
      $('#t-motion').checked = prefs.motion;
      $('#t-voice').checked = prefs.voice;
      $('#t-sound').checked = prefs.sound;
      $('#t-repeat').value = prefs.repeat; $('#t-max').value = prefs.maxAlerts; $('#t-snooze').value = prefs.snooze; $('#t-volume').value = prefs.volume; $('#t-vibrate').checked = prefs.vibrate; $('#t-tone').value = prefs.tone; $('#t-duration').value = prefs.duration; $('#t-volume-value').textContent = prefs.volume + '%';
      store.set('prefs', prefs);
    }
    mqDark.addEventListener && mqDark.addEventListener('change', () => { if (prefs.theme === 'auto') applyPrefs(); });

    const dlg = $('#settings');
    const openDlg = () => { dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); };
    const closeDlg = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
    $('#open-settings').addEventListener('click', openDlg);
    $('#close-settings').addEventListener('click', closeDlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
    $('#theme-toggle').addEventListener('click', () => {
      prefs.theme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyPrefs();
      announce(prefs.theme === 'dark' ? 'تم تفعيل الوضع الداكن' : 'تم تفعيل الوضع الفاتح');
    });
    $$('input[name="theme"]').forEach((r) => r.addEventListener('change', () => { prefs.theme = r.value; applyPrefs(); }));
    $('#f-inc').addEventListener('click', () => { prefs.scale = Math.min(1.6, +(prefs.scale + 0.125).toFixed(3)); applyPrefs(); });
    $('#f-dec').addEventListener('click', () => { prefs.scale = Math.max(0.875, +(prefs.scale - 0.125).toFixed(3)); applyPrefs(); });
    $('#a-large').addEventListener('click', () => { prefs.theme = 'contrast'; prefs.scale = 1.5; prefs.motion = true; applyPrefs(); announce('تم تكبير الخط وتفعيل التباين العالي'); });
    $('#a-normal').addEventListener('click', () => { prefs.theme = 'auto'; prefs.scale = 1; prefs.motion = false; applyPrefs(); announce('تمت استعادة المظهر الافتراضي'); });
    $('#a-settings').addEventListener('click', openDlg);
    $('#home-settings').addEventListener('click', openDlg);
    $('#home-large').addEventListener('click', () => $('#a-large').click());
    $('#f-reset').addEventListener('click', () => { prefs.scale = 1; applyPrefs(); });
    $('#t-motion').addEventListener('change', (e) => { prefs.motion = e.target.checked; applyPrefs(); });
    $('#t-voice').addEventListener('change', (e) => { prefs.voice = e.target.checked; applyPrefs(); });
    $('#t-sound').addEventListener('change', (e) => { prefs.sound = e.target.checked; applyPrefs(); });

    ['repeat','maxAlerts','snooze','volume'].forEach((key,i) => { const el = $(`#t-${['repeat','max','snooze','volume'][i]}`); el.addEventListener('change', () => {prefs[key] = Number(el.value); applyPrefs();}); });
    $('#t-vibrate').addEventListener('change', e => {prefs.vibrate=e.target.checked; applyPrefs();});
    $('#t-tone').addEventListener('change', e => { prefs.tone = e.target.value; applyPrefs(); });
    $('#t-duration').addEventListener('change', e => { prefs.duration = Number(e.target.value); applyPrefs(); });
    $('#t-volume').addEventListener('input', e => { prefs.volume = Number(e.target.value); $('#t-volume-value').textContent = prefs.volume + '%'; store.set('prefs', prefs); });
    /* ===================== الراوتر ===================== */
    const ROUTES = { home: 'الرئيسية', sign: 'مترجم الإشارة', waste: 'دليل الفرز', access: 'مساعد الوصول', meds: 'مواعيد الدواء' };
    let firstRoute = true;
    function route() {
      let r = location.hash.replace(/^#\/?/, '') || 'home';
      if (!ROUTES[r]) r = 'home';
      $$('.view').forEach((v) => {
        const show = v.dataset.route === r;
        v.hidden = !show;
        v.classList.remove('enter');
        if (show) { void v.offsetWidth; v.classList.add('enter'); }
      });
      $$('[data-nav]').forEach((a) => {
        if (a.dataset.nav === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      document.title = (r === 'home' ? '' : ROUTES[r] + ' — ') + 'رفيق — مساعد الوصول والاستقلالية';
      if (r !== 'sign') Sign.stop();
      if (r === 'meds') Meds.render();
      window.scrollTo({ top: 0, behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
      if (!firstRoute) {
        const h = $('h1', $(`.view[data-route="${r}"]`));
        if (h) h.focus({ preventScroll: true });
        announce('تم الانتقال إلى ' + ROUTES[r]);
      }
      firstRoute = false;
    }
    window.addEventListener('hashchange', route);
    $('.skip-link').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); $('#main').scrollIntoView({block:'start',behavior:'instant'}); });

    /* ===================== مترجم الإشارة ===================== */
    const Sign = (() => {
      const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/';
      const CONN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
      const HOLD = 14;
      const video = $('#video'), canvas = $('#overlay'), ctx = canvas.getContext('2d');
      const camBox = $('#cam'), statusEl = $('#cam-status'), toggle = $('#cam-toggle');
      const dEmoji = $('#d-emoji'), dWord = $('#d-word'), dFill = $('#d-fill');
      const sentEl = $('#sentence');
      let hands = null, stream = null, running = false, busy = false, raf = 0;
      let cand = null, count = 0, lastWord = null, lastAt = 0, startToken = 0;
      let words = [];

      const setStatus = (msg, err) => { statusEl.textContent = msg; statusEl.classList.toggle('err', !!err); };

      function renderSentence() {
        sentEl.textContent = words.join(' ');
      }
      function addWord(w, quiet) {
        words.push(w);
        renderSentence();
        sentEl.classList.remove('pop'); void sentEl.offsetWidth; sentEl.classList.add('pop');
        if (!quiet) { announce('أُضيفت الكلمة: ' + w); if (navigator.vibrate) navigator.vibrate(40); }
      }

      function loadScript(src) {
        return new Promise((res, rej) => {
          if ($(`script[src="${src}"]`)) return res();
          const s = document.createElement('script');
          s.src = src; s.crossOrigin = 'anonymous';
          s.onload = res; s.onerror = () => { s.remove(); rej(new Error('load')); };
          document.head.appendChild(s);
        });
      }

      async function ensureModel() {
        if (hands) return;
        await loadScript(CDN + 'hands.js');
        if (!window.Hands) throw new Error('nomodel');
        hands = new window.Hands({ locateFile: (f) => CDN + f });
        hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.6 });
        hands.onResults(onResults);
      }

      function resetDetect() {
        cand = null; count = 0; lastWord = null; dFill.style.width = '0';
        dEmoji.textContent = '🖐️'; dWord.textContent = running ? 'ضع يدك أمام الكاميرا' : 'الكاميرا متوقفة';
      }

      function onResults(res) {
        if (!running) return;
        if (video.videoWidth && canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const lm = res.multiHandLandmarks && res.multiHandLandmarks[0];
        if (!lm) { resetDetect(); return; }

        ctx.lineWidth = Math.max(2, canvas.width / 220);
        ctx.strokeStyle = '#22d3ee';
        CONN.forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
          ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
          ctx.stroke();
        });
        ctx.fillStyle = '#fff';
        lm.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, Math.max(3, canvas.width / 190), 0, 7); ctx.fill(); });

        const sign = Logic.signFor(Logic.fingerPattern(lm));
        if (!sign) { cand = null; count = 0; dFill.style.width = '0'; dEmoji.textContent = '🖐️'; dWord.textContent = 'إشارة غير معروفة'; return; }
        dEmoji.textContent = sign.emoji; dWord.textContent = sign.word;
        if (cand === sign.id) count++; else { cand = sign.id; count = 1; }
        dFill.style.width = Math.min(100, (count / HOLD) * 100) + '%';
        if (count >= HOLD) {
          const now = Date.now();
          if (lastWord !== sign.id) { addWord(sign.word); lastWord = sign.id; lastAt = now; }
          count = 0;
        }
      }

      async function loop() {
        if (!running) return;
        if (video.readyState >= 2 && !busy) {
          busy = true;
          try { await hands.send({ image: video }); } catch (e) { /* تجاهل إطار فاشل */ }
          busy = false;
        }
        raf = requestAnimationFrame(loop);
      }

      async function start() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setStatus('متصفحك لا يدعم الكاميرا. جرّب متصفحاً حديثاً أو افتح الموقع عبر https أو localhost.', true); return;
        }
        const token = ++startToken;
        toggle.disabled = true;
        setStatus('جاري تجهيز الكاميرا والنموذج… قد يستغرق ذلك لحظات.');
        try {
          await ensureModel();
          if (token !== startToken) return;
          const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
          if (token !== startToken) { s.getTracks().forEach(t => t.stop()); return; }
          stream = s;
        } catch (e) {
          toggle.disabled = false;
          if (e && e.name === 'NotAllowedError') setStatus('تم رفض إذن الكاميرا. اسمح بالوصول من إعدادات المتصفح ثم أعد المحاولة. يمكنك استخدام القاموس بالضغط على البطاقات.', true);
          else if (e && e.name === 'NotFoundError') setStatus('لم يتم العثور على كاميرا في جهازك.', true);
          else if (e && (e.message === 'load' || e.message === 'nomodel')) setStatus('تعذّر تحميل نموذج التعرف. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.', true);
          else setStatus('تعذّر تشغيل الكاميرا. تأكد من أنها غير مستخدمة في تطبيق آخر.', true);
          if (stream) stop();
          return;
        }
        video.srcObject = stream;
        try { await video.play(); } catch (e) { /* قد يبدأ تلقائياً */ }
        running = true;
        camBox.classList.add('on');
        toggle.textContent = 'إيقاف الكاميرا';
        toggle.disabled = false;
        setStatus('الكاميرا تعمل. أظهر إشارة وثبّتها لحظة.');
        announce('تم تشغيل الكاميرا');
        resetDetect();
        loop();
      }

      function stop() {
        startToken++;
        running = false;
        cancelAnimationFrame(raf);
        if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
        video.srcObject = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        camBox.classList.remove('on');
        toggle.textContent = 'تشغيل الكاميرا';
        toggle.disabled = false;
        if (!statusEl.classList.contains('err')) setStatus('الكاميرا متوقفة.');
        resetDetect();
      }

      document.addEventListener('rafiq-stop-camera', stop);
      toggle.addEventListener('click', () => { statusEl.classList.remove('err'); running ? stop() : start(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && running) { stop(); toast('أُوقفت الكاميرا لأنك غادرت الصفحة'); } });

      /* قاموس الإشارات */
      $('#dict').innerHTML = Logic.SIGNS.map((s) => `
        <button type="button" class="sign-card" data-w="${esc(s.word)}" aria-label="${esc(s.word)}: ${esc(s.how)}. اضغط لإضافتها للجملة">
          <span class="e" aria-hidden="true">${s.emoji}</span>
          <span class="w">${esc(s.word)}</span>
          <span class="h">${esc(s.how)}</span>
        </button>`).join('');
      $('#dict').addEventListener('click', (e) => { const b = e.target.closest('.sign-card'); if (b) addWord(b.dataset.w); });

      $('#s-speak').addEventListener('click', () => {
        if (!words.length) { toast('الجملة فارغة'); return; }
        if (!speak(words.join(' '))) toast('متصفحك لا يدعم النطق الصوتي');
      });
      $('#s-back').addEventListener('click', () => { words.pop(); renderSentence(); announce('تم حذف آخر كلمة'); });
      $('#s-clear').addEventListener('click', () => { words = []; renderSentence(); announce('تم مسح الجملة'); });
      $('#s-copy').addEventListener('click', async () => {
        const t = words.join(' ');
        if (!t) { toast('لا يوجد نص لنسخه'); return; }
        try { await navigator.clipboard.writeText(t); toast('تم نسخ الجملة'); }
        catch (e) {
          const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast('تم نسخ الجملة'); } catch (_) { toast('تعذّر النسخ'); }
          ta.remove();
        }
      });

      return { stop };
    })();

    /* ===================== دليل الفرز ===================== */
    (function Waste() {
      const grid = $('#w-grid'), q = $('#w-q'), chipsEl = $('#w-chips'), countEl = $('#w-count');
      let cat = 'all';

      chipsEl.innerHTML = `<button type="button" class="chip" data-cat="all" aria-pressed="true">الكل</button>` +
        Object.entries(Logic.CATS).map(([k, c]) => `<button type="button" class="chip" data-cat="${k}" aria-pressed="false">${c.i} ${esc(c.n)}</button>`).join('');

      function render() {
        const list = Logic.searchWaste(q.value, cat);
        countEl.textContent = list.length ? `عدد النتائج: ${list.length}` : '';
        if (!list.length) {
          grid.innerHTML = `<div class="card empty" style="grid-column:1/-1"><div class="empty-ic" aria-hidden="true">🔎</div><p>لم نجد «${esc(q.value)}». جرّب كلمة أخرى مثل «بلاستيك» أو «بطارية».</p></div>`;
          return;
        }
        grid.innerHTML = list.map((w) => {
          const c = Logic.CATS[w.cat];
          return `<article class="waste-card" style="--cat:${c.hex}">
            <h3><span class="em" aria-hidden="true">${w.emoji}</span>${esc(w.name)}</h3>
            <span class="bin">${c.i} ${esc(c.bin)}</span>
            <dl>
              <dt>طريقة التجهيز</dt><dd>${esc(w.how)}</dd>
              <dt>♻️ بدل الرمي</dt><dd>${esc(w.reuse)}</dd>
            </dl>
          </article>`;
        }).join('');
      }
      let timer;
      q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 120); });
      chipsEl.addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        cat = b.dataset.cat;
        $$('.chip', chipsEl).forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
        render();
      });
      render();

      /* تحدي الفرز */
      let cur = null, score = 0, total = 0, answered = false;
      const qItem = $('#q-item'), qOpts = $('#q-opts'), qFb = $('#q-feedback');
      function newQ() {
        answered = false; qFb.textContent = ''; qFb.className = 'quiz-fb';
        cur = Logic.WASTE[Math.floor(Math.random() * Logic.WASTE.length)];
        const keys = Object.keys(Logic.CATS).filter((k) => k !== cur.cat).sort(() => Math.random() - 0.5).slice(0, 3);
        const opts = [cur.cat, ...keys].sort(() => Math.random() - 0.5);
        qItem.textContent = `${cur.emoji} أين تضع: ${cur.name}؟`;
        qOpts.innerHTML = opts.map((k) => `<button type="button" class="btn" data-k="${k}">${Logic.CATS[k].i} ${esc(Logic.CATS[k].n)}</button>`).join('');
      }
      qOpts.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || answered) return;
        answered = true; total++;
        const right = b.dataset.k === cur.cat;
        if (right) score++;
        $$('button', qOpts).forEach((x) => { if (x.dataset.k === cur.cat) x.dataset.state = 'right'; else if (x === b) x.dataset.state = 'wrong'; });
        qFb.className = 'quiz-fb ' + (right ? 'ok' : 'no');
        qFb.textContent = right ? '✔ إجابة صحيحة! أحسنت.' : `✘ الإجابة الصحيحة: ${Logic.CATS[cur.cat].n}. ${cur.how}`;
        $('#q-score').textContent = `النتيجة: ${score} / ${total}`;
      });
      $('#q-next').addEventListener('click', newQ);
      newQ();
    })();

    /* ===================== مواعيد الدواء ===================== */
    const Meds = (() => {
      let meds = store.get('meds', []);
      let log = store.get('log', {});
      let alerts = store.get('alerts-v2', {});
      let lastRenderMinute = -1, lastRenderDay = "";
      const saveAlerts = () => store.set("alerts-v2", alerts);
      let editing = null;
      let formTimes = [];
      let audioCtx = null;

      const FOOD = { any: 'في أي وقت', before: 'قبل الأكل', with: 'مع الأكل', after: 'بعد الأكل' };
      const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
      const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
      const fmt = (t) => { const [h, m] = t.split(':').map(Number); const h12 = h % 12 || 12; return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };
      const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const save = () => { store.set('meds', meds); store.set('log', log); };
      const validImg = (src) => typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
      const imgHTML = (src, alt, cls='') => validImg(src) ? `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}">` : '';
      function imageLabel(name){ return `صورة الدواء ${name || ''}`.trim(); }
      function human(min) {
        if (min < 1) return 'الآن';
        const h = Math.floor(min / 60), m = min % 60, p = [];
        if (h) p.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${h} ساعات` : `${h} ساعة`);
        if (m) p.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${m} دقائق` : `${m} دقيقة`);
        return p.join(' و');
      }

      function doses() {
        const l = [];
        meds.forEach((m) => m.times.forEach((t) => l.push({ key: m.id + '|' + t, med: m, time: t })));
        return l.sort((a, b) => toMin(a.time) - toMin(b.time));
      }
      function statusOf(d, dk) {
        const s = (log[dk] || {})[d.key];
        if (s) return s;
        if (dk < dateKey()) return 'missed';
        const diff = nowMin() - toMin(d.time);
        if (diff < 0) return 'upcoming';
        return diff <= 30 ? 'due' : 'late';
      }
      function mark(key, val) {
        const dk = dateKey();
        log[dk] = log[dk] || {};
        if (val) log[dk][key] = val; else delete log[dk][key];
        save(); render();
      }

      /* ---- تنبيهات ---- */
      // One audio engine for all reminders: no overlapping oscillators or speech.
      const ringing = new Map();
      let master = null, cycleTimer = null, voiceTimer = null, endTimer = null, ownVoice = null;
      let nodes = new Set(), cursor = 0, playing = false;
      const audioStatus = (msg) => { $('#audio-status').textContent = msg; };
      const volume = () => Math.max(0, Math.min(1, Number(prefs.volume) / 100 || 0));
      async function unlockAudio() {
        try {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) throw new Error('unsupported');
          if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new Audio();
            master = audioCtx.createGain(); master.gain.value = volume();
            const compressor = audioCtx.createDynamicsCompressor();
            compressor.threshold.value = -12; compressor.ratio.value = 3;
            master.connect(compressor); compressor.connect(audioCtx.destination);
            audioCtx.addEventListener('statechange', () => { if (audioCtx.state === 'running' && ringing.size) playCycle(); });
          }
          if (audioCtx.state !== 'running') await audioCtx.resume();
          if (audioCtx.state === 'running') {
            audioStatus('✔ الصوت جاهز. تأكد من رفع صوت الوسائط في جهازك.');
            if (ringing.size) playCycle();
            return true;
          }
        } catch (_) { audioStatus('الصوت غير متاح. تحقق من إعدادات المتصفح والجهاز.'); }
        return false;
      }
      // Browsers normally require a user gesture before scheduled audio can play.
      function onGesture() {
        if ((prefs.sound || prefs.voice) && (!audioCtx || audioCtx.state !== 'running')) unlockAudio();
      }
      document.addEventListener('pointerdown', onGesture, {passive:true});
      document.addEventListener('keydown', onGesture);
      const patterns = {
        alarm: {type:'triangle', notes:[[0,740,.24],[.32,988,.24],[.64,1175,.38],[1.25,740,.24],[1.57,988,.24],[1.89,1175,.38]], length:2.5},
        chime: {type:'sine', notes:[[0,660,.65],[.48,880,.65],[.96,1047,.8]], length:2},
        classic: {type:'triangle', notes:[[0,880,.30],[.39,880,.30],[.78,880,.30],[1.45,1047,.3],[1.84,1047,.3]], length:2.35}
      };
      function tone() {
        if (!prefs.sound || !audioCtx || audioCtx.state !== 'running') return 0;
        const pattern = patterns[prefs.tone] || patterns.alarm;
        const start = audioCtx.currentTime + .04;
        master.gain.setTargetAtTime(volume(), audioCtx.currentTime, .025);
        for (const [offset, hz, duration] of pattern.notes) {
          const o = audioCtx.createOscillator(), g = audioCtx.createGain();
          const at = start + offset;
          o.type = pattern.type; o.frequency.value = hz;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(.70, at + .025);
          g.gain.setValueAtTime(.70, at + Math.min(.10, duration / 2));
          g.gain.exponentialRampToValueAtTime(.0001, at + duration);
          o.connect(g); g.connect(master); nodes.add(o);
          o.onended = () => { nodes.delete(o); o.disconnect(); g.disconnect(); };
          o.start(at); o.stop(at + duration + .02);
        }
        return pattern.length * 1000;
      }
      function stopVoice() {
        if (ownVoice && window.speechSynthesis) { ownVoice = null; window.speechSynthesis.cancel(); }
      }
      function stopSound() {
        clearTimeout(cycleTimer); clearTimeout(voiceTimer); clearTimeout(endTimer); cycleTimer = voiceTimer = endTimer = null;
        for (const node of nodes) { try { node.stop(); } catch (_) {} }
        nodes.clear(); stopVoice(); playing = false;
      }
      function refreshRinging() {
        const now = Date.now();
        for (const [id, r] of ringing) if (r.until <= now) { ringing.delete(id); if (id === 'test-x') document.getElementById('al-test-x')?.remove(); }
        $('#n-stop').disabled = !ringing.size;
        if (!ringing.size) { stopSound(); return; }
        clearTimeout(endTimer);
        endTimer = setTimeout(refreshRinging, Math.max(0, Math.min(...[...ringing.values()].map(r=>r.until))-now)+10);
      }
      function playCycle() {
        if (playing) return;
        refreshRinging();
        if (!ringing.size || (!prefs.sound && !prefs.voice)) return;
        if (prefs.sound && (!audioCtx || audioCtx.state !== 'running')) {
          audioStatus('اضغط على الصفحة أو زر تجربة التنبيه للسماح بتشغيل الصوت.'); return;
        }
        playing = true;
        const delay = tone();
        const entries = [...ringing.entries()]; const [id, r] = entries[cursor++ % entries.length];
        // Speak after the chime, never over the chime. Repeat only after speech ends.
        const next = () => { clearTimeout(cycleTimer); cycleTimer = setTimeout(() => { playing = false; playCycle(); }, 1100); };
        voiceTimer = setTimeout(() => {
          if (!ringing.has(id) || !prefs.voice || !('speechSynthesis' in window)) { next(); return; }
          try {
            const voices = speechSynthesis.getVoices();
            const arabic = voices.filter(v => /^ar([_-]|$)/i.test(v.lang));
            const voice = arabic.find(v => /^ar[-_]EG$/i.test(v.lang)) || arabic.find(v=>v.localService) || arabic[0];
            if (voices.length && !voice) { audioStatus('نغمة المنبه جاهزة؛ لا يوجد صوت عربي للنطق على هذا الجهاز.'); next(); return; }
            const u = new SpeechSynthesisUtterance(r.msg); u.lang = voice ? voice.lang : 'ar-EG';
            if (voice) u.voice = voice;
            u.rate = .88; u.pitch = 1; u.volume = volume();
            ownVoice = u;
            const done = () => { if (ownVoice !== u) return; ownVoice = null; next(); };
            u.onend = done; u.onerror = done;
            speechSynthesis.speak(u);
            cycleTimer = setTimeout(() => { if (ownVoice === u) stopVoice(); next(); }, 12000);
          } catch (_) { next(); }
        }, delay + 100);
      }
      function beginSound(id, msg, real) {
        if (!prefs.sound && !prefs.voice) return;
        ringing.set(id, {msg, until: Date.now() + (real ? Math.max(15, Math.min(60, +prefs.duration || 30)) : 12)*1000});
        refreshRinging(); playCycle();
      }
      function silence(id) {
        if (id) ringing.delete(id); else ringing.clear();
        stopSound(); refreshRinging(); if (ringing.size) playCycle();
      }
      $('#n-stop').addEventListener('click', () => { silence(); const test = document.getElementById('al-test-x'); if (test) test.remove(); });
      $('#t-volume').addEventListener('input', () => { if (master && audioCtx) master.gain.setTargetAtTime(prefs.sound ? volume() : 0, audioCtx.currentTime,.03); });
      for (const key of ['t-sound','t-voice','t-tone']) $('#'+key).addEventListener('change', () => { stopSound(); playCycle(); });

      function showAlert(d, id, real) {
        const box = $('#global-alerts');
        let el = document.getElementById('al-' + id);
        if (!el) {
          el = document.createElement('div');
          el.id = 'al-' + id;
          el.className = 'g-alert';
          el.setAttribute('role', 'alert');
          el.innerHTML = `
            <h2>${esc(d.med.kind || '💊')} حان موعد دوائك</h2>
            <div class="alert-main">${imgHTML(d.med.image, imageLabel(d.med.name), 'alert-thumb')}<div><p><strong>${esc(d.med.name)}</strong>${d.med.dose ? ' — ' + esc(d.med.dose) : ''} (${esc(FOOD[d.med.food] || '')})</p></div></div>
            <div class="row">
              <button type="button" class="btn btn-ok btn-lg" data-a="take">✔ تناولته</button>
              <button type="button" class="btn" data-a="snooze">⏰ ذكّرني بعد ${prefs.snooze} دقائق</button>
              <button type="button" class="btn btn-outline" data-a="mute">🔇 إيقاف الرنين</button>
              <button type="button" class="btn btn-outline" data-a="skip">تخطي</button>
            </div>`;
          el.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            const a = b.dataset.a;
            silence(id);
            if (a === 'mute') { if (!real) el.remove(); return; }
            if (real) {
              if (a === 'take') mark(d.key, 'taken');
              else if (a === 'skip') mark(d.key, 'skipped');
              else if (alerts[id]) { alerts[id].next = Date.now() + prefs.snooze * 60000; alerts[id].snoozed = true; saveAlerts(); }
            }
            el.remove();
          });
          box.appendChild(el);
        }
      }
      function fireAlert(d, id, real = true) {
        showAlert(d, id, real);
        const msg = `حان موعد دواء ${d.med.name}${d.med.dose ? '، الجرعة ' + d.med.dose : ''}`;
        beginSound(id, msg, real);
        if (prefs.vibrate && navigator.vibrate) navigator.vibrate([300,150,300,150,300]);
        try {
          if (real && 'Notification' in window && Notification.permission === 'granted') {
            const options = { body: msg, tag: id, lang: 'ar', dir: 'rtl', requireInteraction: true };
            if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(reg => reg.showNotification('حان موعد الدواء', options)).catch(()=>{});
            else new Notification('حان موعد الدواء', options);
          }
        } catch (e) { /* الإشعارات غير متاحة */ }
      }
      function syncAlerts() {
        $$('.g-alert').forEach((el) => {
          const id = el.id.replace('al-', '');
          if (!id.startsWith('test')) {
            const dk = dateKey();
            const done = Object.keys(log[dk] || {}).some((k) => id === dk + k);
            if (done || !doses().some(d => id === dk + d.key)) { silence(id); el.remove(); }
          }
        });
      }
      function tick() {
        const dk = dateKey(), now = Date.now(), nm = nowMin();
        doses().forEach((d) => {
          const st = statusOf(d, dk);
          const age = nm - toMin(d.time);
          if ((st === 'due' || st === 'late') && (age <= 90 || alerts[dk + d.key]?.snoozed)) {
            const id = dk + d.key;
            const a = alerts[id] || (alerts[id] = { n: 0, next: 0 });
            if ((a.n < prefs.maxAlerts || a.snoozed) && now >= a.next) { a.n++; a.snoozed=false; a.next = now + prefs.repeat * 60000; saveAlerts(); fireAlert(d, id); }
          }
        });
        if (lastRenderDay !== dk || lastRenderMinute !== nm) { const active=document.activeElement; if(!active?.closest("#doses,#next-card")){lastRenderDay=dk; lastRenderMinute=nm; renderNext(); renderToday(); renderBars();} }
        Object.keys(alerts).filter(k=>!k.startsWith(dk)).forEach(k=>delete alerts[k]);
        renderClock(); syncAlerts();
      }

      /* ---- العرض ---- */
      function renderClock() {
        const n = new Date(); $('#med-clock').textContent = n.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
        const pending = doses().filter(d=>!(log[dateKey()]||{})[d.key]);
        let candidates = pending.map(d=>{const [h,m]=d.time.split(':').map(Number);const dt=new Date(n);dt.setHours(h,m,0,0);return {d,dt};}).filter(x=>x.dt>=n);
        if (!candidates.length) candidates = doses().map(d=>{const [h,m]=d.time.split(':').map(Number);const dt=new Date(n);dt.setDate(dt.getDate()+1);dt.setHours(h,m,0,0);return {d,dt};});
        candidates.sort((a,b)=>a.dt-b.dt); const x=candidates[0];
        if (!x) { $('#med-countdown').textContent='--:--:--'; $('#med-count-label').textContent='لا توجد مواعيد'; return; }
        const sec=Math.max(0,Math.ceil((x.dt-n)/1000)); $('#med-countdown').textContent=[Math.floor(sec/3600),Math.floor(sec%3600/60),sec%60].map(v=>String(v).padStart(2,'0')).join(':');
        $('#med-count-label').textContent=x.d.med.name+' • '+fmt(x.d.time)+(dateKey(x.dt)!==dateKey(n)?' (غدًا)':'');
      }
      function renderNext() {
        const card = $('#next-card'), dk = dateKey();
        const all = doses();
        if (!all.length) {
          card.className = 'card next-card';
          card.innerHTML = `<span class="ico" aria-hidden="true">💊</span><div><h2>لا توجد أدوية بعد</h2><p>أضف دواءك الأول من النموذج، أو جرّب بيانات تجريبية.</p></div><button type="button" class="btn btn-primary" id="load-sample">تحميل أمثلة تجريبية</button>`;
          return;
        }
        const pending = all.filter((d) => !(log[dk] || {})[d.key]);
        if (!pending.length) {
          card.className = 'card next-card done';
          card.innerHTML = `<span class="ico" aria-hidden="true">🎉</span><div><h2>أحسنت! أنهيت جرعات اليوم</h2><p>استمر على هذا الالتزام.</p></div>`;
          return;
        }
        const n = pending.find(d=>toMin(d.time)>=nowMin()) || pending[pending.length-1], st = statusOf(n, dk), diff = toMin(n.time) - nowMin();
        const due = st === 'due' || st === 'late';
        card.className = 'card next-card' + (due ? ' due' : '');
        card.innerHTML = `
          <span class="ico" aria-hidden="true">${due ? '⏰' : esc(n.med.kind || '💊')}</span>
          ${imgHTML(n.med.image, imageLabel(n.med.name), 'next-thumb')}
          <div class="next-copy"><h2>${due ? 'حان موعد: ' : 'الجرعة القادمة: '}${esc(n.med.name)}</h2>
          <p>${fmt(n.time)} — ${due ? (st === 'late' ? 'متأخرة ' + human(-diff) : 'الآن') : 'بعد ' + human(diff)}${n.med.dose ? ' • ' + esc(n.med.dose) : ''}</p>${n.med.notes ? `<p class="small muted">${esc(n.med.notes)}</p>` : ''}</div>
          ${due ? `<button type="button" class="btn btn-ok btn-lg" data-act="taken" data-key="${esc(n.key)}">✔ تناولته</button>` : ''}`;
      }

      function renderToday() {
        const dk = dateKey(), list = doses(), ul = $('#doses');
        $('#today-date').textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
        const taken = list.filter((d) => (log[dk] || {})[d.key] === 'taken').length;
        const pct = list.length ? Math.round((taken / list.length) * 100) : 0;
        $('#prog').setAttribute('aria-valuenow', pct);
        $('#prog-fill').style.width = pct + '%';
        $('#prog-label').textContent = list.length ? `تناولت ${taken} من ${list.length} جرعات اليوم (${pct}%)` : 'لا توجد جرعات مجدولة اليوم.';
        if (!list.length) { ul.innerHTML = '<li class="empty">أضف دواءً ليظهر جدول اليوم هنا.</li>'; return; }
        ul.innerHTML = list.map((d) => {
          const st = statusOf(d, dk);
          const B = {
            taken: '<span class="badge ok">✔ تم التناول</span>',
            skipped: '<span class="badge">⏭ تم التخطي</span>',
            upcoming: '<span class="badge">🕒 قادمة</span>',
            due: '<span class="badge warn">⏰ حان الموعد</span>',
            late: '<span class="badge bad">⚠ متأخرة</span>',
          }[st];
          const acts = (st === 'taken' || st === 'skipped')
            ? `<button type="button" class="btn btn-sm btn-outline" data-act="undo" data-key="${esc(d.key)}">↩ تراجع</button>`
            : `<button type="button" class="btn btn-ok" data-act="taken" data-key="${esc(d.key)}">✔ تناولته</button><button type="button" class="btn btn-sm btn-outline" data-act="skipped" data-key="${esc(d.key)}">تخطي</button>`;
          return `<li class="dose ${st}">
            <div class="t">${fmt(d.time)}</div>
            ${imgHTML(d.med.image, imageLabel(d.med.name), 'dose-thumb')}
            <div class="dose-main"><div class="n">${esc(d.med.kind || '💊')} ${esc(d.med.name)}</div><div class="d">${esc(d.med.dose || '')}${d.med.dose ? ' • ' : ''}${esc(FOOD[d.med.food] || '')}</div>${d.med.notes ? `<div class="d">📝 ${esc(d.med.notes)}</div>` : ''}</div>
            <div class="act">${B}${acts}</div></li>`;
        }).join('');
      }

      function renderBars() {
        const el = $('#bars'), note = $('#bars-note'), all = doses();
        if (!all.length) { el.innerHTML = ''; note.textContent = 'ستظهر الإحصاءات بعد إضافة أدويتك.'; el.setAttribute('aria-label', 'لا توجد بيانات'); return; }
        const days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(); d.setDate(d.getDate() - i);
          const k = dateKey(d), l = log[k] || {};
          const taken = all.filter((x) => l[x.key] === 'taken').length;
          days.push({ day: d.toLocaleDateString('ar-EG', { weekday: 'short' }), pct: Math.round((taken / all.length) * 100) });
        }
        el.innerHTML = days.map((d) => `<div class="bar-col"><span class="bar-pct">${d.pct}%</span><div class="bar-body ${d.pct ? '' : 'zero'}" style="height:${Math.max(d.pct, 2) * 0.8}%"></div><span class="bar-day">${esc(d.day)}</span></div>`).join('');
        el.setAttribute('aria-label', 'نسبة الالتزام: ' + days.map((d) => `${d.day} ${d.pct}%`).join('، '));
        const avg = Math.round(days.reduce((s, d) => s + d.pct, 0) / 7);
        note.textContent = `متوسط التزامك الأسبوعي نحو ${avg}%. الحساب تقريبي ويعتمد على جدول أدويتك الحالي.`;
      }

      function renderList() {
        const ul = $('#med-list');
        if (!meds.length) { ul.innerHTML = '<li class="empty">لم تضف أي دواء بعد.</li>'; return; }
        ul.innerHTML = meds.map((m) => `<li class="med-item">
          ${imgHTML(m.image, imageLabel(m.name), 'med-thumb')}
          <div class="med-copy"><h3>${esc(m.kind || '💊')} ${esc(m.name)}</h3>
          <div class="meta">${esc(m.dose || 'بدون جرعة محددة')} • ${esc(FOOD[m.food] || '')}${m.notes ? ' • ' + esc(m.notes) : ''}</div>
          <div class="times">${m.times.map((t) => `<span>${fmt(t)}</span>`).join('')}</div>
          <div class="row wrap-row"><button type="button" class="btn btn-sm" data-edit="${m.id}">✎ تعديل</button><button type="button" class="btn btn-sm btn-danger" data-del="${m.id}">🗑 حذف</button></div></div>
        </li>`).join('');
      }

      function render() { renderNext(); renderToday(); renderBars(); renderList(); renderClock(); syncAlerts(); }

      /* ---- النموذج ---- */
      const f = { name: $('#m-name'), dose: $('#m-dose'), kind: $('#m-kind'), time: $('#m-time'), food: $('#m-food'), notes: $('#m-notes'), photo: $('#m-photo'), photoPreview: $('#m-photo-preview'), photoImg: $('#m-photo-img'), photoRemove: $('#m-photo-remove'), err: $('#m-err') };
      let formImage = '', photoToken = 0, photoBusy = false;
      const photoStatus = $('#m-photo-status');
      const setPhotoBusy = busy => { photoBusy = busy; $('#m-submit').disabled = busy; };
      function renderFormImage(){
        const ok = validImg(formImage);
        f.photoPreview.hidden = !ok;
        if (ok) f.photoImg.src = formImage; else f.photoImg.removeAttribute('src');
      }
      function clearFormImage(clearInput = true){ photoToken++; setPhotoBusy(false); formImage = ''; renderFormImage(); photoStatus.textContent = ''; if (clearInput) {f.photo.value = ''; $('#m-native-camera').value='';} }
      function encodePhoto(img, w, h){
        if (!w || !h) throw new Error('image');
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1000 / Math.max(w,h));
        canvas.width = Math.max(1,Math.round(w*scale)); canvas.height = Math.max(1,Math.round(h*scale));
        const ctx = canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width,canvas.height);
        let data = canvas.toDataURL('image/jpeg',.82);
        if (data.length>300000) data=canvas.toDataURL('image/jpeg',.65);
        if (data.length>400000) {const small=document.createElement('canvas');small.width=Math.max(1,Math.round(canvas.width*.65));small.height=Math.max(1,Math.round(canvas.height*.65));small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);data=small.toDataURL('image/jpeg',.72);}
        if (!validImg(data) || data.length>400000) throw new Error('size');
        return data;
      }
      async function fileToDataUrl(file){
        const url = URL.createObjectURL(file);
        try {const img = await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});return encodePhoto(img,img.naturalWidth,img.naturalHeight);}
        finally {URL.revokeObjectURL(url);}
      }
      async function choosePhoto(input){
        const file=input.files?.[0]; if(!file)return;
        const token=++photoToken; setPhotoBusy(false);
        if ((file.type && !file.type.startsWith('image/')) || file.size>20*1024*1024){photoStatus.textContent='اختر صورة صالحة أصغر من 20 ميجابايت.';input.value='';return;}
        setPhotoBusy(true); photoStatus.textContent='جاري تجهيز الصورة…';
        try {const data=await fileToDataUrl(file);if(token!==photoToken)return;formImage=data;renderFormImage();photoStatus.textContent='الصورة جاهزة. احفظ الدواء لتثبيتها.';}
        catch(_){if(token===photoToken)photoStatus.textContent='تعذّر قراءة الصورة. جرّب صورة JPEG أو PNG.';}
        finally{if(token===photoToken){setPhotoBusy(false);input.value='';}}
      }
      const camDlg=$('#med-camera-dialog'), camVideo=$('#m-camera-video'), camStatus=$('#m-camera-status'), camShot=$('#m-camera-shot');
      let medStream=null, camToken=0;
      function stopMedCamera(){camToken++;if(medStream)medStream.getTracks().forEach(t=>t.stop());medStream=null;camVideo.srcObject=null;camShot.disabled=true;}
      function closeMedCamera(){stopMedCamera();if(camDlg.open)camDlg.close();}
      $('#m-camera-open').addEventListener('click',async()=>{
        camDlg.showModal();camStatus.textContent='اسمح باستخدام الكاميرا. يمكنك اختيار كاميرا الهاتف بدلًا من ذلك.';
        const token=++camToken;
        try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('unavailable');const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});if(token!==camToken||!camDlg.open){s.getTracks().forEach(t=>t.stop());return;}medStream=s;camVideo.srcObject=s;await camVideo.play();if(token!==camToken)return;camShot.disabled=!camVideo.videoWidth;camStatus.textContent='الكاميرا جاهزة. اضغط التقاط الصورة.';}
        catch(_){if(token===camToken){stopMedCamera();camStatus.textContent='تعذّر تشغيل الكاميرا. تحقق من الإذن أو استخدم كاميرا الهاتف أو اختيار صورة.';}}
      });
      camVideo.addEventListener('loadedmetadata',()=>{if(medStream && camDlg.open)camShot.disabled=false;});
      $('#m-camera-close').addEventListener('click',closeMedCamera);
      camDlg.addEventListener('close',stopMedCamera);camDlg.addEventListener('cancel',stopMedCamera);
      $('#m-camera-fallback').addEventListener('click',()=>{closeMedCamera();$('#m-native-camera').click();});
      camShot.addEventListener('click',()=>{try{const data=encodePhoto(camVideo,camVideo.videoWidth,camVideo.videoHeight);photoToken++;setPhotoBusy(false);formImage=data;renderFormImage();closeMedCamera();photoStatus.textContent='تم التقاط الصورة. احفظ الدواء لتثبيتها.';$('#m-camera-open').focus();}catch(_){camStatus.textContent='تعذّر التقاط الصورة. حاول مرة أخرى.';}});
      window.addEventListener('hashchange',closeMedCamera);window.addEventListener('pagehide',closeMedCamera);document.addEventListener('visibilitychange',()=>{if(document.hidden)closeMedCamera();});
      $('#med-add-jump').addEventListener('click',()=>{f.name.focus();f.name.scrollIntoView({block:'center'});});
      for(const [id,target] of [['med-today-jump','today-heading'],['med-alert-jump','alarm-heading']])$('#'+id).addEventListener('click',()=>{const el=$('#'+target);el.focus();el.scrollIntoView({block:'start'});});
      function renderFormTimes() {
        const ul = $('#m-times');
        ul.innerHTML = formTimes.map((t) => `<li>${fmt(t)}<button type="button" data-rm="${t}" aria-label="حذف الموعد ${fmt(t)}">✕</button></li>`).join('');
      }
      function addTime() {
        const v = f.time.value;
        if (!v) { f.err.textContent = 'اختر وقتاً أولاً.'; f.time.focus(); return; }
        if (formTimes.includes(v)) { f.err.textContent = 'هذا الموعد مضاف بالفعل.'; return; }
        f.err.textContent = '';
        formTimes.push(v); formTimes.sort((a, b) => toMin(a) - toMin(b));
        f.time.value = ''; renderFormTimes();
      }
      function resetForm() {
        editing = null; formTimes = [];
        $('#med-form').reset(); renderFormTimes(); clearFormImage(false);
        f.err.textContent = ''; f.name.removeAttribute('aria-invalid');
        $('#form-title').textContent = 'إضافة دواء'; $('#m-submit').textContent = 'حفظ الدواء'; $('#m-cancel').hidden = true;
      }
      $('#m-add-time').addEventListener('click', addTime);
      f.time.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTime(); } });
      $('#m-times').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { formTimes = formTimes.filter((t) => t !== b.dataset.rm); renderFormTimes(); } });
      $('#m-cancel').addEventListener('click', resetForm);
      f.photo.addEventListener('change',()=>choosePhoto(f.photo));
      $('#m-native-camera').addEventListener('change',e=>choosePhoto(e.target));
      f.photoRemove.addEventListener('click', () => { clearFormImage(); announce('تم حذف صورة الدواء'); });

      $('#med-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if(photoBusy)return;
        if (f.time.value && !formTimes.includes(f.time.value)) addTime();
        const name = f.name.value.trim();
        if (!name) { f.err.textContent = 'من فضلك اكتب اسم الدواء.'; f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
        if (!formTimes.length) { f.err.textContent = 'أضف موعداً واحداً على الأقل.'; f.time.focus(); return; }
        f.name.removeAttribute('aria-invalid'); f.err.textContent = '';
        const rec = { id: editing || uid(), name, dose: f.dose.value.trim(), kind: f.kind.value, times: [...formTimes], food: f.food.value, notes: f.notes.value.trim(), image: validImg(formImage) ? formImage : '' };
        const updated=editing?meds.map(m=>m.id===editing?rec:m):[...meds,rec];
        if(!store.set('meds',updated)){f.err.textContent='تعذّر الحفظ على الجهاز. قد تكون مساحة التخزين ممتلئة. جرّب حذف الصورة أو تحرير مساحة.';f.err.scrollIntoView({block:'center'});return;}
        meds=updated; render();
        toast(editing ? 'تم حفظ التعديلات' : 'تمت إضافة الدواء');
        announce(editing ? 'تم حفظ التعديلات' : 'تمت إضافة الدواء ' + name);
        resetForm();
      });

      $('#med-list').addEventListener('click', (e) => {
        const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
        if (ed) {
          const m = meds.find((x) => x.id === ed.dataset.edit); if (!m) return;
          editing = m.id; formTimes = [...m.times];
          f.name.value = m.name; f.dose.value = m.dose || ''; f.kind.value = m.kind || '💊'; f.food.value = m.food || 'any'; f.notes.value = m.notes || '';
          clearFormImage(); formImage = validImg(m.image) ? m.image : ''; renderFormImage();
          renderFormTimes();
          $('#form-title').textContent = 'تعديل: ' + m.name; $('#m-submit').textContent = 'حفظ التعديلات'; $('#m-cancel').hidden = false;
          $('#med-form').scrollIntoView({ block: 'center', behavior: root.getAttribute('data-motion') === 'reduced' ? 'auto' : 'smooth' });
          f.name.focus();
        }
        if (del) {
          const m = meds.find((x) => x.id === del.dataset.del);
          if (m && window.confirm(`هل تريد حذف «${m.name}» نهائياً؟`)) {
            meds = meds.filter((x) => x.id !== m.id); save(); render(); toast('تم حذف الدواء'); announce('تم حذف الدواء');
            if (editing === m.id) resetForm();
          }
        }
      });

      const onAct = (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'undo') mark(b.dataset.key, null); else mark(b.dataset.key, a);
        announce(a === 'taken' ? 'تم تسجيل الجرعة' : a === 'skipped' ? 'تم تخطي الجرعة' : 'تم التراجع');
        if (a === 'taken') toast('✔ أحسنت! تم تسجيل الجرعة');
      };
      $('#doses').addEventListener('click', onAct);
      $('#next-card').addEventListener('click', (e) => {
        if (e.target.closest('#load-sample')) { loadSample(); return; }
        onAct(e);
      });

      function loadSample() {
        const n = new Date(); n.setMinutes(n.getMinutes() + 2);
        const soon = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
        if (meds.length) { toast('احذف البيانات التجريبية يدويًا إن أردت. لن نستبدل أدويتك.'); return; }
        meds = [
          { id: uid(), name: 'فيتامين د', dose: 'قرص واحد', kind: '💊', times: ['09:00'], food: 'after', notes: '' },
          { id: uid(), name: 'دواء الضغط', dose: 'قرص 5 ملجم', kind: '💊', times: ['08:00', '20:00'], food: 'any', notes: 'في نفس الموعد يومياً' },
          { id: uid(), name: 'تجربة التنبيه', dose: 'جرعة تجريبية', kind: '💧', times: [soon], food: 'any', notes: 'ستظهر بعد دقيقتين تقريباً' },
        ];
        save(); render();
        toast('أضفنا أمثلة، أحدها بعد دقيقتين لتجربة التنبيه');
        announce('تم تحميل أمثلة تجريبية');
      }

      /* ---- الإشعارات ---- */
      function notifStatus() {
        const s = $('#n-status');
        if (!('Notification' in window)) { s.textContent = 'متصفحك لا يدعم إشعارات النظام، سنستخدم التنبيه داخل الصفحة والصوت.'; return; }
        const p = Notification.permission;
        s.textContent = p === 'granted' ? '✔ إشعارات المتصفح مفعّلة.' : p === 'denied' ? 'الإشعارات محظورة. فعّلها من إعدادات الموقع في المتصفح.' : 'الإشعارات غير مفعّلة بعد.';
      }
      $('#n-perm').addEventListener('click', async () => {
        if (!('Notification' in window)) { notifStatus(); return; }
        try { await Notification.requestPermission(); } catch (e) { /* تجاهل */ }
        notifStatus();
      });
      $('#n-test').addEventListener('click', () => {
        unlockAudio();
        if (!prefs.sound && !prefs.voice) { toast('فعّل نغمة التنبيه أو النطق الصوتي أولًا'); return; }
        silence('test-x');
        const d = { key: 'test', med: { name: 'دواء تجريبي', dose: 'جرعة تجريبية', kind: '💊', food: 'any' } };
        const el = document.getElementById('al-test-' + 'x'); if (el) el.remove();
        fireAlert(d, 'test-x', false);
      });

      $('#n-calendar').addEventListener('click', () => {
        const all=doses(); if(!all.length){toast('أضف موعد دواء أولًا');return;}
        const escI = s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
        const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
        const localDate = d=>dateKey(d).replace(/-/g,'');
        const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RAFIQ//Medication Schedule//AR','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
        for (const x of all) {const [hh,mm]=x.time.split(':');const dt=new Date();dt.setHours(+hh,+mm,0,0);if(dt<new Date())dt.setDate(dt.getDate()+1);
          const start=localDate(dt)+'T'+hh+mm+'00';lines.push('BEGIN:VEVENT','UID:'+x.med.id+'-'+hh+mm+'@sanad.local','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT1M','RRULE:FREQ=DAILY','SUMMARY:'+escI('موعد الدواء: '+x.med.name),'DESCRIPTION:'+escI([x.med.dose,FOOD[x.med.food],x.med.notes].filter(Boolean).join(' - ')),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+escI('موعد الدواء: '+x.med.name),'END:VALARM','END:VEVENT');}
        lines.push('END:VCALENDAR');downloadFile('rafiq-medications.ics',lines.join('\r\n')+'\r\n','text/calendar;charset=utf-8');
        toast('تم تجهيز ملف التقويم؛ استورده في تطبيق التقويم.');
      });
      /* ---- بدء التشغيل ---- */
      notifStatus();
      render();
      setInterval(tick, 1000);
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)tick();});
      window.addEventListener("focus",tick);
      window.addEventListener("storage",e=>{if(e.key==="sanad:meds"||e.key==="sanad:log"||e.key==="sanad:alerts-v2"){meds=store.get("meds",[]);log=store.get("log",{});alerts=store.get("alerts-v2",{});render();}});
      setTimeout(tick, 1500);

      return { render };
    })();

    /* ===================== شرح فكرة كل أداة ===================== */
    const P = (t) => `<p class="st-p">${t}</p>`;
    const Q = (t) => `<blockquote class="st-quote">${t}</blockquote>`;
    const UL = (a) => `<ul class="st-list">${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const OL = (a) => `<ol class="st-steps">${a.map(([h, t]) => `<li><strong>${h}</strong><span>${t}</span></li>`).join('')}</ol>`;
    const IMP = (a) => `<div class="st-impact">${a.map(([i, h, t]) => `<div class="st-card"><span class="st-ic" aria-hidden="true">${i}</span><strong>${h}</strong><span>${t}</span></div>`).join('')}</div>`;
    const NOTE = (t) => `<p class="st-note">${t}</p>`;
    const TABS = ['❤️ قصتنا', '🧩 المشكلة', '💡 الحل', '🌍 الأثر'];

    const STORIES = {
      home: {
        hook: 'تقنية صغيرة قد تصنع فرقًا كبيرًا في يوم إنسان',
        panels: [
          P('بدأت الفكرة من أسئلة بسيطة: ماذا لو استطاع شخص أصم أن يطلب المساعدة وهو واثق أن أحدًا سيفهمه؟ وماذا لو تذكّر أبوك دواءه في موعده دون أن يتصل به أحد؟') +
            P('«رفيق» منصة مساعدة تجمع أدوات الوصول والتواصل وتذكير الأدوية لدعم استقلالية الأشخاص ذوي الإعاقة.') +
            Q('أجمل التقنيات هي التي تخدم الإنسان بهدوء، دون أن تطلب منه أن يتعلّم كيف يستخدمها.'),
          P('ثلاث مشكلات يومية يعيشها كثيرون بصمت:') +
            UL(['<strong>حاجز التواصل</strong> بين الصم والسامعين.', '<strong>حيرة الفرز:</strong> أين أضع البطارية؟ وأين أرمي الزيت المستعمل؟', '<strong>نسيان الدواء</strong> عند كبار السن والمرضى.']) +
            P('والأصعب أن الحلول المتاحة غالبًا معقدة، أو تطلب حسابًا، أو لا تخاطب الناس بعربية بسيطة.'),
          P('منصة واحدة وثلاث أدوات، تقوم على ثلاثة مبادئ: <strong>بساطة</strong> تناسب الجميع، و<strong>إتاحة</strong> لكل القدرات، و<strong>خصوصية</strong> تُبقي بياناتك عندك.') +
            OL([['افتح الموقع', 'بلا تسجيل ولا تثبيت.'], ['اختر الأداة', 'من القائمة أو من الصفحة الرئيسية.'], ['استفد في ثوانٍ', 'واجهات كبيرة وواضحة وخطوات قليلة.']]),
          IMP([['♿', 'شمول', 'تباين عالٍ وتكبير للخط وتنقّل بالكيبورد وتوافق مع قارئ الشاشة.'], ['🔒', 'خصوصية', 'لا حسابات ولا خوادم، وكل شيء يعمل داخل متصفحك.'], ['🤝', 'مجتمع أقوى', 'أدوات تحمي وتوعّي وتقرّب الناس من بعضهم.']]),
        ],
      },
      sign: {
        hook: 'الصمت ليس عجزًا.. الحاجز الحقيقي أننا لا نعرف كيف نُصغي بأعيننا',
        panels: [
          P('تخيّل أنك في صيدلية أو عيادة وتريد أن تقول «أحتاج مساعدة»، لكن لا أحد حولك يفهم إشارتك. هذا الموقف يعيشه كثير من الصم، ليس لأنهم بلا لغة، بل لأن من حولهم لا يعرفونها.') +
            P('أضفنا لوحة تواصل عربية وقاموسًا مرئيًا قابلًا للتوسعة، مع تجربة محدودة لأوضاع اليد.') +
            Q('حين نفهم بعضنا، يصير العالم أقرب.'),
          UL(['يقدّر الاتحاد العالمي للصم أن نحو 70 مليون أصم حول العالم يستخدمون لغات الإشارة.', 'المترجمون المتخصصون قليلون وغير متاحين في كل مكان ولا في كل وقت.', 'في المواقف العاجلة (طبيب، بنك، مواصلات) قد لا يوجد من يفهم الإشارة.', 'الكتابة ليست دائمًا حلًا، فلغة الإشارة لها قواعدها الخاصة المختلفة عن لغة الكتابة.']),
          P('نستخدم كاميرا جهازك ونموذجًا للتعرف على اليد يرصد 21 نقطة فيها، ثم نحوّل شكل الأصابع إلى كلمة تُضاف للجملة وتُنطق بصوت عالٍ.') +
            OL([['شغّل الكاميرا', 'أظهر يدًا واحدة أمام الكاميرا في مكان مضاء.'], ['ثبّت الإشارة', 'لحظة قصيرة حتى يمتلئ المؤشر الأخضر.'], ['اقرأ واسمع', 'تظهر الكلمة في الجملة ويمكنك نطقها أو نسخها.']]) +
            P('<strong>ما يميّزه:</strong> يعمل من المتصفح بلا تطبيق ولا حساب، والفيديو لا يغادر جهازك.'),
          IMP([['🧏', 'للصم وضعاف السمع', 'استقلالية أكبر في المواقف اليومية.'], ['👨‍👩‍👧', 'للأسرة والأصدقاء', 'بداية سهلة لتعلّم الإشارات الأساسية.'], ['🏥', 'للمؤسسات', 'استقبال أكثر شمولًا في العيادات والبنوك والمدارس.']]) +
            NOTE('<strong>بصدق:</strong> هذه نسخة تجريبية تتعرف على 8 أوضاع يد تجريبية غير معتمدة، وهي مصمّمة لتتوسع بإضافة إشارات جديدة أو بنموذج تعلّم آلي مدرّب على لغة الإشارة العربية.'),
        ],
      },
      waste: {
        hook: 'ما نرميه اليوم يعود إلينا غدًا.. في هوائنا وأرضنا وطعامنا',
        panels: [
          P('في كل بيت سلة مهملات، وفي هذه السلة أشياء كثيرة كان يمكن أن تبدأ حياة جديدة: ورقة تصير ورقة، وقشر الخضار يصير سمادًا، وزجاجة تصير مزهرية.') +
            P('لكن أغلبنا يرمي كل شيء معًا لأننا ببساطة لا نعرف: أين نضع هذا؟') +
            Q('طفل يتعلّم الفرز اليوم يحمي مدينته غدًا.'),
          UL(['الناس يحتارون بين حاويات كثيرة ولا يجدون إجابة سريعة بالعربية.', 'الخلط بين الأنواع قد يُفسد دفعة كاملة قابلة للتدوير.', 'مواد خطرة (بطاريات، زيوت، أدوية منتهية) تُرمى مع القمامة العادية.', 'يُهدَر ما يمكن إعادة استخدامه أو تحويله إلى سماد.']),
          P('اكتب اسم أي مخلّف فتعرف فورًا <strong>أين تضعه</strong>، و<strong>كيف تجهّزه</strong>، وما <strong>البديل الذكي عن الرمي</strong>.') +
            OL([['ابحث', 'اكتب الاسم أو اختر الفئة.'], ['جهّز', 'اشطف أو افرد أو افصل حسب الإرشاد.'], ['ضع أو أعد الاستخدام', 'الحاوية الصحيحة أو فكرة لإعادة الاستخدام.']]) +
            P('<strong>ما يميّزه:</strong> «تحدّي الفرز» يحوّل التعلّم إلى لعبة ممتعة للأطفال والكبار.'),
          IMP([['🏠', 'للأسرة', 'عادة يومية بسيطة تقلّل ما يُرمى.'], ['🏫', 'للمدارس', 'نشاط تفاعلي لتعليم الأطفال حماية البيئة.'], ['🌱', 'للبيئة', 'مخلفات أقل في المقالب وموارد أكثر تعود للاستخدام.']]) +
            NOTE('<strong>تنبيه:</strong> أسماء الحاويات وألوانها إرشادية وتختلف من منطقة لأخرى، فتأكد من نظام الجمع في حيّك.'),
        ],
      },
      meds: {
        hook: 'جرعة منسيّة قد تكون الفرق بين يوم عادي ويوم صعب',
        panels: [
          P('كم مرة سألتَ أحد والديك: «هل أخذت دواءك؟». السؤال يحمل حبًّا وقلقًا في آن واحد، لكنك لا تستطيع أن تكون بجانبهم في كل موعد.') +
            P('هذه الأداة تحاول أن تكون ذلك الصوت اللطيف الذي يقول في الوقت المناسب: «حان موعد دوائك».') +
            Q('الاهتمام الصغير في وقته يصنع فرقًا كبيرًا.'),
          UL(['تشير تقارير لمنظمة الصحة العالمية إلى أن نحو نصف المرضى الذين يتناولون علاجًا طويل الأمد لا يلتزمون به كما وُصف.', 'تعدّد الأدوية والمواعيد يربك كبار السن.', 'كثير من التطبيقات معقدة، بخط صغير، وتتطلب حسابًا.', 'نسيان الجرعات قد يضعف أثر العلاج.']),
          P('واجهة <strong>كبيرة وواضحة</strong> تذكّرك بالصوت والنطق والإشعار، وتسجّل التزامك بضغطة واحدة.') +
            OL([['أضف دواءك', 'الاسم والجرعة ومواعيد اليوم.'], ['استقبل التذكير', 'صوت ونطق وإشعار في الموعد.'], ['اضغط «تناولته»', 'وتابع التزامك خلال الأسبوع.']]) +
            P('<strong>ما يميّزه:</strong> بلا حساب ولا خوادم، وبياناتك تبقى على جهازك.'),
          IMP([['🧓', 'لكبار السن', 'استقلالية وثقة في إدارة أدويتهم.'], ['💞', 'للأسرة', 'طمأنينة بأن الدواء لن يُنسى.'], ['📈', 'للالتزام العلاجي', 'متابعة واضحة تشجّع على الاستمرار.']]) +
            NOTE('<strong>تنبيه طبي:</strong> الأداة للتذكير فقط، ولا تغني عن استشارة الطبيب أو الصيدلي.'),
        ],
      },
    };

    $$('[data-story]').forEach((box) => {
      const key = box.dataset.story, s = STORIES[key];
      if (!s) return;
      box.innerHTML = `
        <div class="story-head"><p class="story-kicker">فكرة المشروع</p><h2 class="story-title" id="st-${key}">${s.hook}</h2></div>
        <div class="story-tabs" role="tablist" aria-label="شرح الفكرة">
          ${TABS.map((t, i) => `<button type="button" class="story-tab" role="tab" id="stab-${key}-${i}" aria-controls="span-${key}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${t}</button>`).join('')}
        </div>
        ${s.panels.map((html, i) => `<div class="story-panel" role="tabpanel" id="span-${key}-${i}" aria-labelledby="stab-${key}-${i}" tabindex="0"${i === 0 ? '' : ' hidden'}>${html}</div>`).join('')}`;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-labelledby', 'st-' + key);
      const tabs = $$('[role="tab"]', box), panels = $$('[role="tabpanel"]', box);
      const select = (i, focus) => {
        tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
        if (focus) tabs[i].focus();
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => select(i));
        t.addEventListener('keydown', (e) => {
          const n = tabs.length;
          let k = null;
          if (e.key === 'ArrowLeft') k = (i + 1) % n;          /* RTL: اليسار = التالي */
          else if (e.key === 'ArrowRight') k = (i - 1 + n) % n;
          else if (e.key === 'Home') k = 0;
          else if (e.key === 'End') k = n - 1;
          if (k !== null) { e.preventDefault(); select(k, true); }
        });
      });
    });

    /* ===================== التشغيل ===================== */
    window.RafiqAccess = { nextDose: () => { Meds.render(); const label = $('#med-count-label').textContent; return label && label !== 'لا توجد مواعيد' ? 'الجرعة المجدولة التالية: ' + label : 'لا توجد مواعيد دواء مجدولة.'; } };
    applyPrefs();
    route();
  })();
}
