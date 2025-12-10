
    /* ===== Quick app state ===== */
    const display = document.getElementById('display');
    const sub = document.getElementById('subdisplay');
    const keys = document.getElementById('keys');
    const historyEl = document.getElementById('history');
    const equals = document.getElementById('equals');
    const ac = document.getElementById('ac');
    const del = document.getElementById('del');
    const voiceBtn = document.getElementById('voiceBtn');
    const vibeBtn = document.getElementById('vibeBtn');
    const themeButtons = document.querySelectorAll('.theme-button');

    let history = JSON.parse(localStorage.getItem('calc_history')||'[]');
    let vibeOn = true;
    let recognition = null;
    let listening = false;

    /* Splash hide */
    window.addEventListener('load', ()=>{
      setTimeout(()=>{
        document.getElementById('splash').classList.add('hidden');
      },700);
    });

    /* render history */
    function renderHistory(){
      historyEl.innerHTML='';
      if(history.length===0){ historyEl.innerHTML = '<div class="small">No history yet</div>'; return; }
      history.slice().reverse().forEach((h,idx)=>{
        const div = document.createElement('div'); div.className='history-item';
        const code = document.createElement('code'); code.textContent = h.expr + ' = ' + h.res;
        const time = document.createElement('div'); time.className='small'; time.textContent = new Date(h.t).toLocaleString();
        div.appendChild(code); div.appendChild(time);
        // tap to reuse
        div.addEventListener('click', ()=>{ display.value = h.expr; sub.textContent = 'Loaded from history'; vibrateShort(); });
        // long press to evaluate
        let timer=null;
        div.addEventListener('pointerdown', ()=>{ timer=setTimeout(()=>{ calculate(h.expr); },700); });
        div.addEventListener('pointerup', ()=>{ clearTimeout(timer); });
        historyEl.appendChild(div);
      });
    }

    renderHistory();

    /* key handling */
    keys.addEventListener('click', (e)=>{
      const btn = e.target.closest('button'); if(!btn) return;
      const key = btn.dataset.key;
      if(btn.id==='equals'){ calculate(); return; }
      if(btn.id==='ac'){ display.value=''; sub.textContent='Cleared'; vibrateShort(); return; }
      if(btn.id==='del'){ display.value = display.value.slice(0,-1); vibrateShort(); return; }
      if(typeof key!=='undefined'){
        append(key);
        vibrateShort();
      }
    });

    function append(k){
      if(display.value==='0') display.value='';
      display.value += k;
      sub.textContent='Typing...';
    }

    /* calculate expression (optionally pass expr) */
    function calculate(expr=null){
      const raw = expr!==null? String(expr) : display.value || '';
      if(!raw.trim()) { sub.textContent='Nothing to calculate'; return; }
      try{
        let transformed = transform(raw);
        // eslint-disable-next-line no-eval
        const result = eval(transformed);
        display.value = String(result);
        sub.textContent = raw + ' = ' + result;
        pushHistory(raw, result);
        vibrateShort();
      }catch(err){ display.value = 'Error'; sub.textContent = 'Invalid expression'; vibrateError(); }
    }

    /* push history */
    function pushHistory(expr,res){
      history.push({expr, res, t: Date.now()});
      // keep max 200
      if(history.length>200) history.shift();
      localStorage.setItem('calc_history', JSON.stringify(history));
      renderHistory();
    }

    document.getElementById('clearHistory').addEventListener('click', ()=>{ history=[]; localStorage.removeItem('calc_history'); renderHistory(); vibrateShort(); });

    /* transform common math to JS */
    function transform(s){
      return s
        .replace(/π|pi/g,'Math.PI')
        .replace(/√\(/g,'Math.sqrt(')
        .replace(/sqrt\(/g,'Math.sqrt(')
        .replace(/sin\(/g,'Math.sin(')
        .replace(/cos\(/g,'Math.cos(')
        .replace(/tan\(/g,'Math.tan(')
        .replace(/log\(/g,'Math.log10(')
        .replace(/ln\(/g,'Math.log(')
        .replace(/([0-9])\s*%/g,'($1/100)')
        .replace(/(\d+)\s*\^\s*(\d+)/g,'Math.pow($1,$2)')
        .replace(/\^/g,'**');
    }

    /* vibration helpers */
    function vibrateShort(){ if(!vibeOn) return; if(navigator.vibrate) navigator.vibrate(12); }
    function vibrateError(){ if(!vibeOn) return; if(navigator.vibrate) navigator.vibrate([30,20,30]); }

    vibeBtn.addEventListener('click', ()=>{ vibeOn = !vibeOn; vibeBtn.textContent = vibeOn? 'On':'Off'; vibrateShort(); });

    /* Theme buttons */
    themeButtons.forEach(b=>{
      b.addEventListener('click', ()=>{
        const t = b.dataset.theme;
        document.documentElement.className = t; // overwrite all theme classes
        // persist
        localStorage.setItem('calc_theme', t);
      });
    });
    // restore theme
    (function(){ const t = localStorage.getItem('calc_theme')||''; if(t){ document.documentElement.className = t; }})();

    /* Voice recognition (graceful) */
    function setupVoice(){
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if(!SpeechRecognition){ voiceBtn.textContent='N/A'; voiceBtn.disabled=true; return; }
      recognition = new SpeechRecognition(); recognition.lang='en-IN'; recognition.interimResults=false; recognition.maxAlternatives=1;

      recognition.addEventListener('result', (e)=>{
        const text = e.results[0][0].transcript;
        sub.textContent = 'Heard: ' + text;
        // convert spoken words to math tokens
        const mapped = speechToMath(text);
        display.value += mapped;
        vibrateShort();
      });

      recognition.addEventListener('end', ()=>{ listening=false; voiceBtn.textContent='Start'; });

      voiceBtn.addEventListener('click', ()=>{
        if(listening){ recognition.stop(); listening=false; voiceBtn.textContent='Start'; }
        else { recognition.start(); listening=true; voiceBtn.textContent='Stop'; }
      });
    }

    function speechToMath(s){
      // basic mapping; can be extended
      return s.toLowerCase()
        .replace(/plus/g,'+')
        .replace(/minus|subtract/g,'-')
        .replace(/times|multiply by|into/g,'*')
        .replace(/divided by|over/g,'/')
        .replace(/open bracket|open parenthesis/g,'(')
        .replace(/close bracket|close parenthesis/g,')')
        .replace(/power of|to the power of/g,'^')
        .replace(/point|dot/g,'.')
        .replace(/pi/g,'pi')
        .replace(/square root of/g,'sqrt(')
        .replace(/sin|sine/g,'sin(')
        .replace(/cos|cosine/g,'cos(')
        .replace(/tan|tangent/g,'tan(')
        .replace(/log/g,'log(')
        .replace(/percent/g,'%')
        .replace(/[a-z]+/g,function(m){ return m; });
    }

    setupVoice();

    /* keyboard support */
    window.addEventListener('keydown', (e)=>{
      if(e.key==='Enter'){ calculate(); e.preventDefault(); }
      if(e.key==='Backspace'){ display.value = display.value.slice(0,-1); }
      if(e.key.match(/[0-9.+\-*/()%\^]/)){ append(e.key); }
    });

    /* long press for mobile haptic + visual feedback already via pointerdown in history item */

    // small helper to load previous display when clicking history — done above

    // restore history view after script is ready
    renderHistory();

    // convenience: double-click equals to evaluate quickly
    equals.addEventListener('dblclick', ()=>{ calculate(); });

    // small UX: allow tapping the display to copy
    display.addEventListener('click', ()=>{ navigator.clipboard && navigator.clipboard.writeText(display.value).then(()=>{ sub.textContent='Copied to clipboard'; vibrateShort(); }, ()=>{}); });

    // expose calculate for history long-press
    window.calculate = calculate;

  