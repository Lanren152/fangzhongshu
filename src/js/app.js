
// ===== NAVIGATION =====
const pageScroll = {};
function showPage(pageName, resetScroll) {
  if (_breathPlaying && pageName !== 'health') {
    var bt = document.querySelector('#breath-widget .breath-toggle-btn');
    if (bt && bt.getAttribute('aria-pressed') === 'true') toggleBreathGuide(bt);
  }
  const _curPage = document.querySelector('.page.active');
  if (_curPage && _curPage.id !== 'page-' + pageName) pageScroll[_curPage.id.replace('page-','')] = window.scrollY;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageName).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach((b,i) => {
    b.classList.remove('active');
    b.removeAttribute('aria-current');
  });
  const btns = document.querySelectorAll('.nav-btn');
  const pages = ['overview','techniques','readher','health','herb','references'];
  const idx = pages.indexOf(pageName);
  if (idx >= 0 && idx < btns.length) { btns[idx].classList.add('active'); btns[idx].setAttribute('aria-current','page'); }
  // Reset sub-tabs when switching pages
  if (pageName === 'readher') {
    document.querySelectorAll('#page-readher .health-section').forEach(s => s.classList.remove('active'));
    var fp = document.getElementById('readher-foreplay');
    if (fp) fp.classList.add('active');
    document.querySelectorAll('#page-readher .health-tab').forEach((b,i) => {
      b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      if (i === 0) { b.classList.add('active'); b.setAttribute('aria-current','page'); }
    });
  }
  if (pageName === 'health') {
    document.querySelectorAll('#page-health .health-section').forEach(s => s.classList.remove('active'));
    var hp = document.getElementById('health-practice');
    if (hp) hp.classList.add('active');
    document.querySelectorAll('#page-health .health-tab').forEach((b,i) => {
      b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      if (i === 0) { b.classList.add('active'); b.setAttribute('aria-current','page'); }
    });
  }
  if (pageName === 'references') {
    document.querySelectorAll('#page-references .health-section').forEach(s => s.classList.remove('active'));
    var rf = document.getElementById('ref-figures');
    if (rf) rf.classList.add('active');
    document.querySelectorAll('#page-references .health-tab').forEach((b,i) => {
      b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      if (i === 0) { b.classList.add('active'); b.setAttribute('aria-current','page'); }
    });
  }
  if (pageName === 'herb') {
    document.querySelectorAll('#page-herb .herb-section').forEach(s => s.classList.remove('active'));
    var hf = document.getElementById('herb-formula');
    if (hf) hf.classList.add('active');
    document.querySelectorAll('#page-herb .herb-tab').forEach((b,i) => {
      b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      if (i === 0) { b.classList.add('active'); b.setAttribute('aria-current','page'); }
    });
  }
  // Scroll reveal: register targets on the newly active page
  var newPage = document.getElementById('page-' + pageName);
  if (newPage) srScan(newPage);
  const _y = resetScroll ? 0 : (pageScroll[pageName] || 0);
  if (resetScroll) pageScroll[pageName] = 0;
  try { window.scrollTo({ top: _y, behavior: 'instant' }); } catch (e) { window.scrollTo(0, _y); }
  if (newPage) srSync(newPage);
}
function clearEntranceStyles(el, delay) {
  setTimeout(function() {
    el.style.opacity = '';
    el.style.transform = '';
    el.style.transition = '';
  }, delay);
}
function toggleMobileNav() {
  const links = document.querySelector('.nav-links');
  const btn = document.querySelector('.nav-hamburger');
  const open = links.classList.toggle('open');
  btn.setAttribute('aria-expanded', open);
}
function closeMobileNav() {
  document.querySelector('.nav-links').classList.remove('open');
  document.querySelector('.nav-hamburger').setAttribute('aria-expanded', 'false');
}
function toggleMobileSearch() {
  var wrap = document.getElementById('search-wrap');
  var input = document.getElementById('global-search');
  var btn = document.getElementById('search-toggle-btn');
  if (window.innerWidth > 768) {
    if (input) input.focus();
    return;
  }
  var open = wrap.classList.toggle('expanded');
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && input) input.focus();
}
function switchHealthTab(tab, btn) {
  document.querySelectorAll('#page-health .health-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#page-health .health-tab').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected','false'); });
  document.getElementById('health-' + tab).classList.add('active');
  btn.classList.add('active');
  btn.setAttribute('aria-current', 'page');
  btn.setAttribute('aria-selected', 'true');
  // Scroll reveal: sync newly active section
  var sec = document.getElementById('health-' + tab);
  if (sec) { srScan(sec); srSync(sec); }
}
function switchReferencesTab(tab, btn) {
  document.querySelectorAll('#page-references .health-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#page-references .health-tab').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected','false'); });
  document.getElementById('ref-' + tab).classList.add('active');
  btn.classList.add('active');
  btn.setAttribute('aria-current', 'page');
  btn.setAttribute('aria-selected', 'true');
  var sec = document.getElementById('ref-' + tab);
  if (sec) { srScan(sec); srSync(sec); }
}
function filterReadher(cat, btn) {
  document.querySelectorAll('#readher-filter .filter-chip').forEach(function(c) {
    var on = c === btn;
    c.classList.toggle('active', on);
    c.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  var section = document.getElementById('readher-foreplay');
  if (!section) return;
  var currentH = section.offsetHeight;
  section.style.minHeight = currentH + 'px';
  var allEls = section.querySelectorAll('[data-cat], h3, p.section-intro, p.section-desc, .card-grid');
  allEls.forEach(function(el) {
    if (el.closest('.sr')) return;
    el.style.transition = 'opacity 0.1s ease'; el.style.opacity = '0';
  });
  setTimeout(function() {
    section.querySelectorAll('[data-cat]').forEach(function(el) {
      el.style.display = (cat === 'all' || el.dataset.cat === cat) ? '' : 'none';
    });
    if (cat !== 'all') {
      section.querySelectorAll(':scope > h3:not([data-cat]), :scope > p.section-desc:not([data-cat])').forEach(function(el) {
        el.style.display = 'none';
      });
    } else {
      section.querySelectorAll(':scope > h3, :scope > p.section-desc').forEach(function(el) {
        el.style.display = '';
      });
    }
    updateStepLayout();
    var visible = section.querySelectorAll('[data-cat]:not([style*="display: none"])');
    visible.forEach(function(el, i) {
      if (el.classList.contains('sr')) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 240ms var(--ease-out), transform 240ms var(--ease-out)';
      setTimeout(function() {
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
      }, 24 + i * 24);
      clearEntranceStyles(el, 320 + i * 24);
    });
    section.querySelectorAll(':scope > h3, :scope > p.section-desc, :scope > p.section-intro').forEach(function(el) {
      el.style.opacity = ''; el.style.transition = '';
    });
    srSync(section);
    setTimeout(function() { section.style.minHeight = ''; }, 300);
  }, 110);
}
function switchReadherTab(tab, btn) {
  document.querySelectorAll('#page-readher .health-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#page-readher .health-tab').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected','false'); });
  document.getElementById('readher-' + tab).classList.add('active');
  btn.classList.add('active');
  btn.setAttribute('aria-current', 'page');
  btn.setAttribute('aria-selected', 'true');
  // Scroll reveal: sync newly active section
  var sec = document.getElementById('readher-' + tab);
  if (sec) { srScan(sec); srSync(sec); }
}


function switchHerbTab(tab, btn) {
  document.querySelectorAll('#page-herb .herb-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#page-herb .herb-tab').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); b.setAttribute('aria-selected','false'); });
  document.getElementById('herb-' + tab).classList.add('active');
  btn.classList.add('active');
  btn.setAttribute('aria-current', 'page');
  btn.setAttribute('aria-selected', 'true');
  var sec = document.getElementById('herb-' + tab);
  if (sec) { srScan(sec); srSync(sec); }
}

function filterFormula(cat, btn) {
  document.querySelectorAll('#formula-filter .filter-chip').forEach(c => { c.classList.remove('active'); });
  btn.classList.add('active');
  var items = document.querySelectorAll('#herb-formula .card[data-tags], #herb-formula .filterable-group[data-tags]');
  items.forEach(function(el) {
    if (el.classList.contains('sr')) return;
    el.style.transition = 'opacity 180ms var(--ease-out), transform 180ms var(--ease-out)';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
  });
  setTimeout(function() {
    items.forEach(function(el) {
      var shouldShow = (cat === 'all' || (el.dataset.tags || '').split(',').includes(cat));
      el.style.display = shouldShow ? '' : 'none';
      if (!shouldShow) { el.style.opacity = ''; el.style.transform = ''; }
    });
    var visible = [];
    items.forEach(function(el) { if (el.style.display !== 'none') visible.push(el); });
    visible.forEach(function(el, i) {
      if (el.classList.contains('sr')) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 240ms var(--ease-out), transform 240ms var(--ease-out)';
      setTimeout(function() { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; }, 24 + i * 24);
      clearEntranceStyles(el, 320 + i * 24);
    });
    srSync(document.getElementById('herb-formula'));
  }, 130);
}

// ===== THEME TOGGLE =====
function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  html.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
}

// ===== SEARCH =====
const searchIndex = [];
function buildSearchIndex() {
  techniques.forEach(t => searchIndex.push({type:'体位',title:t.name,desc:t.desc,tags:[t.source,t.type,...(t.tags||[])],target:'techniques',filter:t.source}));
  figures.forEach(f => searchIndex.push({type:'人物',title:f.name,desc:f.desc,tags:[f.era,f.role],target:'references',subtab:'figures'}));
  textData.forEach(t => searchIndex.push({type:'古文',title:t.original.slice(0,40)+'…',desc:t.vernacular.slice(0,60)+'…',tags:[t.source],target:'references',subtab:'texts',filter:t.source}));
  bayiData.forEach(b => searchIndex.push({type:'处方',title:'八益·'+b.name,desc:b.pos+' '+b.num+' '+b.effect,tags:['八益','处方'],target:'health'}));
  searchIndex.push({type:'药方',title:'秃鸡散',desc:'洞玄子方，治阴痿不起',tags:['方剂','yang'],target:'herb',subtab:'formula'});
  searchIndex.push({type:'药方',title:'鹿角散',desc:'洞玄子方，治临事不成',tags:['方剂','yang','sejing'],target:'herb',subtab:'formula'});
  searchIndex.push({type:'药方',title:'三子丹',desc:'千金方三味种子药，治阳不起',tags:['方剂','yang'],target:'herb',subtab:'formula'});
  searchIndex.push({type:'药方',title:'金锁固精丸',desc:'补肾涩精治遗精滑泄',tags:['方剂','sejing'],target:'herb',subtab:'formula'});
  searchIndex.push({type:'中药',title:'淫羊藿',desc:'仙灵脾，房中术媚药之王',tags:['中药','补阳'],target:'herb',subtab:'herb'});
  searchIndex.push({type:'中药',title:'肉苁蓉',desc:'补肾阳益精血之润药',tags:['中药','补阳'],target:'herb',subtab:'herb'});
  searchIndex.push({type:'现代药',title:'西地那非',desc:'万艾可，PDE5抑制剂',tags:['现代','ED'],target:'herb',subtab:'modern'});
  searchIndex.push({type:'现代药',title:'他达拉非',desc:'希爱力，36小时超长效',tags:['现代','ED'],target:'herb',subtab:'modern'});
  searchIndex.push({type:'现代药',title:'达泊西汀',desc:'必利劲，按需服用早泄药',tags:['现代','早泄'],target:'herb',subtab:'modern'});
  indexDomCards('herb-formula', 'formula', '药方');
  indexDomCards('herb-herb', 'herb', '中药');
  indexDomCards('herb-modern', 'modern', '现代药');
}
function indexDomCards(tabId, subtab, type) {
  document.querySelectorAll('#' + tabId + ' .card').forEach(function(card) {
    var titleEl = card.querySelector('.card-title');
    if (!titleEl) return;
    var title = titleEl.textContent.trim();
    var existing = searchIndex.find(function(x){ return x.target === 'herb' && x.title === title; });
    if (existing) { if (!existing.cardTitle) existing.cardTitle = title; return; }
    var bodyEl = card.querySelector('.card-body');
    searchIndex.push({
      type: type, title: title,
      desc: bodyEl ? bodyEl.textContent.trim().slice(0, 60) : '',
      tags: [type, '药石'],
      target: 'herb', subtab: subtab, cardTitle: title
    });
  });
}
function doSearch(query) {
  const results = document.getElementById('search-results');
  if (!query || query.length < 1) { results.classList.remove('show'); const _si=document.getElementById('global-search'); if(_si){_si.setAttribute('aria-expanded','false');_si.removeAttribute('aria-activedescendant');} return; }
  if (searchIndex.length === 0) buildSearchIndex();
  const q = query.toLowerCase();
  const scored = [];
  searchIndex.forEach(function(item, i) {
    const title = (item.title || '').toLowerCase();
    let s = 0;
    if (title === q) s = 4;
    else if (title.indexOf(q) >= 0) s = 3;
    else if ((item.tags || []).some(function(t) { return t.toLowerCase().indexOf(q) >= 0; })) s = 2;
    else if ((item.desc || '').toLowerCase().indexOf(q) >= 0) s = 1;
    if (s > 0) scored.push({ item: item, s: s, i: i });
  });
  scored.sort(function(a, b) { return b.s - a.s || a.i - b.i; });
  const matches = scored.slice(0, 12).map(function(x) { return x.item; });
  if (matches.length === 0) {
    results.innerHTML = '<div class="search-no-results">没有找到匹配的结果</div>';
  } else {
    results.innerHTML = matches.map((m,i) => `
      <div class="search-result-item" role="option" id="search-opt-${i}" aria-selected="false" onclick="navigateFromSearch('${m.target}','${m.filter||''}','${m.subtab||''}','${(m.cardTitle||'').replace(/'/g,'')}')">
        <span class="sr-tag tag-type">${m.type}</span>
        <span class="sr-title">${m.title}</span>
        <div class="sr-desc">${m.desc}</div>
      </div>
    `).join('');
  }
  results.classList.add('show');
  const _sinput=document.getElementById('global-search');
  if(_sinput) _sinput.setAttribute('aria-expanded','true');
}
function searchKeydown(e) {
  const input = e.currentTarget || document.getElementById('global-search');
  const results = document.getElementById('search-results');
  const items = Array.from(results.querySelectorAll('.search-result-item'));
  if (e.key === 'Escape') {
    results.classList.remove('show');
    if (input) { input.value = ''; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); }
    return;
  }
  if (!results.classList.contains('show') || !items.length) return;
  let idx = items.findIndex(function(it) { return it.classList.contains('kbd-active'); });
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (e.key === 'ArrowDown') idx = idx < 0 ? 0 : Math.min(idx + 1, items.length - 1);
    else idx = idx <= 0 ? 0 : idx - 1;
    items.forEach(function(it, i) {
      const on = i === idx;
      it.classList.toggle('kbd-active', on);
      it.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (input) input.setAttribute('aria-activedescendant', items[idx].id);
    items[idx].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    e.preventDefault();
    (items[idx >= 0 ? idx : 0]).click();
  }
}
function navigateFromSearch(target, filter, subtab, cardTitle) {
  document.getElementById('search-results').classList.remove('show');
  document.getElementById('global-search').value = '';
  showPage(target, true);
  if (filter && target === 'techniques') {
    setTimeout(() => {
      const chip = Array.from(document.querySelectorAll('#page-techniques .filter-chip')).find(c => c.textContent === filter);
      if (chip) chip.click();
    }, 100);
  }
  if (subtab && target === 'references') {
    setTimeout(() => {
      const btn = Array.from(document.querySelectorAll('#page-references .health-tab')).find(b => {
        return (subtab === 'figures' && b.textContent === '人物志') || (subtab === 'texts' && b.textContent === '古文引文');
      });
      if (btn) btn.click();
      if (filter && subtab === 'texts') {
        setTimeout(() => {
          const chip = Array.from(document.querySelectorAll('#text-source-filter .filter-chip')).find(c => c.textContent === filter);
          if (chip) chip.click();
        }, 100);
      }
    }, 100);
  }
  if (subtab && target === 'herb') {
    setTimeout(() => {
      const tabs = {'formula':'经典方剂','herb':'单味药解','modern':'现代药物'};
      const btn = Array.from(document.querySelectorAll('#page-herb .herb-tab')).find(b => b.textContent === tabs[subtab]);
      if (btn) btn.click();
      if (cardTitle) setTimeout(() => selectHerbByTitle(subtab, cardTitle), 180);
    }, 100);
  }
}

// ===== TECHNIQUE DATA =====
const techniques = [
  {id:"longfan", featured:true, name:"龙翻", source:"九法", animal:"龙", depth:3, clit:1, energy:"中/低", type:"男上", tags:["基础","入门首选"], desc:"女子仰卧，男子伏其上。八浅二深，死往生返。最基础的体位，所有时代最常用。", ancient:"令女正偃卧向上，男伏其上，隐於床。女举其阴以受玉茎，刺其谷实，又攻其上。疏缓动摇，八浅二深，死往生返，势壮且强，女则烦悦，其乐如倡，致自闭固，百病消亡。", effect:"最基础安全的体位，适合日常习练。八浅二深的节奏控制本身是射精管理训练。对脊椎和关节无额外负担。", tip:"初学者从龙翻入门，先把八浅二深节奏跑顺。腰部力量不够可用前臂代替手掌撑体，或将部分体重交给女方。龙翻弱点在阴蒂刺激不够，需要手来补。", naming:"九法之首，以游龙翻腾为名。双膝双掌撑床，腰背随起伏腾挪翻转，古人用「翻」字把静态体位写成了动态画面；以龙为名，象征居九法之首、最为推崇。", detail:"女子仰卧，双腿分开。男子伏于其上，双膝双手撑床，身体悬空。先以龟头轻触阴蒂及小阴唇，揉圈或上下摩擦，等女方呼吸变急、阴部泛潮、自然上迎时，再徐徐纳入。纳入后行八浅二深：浅插八次，龟头在阴道前三分之一处贴着前壁慢慢推入再慢慢抽出（此段神经末梢密集，G点即在附近）；深插两次，一插到底触及宫颈口周围。浅宜轻柔贴壁摩擦，忌生硬直捅，深宜到位；节奏宜疏缓，忌急躁。八次浅插后接两次深插，一浅一深交替推进。阳具充血坚挺时主动抽出，在略微回软的临界点再纳入，反复练习有助于提升射精控制力。", sensory:"浅插时阴道口随龟头开合，前段敏感区贴壁摩擦细腻清晰；深插时整根没入，前壁贴合感过渡至深处宫颈周围的酸胀感，逐渐向小腹扩散。"},
  {id:"hubu", name:"虎步", source:"九法", animal:"虎", depth:4, clit:2, energy:"中/中", type:"背入", tags:["G点","后入式","双手自由"], desc:"女子俯卧，臀抬高。男子跪其后，从后方进入。后入式的原始版本，G点刺激强。", ancient:"令女俯伏，尻仰首伏。男跪其後，抱其腹，乃内玉茎，剌其中极。务令深密，进退相薄。行五八之数，其度自得。女阴闭张，精液外溢，华而休息，百病不发，男益盛。", effect:"后入式对男子腰肾锻炼直接。女子深处刺激强烈，G点受压集中，高潮更快更猛。双手自由是最大优势，可同时操控三个刺激点。", tip:"必须用手先确认位置再进入。女子臀下垫枕高度决定插入角度，垫越高G点刺激越强。男子膝下垫软垫。", naming:"虎行不叫跑而叫「步」，步步为营、稳扎稳打。男方跪于臀后、双手抱腹，如猛虎扑食前蹲踞戒备；从演化看，后入是哺乳动物常见交合姿态，后世才发展出面对面的龙翻。", detail:"女子俯卧，面朝下，胸腹贴床，臀部垫高（骨盆下可垫枕头）。男子跪于其后，双手环抱女腰腹。从后方进入，角度让龟头每一下都刮过前壁敏感区。进退之间保持龟头贴合阴道壁持续滑动，不轻易脱壁；行五八之数（四十次），观察女方反应，见阴户开合、分泌物增多即可顺势收束。双手较自由，可一手轻抚乳房、一手照应阴蒂，配合后方推进形成多点刺激。", sensory:"龟头沿前壁持续贴合滑动，带来平稳而集中的压力感，与龙翻的浅深交替各有侧重。自后方俯瞰，肩背腰臀曲线连贯，双手可自上而下轻抚腰窝与臀峰。"},
  {id:"yuanbo", name:"猿搏", source:"九法", animal:"猿", depth:5, clit:1, energy:"高/中", type:"男上变体", tags:["深度","柔韧","春宫图最爱"], desc:"女子仰卧双腿高举，男子肩担其腿。角度深入，视觉冲击力强。", ancient:"令女偃卧，男担其股，腹还通胸，尻背俱举。乃内玉茎，刺其臭鼠。女烦劝摇，精液如雨。男深按之，极壮且怒。女快乃止，百病自愈。", effect:"对女方盆底肌被动锻炼效果显著，等同于高强度凯格尔运动。深按不动的技巧让身体自己完成高潮的最后一步。", tip:"女方髋关节柔韧性是前提，柔韧性不够可以只架一条腿，另一腿自然弯曲。女方腰部有旧伤的慎用。男方矮胖与女方窈窕的体型互补适配。", naming:"「担其股」是关键：男方将女方双腿扛上双肩，如猿猴攀树手脚并用、身形悬空。「搏」字重在发力对抗，男方肩扛腿、跪撑发力、腰臀推拉，全身协同。", detail:"女子仰卧，双腿高举。男子面向女子，跪于其后，将女方双腿担于双肩之上。臀部因腿位抬高而悬空突出，阴道缩短、入口朝上，便于触及较深位置。入阴后照应阴蒂与前壁，因臀部抬高，龟头自然贴压上壁，深处进出可间接带动阴蒂内侧结构。女方快感累积到「烦劝摇」（身体不自主摆动）时，男子停止抽送，改为「深按之」：将阳具深深按入保持静止，让龟头持续抵住深处，由女方身体自主完成后续反应。", sensory:"女方双腿抬高后外阴视角开阔，视觉冲击明显；深处进出带来沉闷而深层的酸胀感。转为「深按之」静止抵压时，局部压迫感放大，可明显感知阴道壁节律性收缩包裹。"},
  {id:"chanfu", name:"蝉附", source:"九法", animal:"蝉", depth:3, clit:1, energy:"低/极低", type:"背入", tags:["省力","放松","情绪病"], desc:"女子平趴，男子伏其后如蝉附枝。九法中最放松的体位。", ancient:"令女伏卧，直伸其躯。男伏其後，深内玉茎，小举其尻，以扣其赤珠。行六九之数，女烦精流，阴里动，外为开舒，女快乃止，七伤自除。", effect:"全身平趴无需肌肉支撑，副交感神经充分激活。对失眠、焦虑、情绪郁结有帮助。九法中最放松的体位，次数最多（五十四次），追求持续稳定的节律。", tip:"最大问题是男方体重，务必用肘和膝撑体，\"附\"非\"压\"。体重差大的用侧卧蝉附变式。", naming:"蝉停树干时轻贴而不重压，六足稳攀、腹部悬空或轻触。「附」重在贴靠而非施压，提醒男方用双肘与膝盖撑起体重，避免压迫女方胸廓影响呼吸。", detail:"女子俯卧，全身伸直平趴于床面。男子伏于其后，双肘撑体重，双脚分踏床面，身体悬浮。插入角度顺应阴道自然弧度，阳具沿阴道方向水平进入，刺激偏重深处与后壁。「小举其尻」即以掌心自下方轻抬女方臀部，使阴户略高于水平面，随后以龟头轻触扣击阴蒂及小阴唇区域。动作重在耻骨与会阴轻压及龟头深处缓转研磨，不作生硬活塞抽送；行六九之数（五十四次），维持平稳均匀的节律。", sensory:"女方全身平趴于床，重量由床面承托，肌肉得以松弛。龟头在深处打圈研磨，阴道壁褶皱随持续摩擦充血胀大，整体偏向沉闷、弥漫的充实感。"},
  {id:"guiteng", name:"龟腾", source:"九法", animal:"龟", depth:5, clit:1, energy:"高/中", type:"男上变体", tags:["极深","蜷曲","穹窿"], desc:"女子仰卧屈膝至胸，如龟缩壳。阴道大幅缩短，可触及平时难到的深处。", ancient:"令女正卧，屈其两膝。男乃推之其足至乳，深内玉茎，刺婴女。深浅以度，令中其实。女则感悦，躯自摇举，精液流溢。乃深极内，女快乃止，行之勿失，精力百倍。", effect:"被动蜷缩拉伸腰背和髋部屈肌群，类似瑜伽仰卧抱膝式。对久坐办公人群的腰背酸痛和髋部紧张有被动拉伸的缓解作用。", tip:"膝盖不必强求贴胸，男方推腿宜轻柔借力，以女方无痛为度。男方膝下垫软垫，女方感憋闷时可间歇松腿。", naming:"女方双腿折向胸前、膝盖贴近乳房，如龟缩壳；快感升起时「躯自摇举」，腰背扭动上挺，如龟翻身腾跃，一缩一腾动静对照鲜明。", detail:"女子仰卧，双膝弯曲提起，尽量贴近胸前。男子跪姿面对女方，双手推女方双腿使膝盖接近乳房。臀部自然抬离床面，阴道口朝上充分暴露。双腿屈曲压迫下腹，盆腔空间收窄、子宫与宫颈位置上移，阴道相对缩短，可触及宫颈周围穹窿区域（常规体位较难到达的深度）。入阴后在穹窿与前壁间深浅交替滑动；女方快感来临时「躯自摇举」（腰背扭动上挺），男子此时「深极内」，一插到底保持不动，持续抵压深处。", sensory:"双腿屈曲使阴道缩短，深入时可触及平时较少触及的穹窿区域；部分人会感到自脊柱向后脑或小腹扩散的酸麻或充胀感。"},
  {id:"fengxiang", name:"凤翔", source:"九法", animal:"凤", depth:3, clit:2, energy:"中/中", type:"男上", tags:["大面积贴合","催产素","女性主动"], desc:"男子双肘撑地跪姿低伏，胸腹与女方大面积贴合。九法中肌肤接触最多的正面位。", ancient:"令女正卧，自举其脚。男跪其股间，两手处席。深内玉茎，剌其昆石。坚热内交，令女动作，行三八之数。尻急相薄，女阴开舒，自吐精液，女快乃止，百病消减。", effect:"大面积肌肤接触促进催产素分泌，降低皮质醇。对伴侣关系紧张、日常缺乏肢体接触的人尤其有价值。九法中肌肤接触最多的正面体位。", tip:"女方在腰下垫小枕提供支撑。男方双肘撑地不压女方身体两侧，体重较大时改用前臂撑体。", naming:"语出《左传》「凤凰于飞」。「翔」意为低掠滑翔而非高飞，男方双肘撑地低伏，胸腹与女方大面积贴合，比龙翻更贴近。", detail:"女子仰卧，双脚弯曲自行打开。男子跪俯于女方两腿之间，双肘撑地，较手掌撑体更低伏，胸腹与女方身体大面积贴合。骨盆角度较低平，插入时龟头自然上翘，沿阴道前壁滑入，贴近前壁敏感区。「坚热内交」指阳具充分充血、温度升起后再进入，充血饱满的龟头与阴道壁形成温差与贴合刺激。进入后由女方主动摆动二十四次（三八之数），以腰臀小幅上下或旋转为主；男方保持稳定，感受阴道壁包裹与收缩；至「尻急相薄」（臀部贴合加快）、阴户松弛分泌增多时，高潮渐至。", sensory:"充分充血且温热的龟头冠状沟轮廓清晰，刮过前壁时有明显的贴合摩擦感，易使女方小腹微收、呼吸变促。胸腹大面积贴合，伴随呼吸与乳房轻触，肌肤接触丰富。"},
  {id:"tushunhao", name:"兔吮毫", source:"九法", animal:"兔", depth:3, clit:2, energy:"低/中", type:"女上", tags:["女上位","反向","慢节奏"], desc:"男子仰卧，女子反向跨坐面朝男方脚部。如白兔低头舔梳细毛，慢、细、轻、柔。", ancient:"男正反卧，宜伸脚。女跨其上，膝在外边。女背头向足，处席俯头。乃内玉茎，刺其琴弦。女快，精液流出如泉，欣喜和乐，动其神形。女快乃止，百病不生。", effect:"对女方盆底肌、大腿肌群和核心力量极好锻炼。男方被动仰躺全身放松，适合体力偏弱时。女方从被动变主动，角色翻转本身就是一种释放。", tip:"女方初次可能找不到入口（方向反了），先让男方用手引导。腿力不足可改为跪坐仅以腰臀做前后摇摆或画圆。男方千万不要突然从下方往上顶。", naming:"白兔低头细细舔梳腹腿毛发，慢、细、轻、柔。女方反向跨坐面朝脚部、略低头俯身，贴合此种细腻节奏；王羲之论书言「兔毫无优劣，管手有巧拙」，手感与分寸全在操持。", detail:"男子仰卧，双腿伸直。女子跨坐其上，面朝男方脚部方向（反向骑跨）。双膝跪于男方身体两侧，双手扶地或扶床，头部略低俯。反向朝向使阴道前壁自然朝向男方耻骨方向，每次下坐均可贴压前壁敏感区，并照应阴蒂。女方以双膝与双手为支撑做上下骑乘，下坐时阴道缓缓吞入，抬起时缓缓吐出；节奏宜缓不宜急，过快易滑脱，慢节奏更便于体察吞吐细腻感，深浅快慢全由女方掌控。", sensory:"阴道口含住龟头慢慢坐下去，黏膜与黏膜之间几乎感受不到摩擦力，只有一股温热从入口往深处蔓延，像把一块融化的黄油缓缓推进去。抬起来的时候龟头冠状沟刮过阴道口，那一圈凸起翻过括约肌的瞬间，一股电流从脊柱底端弹上来。"},
  {id:"yujielin", name:"鱼接鳞", source:"九法", animal:"鱼", depth:1, clit:2, energy:"极低/中", type:"女上", tags:["浅入","面对面","最温和"], desc:"男子仰卧，女子面对面跨坐。九法中唯一明确要求浅插的体位，如鱼鳞轻触。", ancient:"男正偃卧，女跨其上，两股向前。安徐向之，微入便止，才授勿深，如儿含乳。使女独摇，务令持久。女快男退，治诸结聚。", effect:"九法中最温和的体位。浅入不伤宫颈，女方全程可控，男方完全放松。对有阴道痉挛、宫颈敏感或性交疼痛的女性来说风险最低。", tip:"女方可用手抵住男方小腹作为物理刹车防止坐太深。节奏极慢，适合前戏到正式交合的过渡。", naming:"双鱼并游时鳞片轻触即分，若即若离。「接」重在浅触轻试，阳具仅在阴道口浅浅含住、不求深进，如「鱼水之欢」般温润含蓄。", detail:"男子仰卧伸腿，女子面对面跨坐。入阴后微入便止、切勿深进，龟头仅在阴道口前三分之一处贴壁轻磨，如婴儿含乳般唇齿轻柔、间歇微吮。男方保持放松，由女方做小幅度前后或画圆摇摆，延长渐进累积；男方双手可同时轻抚双乳。", sensory:"龟头冠状沟反复进出阴道口时产生类似翻边的摩擦感；阴道口前三分之一神经末梢密集且括约肌包裹较紧，浅层贴合与深插体感迥异。"},
  {id:"hejiaojing", name:"鹤交颈", source:"九法", animal:"鹤", depth:3, clit:2, energy:"低/低", type:"坐位", tags:["情感","坐姿","全身贴合"], desc:"男女面对面坐拥，如双鹤交颈缠绵。九法收尾之作，落在情感上而非技巧上。", ancient:"男正箕座，女跨其股，手抱男颈。内玉茎，剌麦齿中其实。男抱女尻，助其摇举。女自感快，精液流溢。女快乃止，七伤自愈。", effect:"颈项交缠触发深层信任感。催产素大量分泌，坐姿对脊椎零压力，适合各年龄段。九法收尾之作，落在情感上而非技巧上。", tip:"身高差大的坐沙发边缘或床沿，女方脚下垫矮凳；男方手臂力量不够可靠在床头或墙上借力。不必追求高潮，就这样抱着也是一次完整的交合。", naming:"鹤象征长寿与忠贞，双鹤常面对面伸颈交缠、以喙轻触羽毛。此式男女面对面坐拥、面颊相贴、颈项相交，以「交颈」寄托情感依偎，收束九法。", detail:"男子正坐，双膝打开。女子跨坐其上，面朝男方，双脚分置于男方身体两侧，双手环抱男方脖颈。男方双手捧抱女方臀部。此式为九法中唯一双方坐姿相对，重在全身贴合而非追求深度或次数。入阴时阳具沿后壁滑入，龟头贴近后穹窿，同时耻骨相抵，阴蒂受持续压迫。男方托抱女臀轻柔辅助上下起伏，女方环颈贴胸、面颊相贴，胸腹、腹部与性器多处贴合，接触面积居九法之冠。", sensory:"高潮时全身相拥，紧贴的怀抱放大了情绪与感官沉浸；颈项交缠处脉搏、呼吸与体温近在咫尺，信任感与亲密感较强。"},
  {id:"bayi_gujing", featured:true, name:"固精", source:"八益", animal:"", depth:2, clit:2, energy:"极低/低", type:"侧卧", tags:["固精","止漏","入门","侧卧"], desc:"男女面对面侧卧，节制抽送18次，固摄精关", ancient:"", effect:"固摄男子精液，使精质浓厚不散。十八次浅抽深控重建大脑对射精阈值的判断力，恢复肾的封藏功能。兼治女子月经过多。", tip:"八益法入门首关，抽送次数最少（18次），每日频次最低（2次），疗程15天。核心纪律是到点就停、不可贪多，适合早泄初练者建立控制习惯。", naming:"「固」为固摄守住，「精」指精液与精力。中医言肾主封藏、开窍于二阴；十八次浅抽深控旨在重建大脑对射精阈值的觉察与收放，使精关由失控转为可控。", detail:"男女面对面侧卧。女子侧卧张开两腿，上方腿略弯曲抬起，使骨盆微开、阴道口自然暴露。男子同样侧卧面朝女子，位于女子两腿之间，对齐角度后进入。连续抽送十八次，动作宜缓不宜急；侧卧位重心低而稳，男方无需用手臂支撑，体力消耗极小。以浅入为主、深插为辅，保持龟头与阴道壁持续贴合而不追求撞击感。十八次抽送完毕必须停止，不以泄精为目的。每日两次，连续十五天。", sensory:"侧卧对向使呼吸与神情清晰可感，身体较易放松。十八次有限抽送中，男方注意力集中于时机与阈值觉察，阴道壁贴合滑动的反馈更清晰；女方感受偏柔和舒缓，双腿微张保持自然松弛，避免过度紧绷。"},
  {id:"bayi_anqi", name:"安气", source:"八益", animal:"", depth:3, clit:2, energy:"低/低", type:"正面位", tags:["安气","暖宫","调气","正面位"], desc:"女仰高枕男跪腿间，27次中幅推进和脉安气", ancient:"", effect:"使人心境平和，气脉爽畅。高枕垫头让骨盆自然微倾，插入角度更贴合阴道前壁，持续刺激改善局部微循环。兼治女子阴门寒冷症。", tip:"枕头高度以女子颈部舒适、骨盆自然微倾为度（太高颈部不适，太低倾斜不够）。疗程二十天，每天三次，靠持续温和的血流改善局部寒凉。", naming:"「安」为安定和顺，「气」指正气运行。女方仰卧垫高枕、双腿平伸，男方跪入，顺应气血下行并让阴茎沿血流丰富的阴道前壁往复摩擦，温通经脉、散去寒凝。", detail:"女子仰面正躺，头部垫高枕使上身微仰，骨盆随之微倾、气血下行更顺畅；双腿向两侧平伸打开，自然放松。男子跪在女子双腿之间，双膝撑地，双掌分置女子两臂外侧支撑身体。进入后以骨盆前后推送为主导，腰腹发力，幅度适中、不做大幅起落。抽送二十七次，动作平稳连贯。每日三次，连续二十天。", sensory:"女方仰卧垫枕使上身微仰，呼吸顺畅，胸腹界限柔和。阴茎沿前壁往复滑行，带来从耻骨向深处的温热熨贴感；连续二十日规律练习，下焦微循环改善，局部寒意逐步消退。男方跪姿下盘稳固，可专注控制抽送节奏。"},
  {id:"bayi_licang", name:"利藏", source:"八益", animal:"", depth:4, clit:1, energy:"低/低", type:"侧卧背入", tags:["利藏","驱寒","背入式","兴欲"], desc:"女侧卧屈膝男背后侧卧，36次后入治冷感", ancient:"", effect:"使人心气平和，调动盆腔血流与五脏气机运转。背入式对阴道深处刺激比正面位更集中，且女方无面对面心理压力，身体最易放松。兼治女子冷感症。", tip:"双腿弯曲度从适中开始按体感微调。此法是八益中首个背向体位，男子侧卧不承重、体力消耗极低，适合每天四次、连续二十天的高频调理。", naming:"「利」为裨益，「藏」指五脏收藏之能（肾藏精、肝藏血、心藏神、肺藏气、脾藏营）。侧卧背入使女方屈膝收腿、男方从后侧卧进入，通过调动盆腔血流与五脏气机，充实性欲的物质根基。", detail:"女子侧卧，弯曲双腿、膝盖略收向胸前，使臀股向后突出。男子同样侧卧于女子身后，从后方进入。抽送三十六次，节奏均匀，不以泄精为目的。女子弯曲双腿的程度可自行调节：弯曲越多臀部越突出、进入越深；弯曲越少角度越浅。每日四次，连续二十天。", sensory:"背向侧卧让女方背部有承托感，无需额外肌肉发力维持姿势，较易放松。后入角度使刺激偏重深处与后壁，连续多日练习下焦温热感渐显；男方侧卧包裹均匀，局部过度摩擦风险较低。"},
  {id:"bayi_qianggu", name:"强骨", source:"八益", animal:"", depth:4, clit:2, energy:"中/中", type:"侧卧（不对称）", tags:["强骨","通经","不对称","关节"], desc:"女侧卧左膝弯右腿直，男趴伏侧入45次通利关节", ancient:"", effect:"使男女关节灵活调和，身体轻快。一屈一伸的不对称体位让骨盆两侧受力不均，骶髂关节与腰椎在非对称状态下获得活动度训练。兼治女子月经久闭。", tip:"十天短疗程、每天五次高频施行，以重复动作疏通淤滞气血。女子左膝屈收时避免过度挤压腹部，以舒适为度。", naming:"「强」为强壮，「骨」涵括骨髓、骨骼、关节与筋腱支撑系统，根基在肾气。此式采用一侧屈膝、一侧伸直的非对称侧卧，使骨盆两侧受力不均，骶髂关节与腰椎在非对称姿态下得到活动度锻炼。", detail:"女子侧卧，左膝弯曲向胸部收拢，右腿保持伸直，使骨盆两侧角度不对称、阴道壁受力面更广。男子趴伏在女子身侧，面朝女子身体从侧面进入。抽送四十五次，腰腹发力即可，无需手臂大幅支撑。每日五次，连续十天。", sensory:"左膝屈、右腿伸的不对称腿姿带来骨盆内侧的扭转张力，阴道壁受力面更广；骶髂关节与腰椎在非对称姿态下获得轻度活动，连续十日后腰胯灵活度常有改善。男方趴伏省力，可专注控制节奏。"},
  {id:"bayi_tiaomai", name:"调脉", source:"八益", animal:"", depth:4, clit:2, energy:"中/中", type:"侧卧（不对称）", tags:["调脉","解痉","脱敏","左右交替"], desc:"同强骨唯换弯右膝，54次小幅度温和解痉挛", ancient:"", effect:"使人气脉通畅。与强骨法左右交替形成双侧均衡锻炼，原理类似温和的阴道脱敏，以反复可控的轻柔刺激帮助紧张痉挛的肌群逐步放松。兼治女子阴道痉挛。", tip:"男方耐心比体力更重要，抽送务必缓慢平稳、切忌急促粗暴，否则会加重痉挛。二十天疗程、每天六次，建议与第四益强骨左右交替配合。", naming:"「调」为调和疏理，「脉」兼指经脉血脉与阴道肌束纹理。通过右侧卧屈右膝、左侧伸直的温和重复刺激，让痉挛紧张的盆底与阴道肌群逐步松弛，类似温和的脱敏调理。", detail:"女子向右侧卧，右膝弯曲向胸部收拢，左腿保持伸直（与第四益强骨左右对称）。男子趴伏在女子身侧，面朝女子身体从侧面进入。抽送五十四次，男子趴伏姿态天然限制了动作幅度，便于保持温和均匀的节奏。每日六次，连续二十天。", sensory:"阴道痉挛者在初期可能感到轻度不适，但侧卧与趴伏限制了大幅冲撞，力度温和可控，不易诱发剧烈反射；连续多日规律练习有助肌群由防御紧张转向习惯性放松。男方体力消耗低，重在耐心与节奏平稳。"},
  {id:"bayi_xuxue", name:"蓄血", source:"八益", animal:"", depth:3, clit:3, energy:"极低/高", type:"女上位", tags:["蓄血","女上位","盆底肌","调经"], desc:"男仰躺女跨跪骑乘主动上下，63次蓄血调经", ancient:"", effect:"使男子气强力壮，同时促进盆腔血液循环。女子主动骑乘相当于中等强度凯格尔运动，盆底肌群全程主动收缩，兼治女子月经不调。", tip:"八益中首个主被动翻转的女上位。节奏建议先慢后快、先浅后深。男子仰躺每天七次也不会过度疲劳，但女子体力消耗较大，每次之间需充分休息，疗程十天。", naming:"「蓄」为蓄养，「血」指经血与精血。此式为八益主被动转换之始，由女方跨跪主动上下运动，盆底肌群协同收缩以活络盆腔气血；女方调经养血，男方仰卧放松受裹蓄养。", detail:"男子正面仰躺，全身放松采取完全被动姿势。女子跨跪在男子胯部上方，双膝分跪在男子臀部两侧，对齐后主动下沉使阴户吞没阳具。以上下骑乘运动为主，抽送六十三次，女子全程掌控插入深度、角度与速度，骨盆底肌群（PC肌、提肛肌等）全程主动收缩发力。每日七次，连续十天。", sensory:"女方自主掌控节奏与深浅，主导感有助于唤起与体验；六十三次上下骑乘锻炼盆底肌群，连续十日后收紧力量常有所增强。男方仰躺被动省力，受裹温暖；女方因主动发力，每次后大腿与臀部易有温热酸累感。"},
  {id:"bayi_yiye", name:"益液", source:"八益", animal:"", depth:5, clit:1, energy:"高/中", type:"后入式（垫高）", tags:["益液","壮骨","后入式","深层"], desc:"女俯腹胯垫高枕臀翘，男跪姿后入深插72次充髓", ancient:"", effect:"使人骨质坚实、骨髓充盈。垫高后入角度将盆腔血流刺激推至八益峰值，从前几益的温和调理升级为深层激活。", tip:"腹胯下垫枕高度需调试：太高腰部悬空易酸痛，太低臀部抬升不足；以腹部贴床、臀部自然翘起为宜。七十二次为八益最大抽送量，体力消耗最高，适合有基础者施行。", naming:"「益」为增益，「液」指骨髓液态活性物质。中医言肾主骨生髓，第四益「强骨」侧重筋骨支撑，本式「益液」则以高枕垫高腹胯、深直后入与七十二次抽送，将盆腔充血刺激推至八益高点，濡养骨髓。", detail:"女子俯趴向下、面朝床面，腹胯下方垫一个高枕使臀部大幅抬高、阴户充分凸出暴露，阴道轴线接近垂直。男子双膝与双掌撑地，双膝跨在女子双腿两侧，从后方深且直地进入。腰臀发力抽送七十二次，双掌分撑可调节前倾或后仰角度。每日推测八次（按前六益递增规律推算），连续十天。", sensory:"垫高后入使龟头直抵后穹窿，刺激深度与强度较前六益明显提升，从温和调理转为深层激活；女方深处充胀与温热感向盆腔扩散。七十二次抽送与较高频次对体力与耐力要求高，练习后常有深层疲乏与舒畅并存之感。"},
  {id:"ssf_xuchoumou", featured:true, name:"叙绸缪", source:"三十法", animal:"", depth:1, clit:0, energy:"极低/极低", type:"前戏", tags:["前戏","拥抱","温存","诗经"], desc:"两人面对面胸腹相贴，互相抚摸温存", ancient:"「绸缪束薪，三星在天。」出自《诗经·豳风》", op:"两人面对面拥抱，胸腹相贴，互相抚摸温存。此为四步前戏的第一步，不急脱衣，先建立身体的包裹感，重在全身大面积接触，营造安全感和亲密氛围，让身体从日常状态切换到亲密状态。", effect:"以全身包裹感唤起情欲，为后续逐步聚焦打下基础。大面积肌肤接触促进催产素分泌，从生理到心理完成状态切换。三十法起手式，适合所有人。", tip:"这是三十法的起手式，不急进入。前戏第一步时间不宜短，充分享受拥抱的温存和肌肤的大面积接触。古人连前戏都要引《诗经》，讲究的是用经典给本能穿衣服。", naming:"「绸缪」出自《诗经·豳风》「绸缪束薪，三星在天」，本义为紧束柴薪，引申为情意缠绵；以此起首，将相拥两具身躯比作相依之薪，为全篇奠定由雅入俗的序幕。", sensory:"全身皮肤大面积接触，胸膛贴着胸膛、腹部贴着腹部，体温在两层皮肤之间缓慢传递。两个人的心跳隔着胸腔互相传导，呼吸从各自独立逐渐同步，整个人像被裹进一层温热的茧里。"},
  {id:"ssf_shenqianquan", name:"申缱绻", source:"三十法", animal:"", depth:1, clit:0, energy:"极低/极低", type:"前戏", tags:["前戏","握手","触觉","聚焦"], desc:"双手交握十指紧扣以手传情，从全身到局部", ancient:"", op:"男女双手交握，十指紧扣，以手传情。此为四步前戏的第二步，从全身拥抱过渡到手指交扣，感官从大面积温热缩小到指尖触觉。十指交扣时注意力度变化，轻握转紧握、松握转揉握，用触觉变化传递情绪。", effect:"通过手部的细腻触觉进一步唤起情欲，加深亲密连接。与现代性学提倡的\"感官聚焦训练\"同思路。", tip:"从全身包裹（第一步）过渡到指尖确认（第二步），古人把爱抚拆成两步的节奏很讲究：先全身再局部，先大面积温热再精准触觉。注意节奏不要太快，每一步给足时间。", naming:"「缱绻」也是缠绵难舍之意，与「绸缪」一前一后，先抱后握，从全身到局部逐步聚焦。十指交扣是两具身体之间最小面积的精确连接。", sensory:"十指交扣时，指腹能清晰感知对方指纹的纹路、指关节的骨节、掌心的温度和湿度。注意力从全身的大面积温热缩小到十根手指的精准触觉，指尖的敏感度在聚焦后被放大。"},
  {id:"ssf_pusaiyu", name:"曝鳃鱼", source:"三十法", animal:"鱼", depth:1, clit:5, energy:"极低/极低", type:"前戏", tags:["前戏","唤起","女方先行","观察"], desc:"女子情动阴部充血翕张，如鱼鳃外露挣扎", ancient:"", op:"四步前戏的第三步，女方先行反应。女子情动后阴部充血微张、湿润翕张。男方此时应观察女方的生理信号：阴唇充血外翻、分泌物增多、整体唤起充分，确认后再进入下一步。", effect:"确认女方性唤起充分，为后续交合奠定生理基础。女方先动、男方顺应是较为稳妥的顺序，待女方充分唤起后再进入，体验更顺畅。", tip:"「曝鳃」二字精准刻画了女方情动时阴唇充血微张、外翻泛潮的状态，观察细致。宜先观察女方唤起信号，再行男方就位，避免单方面急于进入。", naming:"「曝鳃」取鱼离水后鳃部外露翕动之象，借以形容女方情动时阴唇充血微张、泛潮外翻的生理状态。", sensory:"阴唇充血后明显膨胀、颜色加深，小阴唇从紧闭状态微微张开，整体泛潮、温热。男方用手指轻触时，女方的身体会有不自觉的上迎反应。"},
  {id:"ssf_qilinjiao", name:"麒麟角", source:"三十法", animal:"麒麟", depth:1, clit:0, energy:"极低/极低", type:"前戏", tags:["前戏","勃起","就绪","四步完结"], desc:"男子勃起坚挺如麒麟独角昂然挺立，就绪入题", ancient:"", op:"四步前戏的第四步，男方就绪。男子勃起坚挺昂然，此时女方已充分唤起（曝鳃鱼），男方完全勃起（麒麟角），四步前戏结束，方可正式进入交合体位。", effect:"确认男方勃起充分，双方均已就绪。四步层层递进：拥抱→握手→女方先反应→男方就位，节奏感极好。", tip:"注意这个顺序不可反：先曝鳃鱼（女方先反应），再麒麟角（男方后就位）。古人把这个认知编进了标准操作流程，非常正确。前四步走完才算\"前戏\"正式结束。", naming:"麒麟为瑞兽，独角为其标志，借喻男方充分勃起挺立；女方先动（曝鳃鱼），男方后就位（麒麟角），前戏四步至此完备。", sensory:"充分勃起后阴茎充血发胀，温度较平时偏高，握感坚实而具弹性。"},
  {id:"ssf_canchanmian", name:"蚕缠绵", source:"三十法", animal:"蚕", depth:2, clit:1, energy:"低/极低", type:"仰卧（女缠）", tags:["仰卧","女缠男","包裹","温存"], desc:"女仰四肢环抱男颈缠腰，男跪伏腿间俯身插入", ancient:"", op:"女子仰卧，双臂环抱男子颈部，双腿交叉缠于男子腰后。男子跪伏于女子双腿之间，双手扶女颈，俯身插入。女方主动包裹、男方被动承受，四肢全部缠上去后接触面积最大，适合缓慢、浅入的温存式交合。", effect:"接触面积最大，安全感最强。适合缺乏安全感或刚在一起的伴侣，亲密感无出其右。", tip:"缠紧后男方运动幅度天然受限，适合缓慢、浅入的温存式交合，不适合追求冲击感。注意男方不要全重压在女方身上，这个体位女方承重较大。", naming:"蚕吐丝时将自身层层缠裹，此法以女子四肢缠绕男子全身得名。「缠绵」：缠是四肢的缠绕，绵是肌肤的柔软绵密。", sensory:"四肢环缠后胸腹相贴、耻骨相抵，仰卧体位中接触面积较大，带来较强包裹感与安全感。"},
  {id:"ssf_longwanzhuan", name:"龙宛转", source:"三十法", animal:"龙", depth:5, clit:1, energy:"高/中", type:"仰卧（折叠）", tags:["仰卧","折叠","柔韧","深层"], desc:"女仰屈膝高抬，男推腿至趾近乳房后插入", ancient:"", op:"女子仰卧，屈膝高举双腿。男子跪于女腿间，以手推女双腿向前折叠，使足趾接近乳房后方，随即插入。腿推到脚趾接近背部的程度，折叠越深，阴道轴线改变越大，深处的刺激越强。", effect:"极深角度的体折插入，对阴道深处（后穹窿区域）刺激强烈。与九法龟腾类似但折叠更深。", tip:"对女方髋关节和腰椎要求很高，柔韧性不够的人直接跳过。膝盖不必强求贴胸，以女方舒适极限为准。和九法中龟腾的区别：龟腾推腿至胸，龙宛转推到脚趾接近背部，折叠更深。", naming:"「宛转」为盘旋折转之态。男方推女方双腿向前折叠至足趾近背，折角较九法龟腾更深；以「龙」为名，取其矫健盘旋之象。", sensory:"骨盆被极度前倾压缩，龟头着力点跳到最深处的后穹窿。每一次深插都触到平时根本碰不到的位置，一种从盆腔深处往外扩散的酸胀感。"},
  {id:"ssf_yubimu", name:"鱼比目", source:"三十法", animal:"鱼", depth:2, clit:2, energy:"极低/极低", type:"侧卧（面对面）", tags:["侧卧","面对面","持久","温存"], desc:"男女并排侧卧面面相对，接吻抬腿侧身插入", ancient:"", op:"男女并排侧卧，面面相对，接吻吮舌。女子一腿搭于男子身上，男子伸手抬女上腿，侧身插入。此法温和、省力、亲密，适合疲劳时或想要长时间温存的伴侣。", effect:"温和省力，持久性强。结合深度偏浅但胜在可持续很久，双方体力消耗极低。适合疲劳时、年纪较大时、想要长时间温存的伴侣。", tip:"比目鱼的意象用在侧卧位上极其贴切。适合疲劳时、想要长时间亲密交流时使用。唯一不足是结合深度偏浅，但换来的持久性是其他体位做不到的。", naming:"比目鱼单侧有眼，须双鱼并游；侧卧面对面时双方视线与贴合方式相近，故以此为名。", sensory:"结合深度偏浅，但摩擦集中在阴道口最敏感的区域。面面相对的距离近到能数清对方的睫毛，呼吸互相喷在对方脸上。"},
  {id:"ssf_yantongxin", name:"燕同心", source:"三十法", animal:"燕", depth:3, clit:2, energy:"低/极低", type:"仰卧（互抱）", tags:["仰卧","互抱","紧密","恩爱"], desc:"女仰直腿分男俯伏抱女颈互抱，正位插入", ancient:"", op:"女子仰卧，双腿伸直分开。男子俯伏于女腹上，双手环抱女颈，女子双手抱男腰，正位插入。两人面对面、胸贴胸、四肢互抱，上身完全贴实。", effect:"亲密感极强，胸部紧贴胸部，全身大面积接触。与龙翻的区别在于男方双手抱颈而非撑体，上身完全贴下去。", tip:"与龙翻的核心区别：龙翻男方双手撑体留空间，燕同心直接贴到底，亲密感翻倍。但男方体重直接传导给女方，体重差大的慎用。", naming:"燕子成双成对、形影不离。较龙翻而言，此处男方俯伏贴合更紧、距离更近。", sensory:"胸膛压着乳房，每一次呼吸乳房都被挤压又释放。正位插入后耻骨相抵，阴蒂被持续挤压。整个体位像一个密不透风的容器把两个人装在一起。"},
  {id:"ssf_feicuijiao", name:"翡翠交", source:"三十法", animal:"翡翠鸟", depth:2, clit:5, energy:"中/中", type:"仰卧（蹲坐）", tags:["仰卧","阴蒂刺激","蹲坐","精准"], desc:"女仰屈膝男蹲坐腿间抱腰，专攻阴蒂区域", ancient:"", op:"女子仰卧屈膝，男子蹲坐于女股后，双腿分开夹于女子腿间，双手抱女腰，以阳具集中摩擦阴蒂区域。重点不在插入深度，而在蹲坐角度让男方耻骨与阳具根部精准对准阴蒂与小阴唇。", effect:"精准刺激阴蒂区域，对需要阴蒂刺激才能达到高潮的女性来说，这个体位比龙翻有效得多。", tip:"蹲坐位而非跪姿，刺激点天然前移。如果女方平时交合中阴蒂刺激不够，尝试这个体位可能会有明显改善。古人用\"攻击\"二字描述此处操作，倒是诚实。", naming:"取翡翠鸟交配时头颈相交之象；此式男方蹲坐腿间，耻骨与阳具根部贴近阴蒂与小阴唇，集中摩擦外阴敏感区。", sensory:"耻骨对阴蒂体与小阴唇形成持续贴压滑动，每次推进均集中于外阴前部敏感区域。"},
  {id:"ssf_yuanyanghe", name:"鸳鸯合", source:"三十法", animal:"鸳鸯", depth:3, clit:1, energy:"低/低", type:"侧卧（背入）", tags:["侧卧","背入","省力","持久"], desc:"女侧卧举腿一腿置男腿上，男从后骑入", ancient:"", op:"女子侧卧，举双腿，一腿置于男子腿上。男子从女背后骑于女下一腿上，一脚半跪、一脚踏前，从后方进入。比标准侧卧背入多了一个接触点，女方上腿自由度更大，可随时微调角度。", effect:"侧卧背入省力持久，女方上腿自由度大可调整角度。这个体位在后世八益法中有大量应用，是治疗型体位的基础形式。", tip:"把一腿放在男方腿上增加了一个接触点，女方上腿的自由度也更大，可以根据自己感受随时微调角度。比标准侧卧背入更灵活。", naming:"鸳鸯常成双栖止，此式侧卧后入、一腿搭男腿，平稳省力，为后世八益侧卧调理式提供基础雏形。", sensory:"侧卧后入的角度让龟头贴着阴道后壁滑入，着力点偏向深处。没有猛烈的冲击感，只有一种稳定充实的压迫从阴道深处往外蔓延。"},
  {id:"ssf_kongfandie", name:"空翻蝶", source:"三十法", animal:"蝶", depth:3, clit:3, energy:"极低/中", type:"女上位（面对面）", tags:["女上位","G点","自主","面对面"], desc:"男仰女面对坐于男身双手撑其膝，如蝶展翅", ancient:"", op:"男子仰卧，双腿伸直分开。女子面对面坐于男子身上，双手按住男子膝盖，送入阳具，节奏由女方掌控。双手撑膝盖让女方上身挺直、骨盆前倾角度更大，阴道前壁（G点侧）受压更强；若改为撑男方胸部，上身前倾则刺激点移向阴道后壁。", effect:"女上位自主控深控速，骨盆前倾角度使G点压迫显著。双手撑膝的姿态让女方身体舒展如蝶翅展开。", tip:"节奏由女方主导。手撑膝盖时上身较直、骨盆前倾，侧重刺激前壁G点；手撑胸部时上身前倾，侧重刺激后壁，可交替变换。", naming:"蝶落双翅舒展，女上位骑乘时骨盆起落如翅扇动，取其轻盈自主之意。", sensory:"女方手撑男方膝盖、上身挺直时骨盆前倾，龟头与耻骨共同贴压前壁敏感区与阴蒂根部；耻骨相抵时挤压感明显。"},
  {id:"ssf_beifeixiao", name:"背飞枭", source:"三十法", animal:"枭", depth:4, clit:1, energy:"极低/中", type:"女上位（背向）", tags:["女上位","背向","后穹窿","充实感"], desc:"男仰女背向坐其身上低头俯身，插入", ancient:"", op:"男子仰卧，双腿伸直分开。女子背向男子坐于其身上，面朝男方双脚方向，低头俯身以便插入。女方背向时阴道后壁朝向男方耻骨，深插时龟头顶到后穹窿，碰不到前壁G点。", effect:"刺激角度与空翻蝶完全不同，深插时顶到后穹窿区域，带来深处充实感。适合喜欢深处饱满感但不太需要阴蒂刺激的女性。", tip:"与空翻蝶形成完美互补：正面蝶→G点，背面枭→后穹窿，一雅一猛。建议两个体位交替使用，覆盖不同刺激区域。", naming:"枭为夜行猛禽，悄然自后俯冲；女方背向骑坐男方，与正面「空翻蝶」一正一反，形成互补。", sensory:"女方背向时龟头深插直抵后穹窿，一种从盆腔深处往外扩散的饱满充实感。男方的视觉收获极大：女方整个背部的S型曲线。"},
  {id:"ssf_yangaisong", name:"偃盖松", source:"三十法", animal:"", depth:4, clit:1, energy:"高/中", type:"仰卧（双腿交叉）", tags:["仰卧","双腿交叉","收紧","互抱"], desc:"女仰双腿高举交叉如松伞盖，双方互抱腰深插", ancient:"", op:"女子仰卧，双腿高举交叉。男子双手抱女腰，女子双手亦抱男腰，借力深入。双腿交叉使阴道口收紧、男方紧握感增强；同时骨盆大幅抬高改变了阴道轴线，结合深度更深。", effect:"双腿交叉使阴道口收紧，紧握感增强，结合深度深。两人互抱腰部借力，动作紧凑有力。阴道松弛或产后恢复期的女性受益最大。", tip:"对女方大腿后侧柔韧性有要求，后侧紧的人会觉得双腿交叉高举很吃力。如果柔韧性不够，可以改为双腿自然高举而不交叉，效果接近但门槛更低。", naming:"「偃盖」形容古松枝冠平展如盖，双腿交叉高举形似张盖，同时收紧阴道口增强包裹。", sensory:"阴道口被物理性收紧，男方的茎体被紧紧箍住。深处的酸胀感和阴道口的紧握感同时存在。两人互抱腰部借力，每一下推送都是双方合力。"},
  {id:"ssf_lintanzhu", name:"临坛竹", source:"三十法", animal:"", depth:4, clit:2, energy:"高/中", type:"站立（相向）", tags:["站立","相向","端正","唯一"], desc:"男女相向站立口唇相接相拥，深深插入", ancient:"「男女相向站立，嘴对嘴相拥抱，并将阳具深深插入。」", op:"男女相向站立，口唇相接，拥抱交合，阳具深深插入。站立交合使双方结合角度与任何卧姿都不同，活动自由度大。", effect:"站立位交合，双方活动自由度大，结合角度与任何卧姿都不同。在不需要床的场景下有不可替代的优势。对双方身高匹配度和体力要求都高。", tip:"对双方身高匹配度和体力要求都高，身高差大的很难协调。唐代床榻比今天矮不少，床沿到地面约半米，此式可能在床沿使用更舒服。换成今天的高床，男女双方在床边的半站立式是更实际的变体。", naming:"竹身中空挺直，「临坛」本指道教科仪中坛前肃立，此式为三十法中唯一站立相向交合，姿态端正挺拔。", sensory:"站立时的插入角度与任何卧姿都完全不同。阴道壁和阴茎之间的摩擦因为全身微调平衡而变得不规则、不重复。全身紧贴站立时有一种必须共同维持平衡的紧迫感。"},
  {id:"ssf_luanshuangwu", name:"鸾双舞", source:"三十法", animal:"鸾", depth:3, clit:2, energy:"低/低", type:"仰卧（面对面）", tags:["仰卧","面对面","简约","经典"], desc:"一人仰躺一人俯卧面对面贴合，如鸾凤双飞", ancient:"", op:"一人仰躺，一人俯卧，两人面对面贴合插入。没有花哨的角度或复杂的腿部动作，纯粹靠全身贴合与亲密感取胜，在三十法序列中处于仰卧式与特殊式的过渡位置。", effect:"简单直接的面对面交合，亲密感强。不偏不倚的经典体位，适合作为从常规到特殊的过渡。", tip:"最简单的体位往往最容易被忽略，但纯粹贴合的感觉不可替代。放在序列中间作为承上启下的过渡，古人编排的逻辑很清楚。", naming:"鸾为凤类神鸟，雌雄双飞相和；此式一人仰卧、一人俯卧面对面贴合，动作简静，居三十法序列中段过渡。", sensory:"面对面时眼神在极近距离内交汇，呼吸互相喷在脸上。全身的接触面积大，注意力分散到整个身体的感知上。"},
  {id:"ssf_fengjiangchu", name:"凤将雏", source:"三十法", animal:"凤", depth:3, clit:3, energy:"极低/中", type:"女上位", tags:["女主导","体型差","包容","大女小男"], desc:"体型偏大女子主导，与轻小男子交合如母凤哺雏", ancient:"", op:"体型较大的女子主导，与体型偏轻小的男子交合，采用女上位骑乘式或面对面坐式最为协调，让体型较小的一方无需承担体重支撑。", effect:"解决体型差异带来的体位不协调问题。女方主导，骑乘式或坐式最佳，让体型较小的一方不必承担体重支撑。", tip:"实际操作中宜由女方主导骑乘式或坐式，男方仰卧放松承接，避免小体型一方承担过多支撑负担。", naming:"以母凤护雏比喻体格较大女子主导、配合身形较轻小男子的交合，顺应体型差异。", sensory:"女方完全掌控节奏、深度和角度。主导感本身就增强性快感，因为主动权意味着不被迫承受任何不舒服的节奏。"},
  {id:"ssf_haiouxiang", name:"海鸥翔", source:"三十法", animal:"鸥", depth:4, clit:2, energy:"中/中", type:"床边站立", tags:["站立","床边","俯冲","高腰"], desc:"女仰躺床边男立于地，抬女双腿俯冲插入", ancient:"", op:"女子仰躺于床，男子立于床边，抬起女方双腿从上方俯冲进入。关键在床榻高度：女方臀部靠近床沿，男方屈膝或半蹲即可就位，结合深度与角度都便于控制。", effect:"站立床边交合，男子居高临下视觉冲击强，结合深度和角度好控制。高腰型体位的原始版本。", tip:"床高是决定性因素。唐代矮榻屈膝即可就位，今人高床需要深蹲能力或让女方臀部尽量靠近床沿。如果床太高，可用矮凳让男方适当垫高。", naming:"海鸥掠波时翅尖点水即起，男方立于床边居高临下俯身进入，动作利落，属高腰站立式早期形态。", sensory:"女方臀部近床沿时阴道轴线调整，前壁受压较明显；男方站立位便于发力，抽送幅度与力度调节空间较大。"},
  {id:"ssf_yemayue", name:"野马跃", source:"三十法", animal:"马", depth:5, clit:1, energy:"高/中", type:"仰卧（担腿）", tags:["仰卧","担腿","深插","冲击"], desc:"女仰双腿架男双肩上，深深插入如野马腾跃", ancient:"", op:"女子仰躺，双腿架于男子左右肩上，骨盆抬高，角度深而紧凑，随即深深插入并保持动态冲击节奏。", effect:"深角度进入配合骨盆抬高，带来较强的深处冲击感；与九法猿搏相比，猿搏偏重静态「深按」，本式侧重动态推进。", tip:"注意女方腰椎不要过度反弓，可在腰下垫薄枕做支撑。腿架到肩上对柔韧性有一定要求，柔韧不够可只架一条腿。冲击节奏要女方主导许可才可加速。", naming:"野马奔腾四蹄腾空，此式双腿架肩、骨盆抬高，重在深插与动态起伏；与九法猿搏侧重静态「深按」不同，此处偏重动态推进。", sensory:"双腿被高高架起时阴道大幅缩短，龟头每一下都直抵深处。男方居高临下俯视整个交合过程，视觉冲击力加上深处的撞击声，三重刺激同时作用。"},
  {id:"ssf_jichengzu", name:"骥骋足", source:"三十法", animal:"马", depth:4, clit:2, energy:"中/中", type:"仰卧（蹲坐）", tags:["仰卧","蹲坐","控角","灵活"], desc:"女仰男蹲坐腿间，左臂环女颈右手扶腿插入", ancient:"", op:"女子仰卧，男子蹲坐于女股后，左臂环女颈，右手扶女腿，随即插入。一手控上身、一手扶腿，可同时微调女方上下身角度；蹲坐由大腿分担体重，比跪姿更省力。", effect:"调节灵活度高，一手控上身一手控下身，角度随心调整。蹲坐比跪姿省力，膝关节压力小。两只手同时操控两个方向，灵活度极高。", tip:"一臂环颈、一臂扶腿便于同步微调上下身角度，蹲坐姿势也能分担部分膝盖压力。", naming:"骥为骏马，骋足意为纵马驰骋。男方蹲坐腿间，左臂环颈、右手扶腿，如驭手控缰，可灵活调节女方上下身角度。", sensory:"两只手同时操控两个方向，每一次推送都可以微调角度。女方在这种被操控的状态下被动享受。"},
  {id:"ssf_mayaoti", name:"马摇蹄", source:"三十法", animal:"马", depth:4, clit:1, energy:"高/中", type:"仰卧（半自控）", tags:["仰卧","自控","柔韧","参与"], desc:"女仰男架一腿于肩，女方自拉另一腿以深入", ancient:"", op:"女子仰卧，男子架起女方双腿，一腿置于肩上，另一腿由女方自己用手拉住，以便深入。女方拉紧或放松那一侧腿部，可自行精确控制角度与力度。", effect:"女方自主控制一侧角度和力度，主动权在女方。拉紧则摩擦锐利、松开则压力柔和，随时可调的松紧感是其他体位给不了的。", tip:"女方自拉腿部可自主掌控该侧角度与松紧，感不适即放缓；若柔韧或臂力不足，可改由男方扶托。", naming:"「摇蹄」指足腿被抬举调动；女方自拉一侧腿部，可自主调节该侧开合角度与张力。", sensory:"女方自己拉着腿时，拉紧则摩擦锐利、松开则压力柔和。随时可调的松紧感是其他体位给不了的。"},
  {id:"ssf_baihuteng", name:"白虎腾", source:"三十法", animal:"虎", depth:3, clit:2, energy:"中/中", type:"仰卧（蹲坐）", tags:["仰卧","自下而上","蹲坐","顶入"], desc:"女仰伸腿分男蹲坐腿间抱女颈，自下向上顶入", ancient:"", op:"女子仰卧伸展，双腿分开。男子蹲坐于女腿间，两腿弯曲蓄力，双手抱女颈，自下而上顶入。发力方向从下往上，与从上往下冲击的体位刺激不同的阴道壁面。", effect:"自下而上的顶入方向，刺激的阴道壁面与从上往下的体位完全不同。蹲坐位省力，双手抱颈增强亲密感。与野马跃搭配使用覆盖不同区域。", tip:"与野马跃形成方向互补：野马跃偏重自上而下，白虎腾偏重自下而上，视舒适度与刺激偏好搭配使用。", naming:"白虎为西方四象之兽，「腾」指自下向上跃起；男方蹲坐蓄力，由下往上顶入，与野马跃自上而下的方向相对。", sensory:"男方蹲坐蓄力自下向上顶入，龟头沿阴道后壁向上滑动，与自上而下冲击的体感方向不同。"},
  {id:"ssf_xuanchanfu", name:"玄蝉附", source:"三十法", animal:"蝉", depth:4, clit:1, energy:"低/中", type:"俯卧（后入）", tags:["俯卧","后入","低伏","安静"], desc:"女俯卧分腿男趴伏腿间双手抱颈，从后插入", ancient:"", op:"女子俯卧，双腿分开。男子趴伏于女双腿之间，双手抱女颈，上身完全贴实，从背后水平进入。", effect:"低伏后入式，安静亲密，体力消耗低。与九法蝉附相比多了双手抱颈细节，抱颈时上身完全贴下去更亲密也更省力。", tip:"较九法蝉附增加了双臂环抱女颈，上身贴合更紧、更省力，但女方承重也随之增加；体重差较大时建议改用双肘撑体留出空间的蝉附变式。", naming:"蝉伏树干腹贴树皮，「玄」为深色，暗喻蛰伏与后入隐蔽；较九法蝉附增加了双臂环抱女颈，上身贴合更紧。", sensory:"胸膛完全贴实女方后背，龟头沿阴道后壁水平进入。男方的呼吸喷在女方耳后和脖颈上，距离近到汗毛都被吹动。"},
  {id:"ssf_shanyangduishu", name:"山羊对树", source:"三十法", animal:"羊", depth:4, clit:1, energy:"极低/中", type:"坐式（背向）", tags:["坐式","背向","视觉刺激","加速"], desc:"男蹲坐女背向坐于男身俯视，男抱腰加速", ancient:"", op:"男子蹲坐，女子背向坐于男子身上，低头俯身可目视阳具插入过程。男子双手紧抱女方腰部加速抽送；女方前倾程度越大，阴道轴线改变越明显，深处刺激越强。", effect:"视觉刺激强烈（可目视插入过程），背向坐式结合深度由女方前倾程度决定。", tip:"女方前倾幅度直接影响深处刺激强度，可按舒适度调整；低头俯视视觉刺激较强，视双方接受度使用。", naming:"发情山羊常蹭树干，女方背向骑坐男方并低头俯身，形似蹭树，且可直观俯视插入过程。", sensory:"女方低头可直观俯视进入过程，第一视角视觉刺激突出，与其他体位视角不同。"},
  {id:"ssf_jilinchang", name:"鸡临场", source:"三十法", animal:"鸡", depth:3, clit:2, energy:"极低/中", type:"坐式（三人）", tags:["坐式","三人","历史","特殊"], desc:"男坐床沿一女坐身上一女身后抚弄，三人行", ancient:"", op:"男子坐于床沿，使一少女坐于其身上插入，另使一少女从身后抚弄以增快感，通过前后双重刺激与节奏变化打破惯性。", effect:"通过变换刺激来源和节奏增加新鲜感，打破惯性。属于历史特定的文化产物，现代参考其节奏变换思路即可。", tip:"此式反映唐代社会风气，现代日常参考其变换刺激点与节奏的思路即可。", naming:"雄鸡巡群从容自若，此式为三十法中唯一多人交合记述，反映唐代纳妾与青楼文化背景。", sensory:"男方同时承受前方阴道的包裹和后方手指的刺激，两股快感在神经层面叠加。"},
  {id:"ssf_danxuefengyou", name:"丹穴凤游", source:"三十法", animal:"凤", depth:4, clit:2, energy:"高/高", type:"仰卧（自举腿）", tags:["仰卧","自举腿","自主","独立"], desc:"女仰自举双腿男跪于后以手撑体，各自独立", ancient:"", op:"女子仰躺，以手自举双腿。男子跪于女股后，以手支撑身体插入。双方各自支撑、互不借力，女方通过举高或放低双腿自主掌控骨盆角度与插入深度。", effect:"女方完全自主掌控骨盆角度和插入深度，独立性强。双方都用手臂支撑、各自负责自己，体力消耗不小。", tip:"双方均需手臂支撑，时间较长易感臂酸；优点是女方自主控角，感不适可随时放低调整。", naming:"丹穴为《山海经》中凤凰栖息处，此式双方各自用手臂支撑身体、互不依傍，女方自举双腿自主控角。", sensory:"女方自举双腿可自行调节骨盆角度，深浅与松紧随抬放幅度变化，男方可感知角度微调带来的贴合差异。"},
  {id:"ssf_xuanmingpengzhu", name:"玄溟鹏翥", source:"三十法", animal:"鹏", depth:5, clit:1, energy:"极高/中", type:"仰卧（臂托）", tags:["仰卧","臂托","视觉","臂力"], desc:"男双臂托女双腿分置两臂，俯身抱腰插入", ancient:"", op:"女子仰卧，男子将女方双腿分别置于自己左右上臂，俯身下抱女腰插入。因双腿重量压在男方上臂，结合角度深但臂力消耗极大。", effect:"独特的臂托体位，视觉冲击力极强，结合角度深。但体力消耗极大，适合偶尔尝试，不宜作为常规体位。", tip:"双腿重量压在男方双臂上，臂力消耗大，不宜长时间硬撑；尝试时可缩短时长，女方适度留力分担重量。", naming:"鹏出自《庄子》，「翥」为高飞；男方双臂托举女方双腿并俯身抱腰，如大鹏展翅蓄势，对臂力要求极高。", sensory:"女方两条腿的重量全部压在男方两条上臂上，阴茎以近乎垂直的角度刺入深处。大臂肌肉很快就酸到发抖。"},
  {id:"ssf_yinyuanbaoshu", name:"吟猿抱树", source:"三十法", animal:"猿", depth:3, clit:2, energy:"低/中", type:"坐姿（面对面）", tags:["坐姿","面对面","互抱","亲密"], desc:"男分腿坐女坐于男腿上互抱，男一手勾臀插入", ancient:"", op:"男子分腿而坐，女子坐于男子腿上，双手环抱男子躯干。男子一手勾住女臀协助摇摆并插入，另一只手完全自由，可同时抚摸女方背部、乳房或阴蒂。", effect:"面对面坐姿极亲密，能听到彼此呼吸和声响。男方一手勾臀另一手自由，可同时抚摸女方其他部位。", tip:"与九法鹤交颈的核心区别：亲密感相当但多了一只自由的手。那只自由的手可以抚摸女方背部、头发、乳房或阴蒂，增加互动层次。坐姿对脊椎零压力，适合各年龄段。", naming:"猿猴抱树攀援，「吟」指鸣声；此式男女面对面坐拥，女方抱躯干、男方一手勾臀托举，另一手可自由爱抚，与鹤交颈各有侧重。", sensory:"女方双手环抱男方躯干，比抱颈更踏实。男方空出的手可以同时去抚乳房、揉阴蒂，刺激层次多了一个维度。"},
  {id:"ssf_maoshutongxue", name:"猫鼠同穴", source:"三十法", animal:"", depth:4, clit:2, energy:"高/高", type:"复合变换", tags:["复合式","体位变换","先女后男","刷新感"], desc:"先女上伏卧深插，再男翻身上位改背后攻击", ancient:"", op:"男子仰卧分腿，女子俯伏于男身上深深插入；随后保持结合状态，男子翻身趴伏于女子背上，改从背后进入。一法之内完成两次体位切换。", effect:"体位转换本身可带来视角与施力点变化，有助于打破单一节奏；一法包含两次姿态切换，变化较丰富。", tip:"体位转换的要领：中间不要完全抽出，保持结合状态翻转变换。注意翻身时不要压到女方头发或手臂。现代性学也建议在交合过程中适时变换体位，猫鼠同穴在一千多年前就把这个建议编成了标准操作。", naming:"猫鼠同穴喻指同一交合进程中前后易位、连贯转换：先女上伏卧深插，再男方翻身改从背后进入。", sensory:"一次完整体位变换等于两次刷新：角度、方向、施力点全部改变。变换的中间过程本身就是刺激来源。"},
  {id:"ssf_sanchunlv", name:"三春驴", source:"三十法", animal:"驴", depth:5, clit:1, energy:"中/中", type:"跪趴（后入）", tags:["跪趴","后入","直白","实用"], desc:"女跪趴双手撑床，男立于后双手抱腰插入", ancient:"", op:"女子双手撑床取跪趴姿势，男子立于女股后，双手抱女腰进入。属于膝肘位的简化版，女方双手撑床比肘撑省力、上身更直，无需特殊柔韧性即可操作。", effect:"后入跪趴式，操作直接、对柔韧性要求低，结合深度较足；三十法末段体式偏重实用与简便。", tip:"三十法中最接地气的实用体位之一，不需要柔韧性也不需要特殊体型匹配，大多数人可以直接操作。女方双手撑床比肘撑省力，上身更直视野更好。这是从\"庙堂\"到\"田野\"的审美递进中的倒数第二步。", naming:"春驴发情动作直白，三十法末段改以常见禽畜命名，由雅转俗；此式女方双手撑床跪趴、男方后入，简便实用。", sensory:"女方双手撑床跪趴，臀部翘起。从后方视角看到的脊柱沟、腰窝、臀峰构成的S型曲线，视觉冲击本身就能加速快感累积。"},
  {id:"ssf_sanqiugou", name:"三秋狗", source:"三十法", animal:"狗", depth:2, clit:1, energy:"极高/中", type:"跪趴（背对背）", tags:["跪趴","背对背","最难","收尾"], desc:"男女均背向跪趴臀贴臀，男低头以手扶入", ancient:"", op:"男女均取背向跪趴姿势，双手撑床、臀部相贴，男子尽量低头以手辅助将阳具送入。操作难度极高，作为三十法收尾体位以求体式完备。", effect:"最极端最特殊的体位，三十法编排收尾用的\"全\"字诀。古人知道这个体位难操作，但三十法要的就是一个\"全\"字。", tip:"此式为三十法收尾体式，侧重体例完备，背对背跪趴与低头扶入对柔韧、腰力及配合要求极高，量力而行。", naming:"秋犬交合背向贴臀，此式男女背对背跪趴、臀部相贴，男方低头用手辅助送入，难度最高，用以收束三十法以求体式完备。", sensory:"男女均取背向跪趴，臀部对臀部，插入角度极其刁钻。操作难度极高。"},
  {id:"normal-pos", featured:true, name:"正常位", source:"现代", depth:3, clit:1, energy:"中/低", type:"男上", tags:["基础","日常"], desc:"女性仰卧双腿微分，男性俯卧其上手肘膝盖支撑。最经典的体位。", ancient:"", effect:"最自然省力的起手式。情感连接感强。体力消耗适中。", tip:"阴蒂刺激有限，需要腾手辅助。腰下垫枕头可解决角度不一致问题。腹胖或阴茎偏短者结合不够深。", naming:"男女交合时骨盆与躯干最易自然契合的姿态。女方仰卧、双腿微分微屈，男方俯卧以双膝双肘支撑，双方无需大幅扭转即可顺畅贴合，属于生理常态下的基础体位。", detail:"女性仰卧，双腿自然弯曲微分，膝盖约120度角，脚掌踩床或自然外展。男性俯卧，双膝双肘四点支撑，膝盖承担约六成体重、双肘承担约四成，女性承受的实际压力很轻。进入后以骨盆前后推送为主导动作，节奏由男性控制，抽送幅度中等。女性可微调双腿张开角度：张得更开骨盆更开放、进入更深；并拢一些阴道口收紧、紧握感增强。腰下垫一个枕头是最简单也最被低估的技巧，能微调阴道轴线让进入更顺畅。", sensory:"女性感受偏温和，阴道整体被填充但缺乏针对某一区域的聚焦刺激，阴蒂只获得阴茎根部的间接压迫，力度和频率都不够。男性的快感来自阴道对阴茎的均匀包裹，没有特别强的局部摩擦力，属于\"稳\"的感受而非\"刺激\"。双方体温交换和心跳感知是这个体位天然的加分项，面对面的视觉和气息达成最强的亲密感。女性如果主动收缩盆底肌，可以显著提升双方的摩擦感。"},
  {id:"stretch-pos", name:"伸展位", source:"现代", depth:2, clit:1.5, energy:"低/低", type:"男上", tags:["紧握","勃起不足"], desc:"女性双腿并拢伸直，男性从外侧夹住。阴道口收紧，紧握感显著增强。", ancient:"", effect:"对勃起力偏弱者友好，紧致感帮助维持硬度。", tip:"结合深度比正常位浅。运动幅度受限易滑出。女性无法主动配合。", naming:"因女方双腿由自然弯曲改为并拢伸直而得名。双腿合拢使大腿内侧肌群向中线收紧，增加阴道口包裹感，同时骨盆后倾使进入角度趋平。", detail:"从正常位进入后，女性将双腿合拢并完全伸直，膝盖打直，脚尖可绷直也可放松。男性双腿从外侧夹住女性双腿，双膝着地支撑身体；也可将双腿并排放在女性腿上，更省力但女性承受的体重会增加。进入后抽送幅度天然受限，因为双腿夹紧后阴道口收紧、运动空间变小，阴茎以浅入浅出的小幅推送为主，频率可适当加快以补偿幅度不足。男性需注意避免幅度过大导致滑出；一旦滑出，此姿势下重新进入较正常位困难。", sensory:"男方获得的包裹与摩擦感增强，女方双腿并拢的侧向收紧使阴道壁贴合更密，即便勃起硬度一般也能感知明显紧握。女方感受偏重前壁与阴蒂区域的间接压迫，深处刺激较弱，快感多集中在浅层环抱感。"},
  {id:"highwaist-pos", name:"高腰型", source:"现代", depth:4, clit:0.5, energy:"低/中高", type:"男上", tags:["初夜","阴茎偏短","深结合"], desc:"女性腰臀垫高10-15cm。阴茎沿阴道前壁进入，结合度深。初夜首选。", ancient:"", effect:"初夜疼痛降到最低。阴茎偏短者有效弥补长度不足。", tip:"阴蒂几乎无刺激。女方腰腹肌肉持续紧张会累。有一定技巧门槛。", naming:"以女方腰臀垫高 10–15 厘米为关键特征。垫高腰臀既让男方上身更易挺直，也使骨盆微倾、阴道前壁走向更平缓，便于顺势滑入，对初夜较友好。", detail:"女性仰卧，用枕头或靠垫将腰臀部垫高约10-15厘米，双腿自然分开。男性可采取跪姿或半跪姿，上身挺直，配合女性腰部高度进入。另一种方式是女性臀部置于床沿、双腿自然下垂微分，男性站在床边进入。进入后以腰腹推送为主，男性上身挺直视野开阔，可以清楚地看到女性的全身反应。抽送节奏以舒缓平稳为佳，这个体位追求的是\"舒适\"而非\"冲击\"，突然的大幅抽送会破坏初夜场合需要的温和氛围。", sensory:"阴茎沿阴道前壁滑入，避开了处女膜附着区域和阴道后壁的易敏感组织，女性的主要感受是\"顺滑\"而非\"撑胀\"。深度充足但刺激性偏温和，因为进入角度太平，龟头几乎不接触阴蒂区域。女性能感受到腹部到盆腔区域的充胀感，而不是某个点的集中刺激。男性的快感来自开阔视野带来的视觉刺激和顺畅的抽送体验。女性腰臀悬空让腹肌持续紧张，时间超过十五分钟后腹部会有明显的酸胀感。"},
  {id:"flexion-pos", name:"屈曲位", source:"现代", depth:5, clit:0, energy:"中/中", type:"男上", tags:["最深","备孕","柔韧"], desc:"女性双腿弯曲贴向胸部。直角进入，所有正面体位中结合最深。备孕首选。", ancient:"", effect:"怀孕概率最高的体位之一。", tip:"阴蒂刺激极低。髋关节僵硬者会痛。孕中晚期绝对不能用。", naming:"指女方双腿屈曲贴向胸部的体位特征。双腿屈收带动骨盆前倾、宫颈相对下移、阴道变短，使交合深度在正面位中较为深入。", detail:"女性仰卧，双腿屈曲贴近胸前，膝盖尽量靠近乳房，脚掌可搭男方肩上或悬空。男性跪姿挺直上身或俯卧进入，此时阴茎与阴道口接近直角，抽送以近乎垂直方向进出。男性可扶女方脚踝或小腿辅助稳固，女方亦可借力分担重量。宜先浅后深，先以浅幅抽送适应，再逐步加深，避免骤然深顶引起宫颈不适。", sensory:"女性感受到的是一种深层的、弥漫在盆腔深处的充胀感和压力感，宫颈周围区域被直接触及，产生一种酸胀的钝感而非表面的摩擦快感。阴蒂在这个体位中几乎得不到刺激，快感来源从浅表转向深处。部分女性会觉得宫颈的触碰感过于刺激甚至不适，另一部分女性则恰好喜欢这种\"深到极致\"的充实感。男性的感受集中在龟头前端，宫颈口的环形触碰带来一种独特的前端压迫感。双腿贴胸让女性呼吸变急促，体力消耗偏大。"},
  {id:"reverse-pos", name:"反位（女上位）", source:"现代", depth:3.5, clit:2, energy:"低/中", type:"女上", tags:["女性主导","亲密"], desc:"男性仰卧，女性伏卧其上。上下位置互换，女性掌控节奏。", ancient:"", effect:"长期关系中换个视角换种心情。男性双手完全空闲。", tip:"阴道轴线和阴茎方向不完全一致。上下运动基本做不了。需要一定核心力量。", naming:"由标准男上位上下易位而来，男方仰卧、女方伏卧其上。上下方位对调后，节奏与深浅主要由女方掌控，互动重心随之转移。", detail:"男性仰卧并自然分腿，女性面对面伏卧其上，可双臂撑床或直接趴伏胸膛，骨盆微前倾对准阴茎。女方通过挺直或前倾上身调节角度与深度：上身较直进入较深，前倾较多进入较浅。因伏卧空间受限，动作以骨盆前后平移滑动为主，上下起落幅度较小；男方双手空闲，可顺势爱抚乳房或阴蒂。", sensory:"女方上身较直时，宫颈与阴道后壁接触较明显，前壁深处刺激较集中；乳房自然贴合带来触觉反馈，全身前侧贴合增强亲密感。时间较长时，女方腰背与上肢易出现酸胀。"},
  {id:"cowgirl-pos", name:"骑乘位", source:"现代", depth:4, clit:4, energy:"低/高", type:"女上", tags:["阴蒂刺激","女性主导","偏胖适用"], desc:"女性跨坐男性身上。女上位中阴蒂刺激最好的变型。", ancient:"", effect:"女性完全掌握主动权。偏胖男性不受腹部脂肪影响。", tip:"蹲骑式体力消耗在所有体位中排前列。有性羞耻感的女性被完全观看会紧张。孕晚期不宜。", naming:"以女方跨坐男方之上、自主掌控行进方向与快慢为特征，类似骑手控缰。前后、左右或画圆皆可自主调整，便于女方按自身体感寻找刺激点。", detail:"男性仰卧，女性跨坐其上，双腿可跪在两侧（跪骑式）或双脚踩床（蹲骑式）。跪骑式更省力、更稳；蹲骑式运动幅度更大但体力消耗翻倍，相当于持续深蹲。女性双手撑在男方腹部、胸部或两侧床面上。进入后女性自主控制运动：前倾时浅、后仰时深、摇摆时侧重侧壁摩擦、旋转时刺激更分散。节奏完全由女性决定，快慢深浅随时可调。男性可以伸手辅助刺激女方阴蒂或乳房。", sensory:"下坐时耻骨贴近男方耻骨与阴茎根部，阴蒂可获持续压迫；若配合前后摇摆而非单纯上下，耻骨对阴蒂的摩擦更明显，前壁与深处亦可兼顾。男方仰躺视觉清晰；蹲骑式持续较久时，女方股四头肌与臀部易发热发抖。"},
  {id:"front-side-pos", name:"前侧位", source:"现代", depth:1.5, clit:1, energy:"极低/极低", type:"侧卧", tags:["最省力","慢节奏","亲密"], desc:"双方面对面侧卧。所有体位中体力消耗最小。", ancient:"", effect:"体力消耗极低。隐私性强最安静的体位。", tip:"结合深度浅。男性活动自由度极低。下方腿压久了会麻。", naming:"双方面对面侧卧交合。「前」指面对面保留眼神与气息交流，「侧」指侧卧减轻双方承重，兼顾亲密感与低体力消耗。", detail:"双方面对面侧卧。女性上身稍向后仰接近仰卧状，下半身侧卧，骨盆微微前倾向男方。女性下方的腿放在男性腰间，上方的腿自然弯曲，膝盖搭在男方大腿上。男性以侧卧姿态进入，动作幅度天然受限，基本只能做小幅的骨盆前后摆动，抽送幅度小、频率慢。男方右手可从上方伸过来同时爱抚乳房和阴蒂，弥补体位本身对这两个区域刺激的不足。节奏以均匀、缓慢、持续为特点，不适合快节奏。", sensory:"双方呼吸相闻，近距离神情与微表情清晰可见，体温与肌肤贴合营造温润氛围。阴道内刺激偏温和，适合慢节奏与较长相处；男方发力少，但下方腿受压过久易发麻。"},
  {id:"rear-side-pos", name:"后侧位", source:"现代", depth:2.5, clit:1, energy:"极低/极低", type:"侧卧", tags:["孕期首选","月经期","省力"], desc:"双方同向侧卧如大勺扣小勺。对腹部压迫最小，孕期首选。", ancient:"", effect:"孕期子宫颈部靠近骨盆底部，阴道变短，浅入恰好避开伤宫颈的风险。月经期也适用。", tip:"不面对面情感交流受限。阴蒂需用手补。阴道感度偏低的女性可能觉得不够。", naming:"双方同向侧卧、男方从后方进入。「后」指背向贴合，「侧」指侧卧省力。此式对腹部压迫极小，且男方自后方伸手向前爱抚外阴与乳房的角度顺手。", detail:"双方同向侧卧，男性在女性背后如大勺扣小勺。男性上身后撤，与女性背部拉开一些距离以便进入，骨盆前倾向女方臀部。女性双腿微曲，膝盖微微前收，让臀部略向后突出。男性上方的腿弯曲放在女性腿间或搭在腿上，用来稳定身体和微调角度。进入后抽送幅度小、节奏温和，以持续性小幅推送为主。男性双手从背后伸到前方，一只手覆盖乳房、一只手刺激阴蒂，自后向前环抱的弧线使手掌较易贴合外阴与胸前，手腕不易别扭。", sensory:"自后方环抱贴合带来较强包裹与安心感，抽送节奏平稳温和；女方快感较依赖男方手部对阴蒂与乳房的配合。男方不承重、较省力，秋冬保暖感较好。"},
  {id:"rear-pos", name:"背后位", source:"现代", depth:2, clit:0, energy:"低/低", type:"背入", tags:["视觉刺激","偏瘦适用"], desc:"女性俯卧男性俯卧其上。臀部脂肪天然缓冲，骨骼不互撞。", ancient:"", effect:"双方偏瘦正常位骨骼碰撞疼的问题彻底解决。", tip:"结合深度最浅。阴蒂完全不在体位刺激范围内。女性基本无法自主运动。", naming:"指女方俯卧、男方自后方进入的体位结构。女方臀部软组织可缓冲骨盆碰撞，对偏瘦伴侣减少骨骼顶撞不适，适合低体力、重后入感官的场合。", detail:"女性俯卧在床上，双腿可张开或并拢。男性俯卧在女性身上，双腿根据需求放在女性腿内侧或外侧。进入后抽送方向是从后上方向前下方，阴道口朝下、阴茎朝前下方，方向不完全吻合，阴茎需要轻微弯曲适应角度。抽送幅度大了容易滑出，所以这个体位的运动以小幅度的短程推送为主。男性双手可以从女方身体两侧伸到前方，自由爱抚乳房或阴蒂，因女性俯卧，手部自前侧伸入角度不如后侧位顺手。", sensory:"女方臀部软组织对推进起到缓冲作用，减少骨骼直接顶撞，对偏瘦伴侣较友好。女方多处于被动承接状态，刺激偏重会阴、阴唇系带与阴道口后缘，阴蒂直接触及较少；男方后视角与臀部贴合感较强。"},
  {id:"knee-elbow-pos", name:"膝肘位", source:"现代", depth:4.5, clit:2.5, energy:"中/中", type:"背入", tags:["G点","阴道高潮","深刺激"], desc:"女性跪卧前倾，男性后方半跪。背向位中结合最深、刺激最强的变型。", ancient:"", effect:"最容易触发阴道型高潮的体位。男性控制频率和深度反复在G点区域施加刺激。", tip:"女性觉得没参与感可以主动收缩臀肌或做旋转配合。阴道负压吸入空气发出声响完全无害但可能分心。", naming:"由女方双膝跪地、前臂或手肘撑床的双支点姿态得名。臀部抬高后阴道轴线向上倾斜，在后入体位中进入较深，对阴道后壁与深处刺激较集中。", detail:"女性双膝跪床，上半身前倾趴下，用手肘支撑（肘撑式）或用枕头垫在胸部下方（枕撑式）。男性在后方半跪，上身挺直，双臂环抱女性臀部以调节角度和深度，或一手扶腰一手刺激阴蒂。进入后女性臀部翘起的角度决定了结合的深浅，翘得越高进入越深，但腰部悬空久了会酸，需要找到一个既能保持深度又不过度劳损的角度。抽送幅度和深度由男性完全控制，想浅就浅、想深就深。男性如果上身稍微前倾，可以亲吻女性的后颈和肩膀。", sensory:"龟头与阴道后壁及深处接触充分，摩擦与顶压感较强，前壁深处亦易受触及；阴蒂体位内刺激较弱，可由男方一手配合。女方上身前倾较放松，但阴道负压进出空气有时可能发出声响，属正常物理现象。"},
  {id:"front-sit-pos", name:"前坐位", source:"现代", depth:3, clit:3.5, energy:"中高/中", type:"坐位", tags:["全方位","孕期备选","阴蒂+阴道"], desc:"男性坐，女性面对面跨坐。少数不需手动辅助就能同时刺激阴蒂和阴道的体位。", ancient:"", effect:"紧致感增强勃起硬度延长持久时间。面对面方便亲吻对话。", tip:"男性腿腰同时发力时间一长大腿会酸。体型差距过大协调难。女性体重偏大或后仰过度男方腰椎压力大。", naming:"男方坐姿、女方面对面跨坐。「前」保留面对面亲吻与交流，「坐」使骨盆接近垂直，耻骨贴近阴蒂区域，便于在不依赖额外手部动作时兼顾阴道与阴蒂刺激。", detail:"男性坐在床上，盘腿或伸腿均可。女性面对男性跨坐其大腿上，骨盆微微前倾让阴道口对准阴茎，缓缓坐下纳入。男性双手环抱女性腰部辅助固定和缓冲，女性双手可环抱男性颈部。进入后女性以前后摇摆或骨盆旋转为主要运动方式，上下起落的幅度不用太大，坐姿天然限制了上下幅度。男性可以通过双腿的上下微动和环抱臀部的推拉来精确调节结合深度和节奏。男性可以把脸埋入女性怀中吸吮乳房。", sensory:"坐姿使耻骨贴近阴蒂区域，女方前后摇摆时阴蒂可获自然滑动摩擦，较易兼顾阴道与阴蒂；坐姿下阴道包裹感较紧实，胸前贴合亲密感强。持续较久时，男方股部与腰部易发酸。"},
  {id:"rear-sit-pos", name:"后坐位", source:"现代", depth:4, clit:5, energy:"低/中", type:"坐位", tags:["阴蒂之王","综合刺激"], desc:"男性盘坐，女性背向跨坐。在所有体位中阴蒂综合刺激排第一。", ancient:"", effect:"只有阴蒂型高潮的女性最容易在此体位达到高潮。女性主导运动节奏完全自己掌控。", tip:"不面对面，眼神与言语交流较受限；男方盘腿久坐易腿麻，需双方默契配合，由女方控动、男方控手。", naming:"男方盘坐、女方背向跨坐。「后」指背对，「坐」指坐姿。男方从背后环抱时，双手恰好可分别照应阴蒂与乳房，配合女方骨盆运动形成多点刺激。", detail:"男性盘腿坐于床上，女性背向跨坐其大腿上，双腿分跨男方腿外侧。男方自后环抱女腰，双手可一并照应乳房与阴蒂。女方通过上身微倾调节角度：前倾时进入较深，坐直时适中。由女方主导前后、旋转或斜向运动，男方双手配合女方动作快慢同步调整刺激节奏。", sensory:"阴道填充感、乳房爱抚与阴蒂刺激可同步叠加，层次丰富；女方微倾上身可调节深度，节奏自主性强。男方下半身发力少，手部与前臂参与较多；盘腿久坐超过二十分钟下肢易发麻。"},
  {id:"standing-pos", name:"立位", source:"现代", depth:2, clit:0, energy:"高/高", type:"立位", tags:["场景自由","体力要求高"], desc:"男女皆站立从后方进入。唯一不需要床的体位。", ancient:"", effect:"心理刺激大于生理刺激。独特征服感和紧迫感。", tip:"身高差超过10cm基本不可行。体力消耗极大。新手失败率高。阴蒂基本无刺激。滑出后重新进入非常困难。", naming:"男女皆站立从后方进入，摆脱床榻场景限制，可在浴室、窗边等处进行；但站立时骨盆活动受限，且受双方身高差与下肢耐力制约明显。", detail:"双方站立，女性双腿微分、膝盖微曲、上身前倾、臀部后翘。男性同样微弯腰保持平衡，从女方斜前上方后方进入。男性双手环抱女性下腹部或握住乳房，既辅助双方身体稳定，又提供额外刺激。进入后运动以小幅度的骨盆推送为主，大幅抽送容易破坏站立平衡。女性可以用手扶墙、扶桌子或床沿来分担平衡压力。抽送节奏偏慢，因为站着做快动作会让人东倒西歪。这个体位需要双方反复练习才能找到稳定的节奏和角度。", sensory:"站立维持平衡使下肢与核心肌群保持张力，部分人会感到节奏较紧凑、氛围较鲜明；后入角度偏重深处，体位内阴蒂刺激有限，对身高差与体力耐力要求较高。"}
];

// ===== 体位示意剪影图 =====
// 来源：Jamal 为项目绘制的渐变剪影（CC BY-SA 4.0），WebP 内联；pose-images.local.js 可在本地覆盖。
var POSE_MAP = {"longfan":{"file":"classic","match":"exact"},"hubu":{"file":"doggy_style","match":"exact"},"yuanbo":{"file":"shoulder_holder","match":"approximate","note":"图为跪姿托腿，本式为肩担其腿"},"chanfu":{"file":"prone_tiger","match":"exact"},"guiteng":{"file":"fold","match":"exact"},"fengxiang":{"file":"close_up","match":"approximate","note":"图为全身俯贴的男上，本式强调肘撑低伏"},"tushunhao":{"file":"reverse_cowgirl","match":"approximate","note":"图为反骑上身，本式强调慢、细、轻、柔"},"yujielin":{"file":"rider","match":"approximate","note":"图为骑乘，本式要求浅插"},"hejiaojing":{"file":"lotus_blossom","match":"exact"},"bayi_gujing":{"file":"star","match":"exact"},"bayi_anqi":{"file":"deckchair","match":"approximate","note":"图为仰卧抬腿，无高枕"},"bayi_licang":{"file":"slip","match":"exact"},"bayi_qianggu":{"file":"sidekick","match":"approximate","note":"图为侧卧不对称，未区分左右腿"},"bayi_tiaomai":{"file":"sidekick","match":"approximate","note":"与强骨同图，左右腿对称式"},"bayi_xuxue":{"file":"rider","match":"exact"},"bayi_yiye":{"file":"doggy_style","match":"approximate","note":"图为通用后入，无骨盆垫高"},"ssf_xuchoumou":{"file":"visitor","match":"approximate","note":"图为站立相拥，可作前戏氛围图"},"ssf_shenqianquan":{"file":"shenqianquan","match":"exact"},"ssf_pusaiyu":{"file":"pusaiyu","match":"exact"},"ssf_qilinjiao":{"file":"qilinjiao","match":"exact"},"ssf_canchanmian":{"file":"fold","match":"approximate","note":"图为折腿，无四肢缠绕"},"ssf_longwanzhuan":{"file":"fold","match":"exact"},"ssf_yubimu":{"file":"catherine_wheel","match":"exact"},"ssf_yantongxin":{"file":"classic","match":"approximate","note":"图为标准男上，未体现直腿互抱"},"ssf_feicuijiao":{"file":"deckchair","match":"approximate","note":"图为同类姿势示意"},"ssf_yuanyanghe":{"file":"slip","match":"exact"},"ssf_kongfandie":{"file":"rider","match":"approximate","note":"图为骑乘，本式为对坐撑膝"},"ssf_beifeixiao":{"file":"reverse_cowgirl","match":"exact"},"ssf_yangaisong":{"file":"fold","match":"approximate","note":"图为折腿，无双腿交叉"},"ssf_lintanzhu":{"file":"visitor","match":"exact"},"ssf_luanshuangwu":{"file":"slide","match":"approximate","note":"图为俯卧相叠，本式为面对面贴合"},"ssf_fengjiangchu":{"file":"rider","match":"approximate","note":"体型差是本式附加条件，图未体现"},"ssf_haiouxiang":{"file":"right_angle","match":"exact"},"ssf_yemayue":{"file":"shoulder_holder","match":"approximate","note":"图为跪姿托腿，本式为双腿架肩"},"ssf_jichengzu":{"file":"deckchair","match":"approximate","note":"图为同类姿势示意"},"ssf_mayaoti":{"file":"shoulder_holder","match":"approximate","note":"图为托腿，本式为一腿搭肩"},"ssf_baihuteng":{"file":"deckchair","match":"approximate","note":"图为同类姿势示意"},"ssf_xuanchanfu":{"file":"prone_tiger","match":"approximate","note":"图为后入跪姿，本式为趴伏贴背"},"ssf_shanyangduishu":{"file":"lap_top","match":"exact"},"ssf_jilinchang":{"file":"jilinchang","match":"exact"},"ssf_danxuefengyou":{"file":"fold","match":"approximate","note":"图为折腿，无自举腿"},"ssf_xuanmingpengzhu":{"file":"shoulder_holder","match":"approximate","note":"图为托腿，本式为双臂托双腿"},"ssf_yinyuanbaoshu":{"file":"lotus_blossom","match":"exact"},"ssf_maoshutongxue":{"file":"maoshutongxue","match":"exact"},"ssf_sanchunlv":{"file":"standing_wheelbarrow","match":"exact"},"ssf_sanqiugou":{"file":"spider","match":"approximate","note":"图为背对背跪趴、臀贴臀，与本式姿态一致；性别特征弱，手部动作不可见"},"normal-pos":{"file":"classic","match":"exact"},"stretch-pos":{"file":"classic","match":"approximate","note":"图为标准男上，双腿分开；本式为并腿"},"highwaist-pos":{"file":"classic","match":"approximate","note":"图为标准男上，无腰臀垫高"},"flexion-pos":{"file":"fold","match":"exact"},"reverse-pos":{"file":"rider","match":"approximate","note":"图为跨坐骑乘，本式为伏卧其上"},"cowgirl-pos":{"file":"rider","match":"exact"},"front-side-pos":{"file":"catherine_wheel","match":"exact"},"rear-side-pos":{"file":"slip","match":"exact"},"rear-pos":{"file":"slide","match":"exact"},"knee-elbow-pos":{"file":"doggy_style","match":"exact"},"front-sit-pos":{"file":"lotus_blossom","match":"exact"},"rear-sit-pos":{"file":"lap_top","match":"exact"},"standing-pos":{"file":"from_behind","match":"exact"}};
var POSE_IMAGES = Object.assign({}, window.__POSE_IMAGES__ || {}, window.__POSE_IMAGES_LOCAL__ || {});
function poseFor(id) {
  var m = POSE_MAP[id];
  if (!m || !m.file) return null;
  var src = POSE_IMAGES[m.file];
  if (!src) return null;
  return { src: src, match: m.match, note: m.note || '' };
}

// ===== RENDER TECHNIQUES =====
let compareSlots = [];
function renderTechStarter() {
  const track = document.getElementById('tech-starter-track');
  if (!track) return;
  const picks = ['longfan','bayi_gujing','ssf_xuchoumou','ssf_yubimu','hejiaojing','ssf_kongfandie'];
  const items = picks.map(function(id) {
    return techniques.find(function(t) { return t.id === id; });
  }).filter(Boolean);
  track.innerHTML = items.map(function(t) {
    const pose = poseFor(t.id);
    const art = pose
      ? '<span class="ts-art"><img src="' + pose.src + '" alt="" loading="lazy"></span>'
      : '<span class="ts-art ts-art-empty" aria-hidden="true"><span>式</span></span>';
    const k = Math.round(t.depth);
    const dots = '●'.repeat(k) + '○'.repeat(5 - k);
    return '<button type="button" class="ts-item" onclick="openTechModal(\'' + t.id + '\', this)">' +
      art +
      '<span class="ts-body"><span class="ts-name">' + t.name + '</span>' +
      '<span class="ts-desc">' + t.desc + '</span>' +
      '<span class="ts-meta">' + t.source + ' · 深度 ' + dots + '</span></span>' +
    '</button>';
  }).join('');
}
function renderTechniques(filter, skipStagger) {
  const grid = document.getElementById('technique-grid');
  let filtered = techniques;
  if (filter === '九法') filtered = techniques.filter(t => t.source === '九法');
  else if (filter === '八益') filtered = techniques.filter(t => t.source === '八益');
  else if (filter === '三十法') filtered = techniques.filter(t => t.source === '三十法');
  else if (filter === '现代' || filter === '现代体位') filtered = techniques.filter(t => t.source === '现代');
  else if (filter === 'deep') filtered = techniques.filter(t => t.depth >= 4);
  else if (filter === 'clit') filtered = techniques.filter(t => t.clit >= 3);
  else if (filter === 'low-energy') filtered = techniques.filter(t => t.energy.startsWith('极低') || t.energy.startsWith('低/'));
  else if (filter === 'female-top') filtered = techniques.filter(t => t.type === '女上');

  const isAll = filter === '全部' || filter === 'all' || !filter;
  const isSource = ['九法','八益','三十法','现代','现代体位'].indexOf(filter) >= 0;
  const techTagData = function(t) {
    const tagItems = [];
    if (t.source !== '现代') tagItems.push({ text: t.source, cls: 'tag-source' });
    else tagItems.push({ text: '现代', cls: 'tag-source' });
    if (t.type) tagItems.push({ text: t.type, cls: 'tag-type' });
    const seenTags = new Set();
    const uniqueTags = tagItems.filter(function(x) {
      if (!x.text || seenTags.has(x.text)) return false;
      seenTags.add(x.text);
      return true;
    }).slice(0, 2);
    const html = uniqueTags.map(function(x) {
      return '<span class="card-tag ' + x.cls + '">' + x.text + '</span>';
    }).join('');
    return { html: html, unique: uniqueTags };
  };
  const compareBtn = function(t) {
    const label = compareSlots.includes(t.id) ? '取消' : '对比';
    return '<button type="button" class="btn-mini" onclick="event.stopPropagation();toggleCompare(\'' + t.id + '\',this)">' + label + '</button>';
  };
  const depthDots = function(n) {
    const k = Math.round(n);
    return '<b>' + '●'.repeat(k) + '</b>' + '○'.repeat(5-k);
  };
  const meterBars = function(label, val) {
    const k = Math.round(val);
    let bars = '';
    for (let i = 1; i <= 5; i++) bars += '<i class="' + (i <= k ? 'on' : '') + '"></i>';
    return '<span class="tech-meter" aria-label="' + label + ' ' + k + ' 分（满分 5）"><span class="tm-label">' + label + '</span><span class="tm-bars" aria-hidden="true">' + bars + '</span></span>';
  };
  const cardHTML = function(t) {
    const gi = techniques.indexOf(t);
    const tagsHtml = techTagData(t).html;
    return `
    <article class="card tech-card" id="tech-${gi}" data-source="${t.source}">
      <div class="tech-card-head">
        <div class="card-tags">${tagsHtml}</div>
        ${compareBtn(t)}
      </div>
      <button type="button" class="card-title card-title-btn" onclick="openTechModal('${t.id}', this)">${t.name}</button>
      <div class="tech-metrics">${meterBars('深度', t.depth)}${meterBars('阴蒂', t.clit)}<span class="tech-meter"><span class="tm-label">体力</span><b>${t.energy}</b></span></div>
      <div class="card-body">${t.desc}</div>
    </article>`;
  };
  const featuredHTML = function(t) {
    const gi = techniques.indexOf(t);
    const tagsHtml = techTagData(t).html;
    const pose = poseFor(t.id);
    const art = pose
      ? `<div class="tech-art tech-art-photo"><img class="ta-img" src="${pose.src}" alt="${t.name}姿势示意"></div>`
      : '';
    return `
    <article class="card tech-card tech-featured" id="tech-${gi}" data-source="${t.source}">
      ${art}
      <div class="tech-featured-body">
        <div class="tech-card-head"><div class="card-tags">${tagsHtml}</div>${compareBtn(t)}</div>
        <button type="button" class="card-title card-title-btn" onclick="openTechModal('${t.id}', this)">${t.name}</button>
        <div class="tech-metrics">${meterBars('深度', t.depth)}${meterBars('阴蒂', t.clit)}<span class="tech-meter"><span class="tm-label">体力</span><b>${t.energy}</b></span></div>
        <div class="card-body">${t.desc}</div>
      </div>
    </article>`;
  };
  const denseHTML = function(t) {
    const gi = techniques.indexOf(t);
    const tag = (t.tags && t.tags[0]) || t.type || t.source;
    const cmpLabel = compareSlots.includes(t.id) ? '取消' : '对比';
    return `
    <article class="tech-dense-cell" id="tech-${gi}" data-source="${t.source}">
      <button type="button" class="td-cmp" onclick="event.stopPropagation();toggleCompare('${t.id}',this)">${cmpLabel}</button>
      <button type="button" class="td-name-btn" onclick="openTechModal('${t.id}', this)">${t.name}</button>
      <div class="td-type">${t.type || t.source}</div>
      <div class="td-dots">深 ${depthDots(t.depth)} 阴 ${depthDots(t.clit)}</div>
      <span class="td-tag">${tag}</span>
    </article>`;
  };
  const buildGroup = function(k, items) {
    const feat = items.find(function(t) { return t.featured; }) || items[0];
    const rest = items.filter(function(t) { return t !== feat; });
    const dense = k === '三十法';
    const frontCount = items.filter(function(t) { return t.type === '前戏'; }).length;
    const note = dense
      ? '<div class="tech-dense-note"><div class="tdn-title">三十法索引</div>' +
        '<p class="tdn-text">前四式是前戏，其余是正题。六列密排，点任一格看完整操作。</p>' +
        '<div class="tdn-tags"><span class="card-tag tag-free">前戏 ' + frontCount + '</span>' +
        '<span class="card-tag tag-free">正题 ' + (items.length - frontCount) + '</span>' +
        '<span class="card-tag tag-free">深度 1–5</span></div></div>'
      : '';
    const head = '<h3 class="tech-group-title">' + ({'九法':'九法','八益':'八益','三十法':'三十法','现代':'现代体位'}[k] || k) +
      ' <span class="tech-group-count">· ' + items.length + '</span></h3>';
    return '<section class="tech-group">' + head +
      '<div class="tech-mix">' + featuredHTML(feat) + note + (dense ? '' : rest.map(cardHTML).join('')) + '</div>' +
      (dense ? '<div class="tech-dense">' + rest.map(denseHTML).join('') + '</div>' : '') +
    '</section>';
  };
  let html = '';
  if (isAll) {
    const order = ['九法', '八益', '三十法', '现代'];
    html = '<div class="tech-result-count">' + order.map(function(k) {
      return k + ' ' + techniques.filter(function(t) { return t.source === k; }).length;
    }).join(' · ') + ' · 共 ' + techniques.length + '</div>';
    html += order.map(function(k) {
      const items = techniques.filter(function(t) { return t.source === k; });
      return items.length ? buildGroup(k, items) : '';
    }).join('');
  } else if (isSource) {
    html = buildGroup(filter === '现代体位' ? '现代' : filter, filtered);
  } else {
    html = '<div class="card-grid cols3">' + filtered.map(cardHTML).join('') + '</div>';
  }
  grid.innerHTML = html || '<p class="empty-note">没有匹配的体位</p>';
  if (window.decorateCards) window.decorateCards(grid);
  // Stagger: first 8 of each group, 240ms / 24ms step
  if (!skipStagger) {
    const animate = function(c, i) {
      if (i >= 8) return;
      if (c.classList.contains('sr') && !c.classList.contains('sr-in')) return;
      c.style.opacity = '0';
      c.style.transform = 'translateY(8px)';
      c.style.transition = 'opacity 240ms var(--ease-out), transform 240ms var(--ease-out)';
      setTimeout(function() {
        c.style.opacity = '1';
        c.style.transform = 'translateY(0)';
      }, 24 + i * 24);
      clearEntranceStyles(c, 320 + i * 24);
    };
    const groups = grid.querySelectorAll('.tech-group');
    if (groups.length) groups.forEach(function(g) { g.querySelectorAll('.card').forEach(animate); });
    else grid.querySelectorAll('.card').forEach(animate);
  }
  srScan(grid);
  // List view
  const listEl = document.getElementById('technique-list');
  if (listEl) {
    let listHTML = '<div class="tech-list"><div class="tech-list-header"><span>名称</span><span>来源</span><span class="hide-mob">深度</span><span class="hide-mob">阴蒂</span><span>体力</span></div>';
    filtered.forEach((t,i) => {
      const ds = '●'.repeat(Math.round(t.depth)) + '○'.repeat(5-Math.round(t.depth));
      const cs = '●'.repeat(Math.round(t.clit)) + '○'.repeat(5-Math.round(t.clit));
      listHTML += `<button type="button" class="tech-list-item" onclick="openTechModal('${t.id}', this)">
        <span class="tech-list-name">${t.name}</span>
        <span class="tech-list-source">${t.source}</span>
        <span class="hide-mob tech-list-metric">${ds}</span>
        <span class="hide-mob tech-list-metric">${cs}</span>
        <span class="tech-list-metric">${t.energy}</span>
      </button>`;
    });
    listHTML += '</div>';
    listEl.innerHTML = listHTML || '<p class="empty-note">没有匹配的体位</p>';
    // Stagger list item animation
    if (!skipStagger) {
      listEl.querySelectorAll('.tech-list-item').forEach(function(item, i) {
      if (i >= 8) return;
      item.style.opacity = '0';
      item.style.transform = 'translateY(8px)';
      item.style.transition = 'opacity 240ms var(--ease-out), transform 240ms var(--ease-out)';
      setTimeout(function() {
        item.style.opacity = '1';
        item.style.transform = 'translateY(0)';
      }, 24 + i * 24);
      clearEntranceStyles(item, 320 + i * 24);
    });
    }
  }
}
let lastModalTrigger = null;
function rememberModalTrigger(el) {
  if (el && el.nodeType === 1) { lastModalTrigger = el; return; }
  const a = document.activeElement;
  lastModalTrigger = (a && a !== document.body) ? a : null;
}

/* ===== 液态玻璃弹窗：从触发卡片长出来，关闭时原路收回 ===== */
const MODAL_OPEN_MS = 320;
const MODAL_CLOSE_MS = 220;
let lastCompareTrigger = null;

function modalMotionOff() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function modalOriginEl(el) {
  if (!el || el.nodeType !== 1) return null;
  if (el === document.body || el === document.documentElement) return null;
  if (el.closest) {
    const card = el.closest('.card, .tech-dense-cell, .text-card, .signal-card, .step-chapter, .lit-node, .bayi-cell');
    if (card) return card;
  }
  return el;
}
function modalRectOf(el) {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  if (r.bottom < -24 || r.top > window.innerHeight + 24) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}
function modalFlipState(panel, rect) {
  const pr = panel.getBoundingClientRect();
  if (!pr.width || !pr.height) return null;
  const sx = Math.max(rect.width / pr.width, 0.02);
  const sy = Math.max(rect.height / pr.height, 0.02);
  return {
    transform: 'translate(' + (rect.left - pr.left).toFixed(2) + 'px,' + (rect.top - pr.top).toFixed(2) + 'px) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')',
    borderRadius: '12px',
    opacity: 0.45
  };
}
function modalKids(panel) {
  return Array.prototype.slice.call(panel.children).filter(function(el) {
    return !el.classList.contains('tech-rule');
  });
}
function modalStopMotion(panel) {
  if (!panel) return;
  if (panel._openAnim) { try { panel._openAnim.cancel(); } catch(e) {} panel._openAnim = null; }
  if (panel._openKids) { panel._openKids.forEach(function(a) { try { a.cancel(); } catch(e) {} }); panel._openKids = null; }
  if (panel._closeAnim) { try { panel._closeAnim.cancel(); } catch(e) {} panel._closeAnim = null; }
  if (panel._closeKids) { panel._closeKids.forEach(function(a) { try { a.cancel(); } catch(e) {} }); panel._closeKids = null; }
  if (panel._closeTimer) { clearTimeout(panel._closeTimer); panel._closeTimer = null; }
  panel.classList.remove('modal-measure', 'is-closing');
}
function modalGrowIn(panel, modal, trigger) {
  if (!panel || !modal) return;
  modalStopMotion(panel);
  modal._originRect = null;
  if (modalMotionOff()) return;
  const rect = modalRectOf(modalOriginEl(trigger));
  if (!rect) return;
  modal._originRect = rect;
  panel.classList.add('modal-measure');
  void panel.offsetWidth;
  const start = modalFlipState(panel, rect);
  const endRadius = getComputedStyle(panel).borderRadius;
  panel.classList.remove('modal-measure');
  if (!start) return;
  panel._openAnim = panel.animate([
    { transform: start.transform, transformOrigin: '0 0', borderRadius: start.borderRadius, opacity: start.opacity },
    { transform: 'none', transformOrigin: '0 0', borderRadius: endRadius, opacity: 1 }
  ], { duration: MODAL_OPEN_MS, easing: 'cubic-bezier(.3,.5,.2,1)' });
  panel._openKids = modalKids(panel).map(function(k) {
    return k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: 100, easing: 'ease-out', fill: 'backwards' });
  });
}
function modalShrinkOut(panel, modal, trigger, done) {
  if (!panel || !modal) { done(); return; }
  modalStopMotion(panel);
  if (modalMotionOff()) { done(); return; }
  let rect = modalRectOf(modalOriginEl(trigger));
  if (!rect && modal._originRect) rect = modal._originRect;
  if (!rect) { done(); return; }
  panel.classList.add('modal-measure');
  void panel.offsetWidth;
  const target = modalFlipState(panel, rect);
  const startRadius = getComputedStyle(panel).borderRadius;
  panel.classList.remove('modal-measure');
  if (!target) { done(); return; }
  panel.classList.add('is-closing');
  modal.classList.add('closing');
  panel._closeKids = modalKids(panel).map(function(k) {
    return k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
  });
  const anim = panel.animate([
    { transform: 'none', transformOrigin: '0 0', borderRadius: startRadius, opacity: 1 },
    { transform: target.transform, transformOrigin: '0 0', borderRadius: target.borderRadius, opacity: 0.3 }
  ], { duration: MODAL_CLOSE_MS, easing: 'cubic-bezier(.4,0,.2,1)' });
  panel._closeAnim = anim;
  let settled = false;
  function finish() {
    if (settled) return;
    settled = true;
    panel._closeTimer = null;
    modalStopMotion(panel);
    done();
  }
  anim.onfinish = finish;
  panel._closeTimer = setTimeout(finish, MODAL_CLOSE_MS + 90);
}
function techTabLabel(text) {
  const t = (text || '').trim();
  if (t.indexOf('原文') >= 0) return '原文';
  if (t.indexOf('命名') >= 0 || t.indexOf('叫') >= 0) return '命名';
  if (t.indexOf('操作') >= 0 || t.indexOf('体位') >= 0) return '操作';
  if (t.indexOf('感受') >= 0 || t.indexOf('身体') >= 0) return '感受';
  if (t.indexOf('功效') >= 0 || t.indexOf('养生') >= 0) return '功效';
  if (t.indexOf('建议') >= 0 || t.indexOf('适用') >= 0) return '建议';
  return t.slice(0, 8) || '内容';
}
function collectTechSections(body) {
  const secs = Array.from(body.querySelectorAll(':scope > section'));
  const found = secs.map(function(s) {
    return { section: s, h4: s.querySelector(':scope > h4') };
  }).filter(function(x) { return !!x.h4; });
  if (found.length < 2) return [];
  found.forEach(function(x) {
    x.label = techTabLabel(x.h4.textContent);
    x.h4.remove();
    x.section.classList.add('modal-section');
    if (x.label.indexOf('建议') >= 0) x.section.classList.add('modal-tip');
  });
  return found.map(function(x) { return { section: x.section, label: x.label }; });
}
function collectGenericSections(body) {
  let root = body.querySelector(':scope > .prose');
  if (!root) {
    const directH4 = Array.from(body.children).filter(function(n) { return n.tagName === 'H4'; });
    if (directH4.length >= 2) root = body;
  }
  if (!root) return [];
  const nodes = Array.from(root.childNodes);
  const h4s = nodes.filter(function(n) { return n.nodeType === 1 && n.tagName === 'H4'; });
  if (h4s.length < 2) return [];
  const groups = [];
  const leading = [];
  let cur = null;
  nodes.forEach(function(n) {
    if (n.nodeType === 1 && n.tagName === 'H4') {
      cur = { label: (n.textContent || '').trim() || '内容', nodes: [n] };
      groups.push(cur);
    } else if (cur) {
      cur.nodes.push(n);
    } else {
      leading.push(n);
    }
  });
  function meaningful(list, ignoreH4) {
    return list.some(function(n) {
      if (ignoreH4 && n.nodeType === 1 && n.tagName === 'H4') return false;
      if ((n.textContent || '').trim()) return true;
      return n.nodeType === 1 && n.querySelector && !!n.querySelector('img,video,canvas,svg');
    });
  }
  if (meaningful(leading, false)) groups.unshift({ label: '总览', nodes: leading });
  const valid = groups.filter(function(g) { return meaningful(g.nodes, true); });
  if (valid.length < 2) return [];
  const frag = document.createDocumentFragment();
  const items = valid.map(function(g) {
    const sec = document.createElement('section');
    sec.className = 'modal-section';
    const wrap = document.createElement('div');
    wrap.className = 'prose';
    g.nodes.forEach(function(n) { wrap.appendChild(n); });
    sec.appendChild(wrap);
    frag.appendChild(sec);
    return { section: sec, label: g.label };
  });
  if (root === body) {
    body.innerHTML = '';
    body.appendChild(frag);
  } else {
    root.replaceWith(frag);
  }
  return items;
}
function setupModalSections(modal, body, nav, items) {
  if (!body || !nav || !items || items.length < 2) return null;
  const sections = items.map(function(x) { return x.section; });
  nav.innerHTML = '';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', '段落导航');
  const tabs = items.map(function(item, i) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'modal-tab-' + i;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', 'modal-sec-' + i);
    b.textContent = item.label;
    nav.appendChild(b);
    return b;
  });
  sections.forEach(function(s, i) {
    s.id = 'modal-sec-' + i;
    s.setAttribute('role', 'tabpanel');
    s.setAttribute('aria-labelledby', 'modal-tab-' + i);
    s.setAttribute('tabindex', '0');
  });
  let active = 0;
  let locked = false;
  let pinned = null;
  let lockTimer = 0;
  function setActive(i, revealTab) {
    if (i < 0 || i >= tabs.length) return;
    active = i;
    tabs.forEach(function(t, j) {
      const on = j === i;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
      t.tabIndex = on ? 0 : -1;
    });
    if (revealTab) {
      const tr = tabs[i].getBoundingClientRect();
      const nr = nav.getBoundingClientRect();
      if (tr.left < nr.left) nav.scrollLeft -= (nr.left - tr.left + 8);
      else if (tr.right > nr.right) nav.scrollLeft += (tr.right - nr.right + 8);
    }
  }
  function targetTop(i) {
    if (i === 0) return 0;
    const sr = sections[i].getBoundingClientRect();
    const br = body.getBoundingClientRect();
    return Math.max(0, body.scrollTop + (sr.top - br.top) - 8);
  }
  function goTo(i) {
    if (i < 0 || i >= sections.length) return;
    pinned = i;
    locked = true;
    clearTimeout(lockTimer);
    lockTimer = setTimeout(function() { locked = false; }, 600);
    setActive(i, true);
    try {
      body.scrollTo({ top: targetTop(i), behavior: 'smooth' });
    } catch (e) {
      body.scrollTop = targetTop(i);
    }
  }
  tabs.forEach(function(tab, i) {
    tab.addEventListener('click', function() { goTo(i); });
  });
  nav.addEventListener('keydown', function(e) {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      goTo(next);
      try { tabs[next].focus({ preventScroll: true }); } catch (err) { tabs[next].focus(); }
    }
  });
  const io = new IntersectionObserver(function(entries) {
    if (locked || pinned !== null) return;
    const hits = entries.filter(function(e) { return e.isIntersecting; })
      .sort(function(a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
    if (!hits.length) return;
    const idx = sections.indexOf(hits[0].target);
    if (idx >= 0) setActive(idx, true);
  }, { root: body, rootMargin: '-20% 0px -79% 0px', threshold: 0 });
  sections.forEach(function(s) { io.observe(s); });
  function syncActive() {
    if (pinned !== null) return;
    const line = body.scrollTop + body.clientHeight * 0.2;
    let idx = 0;
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= line + 1) idx = i;
      else break;
    }
    setActive(idx, true);
  }
  function onScrollEnd() {
    const wasLocked = locked;
    locked = false;
    clearTimeout(lockTimer);
    if (!wasLocked) syncActive();
  }
  body.addEventListener('scrollend', onScrollEnd, { passive: true });
  function unpin() { pinned = null; }
  function onKeyScroll(e) {
    if (e.target && e.target.closest && e.target.closest('.tech-modal-nav')) return;
    if (['PageDown','PageUp','Home','End','ArrowDown','ArrowUp',' '].indexOf(e.key) >= 0) pinned = null;
  }
  body.addEventListener('wheel', unpin, { passive: true });
  body.addEventListener('touchmove', unpin, { passive: true });
  body.addEventListener('pointerdown', unpin);
  body.addEventListener('keydown', onKeyScroll);
  const revealIO = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      if (e.isIntersecting) { e.target.classList.add('sec-in'); revealIO.unobserve(e.target); }
    });
  }, { root: body, threshold: 0.05 });
  sections.forEach(function(s, i) {
    s.style.setProperty('--sec-delay', (Math.min(i, 4) * 40) + 'ms');
    revealIO.observe(s);
  });
  modal._cleanup = function() {
    io.disconnect();
    revealIO.disconnect();
    body.removeEventListener('scrollend', onScrollEnd);
    body.removeEventListener('wheel', unpin);
    body.removeEventListener('touchmove', unpin);
    body.removeEventListener('pointerdown', unpin);
    body.removeEventListener('keydown', onKeyScroll);
    clearTimeout(lockTimer);
  };
  setActive(0, false);
  body.scrollTop = 0;
  return { setActive: setActive, goTo: goTo };
}
function techOpFormat(text) {
  if (!text) return '';
  const keys = ['八浅二深','九浅一深','死往生返','深按之','深极内','坚热内交','尻急相薄','小举其尻','曝鳃鱼','麒麟角','徐徐','疏缓','不泄','抽送','插入','浅插','深插'];
  const re = new RegExp('(' + keys.sort(function(a,b){return b.length-a.length;}).join('|') + ')', 'g');
  function mark(t) { return t.replace(re, '<strong class="op-key">$1</strong>'); }
  const sentences = text.split(/(?<=[。；])/).filter(Boolean);
  let n = 0;
  return sentences.map(function(p) {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (/^(先|再|然后|随后|接着|最后|之后|第一步|第二步|男子|女子|男方|女方|双方|阳具|龟头|纳入|抽送|插入|从正常位)/.test(trimmed) && trimmed.length <= 95) {
      n++;
      return '<span class="op-step"><span class="op-num">' + n + '</span><span class="op-step-text">' + mark(trimmed) + '</span></span>';
    }
    if (trimmed.length > 95) {
      const subParts = trimmed.split(/(?<=[，：])/).filter(Boolean);
      const chunks = [];
      let buf = '';
      subParts.forEach(function(sp) {
        if ((buf + sp).length > 52 && buf) {
          chunks.push(buf);
          buf = sp;
        } else {
          buf += sp;
        }
      });
      if (buf) chunks.push(buf);
      return '<span class="op-para">' + mark(chunks.join('')) + '</span>';
    }
    return '<span class="op-para">' + mark(trimmed) + '</span>';
  }).join('');
}
function techGram(n) {
  const k = Math.round(n);
  let out = '<span class="stat-gram" aria-hidden="true">';
  for (let i = 1; i <= 5; i++) out += '<i class="' + (i <= k ? 'on' : '') + '"></i>';
  return out + '</span>';
}
function openTechModal(idx, trigger) {
  const t = typeof idx === 'string' ? techniques.find(x => x.id === idx) : techniques[idx];
  if (!t) return;
  const modal = document.getElementById('tech-modal');
  const content = document.getElementById('tech-modal-content');
  if (modal._cleanup) { modal._cleanup(); modal._cleanup = null; }
  rememberModalTrigger(trigger);
  const pose = poseFor(t.id);
  const poseCaption = pose
    ? '图为姿势示意，细节以正文为准' + (pose.match === 'approximate' ? '；与文本描述略有差异' : '')
    : '';
  const animalIcon = '';
  const headerTagItems = [];
  if (t.source) headerTagItems.push({ text: t.source, cls: 'tag-source' });
  if (t.type) headerTagItems.push({ text: t.type, cls: 'tag-type' });
  const seenHeaderTags = new Set();
  const headerTags = headerTagItems.filter(function(x) {
    if (!x.text || seenHeaderTags.has(x.text)) return false;
    seenHeaderTags.add(x.text);
    return true;
  }).map(function(x) {
    return '<span class="card-tag ' + x.cls + '">' + x.text + '</span>';
  }).join('');
  const figureHtml = pose
    ? `<figure class="tech-pose tech-modal-figure"><img src="${pose.src}" alt="${t.name}姿势示意"><figcaption>${poseCaption}</figcaption></figure>`
    : '';
  content.classList.toggle('has-media', !!pose);
  content.classList.remove('generic-modal');
  content.innerHTML = `
    <button class="tech-modal-close" onclick="closeTechModal()" aria-label="关闭">&times;</button>
    <div class="tech-modal-header">
      <div class="tech-kicker">${t.source}${t.type ? ' · ' + t.type : ''}</div>
      <div class="tech-name">${t.name}${animalIcon}</div>
      <div class="tech-subtitle">${headerTags}</div>
      <div class="tech-modal-stats">
        <div class="tech-stat"><span class="tech-stat-label">深度</span>${techGram(t.depth)}<span class="stat-legend">强→浅</span></div>
        <div class="tech-stat"><span class="tech-stat-label">阴蒂</span>${techGram(t.clit)}<span class="stat-legend">强→弱</span></div>
        <div class="tech-stat"><span class="tech-stat-label">体力</span>${t.energy}</div>
      </div>
    </div>
    <div class="tech-rule" aria-hidden="true"></div>
    <div class="tech-modal-nav" role="tablist" aria-label="段落导航"></div>
    <div class="tech-modal-body">
      ${figureHtml}
      ${t.ancient ? `<section><h4>古文原文</h4><div class="ancient-block">${t.ancient}</div></section>` : ''}
      ${t.naming ? `<section><h4>为什么叫「${t.name}」</h4><div class="naming-block">${t.naming}</div></section>` : ''}
      <section class="op-section"><h4>体位与操作</h4><div class="prose op-prose">${techOpFormat(t.detail || t.op)}</div></section>
      ${t.sensory ? `<section><h4>身体感受</h4><div class="sensory-block">${t.sensory}</div></section>` : ''}
      <section><h4>养生功效</h4><div class="prose">${t.effect}</div></section>
      <section><h4>实操建议与适用人群</h4><div class="prose">${t.tip}</div></section>
    </div>
  `;
  modal.classList.add('show');
  document.body.style.overflow = 'hidden';
  modal._closing = false;
  modal.classList.remove('closing');
  content.classList.remove('is-closing');
  const body = content.querySelector('.tech-modal-body');
  const nav = content.querySelector('.tech-modal-nav');
  const items = body ? collectTechSections(body) : [];
  if (items.length >= 2) setupModalSections(modal, body, nav, items);
  else {
    if (nav) nav.hidden = true;
    if (body) body.querySelectorAll(':scope > section').forEach(function(s) { s.classList.add('sec-in'); });
  }
  if (body) body.scrollTop = 0;
  modalGrowIn(content, modal, lastModalTrigger);
  trapFocus(modal);
  try { history.pushState({modal:'tech'}, ''); } catch(e) {}
  setTimeout(function() {
    if (body) body.scrollTop = 0;
    const closeBtn = modal.querySelector('.tech-modal-close');
    if (closeBtn) closeBtn.focus();
  }, 50);
}
function hideTechModal() {
  const modal = document.getElementById('tech-modal');
  const content = document.getElementById('tech-modal-content');
  if (!modal) return;
  if (modal._closing) return;
  if (modal._cleanup) { modal._cleanup(); modal._cleanup = null; }
  const trigger = lastModalTrigger;
  lastModalTrigger = null;
  function land() {
    modal.classList.remove('show');
    modal.classList.remove('closing');
    modal._closing = false;
    if (content) {
      content.classList.remove('is-closing');
      content.style.transform = '';
    }
    document.body.style.overflow = '';
    if (trigger && trigger.isConnected) {
      try { trigger.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  if (!modal.classList.contains('show')) { land(); return; }
  modal._closing = true;
  modalShrinkOut(content, modal, trigger, land);
}
function closeTechModal() {
  const modal = document.getElementById('tech-modal');
  if (modal && modal._closing) return;
  hideTechModal();
  if (history.state && history.state.modal === 'tech') history.back();
}
function trapFocus(modalEl) {
  if (modalEl._focusTrapped) return;
  modalEl._focusTrapped = true;
  modalEl.addEventListener('keydown', function(e) {
    if (e.key !== 'Tab') return;
    const focusable = modalEl.querySelectorAll('button:not([disabled]):not([tabindex="-1"]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
function genericModalMeta(tagsHtml) {
  var out = { kicker: '', tags: '', sub: '' };
  if (!tagsHtml) return out;
  var box = document.createElement('div');
  box.innerHTML = tagsHtml;
  var tagEls = Array.prototype.slice.call(box.querySelectorAll('.card-tag'));
  var subEl = box.querySelector('.card-subtitle');
  if (subEl) out.sub = subEl.textContent.trim();
  out.tags = tagEls.map(function(t) {
    return '<span class="' + t.className + '">' + t.textContent.trim() + '</span>';
  }).join('');
  var texts = tagEls.map(function(t) { return t.textContent.trim(); }).filter(Boolean);
  out.kicker = texts.join(' · ').replace(/\s*·\s*/g, ' · ');
  if (!texts.length && !subEl) out.kicker = box.textContent.trim().replace(/\s+/g, ' ');
  return out;
}
function openGenericModal(title, html, meta, trigger) {
  try {
    const modal = document.getElementById('tech-modal');
    const content = document.getElementById('tech-modal-content');
    if (!modal || !content) { console.error('Modal elements not found'); return; }
    if (modal._cleanup) { modal._cleanup(); modal._cleanup = null; }
    rememberModalTrigger(trigger);
    meta = meta || {};
    var gm = genericModalMeta(meta.tags || '');
    content.classList.remove('has-media');
    content.classList.add('generic-modal');
    content.innerHTML = `
      <button class="tech-modal-close" onclick="closeTechModal()" aria-label="关闭">&times;</button>
      <div class="tech-modal-header">
        ${gm.kicker ? '<div class="tech-kicker">' + gm.kicker + '</div>' : ''}
        <div class="tech-name">${title}</div>
        ${gm.sub ? '<div class="gm-sub">' + gm.sub + '</div>' : ''}
      </div>
      <div class="tech-rule" aria-hidden="true"></div>
      <div class="tech-modal-nav" role="tablist" aria-label="字段导航"></div>
      <div class="tech-modal-body">${html}</div>
    `;
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    modal._closing = false;
    modal.classList.remove('closing');
    content.classList.remove('is-closing');
    const body = content.querySelector('.tech-modal-body');
    const nav = content.querySelector('.tech-modal-nav');
    const items = body ? collectGenericSections(body) : [];
    if (items.length >= 2) setupModalSections(modal, body, nav, items);
    else if (nav) nav.hidden = true;
    if (body) decorateGenericProse(body);
    if (body) body.scrollTop = 0;
    modalGrowIn(content, modal, lastModalTrigger);
    try { history.pushState({modal:'tech'}, ''); } catch(e) {}
    trapFocus(modal);
    setTimeout(function() {
      if (body) body.scrollTop = 0;
      const closeBtn = content.querySelector('.tech-modal-close');
      if (closeBtn) closeBtn.focus();
    }, 50);
  } catch(e) {
    console.error('openGenericModal error:', e);
  }
}

function decorateGenericProse(body) {
  if (!body) return;
  var targets = [];
  var walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode: function(node) {
      if (!/\d/.test(node.textContent)) return NodeFilter.FILTER_REJECT;
      var pe = node.parentElement;
      if (!pe || !pe.closest('p, li')) return NodeFilter.FILTER_REJECT;
      if (pe.closest('strong, b, h4, code, .num-em')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  while (walker.nextNode()) targets.push(walker.currentNode);
  targets.forEach(function(node) {
    var text = node.textContent;
    var re = /(\d+(?:\.\d+)?%?)/g, last = 0, m;
    var frag = document.createDocumentFragment();
    while ((m = re.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var b = document.createElement('b');
      b.className = 'num-em';
      b.textContent = m[1];
      frag.appendChild(b);
      last = m.index + m[1].length;
    }
    if (!last) return;
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  });
}

function openCardModal(cardEl) {
  try {
    const title = cardEl.querySelector('.card-title')?.textContent || '';
    const panel = cardEl.querySelector('.expand-panel');
    if (panel && panel.innerHTML.trim()) {
      // Extract metadata from the card
      var tagEls = cardEl.querySelectorAll('.card-tag');
      var tagsHtml = '';
      tagEls.forEach(function(t) { tagsHtml += t.outerHTML + ' '; });
      var subtitleEl = cardEl.querySelector('.card-subtitle');
      if (subtitleEl) tagsHtml += subtitleEl.outerHTML;
      openGenericModal(title, panel.innerHTML, { tags: tagsHtml }, cardEl);
    } else {
      console.warn('openCardModal: no expand-panel content found for', title);
    }
  } catch(e) {
    console.error('openCardModal error:', e);
  }
}
function openTextModal(i, trigger) {
  var t = textData[i];
  if (!t) return;
  var html = '<p class="tm-cite-original">' + t.original + '</p>'
    + '<p class="tm-cite-vern">' + t.vernacular + '</p>';
  openGenericModal(t.source, html, {
    tags: '<span class="card-tag">' + t.theme + '</span>',
  }, trigger || null);
}
function initTextCards() {
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var card = e.target.closest ? e.target.closest('.text-card') : null;
    if (!card || e.target !== card) return;
    e.preventDefault();
    card.click();
  });
}
function initFaqCards() {
  document.querySelectorAll('.faq-grid .card').forEach(function(card) {
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-haspopup', 'dialog');
  });
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var card = e.target.closest ? e.target.closest('.faq-grid .card') : null;
    if (!card || e.target !== card) return;
    e.preventDefault();
    openCardModal(card);
  });
}
function updateStepLayout() {
  document.querySelectorAll('.step-route').forEach(function(grid) {
    var cards = Array.prototype.filter.call(grid.children, function(c) {
      return c.classList && c.classList.contains('card') && c.style.display !== 'none';
    });
    cards.forEach(function(c, i) {
      c.classList.toggle('step-col-right', i % 2 === 1);
      c.classList.toggle('step-span-full', cards.length % 2 === 1 && i === cards.length - 1);
    });
  });
}
function initHealthToc() {
  var root = document.getElementById('health-practice');
  if (!root) return;
  var links = Array.prototype.slice.call(root.querySelectorAll('.htoc-link'));
  var pairs = [];
  links.forEach(function(a) {
    var id = a.getAttribute('href').slice(1);
    var el = document.getElementById(id);
    if (el) pairs.push([el, a]);
  });
  if (!pairs.length || !('IntersectionObserver' in window)) return;
  var obs = new IntersectionObserver(function(entries) {
    entries.forEach(function(en) {
      if (!en.isIntersecting) return;
      var hit = null;
      pairs.forEach(function(p) { if (p[0] === en.target) hit = p[1]; });
      if (!hit) return;
      pairs.forEach(function(p) { p[1].classList.toggle('active', p[1] === hit); });
    });
  }, { rootMargin: '-15% 0px -70% 0px' });
  pairs.forEach(function(p) { obs.observe(p[0]); });
}
let techViewMode = 'grid';
var _viewSwitching = false;
function toggleTechView(el) {
  if (_viewSwitching) return;
  _viewSwitching = true;
  var isList = el.classList.toggle('list-mode');
  el.setAttribute('aria-checked', isList ? 'true' : 'false');
  el.querySelector('.view-toggle-grid').classList.toggle('active', !isList);
  el.querySelector('.view-toggle-list').classList.toggle('active', isList);
  var grid = document.getElementById('technique-grid');
  var list = document.getElementById('technique-list');
  var hide = isList ? grid : list;
  var show = isList ? list : grid;
  // Freeze show element during transition
  show.hidden = true;
  // Quick fade out current view
  hide.style.transition = 'opacity 180ms var(--ease-out)';
  hide.style.opacity = '0';
  setTimeout(function() {
    hide.hidden = true;
    hide.style.opacity = '';
    hide.style.transition = '';
    // Re-render content while hidden
    techViewMode = isList ? 'list' : 'grid';
    var af = document.querySelector('#page-techniques .filter-bar .filter-chip.active');
    renderTechniques(af ? af.textContent : 'all', true); // true = skip stagger
    // Show and fade in
    show.hidden = false;
    show.style.opacity = '0';
    void show.offsetWidth;
    show.style.transition = 'opacity 180ms var(--ease-out)';
    show.style.opacity = '1';
    // Trigger stagger after fade in starts
    setTimeout(function() {
      var items = show.querySelectorAll('.card, .tech-list-item');
      items.forEach(function(c, i) {
        if (i >= 8) return;
        c.style.opacity = '0';
        c.style.transform = 'translateY(8px)';
        c.style.transition = 'opacity 240ms var(--ease-out), transform 240ms var(--ease-out)';
        setTimeout(function() {
          c.style.opacity = '1';
          c.style.transform = 'translateY(0)';
        }, 24 + i * 24);
        clearEntranceStyles(c, 320 + i * 24);
      });
    }, 30);
    setTimeout(function() { show.style.transition = ''; show.style.opacity = ''; _viewSwitching = false; }, 240);
  }, 190);
}
function filterTechniques(filter,btn) { document.querySelectorAll('#page-techniques .filter-bar .filter-chip').forEach(c=>{c.classList.remove('active');c.setAttribute('aria-selected','false')}); btn.classList.add('active');btn.setAttribute('aria-selected','true'); renderTechniques(filter); }
function updateCompareBar() {
  let bar = document.getElementById('compare-bar');
  const n = compareSlots.length;
  if (!bar && n === 0) return;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'compare-bar';
    bar.className = 'compare-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    document.body.appendChild(bar);
  }
  if (n === 0) { bar.hidden = true; bar.innerHTML = ''; document.body.classList.remove('compare-bar-open'); return; }
  bar.hidden = false;
  document.body.classList.add('compare-bar-open');
  bar.innerHTML = '<span class="compare-bar-count">已选 <b>' + n + '</b>/3</span>' +
    '<span class="compare-bar-hint">' + (n < 2 ? '再选 ' + (2 - n) + ' 个可对比' : '可并排对比') + '</span>' +
    '<button class="compare-bar-view" ' + (n < 2 ? 'disabled' : '') + ' onclick="showCompare(this)">查看对比</button>' +
    '<button class="compare-bar-clear" onclick="clearCompare()">清空</button>';
}
function toggleCompare(id,btn) {
  if(compareSlots.includes(id)){compareSlots=compareSlots.filter(s=>s!==id);}
  else if(compareSlots.length<3){compareSlots.push(id);}
  else { btn.textContent='最多3个'; setTimeout(function(){ btn.textContent='对比'; }, 1200); return; }
  if(compareSlots.length>=2)showCompare(btn);else closeCompare();
  const af=document.querySelector('#page-techniques .filter-bar .filter-chip.active');
  renderTechniques(af?af.textContent:'all', true);
  if (compareSlots.length >= 2 && lastCompareTrigger && !lastCompareTrigger.isConnected) {
    const fresh = Array.prototype.find.call(document.querySelectorAll('#page-techniques .btn-mini'), function(b) {
      return (b.getAttribute('onclick') || '').indexOf("toggleCompare('" + id + "'") >= 0;
    });
    if (fresh) lastCompareTrigger = fresh;
  }
  updateCompareBar();
}
function showCompare(trigger){
  if(compareSlots.length<2)return;
  const modal=document.getElementById('compare-modal');
  const content=modal.querySelector('.compare-modal-content');
  const grid=document.getElementById('compare-grid');
  const sel=compareSlots.map(id=>techniques.find(t=>t.id===id)).filter(Boolean);
  grid.innerHTML=sel.map(t=>`<div class="compare-col"><h4>${t.name}<span class="compare-source">${t.source}${t.animal?'·'+t.animal:''}</span></h4>${t.ancient?`<div class="quote">${t.ancient}</div>`:''}<div class="label">操作要领</div><div class="prose">${t.op || t.detail}</div><div class="label">功效</div><div class="prose">${t.effect}</div><div class="label">建议</div><div class="prose">${t.tip}</div><div class="compare-metrics">深度${'●'.repeat(Math.round(t.depth))}${'○'.repeat(5-Math.round(t.depth))} 阴蒂${'●'.repeat(Math.round(t.clit))}${'○'.repeat(5-Math.round(t.clit))} 体力${t.energy}</div></div>`).join('');
  const originTrigger = trigger || document.activeElement;
  lastCompareTrigger = (originTrigger && originTrigger !== document.body) ? originTrigger : null;
  modal._closing=false;
  modal.classList.remove('closing');
  content.classList.remove('is-closing');
  modal.classList.add('show');
  document.body.style.overflow='hidden';
  modalGrowIn(content, modal, lastCompareTrigger);
  trapFocus(modal);
  try { history.pushState({modal:'compare'}, ''); } catch(e) {}
}
function hideCompareModal(){
  const modal=document.getElementById('compare-modal');
  if(!modal || modal._closing) return;
  const content=modal.querySelector('.compare-modal-content');
  const trigger=lastCompareTrigger;
  lastCompareTrigger=null;
  function land(){
    modal.classList.remove('show');
    modal.classList.remove('closing');
    modal._closing=false;
    if(content){ content.classList.remove('is-closing'); content.style.transform=''; }
    document.body.style.overflow='';
    if(trigger && trigger.isConnected){ try{ trigger.focus({preventScroll:true}); }catch(e){} }
  }
  if(!modal.classList.contains('show')){ land(); return; }
  modal._closing=true;
  modalShrinkOut(content, modal, trigger, land);
}
function closeCompare(){
  const modal=document.getElementById('compare-modal');
  if(modal && modal._closing) return;
  hideCompareModal();
  if(history.state && history.state.modal === 'compare') history.back();
}
function clearCompare(){compareSlots=[];closeCompare();const af=document.querySelector('#page-techniques .filter-bar .filter-chip.active');renderTechniques(af?af.textContent:'all', true);updateCompareBar();}

// ===== FREQUENCY DATA =====
const freqData = {
  '20': {sunv:{strong:'一日二次',weak:'一日一次'},yufang:'二日一次',qianjin:'四日一次'},
  '30': {sunv:{strong:'一日一次',weak:'二日一次'},yufang:'三日一次',qianjin:'八日一次'},
  '40': {sunv:{strong:'三日一次',weak:'四日一次'},yufang:'四日一次',qianjin:'十六日一次'},
  '50': {sunv:{strong:'五日一次',weak:'十日一次'},yufang:'五日一次',qianjin:'二十日一次'},
  '60': {sunv:{strong:'十日一次',weak:'二十日一次'},yufang:'慎勿泄',qianjin:'闭精勿泄（体强可一月一泄）'},
  '70': {sunv:{strong:'三十日一次',weak:'不泄'},yufang:'无',qianjin:'无'}
};
function renderFreqSelector() {
  const ages = ['20','30','40','50','60','70'];
  const sel = document.getElementById('freq-age-selector');
  sel.innerHTML = ages.map(a => `<button type="button" role="tab" aria-selected="false" class="freq-age-btn" onclick="showFreq('${a}',this)">${a}岁</button>`).join('');
  sel.querySelector('.freq-age-btn').click();
}
function showFreq(age,btn) {
  document.querySelectorAll('.freq-age-btn').forEach(function(b) {
    var on = b === btn;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const d = freqData[age];
  document.getElementById('freq-display').innerHTML = `
    <div class="freq-version"><h5>素女经（强档/弱档）</h5><div class="freq-value">${d.sunv.strong}</div><div class="freq-note">弱者 ${d.sunv.weak}</div></div>
    <div class="freq-version"><h5>玉房秘诀</h5><div class="freq-value">${d.yufang}</div><div class="freq-note">一刀切，不分强弱</div></div>
    <div class="freq-version"><h5>千金方（孙思邈）</h5><div class="freq-value">${d.qianjin}</div><div class="freq-note">最保守，活了一百多岁的人的标准</div></div>
  `;
}

// ===== 八益 DATA =====
const bayiData = [
  {name:'固精',pos:'面对面侧卧',num:'18次',freq:'每日2次',course:'15天',effect:'固摄精液，兼治女子月经过多',detail:'八益入门首关，抽送次数最少（18次），每日频次最低（2次），疗程适中（15天）。此关重在到点即停、不可贪多，有助于建立射精节律与收放控制。固精法训练的就是这个判断力。侧卧位男方体力消耗极低，所有注意力都可以放在控制射精这件事上。十八次抽送是一个很小的量，正常男人在这个次数内完全不会接近射精阈值。'},
  {name:'安气',pos:'女仰高枕',num:'27次',freq:'每日3次',course:'20天',effect:'安气和脉，兼治女子阴门寒冷',detail:'阴门寒是什么感觉？女方外阴部位温度偏低，即使在温暖环境中摸上去也是凉的，性唤起缓慢甚至完全唤不起，阴道分泌物极少。安气法选择的是标准仰卧正面位，男方跪姿女方高枕，这个角度让阳具沿着阴道前壁进入，前壁血流最丰富，反复抽送摩擦等于在给局部做热敷和按摩。二十天疗程，每天三次，持续血流刺激逐渐改善局部微循环。"安气"二字说的就是气顺则血行、血行则温通的道理。'},
  {name:'利藏',pos:'背向侧卧',num:'36次',freq:'每日4次',course:'20天',effect:'心气和平，兼治女子冷感',detail:'利藏侧重调理冷感，与安气所治阴门寒各有侧重：阴门寒偏重局部温凉不足，冷感多表现为性欲偏低与反应偏迟缓。侧卧背入体力消耗较低、便于高频施行，且对深处刺激较集中、女方无需面对面紧绷，更易放松。侧卧背入的好处：体力消耗低适合高频次、背入式对深处刺激比正面位强、女方身体最容易放松没有面对面的心理压力。'},
  {name:'强骨',pos:'侧卧屈左膝',num:'45次',freq:'每日5次',course:'10天',effect:'通利关节，兼治女子月经久闭',detail:'十天短疗程、每日五次，以较密频次带动下焦循环；女方侧卧左膝屈收、右腿伸直的不对称姿势，使骨盆两侧受力不均，有助于活动骶髂关节与腰椎，对气血淤滞所致经闭偏重通调。'},
  {name:'调脉',pos:'侧卧屈右膝',num:'54次',freq:'每日6次',course:'20天',effect:'通调脉络，兼治女子膣痉挛',detail:'阴道痉挛的女性，阴道壁肌肉处于持续紧张状态，像一根绷紧的弦，一碰就弹。调脉法的治疗原理类似于脱敏疗法：用反复的、温和的、可控的刺激，让紧张的肌肉慢慢松弛下来。男方耐心比体力重要得多。二十天疗程，每天六次，是系统性脱敏的标准配置。如果男方急躁粗暴，反而会加重痉挛。与强骨法配合，强骨弯左腿调脉弯右腿，左右交替使两侧均衡。'},
  {name:'蓄血',pos:'女上位',num:'63次',freq:'每日7次',course:'10天',effect:'强力蓄气，兼治月经不调',detail:'八益法中第一个女上位体位，主被动彻底翻转。女子跨跪骑乘主动上下，掌控插入的深度、角度和节奏。骨盆底肌群（PC肌、提肛肌等）全程主动收缩发力，六十三次的骑乘运动相当于一组中等强度的凯格尔运动。月经不调的女性，盆底血流通常也不好，骑乘位的主动运动直接促进盆腔区域血液循环。十天疗程，男方仰躺体力消耗接近零。'},
  {name:'益液',pos:'女俯垫高',num:'72次',freq:'每日8次',course:'10天',effect:'充实骨质',detail:'八益中抽送量与体位深度均处高位，对体力与控制力要求较高。腹胯垫枕高度需适度：过高达不到承托与角度要求，过低则难以维持抬升姿态，以腹部贴床、臀部自然翘起且腰背无明显不适为度；中医言肾主骨生髓，此式侧重深层充盈与骨髓濡养。'}
];
function renderBayi() {
  const grid = document.getElementById('bayi-grid');
  if (!grid) return;
  grid.className = 'bayi-grid';
  grid.innerHTML = bayiData.map(function(b, i) {
    return '<div class="bayi-cell" role="button" tabindex="0" aria-haspopup="dialog" aria-label="' + b.name + ' · ' + b.pos + '，查看详情" onclick="openBayiDetail(' + i + ', this)">' +
      '<div class="bayi-cell-head"><span class="bayi-num">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<span class="bayi-name">' + b.name + '</span><span class="bayi-pos">' + b.pos + '</span></div>' +
      '<div class="bayi-stats">' +
        '<span><b>' + b.num + '</b>抽送</span>' +
        '<span><b>' + b.freq + '</b>频率</span>' +
        '<span><b>' + b.course + '</b>疗程</span>' +
      '</div>' +
      '<div class="bayi-effect">' + b.effect + '</div>' +
    '</div>';
  }).join('') +
  '<div class="bayi-note"><span class="bayi-num">注</span><span>抽送次数以 9 为基数递增：18→27→36→45→54→63→72。前几益温和缓慢，适合体质较弱或初次接触；后几益强度陡增，适合有一定基础的人。</span></div>';
  srScan(grid);
}
function openBayiDetail(i, trigger) {
  const b = bayiData[i];
  if (!b) return;
  openGenericModal(b.name + ' · ' + b.pos, '<p>' + b.detail + '</p>', {
    tags: '<span class="card-tag tag-source">八益</span><span class="card-tag tag-attr">' + b.num + '</span>'
  }, trigger || null);
}
// ===== FIGURES DATA =====
const figures = [
  {name:'黄帝',sortYear:-2550,axis:'约前2550',art:'huangdi',caption:'图源：Wellcome Collection L0039314 · CC BY 4.0',era:'约公元前2550年',role:'提问者',related:'Ch1,Ch2,Ch6',desc:'华夏始祖。后宫御女多而不得法，五十岁虚亏。向素女、玄女请教房中之道，开启了这门学问的文献传统。',story:'黄帝的问题很实在：我气力衰竭，脉理不和，终日忧心忡忡，是怎么回事？素女没有讲玄学，直接给了水火之喻。黄帝又问：想射精但忍住不射有什么好处？素女给了他十动的阶梯式回答。这些问答构成了《素女经》的核心。'},
  {name:'素女',sortYear:-2500,axis:'约前2500',art:'sunujing',caption:'图源：《素女经》书影 · Public domain',era:'传说时代',role:'最早的性学导师',related:'Ch1,Ch2,Ch6,Ch8',desc:'房中术第一导师。把男人比作火、女人比作水，四字道破性学底层逻辑。她的九法、十动、五徵、五欲、九气体系，是整部房中术的理论骨架。',story:'素女没有谈玄学，没有讲道德，直接给比喻。这种直面身体、不讲空话的态度，在两千多年后的今天依然少见。她传下来的不是道德规训，是可操作的技术体系。'},
  {name:'彭祖',sortYear:-1900,axis:'约前1900',art:'pengzu',caption:'图源：《仙佛奇踪》卷一 · Public domain',era:'夏商周',role:'八百岁老狐狸',related:'Ch1,Ch3,Ch13',desc:'历史上记载最长寿的人之一。给采女传了三字真言：多御、少泄。孔夫子亲口把自己比作彭祖。',story:'彭祖活了八百岁（传说）。商王派才色兼备的采女去讨教。他直说：想成仙得吃仙丹，但仙丹人间弄不到。退而求其次，只剩房中术。它排在仙丹之后、气功之前，这个排序本身就说明问题。'},
  {name:'采女',sortYear:-1600,axis:'约前1600',art:'cainv',caption:'古籍白描意象绘',era:'商代',role:'最早的房中术学生',related:'Ch1,Ch3',desc:'《列仙全传》说她才色兼备，闻一知十，十分美艳。商王派她去拜访彭祖，选人有讲究。要问床上那点事，得派一个能让老头开口的女人去。',story:'采女把彭祖教的东西整理成了最早的房中术文献。后来的素女经、玉房秘诀，源头都在她这里。两千年的中国房中术，起点就是一个女人向一个老头的请教。'},
  {name:'葛洪',sortYear:283,axis:'283',art:'gehong',caption:'图源：Wellcome Collection L0039323 · CC BY 4.0',era:'东晋 283-363',role:'最清醒的批判者',related:'Ch1,Ch12',desc:'把房中术定位为道教三大方术之一。最了不起的是他对房中术功效的清醒判断：高可以治小疾，次可以免虚耗而已。不能成仙，不能消灾，不能升官发财。',story:'当时社会上对房中术的吹嘘很离谱。有人说能单行致神仙，能移灾解罪转祸为福，能居室高迁商贾倍利。葛洪的回答干脆利落：此皆巫书妖妄过差之言。一千七百年前就把这条线画清楚了。'},
  {name:'孙思邈',sortYear:541,axis:'541',art:'sunsimiao',caption:'图源：Wellcome Collection L0039324 · CC BY 4.0',era:'唐代 541-682',role:'药王',related:'Ch1,Ch4,Ch13',desc:'活了一百多岁。在《备急千金要方》中专设《房中补益》篇，把房中术的操作流程做了最系统的医学化整理。强调前戏、呼吸导引、控精技术。',story:'他提出的控精法很具体。快要射精时，缩下部与腹部，用手指按压会阴穴，叩齿吐气。这套做法和1970年代马斯特斯和约翰逊提出的挤压法，在原理上高度重合。隔了一千三百年，原理分毫不差。他给的泄精频率最保守：四十岁十六日一次，五十岁二十日一次。自己活了一百多岁，他的话分量不同。'},
  {name:'白行简',sortYear:776,axis:'776',art:'dalefu',caption:'图源：《天地阴阳交欢大乐赋》书影 · Public domain',era:'唐代',role:'文学家',related:'Ch8,Ch16',desc:'白居易的弟弟。写了《天地阴阳交欢大乐赋》，在敦煌石室中被发现。用赋这种最正统的文学体裁来写性。在唐代文人眼中，性不天然属于下流范畴。',story:'赋里描写武则天：打开帐爬上龙床，花容月貌星眼明眸。由侍女搀扶着褪褫衣裳，露出雪玉般肌肤，献出丰润的玉臀，皇帝将阳具三番两次地抽送。用司马相如写上林苑的文体写交合之乐，这种坦荡态度比后来的道学家诚实得多。'},
  {name:'洞玄子',sortYear:700,axis:'约700',art:'dongxuanzi',caption:'古籍白描意象绘',era:'唐代',role:'体位分类学家',related:'Ch10',desc:'唐代道家张鼎的号。整理了三十种交合体位，从叙绸缪到三秋狗，从《诗经》风雅到乡野直白，把散落民间的菜谱编成了正经的烹饪手册。',story:'前四法用诗经意象串起前戏的生理进程：叙绸缪（拥抱）、申缱绻（握手）、曝鳃鱼（女方兴奋）、麒麟角（男方勃起）。二十六种正题体位按角度递进编排。最后两法直接上驴和狗。前二十八种把风雅用尽了，最后两种该说实话了。'},
  {name:'赵飞燕',sortYear:-45,axis:'前45',art:'zhaofeiyan',caption:'图源：Wikimedia Commons《漢趙飛燕》 · Public domain',era:'汉代',role:'女性修炼者',related:'Ch1,Ch12,Ch16',desc:'从小练行气之术，快速舞步锻炼腰身，束紧腰带，用呼吸锻炼闭气止息力。长期练习使阴部收缩力极强。',story:'成帝晚年阳痿，但每次看到合德的小脚便忽然精力饱满。飞燕的脚被形容为「能为掌上舞」，一双金莲还没有男人一只手掌大。她在汉宫中以气术固宠。帝王的宠爱，很多时候看的是真功夫，不是脸。'},
  {name:'冷寿光',sortYear:100,axis:'约100',art:'lengshouguang',caption:'古籍白描意象绘',era:'东汉',role:'一百六十岁的房中术士',related:'Ch1,Ch12',desc:'《后汉书·方术列传》记载他活了百五六十岁，行容成公御妇人之术。常作摇摆环转头颈运动和深呼吸。头发虽白，气色仍似三四十岁。',story:'冷寿光代表了帝王秘术追求的第一个维度：长寿。一百六十岁大概率有夸大，但他被正史收录。东汉社会上层对房中术作为延寿之术是认真对待的，没有只当淫技。'},
  {name:'王真',sortYear:120,axis:'约120',art:'wangzhen',caption:'古籍白描意象绘',era:'东汉',role:'百岁驻颜者',related:'Ch1,Ch12',desc:'年近百岁，面色红润光泽望之不到五十。秘诀是长期练习胎息法和胎食法。',story:'王真代表了第二个维度：驻颜。他的胎息法能练到面容比实际年龄年轻一半。胎食法是不吃谷物，只吞舌下唾液。听着玄乎，但唾液中的表皮生长因子和免疫球蛋白确有生理活性。'},
  {name:'郝孟节',sortYear:180,axis:'约180',art:'haomengjie',caption:'古籍白描意象绘',era:'东汉',role:'百日不食者',related:'Ch1,Ch12',desc:'嘴里常含一枚大枣，坐定时气息停止身体不动。不吃不喝维持百日不动，形如死人。曹操拜他为众方士总监督。',story:'郝孟节代表了第三个维度：辟谷。百日不食基本可断定夸张，但折射出古人的观念：房中术修炼到极致，可以超越凡人生理限制。不食、不眠、不泄，三大标志。'}
];
function jumpFromChapter(page, ch) {
  showPage(page, true);
  if (page === 'overview') {
    setTimeout(function() {
      var target = document.getElementById('overview-' + (ch || '').toLowerCase()) || document.getElementById('overview-guide');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }
}
function renderFigures() {
  const chMap = {1:'overview',2:'overview',3:'overview',4:'overview',5:'readher',6:'techniques',7:'techniques',8:'techniques',9:'techniques',10:'techniques',11:'techniques',12:'health',13:'health',14:'references',15:'references',16:'references'};
  const pageLabels = {overview:'总览',readher:'前戏·信号',techniques:'技法库',health:'养生处方',references:'文献典籍'};
  const sorted = figures.slice().sort((a, b) => a.sortYear - b.sortYear);
  const frameSvg = '<svg class="np-frame-svg" viewBox="0 0 140 200" preserveAspectRatio="none" aria-hidden="true"><rect x="4" y="4" width="132" height="192" fill="none" stroke="var(--accent)" stroke-width="1"/><path d="M4 18 H18 V4 M122 4 V18 H136 M4 182 H18 V196 M122 196 V182 H136" fill="none" stroke="var(--accent)" stroke-width="1.4"/></svg>';
  document.getElementById('figures-grid').innerHTML = sorted.map((f, i) => {
    const pages = f.related ? Array.from(new Set(f.related.split(',').map(r => {
      const num = parseInt(r.trim().replace('Ch',''));
      return chMap[num] || 'overview';
    }))) : [];
    const relatedTags = pages.map(p =>
      `<button type="button" class="card-tag tag-source tag-link" onclick="jumpFromChapter('${p}')">${pageLabels[p]}</button>`
    ).join('');
    const art = f.art
      ? `<div class="lit-art art-${f.art}" role="img" aria-label="${f.name}画像"></div><div class="lit-credit">${f.caption}</div>`
      : `<div class="lit-art lit-nameplate" role="img" aria-label="${f.name}雕版文字铭牌">${frameSvg}<span class="np-seal" aria-hidden="true">传</span><span class="np-name">${f.name}</span><span class="np-meta">${f.era}</span><span class="np-role">${f.role}</span></div><div class="lit-credit">无传世画像 · 雕版铭牌</div>`;
    return `
    <article class="lit-node ${i % 2 ? 'right' : 'left'}">
      <div class="lit-mid"><span class="lit-dot" aria-hidden="true"></span><span class="lit-year">${f.axis || f.era}</span></div>
      <div class="lit-card card">
        <div class="lit-art-col">${art}</div>
        <div class="lit-text">
          <span class="card-tag tag-era">${f.era}</span><span class="card-tag tag-type">${f.role}</span>${relatedTags}
          <h3 class="lit-name">${f.name}</h3>
          <p class="lit-desc">${f.desc}</p>
          <p class="lit-story">${f.story || ''}</p>
        </div>
      </div>
    </article>`;
  }).join('');
  srScan(document.getElementById('figures-grid'));
}

// ===== TEXTS DATA =====
const textData = [
  {source:'素女经',theme:'阴阳',original:'凡人之所以衰微者，皆伤于阴阳交接之道尔。女之胜男，犹水之胜火。',vernacular:'人之所以衰老，都是因为在男女交合这件事上不得其法。女人的精力胜过男人，就像水浇灭火一样。'},
  {source:'素女经',theme:'体位',original:'阳具先浅进九次，使女子青春荡漾，心猿意马，然后再作很深入的一掣。',vernacular:'阳具先浅浅进入九次，让女子春心荡漾、意乱神迷，然后再做一次很深入的贯穿。'},
  {source:'素女经',theme:'体位',original:'一曰面赤，则徐徐合之；二曰乳坚鼻汗，则徐徐内之；三曰喉乾咽唾，则徐徐摇之；四曰阴滑，则徐徐深之；五曰尻傅液，则徐徐引之。',vernacular:'第一徵脸红了，就慢慢贴合；第二徵乳头硬了鼻尖出汗了，就慢慢进入；第三徵喉咙干吞咽口水了，就慢慢摇动；第四徵阴道润滑了，就慢慢深入；第五徵臀部流满液体了，就慢慢引出她的高潮。'},
  {source:'素女经',theme:'体位',original:'一曰两手抱人者，欲体相薄相当也；二曰伸其两腿者，切磨其上方也……九曰身纵者，肢体快也；十曰阴液滑者，精已泄也。',vernacular:'她两手抱你，是想要肌肤大面积相贴。她伸腿，是想要阴蒂区域被摩擦……她全身绷直，是快乐弥漫到了全身。她阴液涌出，是高潮释放了。'},
  {source:'素女经',theme:'控精',original:'一动不泻则气力强，再动不泻耳目聪明，三动不泻众病消亡。',vernacular:'第一次忍住不射，气力饱满。第二次忍住，耳朵和眼睛变得更敏锐。第三次忍住，百病消除。'},
  {source:'玉房秘诀',theme:'控精',original:'道甚易知，人不能信而行之耳。幸多后宫，宜知交接之法。法之要者，在於多御少女而莫教泻精，使人身轻百病消除也。',vernacular:'道理很简单，人不去信、不去做罢了。你后宫人多，更该懂得交合的方法。方法的要诀就是多交合、少射精。身体轻快，百病消除。'},
  {source:'玉房秘诀',theme:'控精',original:'久而不泄致痈疽。',vernacular:'长期憋着不泄精，会长疮生疽。'},
  {source:'千金方',theme:'阴阳',original:'男不可无女，女不可无男。无妇则意动，意动则神劳，神劳则损寿。',vernacular:'男人不能没有女人，女人不能没有男人。没有伴侣就会欲念躁动，欲念躁动就会消耗精神，精神消耗就会折寿。'},
  {source:'千金方',theme:'阴阳',original:'强抑郁闭之，难持易失，使人漏精、尿浊，以致鬼交之病，损一而当百也。',vernacular:'强行压制性欲，很难坚持、容易失控，导致漏精、尿液浑浊，甚至梦中遗精。这样造成的损伤，抵得上正常泄精一百次。'},
  {source:'玄女经',theme:'体位',original:'令女正偃卧向上，男伏其上，隐於床。女举其阴以受玉茎，刺其谷实，又攻其上。疏缓动摇，八浅二深，死往生返。',vernacular:'女子仰卧面朝上，男子伏于其上。女子上迎阴户接受阳具。先刺激阴蒂，再深入阴道。舒缓摇动，八次浅的两次深的，快射时退出，软了再进。'},
  {source:'洞玄子',theme:'体位',original:'交合之态不出三十种，前後屈伸、上下俯仰，大体相同而各有小异，以此三十法网罗一切，毫发无遗。',vernacular:'交合的姿势不超过三十种。前后屈伸、上下俯仰，大体相似但各有细微差别。用这三十种方法网罗一切可能，一丝不漏。'},
  {source:'抱朴子',theme:'养生',original:'高可以治小疾，次可以免虚耗而已。',vernacular:'往高了说能治点小毛病，往低了说能让你在交合时少亏损一点。就这么多。'},
  {source:'玉房指要',theme:'控精',original:'用力压著阴沟子，吐出一口长而大的气，同时咬紧牙齿。',vernacular:'用力按压会阴穴，同时长长地吐出一口气，牙齿咬紧。三管齐下压制射精冲动。'},
  {source:'养生要集',theme:'养生',original:'春天三日泄一次，夏秋一个月两次，冬天不泄。',vernacular:'春天三天泄一次，夏秋一个月两次，冬天最好不泄精。冬天泄一次抵春天一百次。'},
  {source:'素女经',theme:'控精',original:'各随其气力，不欲强快，强快即有损。',vernacular:'根据自己的体力和状态来，不要逞强贪快。逞强贪快就会损伤身体。'},
  {source:'素女经',theme:'控精',original:'御敌家当视敌如瓦石，自视如金玉。若其精动，当疾去其乡。',vernacular:'交合时把对方看成瓦石，把自己看成金玉。如果感觉要射精了，赶快退出来。'},
  {source:'素女经',theme:'阴阳',original:'天地有开阖，阴阳有施化，人法阴阳随四时。',vernacular:'天地有开有合，阴阳有施有化，人也应该遵循阴阳法则顺应四季变化来安排房事。'},
  {source:'玄女经',theme:'体位',original:'有不至者，则容伤。',vernacular:'九气有不到的，勉强交合就会伤及五脏。这里的容伤不只是毁容，是五脏受损、筋骨亏耗。'},
  {source:'玉房秘诀',theme:'控精',original:'阳具坚硬要泄精之前，应立刻忍住，毅然从阴道中抽出，等到稍软时再继续。',vernacular:'阳具硬到快要射精时立刻忍住抽出来，等它稍微软一些再插回去。反复硬出软入、死往生还。'},
  {source:'玉房指要',theme:'控精',original:'交合抽送摆动时，深吸一口气凝集在小腹丹田处，默数到三十下再换气。',vernacular:'交合时深吸一口气聚集在丹田，默数三十下再换气。这样有助于阳具坚挺和持久。'},
  {source:'千金方',theme:'养生',original:'凡养生，要在于爱情。',vernacular:'养生的关键全在于两情相悦。不是机械操作，是情感。陶弘景这句话说得比任何房中家都通透。'},
  {source:'千金方',theme:'控精',original:'御而不施，不过百日，气力必致百倍。',vernacular:'继续交合但控制住不泄精，坚持不到一百天，精力就能恢复翻倍。这是彭祖对精力五衰给出的治疗方案。'},
  {source:'洞玄子',theme:'体位',original:'龟头的深浅要像婴儿吸奶那样。',vernacular:'龟头进出深浅如婴儿吃奶，浅含轻吸后微松，再含再吸，节奏轻柔匀称，随情境微调快慢轻重。'},
  {source:'黄帝内经',theme:'养生',original:'冬三月，此谓闭藏。水冰地坼，无扰乎阳。',vernacular:'冬天这三个月是闭藏的季节。水结冰地开裂，不要扰动阳气。冬天连阳气都得藏起来，更何况精。'},
  {source:'抱朴子',theme:'养生',original:'房中之法十余家，或以补救伤损，或以攻治众病，或以采阴益阳，或以增年延寿。',vernacular:'房中术的方法有十多家，有的用来补救身体损伤，有的用来治疗各种疾病，有的用来采阴补阳，有的用来延年益寿。'},
  {source:'千金方',theme:'养生',original:'人年四十以下，多有放恣。四十以上，即顿觉气力一时衰退。衰退既至，众病蜂起。',vernacular:'四十岁以下的人大多放纵不知节制。一过四十立刻感到气力全面衰退。衰退一到，各种病就蜂拥而来。'},
  {source:'素女经',theme:'阴阳',original:'女之胜男，犹水之胜火。能体认水火交融的道理，便能尽享人间乐趣。',vernacular:'女人胜过男人就像水浇灭火。能体会水火交融的道理就能享尽人间乐趣，不懂的人身体和性命都要受损。'},
  {source:'素女经',theme:'体位',original:'不寒不热，不饥不饱。定气、安心、和志。浅内徐动，出入欲希。',vernacular:'不冷也不热，不饿也不饱。情绪安定、心境放松、精神饱满。慢慢进去，轻轻动，别急着抽送。'}
];
const textSources = [...new Set(textData.map(t => t.source))];
const textThemes = ['阴阳','控精','体位','养生','择偶','禁忌'];
function renderTexts(filter,btn,theme) {
  const container = document.getElementById('texts-container');
  const sourceFilter = document.getElementById('text-source-filter');
  const allOn = (!filter || filter === 'all') && !theme;
  sourceFilter.innerHTML = `<button type="button" aria-pressed="${allOn}" class="filter-chip ${allOn?'active':''}" onclick="renderTexts('all',this)">全部</button>` +
    textSources.map(s => {
      const on = filter === s && !theme;
      return `<button type="button" aria-pressed="${on}" class="filter-chip ${on?'active':''}" onclick="renderTexts('${s}',this)">${s}</button>`;
    }).join('') +
    `<span class="text-sep" aria-hidden="true">|</span>` +
    textThemes.map(t => {
      const on = theme === t;
      return `<button type="button" aria-pressed="${on}" class="filter-chip ${on?'active':''}" onclick="renderTexts(null,this,'${t}')">${t}</button>`;
    }).join('');
  let filtered = textData;
  if(filter && filter !== 'all') filtered = filtered.filter(t => t.source === filter);
  if(theme) filtered = filtered.filter(t => t.theme === theme);
  container.innerHTML = filtered.map(t => `
    <div class="text-card" role="button" tabindex="0" aria-haspopup="dialog" onclick="openTextModal(${textData.indexOf(t)}, this)">
      <span class="text-source">${t.source}</span>
      <div class="original">${t.original}</div>
      <div class="vernacular">${t.vernacular}</div>
    </div>
  `).join('');
  srScan(container);
}

// ===== READHER SIGNALS =====
const readherSignals = [
  {num:'1',title:'四至：男方的准备信号',hint:'怒→大→坚→热',desc:'勃起四阶段，缺一不可',
   cols:['阶段','身体表现','气的层次'],
   rows:[['怒','阳具充血膨大，微微抬头','和气已到'],['大','明显变粗变壮，膨胀一圈','肌气充盈'],['坚','坚硬如铁，叩之有声','骨气到了'],['热','触之灼热，像火把烫手','神气充盈，四至齐备']],
   extra:'四至缺一不可。做不到就等，硬上伤自己也伤她。'},
  {num:'2',title:'九气：女方的准备信号',hint:'呼吸急促→意乱神迷',desc:'九气不全就交合，古人说会「容伤」',
   cols:['五脏','身体信号','应该怎么做'],
   rows:[['肺','呼吸急促、吞咽口水','继续搂抱亲吻，不急着往下走'],['心','低吟呻吟、主动吸吻','情绪已被调动，理性在退场'],['脾','双臂紧抱、缠住不放','从「被触碰」切换到「要触碰」'],['肾','阴部滑润、分泌增多','身体已为交合做最直接准备'],['骨','齿咬男方','深层的、近乎本能的渴望'],['筋','双脚勾缠','骨盆在调整角度，为更深进入做准备'],['血','抚弄阳具','欲望从「被爱抚」升级到「想参与」'],['肉','抚摸男乳','身体已全面打开']],
   extra:''},
  {num:'3',title:'五徵：交合中的五个阶段',hint:'脸→乳→喉→阴→臀',desc:'素女经五个「徐徐」，跟着她的节奏走',
   cols:['阶段','身体表现','古文指令'],
   rows:[['面赤','脸颊晕红，从两颊蔓延到耳根','徐徐合之：阳具轻轻附在阴阜上，像叩门等主人来开门'],['乳坚鼻汗','乳头挺立、鼻尖沁汗','徐徐内之：缓慢地一点一点进入，让她有时间适应'],['喉干咽唾','喉咙发干、嘴唇干燥','徐徐摇之：阳具在内部缓慢左右摆动，像钟摆有节奏'],['阴滑','阴道润滑明显增多','徐徐深之：有序地逐渐深入，让她一寸一寸被填满'],['尻傅液','大量液体涌出到臀部','徐徐引之：缓慢抽出，把她的高潮从体内牵引出来']],
   extra:'五徵核心在一个「徐徐」。女性的生理反应天生就比男性慢半拍。快了她跟不上，急了她出不来。'},
  {num:'4',title:'五欲：渴望的五个层次',hint:'屏息→翕张→颤抖→汗透→僵直',desc:'从想要被抱到彻底淹没',
   cols:['层次','身体表现','对应动作'],
   rows:[['屏息','忽然屏住呼吸，气息变轻变浅','用双臂把她裹住，胸膛贴胸膛'],['翕张','鼻孔微张，呼吸又深又粗','手、唇、舌头，集中在她最敏感的部位'],['颤抖','浑身一颤，双臂猛地收紧搂住','再快一点，不要停'],['汗透','全身大汗淋漓，衣服都透了','保持节奏不要变，维持原速'],['僵直','身体完全伸直僵硬，双眼紧闭','不要试图唤醒她，让她多待一会儿']],
   extra:'她屏息，抱她。她翕张，摸她。她颤抖，加速。她出汗，稳住。她僵直，别动。每一层都有正确答案。'},
  {num:'5',title:'十动：身体语言',hint:'抱人→伸腿→张腹→尻动→勾人→交股→侧摇→举身→纵身→液流',desc:'十个动作，十种含义',
   cols:['动作','含义','对应动作'],
   rows:[['两手抱人','想要体肤大面积相贴','把身体压上去，胸膛贴着胸膛'],['伸其两腿','想要阴蒂区域受充分摩擦','调整骨盆角度让关键位置形成更好接触面'],['张腹','腹部上抬，缩短阴道深度','她在邀请释放'],['尻动','明确感受到了快感，持续加深','保持节奏不变'],['举两脚勾人','要更深，在物理上缩短距离','配合她，把骨盆拉向她的骨盆'],['交其两股','从阴道深处涌上的无法抑制的痒感','盆底肌群都在痉挛'],['侧摇','要左右研磨，「往这边试试」','让阳具在阴道内画圈或左右摇摆'],['举身','快感一波波涌上来，用全身追上来','不要停，她正在高潮途中'],['纵身','全身绷直伸展，快感最高阈值','阴道痉挛从深处往外推，这是高潮'],['阴液流','大量液体涌出，高潮释放','接受她的全部']],
   extra:'她的身体一直在说话，学会听懂这些话，比学会任何体位都重要。'},
  {num:'+',title:'G点：现代人补上的拼图',hint:'前壁2-3cm，耻骨正后方',desc:'约三成女性从未体验过阴道高潮',
   cols:null, rows:null,
   detail:'<p>阴道口内侧两到三厘米，耻骨正后方，手指贴住前壁用「come-hither」手势从里往外勾。若出现类似排尿的局部胀感，因前壁邻近尿道与膀胱基部，顺势平稳按压多会转为充盈快感。</p><p>部分女性对前壁深层刺激敏感度有限，无需强求；有反应者可配合骨盆底肌群适度收缩放松训练，逐步提升感知与控制感。</p>'}
];

function decorateReadherChapters() {
  const root = document.getElementById('readher-foreplay');
  if (!root) return;
  if (root.querySelector('.step-chapter')) return;
  const h3s = Array.from(root.children).filter(function(el) {
    return el.tagName === 'H3' && el.dataset.cat;
  });
  h3s.forEach(function(h3) {
    const nodes = [];
    let el = h3;
    while (el && !(el !== h3 && el.tagName === 'H3')) {
      nodes.push(el);
      el = el.nextElementSibling;
    }
    const sec = document.createElement('section');
    sec.className = 'step-chapter';
    sec.dataset.cat = h3.dataset.cat;
    const head = document.createElement('div');
    head.className = 'step-head';
    const body = document.createElement('div');
    body.className = 'step-body';
    root.insertBefore(sec, h3);
    h3.removeAttribute('data-cat');
    h3.textContent = h3.textContent.replace(/^[一二三四五六七八九十]+、\s*/, '').trim();
    head.appendChild(h3);
    nodes.slice(1).forEach(function(n) {
      n.removeAttribute('data-cat');
      n.querySelectorAll('[data-cat]').forEach(function(x) { x.removeAttribute('data-cat'); });
      body.appendChild(n);
    });
    sec.appendChild(head);
    sec.appendChild(body);
  });
  srScan(root);
}
function toggleSignalCard(btn) {
  if (!btn) return;
  var card = btn.closest('.signal-card');
  if (!card) return;
  var isOpen = card.classList.toggle('open');
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  var lbl = btn.querySelector('.stl-text');
  if (lbl) lbl.textContent = isOpen ? '收起' : '展开';
}
function focusSignalCard(idx, nodeBtn) {
  document.querySelectorAll('#signal-journey .sj-node').forEach(function(b) {
    var on = b === nodeBtn;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  var card = document.getElementById('signal-card-' + idx);
  if (!card) return;
  if (!card.classList.contains('open')) {
    var hdr = card.querySelector('.signal-header');
    toggleSignalCard(hdr);
  }
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
var _breathRAF = null, _breathStart = 0, _breathPlaying = false, _breathEpoch = 0;
var _breathPhase = -1, _breathSecs = -1, _bw = null, _bc = null;
var _breathPath = null, _breathPathLen = 0;
var BREATH_IDLE = '吸 4 秒 → 停 2 秒 → 吐少纳多 6 秒';
var BREATH_PHASES = [
  { word: '吸气沉丹田', dur: 4 },
  { word: '轻停稳气', dur: 2 },
  { word: '缓缓呼气', dur: 6 }
];
function breathReduced() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function breathPhaseAt(t) {
  if (t < 4) return { i: 0, remain: 4 - t };
  if (t < 6) return { i: 1, remain: 6 - t };
  return { i: 2, remain: 12 - t };
}
function breathSmooth(x) { return x * x * (3 - 2 * x); }
function breathProgress(t) {
  if (t < 4) return breathSmooth(t / 4) * 0.414;
  if (t < 6) return 0.414 + ((t - 4) / 2) * 0.172;
  return 0.586 + breathSmooth(Math.min((t - 6) / 6, 1)) * 0.414;
}
function breathRoll(el, text) {
  if (!el || el.textContent === text) return;
  if (breathReduced()) { el.textContent = text; return; }
  var out = el.animate(
    [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-70%)', opacity: 0 }],
    { duration: 140, easing: 'ease-in' }
  );
  out.onfinish = function () {
    el.textContent = text;
    el.animate(
      [{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
      { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' }
    );
  };
}
function breathMovePlayhead(t) {
  var ph = document.querySelector('.breath-playhead');
  if (!ph) return;
  if (!_breathPath) {
    _breathPath = document.getElementById('breath-wave-path');
    if (_breathPath) _breathPathLen = _breathPath.getTotalLength();
  }
  if (!_breathPath || !_breathPathLen) return;
  var p = _breathPath.getPointAtLength(_breathPathLen * breathProgress(t));
  ph.setAttribute('cx', p.x);
  ph.setAttribute('cy', p.y);
}
function breathTick() {
  if (!_breathPlaying) return;
  var t = ((performance.now() - _breathStart) / 1000) % 12;
  breathMovePlayhead(t);
  var ph = breathPhaseAt(t);
  if (ph.i !== _breathPhase) {
    _breathPhase = ph.i;
    _breathSecs = -1;
    breathRoll(_bw, BREATH_PHASES[ph.i].word);
    var sr = document.getElementById('breath-sr-status');
    if (sr) sr.textContent = '现在：' + BREATH_PHASES[ph.i].word;
  }
  var secs = Math.max(1, Math.ceil(ph.remain));
  if (secs !== _breathSecs) {
    _breathSecs = secs;
    breathRoll(_bc, secs + 's');
  }
  _breathRAF = requestAnimationFrame(breathTick);
}
function toggleBreathGuide(btn) {
  var w = document.getElementById('breath-widget');
  var txt = document.getElementById('breath-phase-text');
  if (!w || !btn) return;
  _breathPlaying = w.classList.toggle('playing');
  btn.setAttribute('aria-pressed', _breathPlaying ? 'true' : 'false');
  btn.textContent = _breathPlaying ? '暂停节律' : '跟随节律';
  cancelAnimationFrame(_breathRAF);
  _breathRAF = null;
  var epoch = ++_breathEpoch;
  _breathPhase = -1;
  _breathSecs = -1;
  if (!_breathPlaying) {
    var srOff = document.getElementById('breath-sr-status');
    if (srOff) srOff.textContent = '节律已暂停';
    if (txt) {
      var restore = function () {
        if (epoch !== _breathEpoch) return;
        txt.textContent = BREATH_IDLE;
        if (!breathReduced()) txt.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      };
      if (breathReduced()) restore();
      else txt.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-in' }).onfinish = restore;
    }
    return;
  }
  if (txt) {
    txt.innerHTML = '<span class="bp-word">' + BREATH_PHASES[0].word + '</span>'
      + '<span class="bp-sep">·</span><span class="bp-count">4s</span>';
    _bw = txt.querySelector('.bp-word');
    _bc = txt.querySelector('.bp-count');
  }
  _breathPhase = 0;
  _breathSecs = 4;
  _breathStart = performance.now();
  breathMovePlayhead(0);
  _breathRAF = requestAnimationFrame(breathTick);
}
function renderReadher() {
  const grid = document.getElementById('readher-grid');
  if (!grid) return;
  grid.innerHTML = readherSignals.map(function(s, idx) {
    var isTable = s.cols && s.rows;
    var tableHTML;
    if (isTable) {
      tableHTML = '<div class="signal-table-wrap"><div class="signal-table-inner" tabindex="0" role="region" aria-label="' + s.title + '（可横向滚动）"><table class="signal-table"><thead><tr>'
        + s.cols.map(function(c) { return '<th>' + c + '</th>'; }).join('')
        + '</tr></thead><tbody>'
        + s.rows.map(function(r, ri) {
          return '<tr>' + r.map(function(c, ci) {
            return '<td>' + (ci === 0 ? '<span class="sig-icon">' + (ri + 1) + '</span>' : '') + c + '</td>';
          }).join('') + '</tr>';
        }).join('')
        + '</tbody></table>'
        + (s.extra ? '<p class="bayi-note">' + s.extra + '</p>' : '')
        + '</div></div>';
    } else {
      tableHTML = '<div class="signal-table-wrap"><div class="signal-table-inner" tabindex="0" role="region" aria-label="' + s.title + '（可横向滚动）">'
        + '<div class="bayi-detail">'
        + (s.detail || '') + '</div></div></div>';
    }
    return '<div class="signal-card" id="signal-card-' + idx + '">'
      + '<button type="button" class="signal-header" aria-expanded="false" onclick="toggleSignalCard(this)">'
      + '<span class="signal-num">' + s.num + '</span>'
      + '<span class="signal-info"><span class="s-title">' + s.title + '</span>'
      + '<span class="s-hint">' + s.hint + '</span>'
      + (s.desc ? '<span class="bayi-label">' + s.desc + '</span>' : '')
      + '</span><span class="signal-toggle-label" aria-hidden="true"><span class="stl-text">展开</span><span class="stl-arrow">▸</span></span></button>'
      + tableHTML + '</div>';
  }).join('');
  srScan(grid);
}

// ===== INIT =====
// ===== SCROLL REVEAL (bidirectional) =====
var SR_SELECTOR = '.card,.tech-dense-cell,.step-chapter,.bayi-cell,.lit-node,.signal-card,.text-card,.freq-selector,.progressive-list,.quick-entry,.herb-master';
var srInObs = null, srOutObs = null, srReady = false, srWillTimers = new WeakMap();

function srNear(el) {
  var r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  var vh = window.innerHeight;
  return r.bottom > -vh * 0.08 && r.top < vh * 0.92;
}
function srInViewport(el) {
  var r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
}
function srHasAncestor(el) {
  var p = el.parentElement;
  while (p) {
    if (p.classList && p.classList.contains('sr')) return true;
    p = p.parentElement;
  }
  return false;
}
function srCollect(root) {
  var list = [];
  if (root.nodeType === 1 && root.matches(SR_SELECTOR)) list.push(root);
  if (root.querySelectorAll) list = list.concat(Array.prototype.slice.call(root.querySelectorAll(SR_SELECTOR)));
  return list.filter(function (el) { return !el.closest('[data-legacy]'); });
}
function srSet(el, on, instant) {
  if (!el.classList.contains('sr')) el.classList.add('sr');
  if (el.classList.contains('sr-in') === on) return;
  if (instant) {
    el.classList.add('sr-now');
    el.classList.toggle('sr-in', on);
    return;
  }
  el.classList.add('sr-will');
  el.classList.toggle('sr-in', on);
  clearTimeout(srWillTimers.get(el));
  srWillTimers.set(el, setTimeout(function () { el.classList.remove('sr-will'); }, 520));
}
function srScan(root) {
  if (!root || !srReady) return;
  var list = srCollect(root), nearMap = new Map();
  list.forEach(function (el) { nearMap.set(el, srNear(el)); });
  list.forEach(function (el) {
    if (el.classList.contains('sr')) return;
    if (srHasAncestor(el)) return;
    el.classList.add('sr');
    if (nearMap.get(el)) el.classList.add('sr-in');
    srInObs.observe(el);
    srOutObs.observe(el);
  });
}
function srSync(root) {
  if (!root || !srReady) return;
  var todo = [];
  srCollect(root).forEach(function (el) {
    if (!el.classList.contains('sr')) return;
    var want = srInViewport(el);
    if (el.classList.contains('sr-in') !== want) todo.push([el, want]);
  });
  if (!todo.length) return;
  todo.forEach(function (p) {
    p[0].classList.add('sr-now');
    p[0].classList.toggle('sr-in', p[1]);
  });
  void document.documentElement.offsetWidth;
  requestAnimationFrame(function () {
    todo.forEach(function (p) { p[0].classList.remove('sr-now'); });
  });
}
function srRevealVisible() {
  if (!srReady) return;
  srCollect(document.body).forEach(function (el) {
    if (!el.classList.contains('sr') || el.classList.contains('sr-in')) return;
    var r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0) srSet(el, true, false);
  });
}
function srInit() {
  if (srReady) return;
  if (!('IntersectionObserver' in window)) {
    srCollect(document.body).forEach(function (el) { el.classList.add('sr', 'sr-in'); });
    return;
  }
  srInObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) srSet(e.target, true, false); });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  srOutObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (!e.isIntersecting) srSet(e.target, false, false); });
  }, { rootMargin: '8% 0px 8% 0px', threshold: 0 });
  srReady = true;
  srScan(document.body);
  document.addEventListener('transitionend', function (e) {
    if (e.target.classList && e.target.classList.contains('sr-will')) e.target.classList.remove('sr-will');
  });
  var srStopTimer = 0;
  window.addEventListener('scrollend', srRevealVisible, { passive: true });
  window.addEventListener('scroll', function () {
    clearTimeout(srStopTimer);
    srStopTimer = setTimeout(srRevealVisible, 220);
  }, { passive: true });
}

// ===== HERB MASTER-DETAIL =====
var HERB_ART = {
  '淫羊藿':'yinyanghuo','肉苁蓉':'roucongrong','菟丝子':'tusizi','枸杞子':'gouqizi',
  '巴戟天':'bajitian','鹿茸':'lurong','杜仲':'duzhong','蛇床子':'shechuangzi',
  '锁阳':'suoyang','仙茅':'xianmao','韭菜子':'jiucaizi','覆盆子':'fupenzi',
  '五味子':'wuweizi','黄精':'huangjing',
  '地黄':'dihuang','鹿角':'lujiao','桂枝':'guizhi','沙苑蒺藜':'shayuanzi','鸡卵清酒':'mailuan'
};
var HERB_WOODCUT_ORIG = {
  yinyanghuo:1, roucongrong:1, tusizi:1, gouqizi:1, bajitian:1, duzhong:1,
  shechuangzi:1, xianmao:1, jiucaizi:1, fupenzi:1, wuweizi:1, huangjing:1
};
var HERB_ART_SOURCE = {
  lurong: 'AI 辅助木刻风线描 · 本项目',
  guizhi: 'AI 辅助木刻风线描 · 本项目',
  shayuanzi: 'AI 辅助木刻风线描 · 本项目',
  mailuan: 'AI 辅助木刻风线描 · 本项目',
  dihuang: 'AI 辅助木刻风线描 · 本项目',
  suoyang: 'AI 辅助木刻风线描 · 本项目',
  lujiao: 'AI 辅助木刻风线描 · 本项目'
};
var HERB_JUN_ALIASES = [
  { re: /^(大怀熟地|熟地黄|干地黄|生地黄|熟地|地黄)/, name: '地黄', key: 'dihuang' },
  { re: /^(鹿角胶|鹿角)/, name: '鹿角', key: 'lujiao' },
  { re: /^(桂枝|肉桂)/, name: '桂枝', key: 'guizhi' },
  { re: /^(沙苑蒺藜|沙苑子)/, name: '沙苑蒺藜', key: 'shayuanzi' },
  { re: /^(鲜鸡蛋|鸡蛋|卵)/, name: '鸡卵清酒', key: 'mailuan' }
];
var HERB_FORMULA_SEAL = {
  '麦卵方':'麦卵','内加方':'内加','秃鸡散':'秃鸡','鹿角散':'鹿角','苁蓉钟乳七味方':'钟乳',
  '五物方':'五物','四物方':'四物','开心薯蓣肾气丸':'薯蓣','苁蓉丸':'苁蓉','三子丹':'三子',
  '金匮肾气丸':'金匮','右归丸':'右归','左归丸':'左归','六味地黄丸':'六味','知柏地黄丸':'知柏',
  '大补阴丸':'大补','五子衍宗丸':'五子','龟鹿二仙胶':'龟鹿','赞育丹':'赞育','金锁固精丸':'金锁'
};
var MODERN_DRUG_DIAGRAMS = [
  {
    match: '西地那非',
    caption: '分子骨架示意图（C22H30N6O4S · PDE5 抑制剂）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="64,70 90,55 116,70 116,100 90,115 64,100"/><polygon points="64,70 40,80 42,106 64,100"/><line x1="87" y1="55" x2="87" y2="36"/><line x1="93" y1="55" x2="93" y2="36"/><line x1="116" y1="85" x2="144" y2="85"/><polygon points="144,70 170,55 196,70 196,100 170,115 144,100"/><circle cx="170" cy="85" r="14" stroke-dasharray="4 3" opacity="0.65"/><line x1="170" y1="115" x2="170" y2="124"/><line x1="170" y1="140" x2="170" y2="149"/><polygon points="148,162 170,149 192,162 192,188 170,201 148,188"/><line x1="144" y1="70" x2="132" y2="48"/><line x1="170" y1="149" x2="194" y2="139"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="90" y="29">O</text><text x="170" y="137">SO2</text><text x="170" y="216">N-CH3</text><text x="110" y="234" fill="var(--accent)" font-weight="600">Sildenafil · cGMP 保活</text><text x="110" y="249" font-size="12" fill="var(--text3)">起效 30–60 分 · 避免与硝酸酯联用</text></g></svg>'
  },
  {
    match: '他达拉非',
    caption: '分子骨架示意图（C22H19N3O4 · 半衰期 ~17.5h）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="32,76 56,62 80,76 80,104 56,118 32,104"/><polygon points="80,76 104,68 118,90 104,112 80,104"/><polygon points="118,90 142,76 164,90 164,118 142,132 118,118"/><line x1="142" y1="132" x2="142" y2="156"/><polygon points="118,166 142,156 166,166 166,192 142,202 118,192"/><polygon points="166,170 188,162 196,179 188,196 166,188"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="142" y="114">N-CH3</text><text x="142" y="66">O</text><text x="182" y="183">O2</text><text x="110" y="226" fill="var(--accent)" font-weight="600">Tadalafil · 36 小时窗</text><text x="110" y="244" font-size="12" fill="var(--text3)">不受高脂餐影响 · 兼治 BPH</text></g></svg>'
  },
  {
    match: '伐地那非',
    caption: '分子骨架示意图（C23H32N6O4S · 高亲和 PDE5i）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="62,68 88,54 114,68 114,98 88,112 62,98"/><polygon points="62,68 38,80 42,104 62,98"/><line x1="85" y1="54" x2="85" y2="35"/><line x1="91" y1="54" x2="91" y2="35"/><line x1="114" y1="83" x2="142" y2="83"/><polygon points="142,68 168,54 194,68 194,98 168,112 142,98"/><line x1="168" y1="112" x2="168" y2="122"/><line x1="168" y1="138" x2="168" y2="148"/><polygon points="146,161 168,148 190,161 190,187 168,200 146,187"/><line x1="190" y1="187" x2="205" y2="197"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="88" y="27">N / O</text><text x="168" y="135">SO2</text><text x="168" y="215">Et-N</text><text x="110" y="233" fill="var(--accent)" font-weight="600">Vardenafil · 25 分起效</text><text x="110" y="248" font-size="12" fill="var(--text3)">警示：禁与延长 QTc 药联用</text></g></svg>'
  },
  {
    match: '达泊西汀',
    caption: '分子骨架与 5-HT 再摄取抑制示意（C21H23NO）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="32,82 56,68 80,82 80,110 56,124 32,110"/><polygon points="80,82 104,68 128,82 128,110 104,124 80,110"/><line x1="104" y1="68" x2="116" y2="52"/><line x1="132" y1="48" x2="152" y2="58"/><line x1="152" y1="58" x2="178" y2="58"/><line x1="152" y1="58" x2="152" y2="130"/><polygon points="126,144 152,130 178,144 178,172 152,186 126,172"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="124" y="48">O</text><text x="182" y="48">N(CH3)2</text><text x="110" y="226" fill="var(--accent)" font-weight="600">Dapoxetine · 短效 SSRI</text><text x="110" y="244" font-size="12" fill="var(--text3)">性前 1–3h 按需 · 无停药综合征</text></g></svg>'
  },
  {
    match: '局部麻醉剂',
    caption: '利多卡因（C14H22N2O）与 Na+ 通道阻滞示意',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="44,62 70,48 96,62 96,90 70,104 44,90"/><line x1="96" y1="76" x2="128" y2="76"/><line x1="128" y1="76" x2="146" y2="56"/><line x1="146" y1="56" x2="176" y2="56"/><line x1="176" y1="56" x2="192" y2="76"/><rect x="34" y="132" width="152" height="44" rx="8" stroke="var(--border-light)"/><line x1="110" y1="120" x2="110" y2="188" stroke-dasharray="3 3"/><circle cx="110" cy="154" r="14" stroke="var(--accent2)" fill="var(--accent2-a12)"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="110" y="159" fill="var(--accent2)" font-weight="700">Na+ ×</text><text x="122" y="96">NH-CO</text><text x="110" y="226" fill="var(--accent)" font-weight="600">神经阈值抬升 · 延缓射精</text><text x="110" y="244" font-size="12" fill="var(--text3)">建议涂后 15 分清洗保护伴侣</text></g></svg>'
  },
  {
    match: '睾酮',
    caption: '内源雄激素甾体四环核心（C19H28O2）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="34,132 58,118 82,132 82,160 58,174 34,160"/><polygon points="82,132 106,118 130,132 130,160 106,174 82,160"/><polygon points="106,90 130,76 154,90 154,118 130,132 106,118"/><polygon points="154,90 180,82 192,104 176,124 154,118"/><line x1="34" y1="160" x2="22" y2="168"/><line x1="180" y1="82" x2="192" y2="62"/><line x1="106" y1="118" x2="106" y2="96" stroke-width="1.4"/><line x1="154" y1="90" x2="154" y2="68" stroke-width="1.4"/></g><g fill="var(--text2)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="20" y="182">O=</text><text x="196" y="56">-OH</text><text x="110" y="226" fill="var(--accent)" font-weight="600">Testosterone · 严格限适应症</text><text x="110" y="244" font-size="12" fill="var(--text3)">有生育需求者禁用外源睾酮</text></g></svg>'
  },
  {
    match: '营养',
    caption: '一氧化氮通路与循证分级示意（L-精氨酸等）',
    svg: '<svg viewBox="0 0 220 250" aria-hidden="true"><g fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="34" y="28" width="152" height="32" rx="6" fill="var(--accent-a5)"/><line x1="110" y1="60" x2="110" y2="84"/><polyline points="105,78 110,84 115,78"/><rect x="44" y="86" width="132" height="32" rx="6" stroke="var(--accent4)"/><line x1="110" y1="118" x2="110" y2="142"/><polyline points="105,136 110,142 115,136"/><rect x="34" y="144" width="152" height="36" rx="6" fill="var(--accent4-a12)" stroke="var(--accent4)"/></g><g fill="var(--text)" font-size="13" font-family="var(--font-body)" text-anchor="middle"><text x="110" y="49">L-精氨酸 (底物)</text><text x="110" y="107">eNOS 酶 → 释放 NO</text><text x="110" y="167">cGMP ↑ · 海绵体舒张</text><text x="110" y="226" fill="var(--accent)" font-weight="600">B 级有信号 · D 级缺证据</text><text x="110" y="244" font-size="12" fill="var(--text3)">禁止与西地那非同时叠加</text></g></svg>'
  }
];
function getModernDiagram(title) {
  return MODERN_DRUG_DIAGRAMS.find(function(d) { return (title || '').indexOf(d.match) >= 0; }) || MODERN_DRUG_DIAGRAMS[0];
}
var MODERN_MINI_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><polygon points="12,3 19.5,7.5 19.5,16.5 12,21 4.5,16.5 4.5,7.5"/><circle cx="12" cy="12" r="3"/></svg>';
var HERB_GROUPS = {
  formula:[['yang','补肾壮阳'],['sejing','固精涩精'],['pingbu','平补五脏'],['yin','滋阴']],
  herb:[['补阳','补阳'],['滋阴','滋阴'],['平补','平补'],['收涩','收涩']],
  modern:[['PDE5抑制剂','PDE5 抑制剂'],['早泄','早泄'],['激素','激素'],['营养','营养']]
};
var HERB_ROOT = {formula:'herb-formula',herb:'herb-herb',modern:'herb-modern'};
var herbState = {formula:{groups:[],items:[],active:null},herb:{groups:[],items:[],active:null},modern:{groups:[],items:[],active:null}};

function herbArtKey(name) {
  if (!name) return '';
  if (HERB_ART[name]) return HERB_ART[name];
  var hit = Object.keys(HERB_ART).find(function (k) { return name.indexOf(k) >= 0; });
  return hit ? HERB_ART[hit] : '';
}
function herbJun(comp) {
  var first = (comp || '').split(/[、，,；;]/)[0].trim() || '';
  var name = Object.keys(HERB_ART).find(function (k) { return first.indexOf(k) === 0; });
  if (name) return {name:name, key:HERB_ART[name]};
  var alias = HERB_JUN_ALIASES.find(function (a) { return a.re.test(first); });
  return alias ? {name:alias.name, key:alias.key} : null;
}
function herbArtSourceNote(artKey) {
  if (HERB_ART_SOURCE[artKey]) return HERB_ART_SOURCE[artKey];
  return HERB_WOODCUT_ORIG[artKey] ? '图源《植物名实图考》Public domain' : '本草木刻风线描示意 · CC BY-SA 4.0';
}
function herbFields(card) {
  var out = [];
  var prose = card.querySelector('.expand-panel .prose');
  if (!prose) return out;
  Array.prototype.forEach.call(prose.querySelectorAll('h4'), function (h) {
    var p = h.nextElementSibling;
    out.push({h:h.textContent.trim(),p:p ? p.innerHTML : ''});
  });
  return out;
}
function herbParseTab(tab) {
  var root = document.getElementById(HERB_ROOT[tab]);
  if (!root) return [];
  var cards = Array.prototype.slice.call(root.querySelectorAll('.card'));
  return cards.map(function (card, i) {
    var titleEl = card.querySelector('.card-title');
    var tagEl = card.querySelector('.card-tag');
    var bodyEl = card.querySelector('.card-body');
    var subEl = card.querySelector('.card-subtitle');
    if (!titleEl) return null;
    var tags = (card.dataset.tags || '').split(',').filter(Boolean);
    var tagText = tagEl ? tagEl.textContent.trim() : '';
    var fields = herbFields(card);
    var comp = '';
    fields.forEach(function (f) { if (f.h === '组成') comp = f.p.replace(/<[^>]+>/g,''); });
    return {
      key: tab + '-' + i,
      title: titleEl.textContent.trim(),
      tag: tagText,
      tags: tags,
      subtitle: subEl ? subEl.textContent.trim() : '',
      body: bodyEl ? bodyEl.innerHTML : '',
      fields: fields,
      comp: comp,
      group: tab === 'formula' ? (tags[0] || '') : tagText
    };
  }).filter(Boolean);
}
function herbIndexItem(tab, it) {
  var art = tab === 'herb' ? herbArtKey(it.title) : '';
  var meta = tab === 'formula'
    ? it.tag
    : (tab === 'herb' ? (it.tag + (it.subtitle ? ' · ' + it.subtitle.split('·')[0].trim() : '')) : it.tag);
  var thumb;
  if (tab === 'modern') {
    thumb = '<span class="hi-thumb-svg" aria-hidden="true">' + MODERN_MINI_SVG + '</span>';
  } else if (tab === 'formula') {
    var seal = HERB_FORMULA_SEAL[it.title] || it.title.replace(/[方丸散丹胶煎]$/, '').slice(0, 2);
    thumb = '<span class="hi-seal" aria-hidden="true">' + seal + '</span>';
  } else {
    thumb = art
      ? '<span class="hi-thumb art-' + art + '" aria-hidden="true"></span>'
      : '<span class="hi-thumb-plate" aria-hidden="true">' + it.title.charAt(0) + '</span>';
  }
  return '<button type="button" class="hi-item' + (herbState[tab].active === it.key ? ' active' : '') + '" data-key="' + it.key + '" onclick="selectHerb(\'' + tab + '\',\'' + it.key + '\')">' +
    thumb +
    '<span class="hi-name">' + it.title + '<span class="hi-meta">' + meta + '</span></span>' +
    '<span class="hi-count">' + (tab === 'formula' && it.comp ? it.comp.split(/[、，,；;]/).filter(Boolean).length + '味' : '') + '</span>' +
  '</button>';
}
function herbBuildIndex(tab) {
  var idx = document.getElementById('herb-index-' + tab);
  if (!idx) return;
  var st = herbState[tab];
  var chips = st.groups.map(function (g, i) {
    return '<button type="button" class="filter-chip hi-group-chip' + (i === 0 ? ' active' : '') + '" role="tab" aria-selected="' + (i === 0) + '" onclick="setHerbGroup(\'' + tab + '\',\'' + g.key + '\',this)">' + g.label + ' <b>' + g.items.length + '</b></button>';
  }).join('');
  var groups = st.groups.map(function (g, i) {
    return '<div class="hi-group' + (i === 0 ? ' on' : '') + '" data-g="' + g.key + '">' +
      '<div class="hi-group-head"><span>' + g.label + '</span><b>' + g.items.length + '</b></div>' +
      '<div class="hi-items">' + g.items.map(function (it) { return herbIndexItem(tab, it); }).join('') + '</div>' +
    '</div>';
  }).join('');
  idx.innerHTML = '<div class="hi-group-tabs" role="tablist" aria-label="分类">' + chips + '</div>' + groups;
}
function herbIngredientChips(text) {
  if (!text) return '';
  return text.split(/[、，,；;]/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (p) {
    var name = Object.keys(HERB_ART).find(function (k) { return p.indexOf(k) === 0; });
    return '<span class="hd-chip' + (name ? ' herb' : '') + '">' + p + '</span>';
  }).join('');
}
function herbTagHtml(it) {
  var cls = 'tag-source';
  if (it.tag === '补阳' || it.tag === '滋阴' || it.tag === '平补' || it.tag === '收涩') cls = 'tag-attr';
  if (it.tag === 'PDE5抑制剂' || it.tag === '激素' || it.tag === '营养') cls = 'tag-type';
  if (it.tag === '早泄') cls = 'tag-alert';
  var extra = (it.tags || []).slice(1).map(function (t) {
    return '<span class="card-tag tag-attr">' + ({sejing:'固精涩精',yang:'补肾壮阳',pingbu:'平补五脏',yin:'滋阴'}[t] || t) + '</span>';
  }).join('');
  return (it.tag ? '<span class="card-tag ' + cls + '">' + it.tag + '</span>' : '') + extra;
}
function herbRenderDetail(tab, it) {
  var fields = it.fields.map(function (f) { return '<h4>' + f.h + '</h4><p>' + f.p + '</p>'; }).join('');
  if (tab === 'formula') {
    var junInfo = herbJun(it.comp);
    var jun = junInfo ? junInfo.name : '';
    var junKey = junInfo ? junInfo.key : '';
    var art = junKey
      ? '<div class="hd-art formula art-' + junKey + '" role="img" aria-label="' + jun + '药材图"></div><div class="hd-caption formula">君药：' + jun + ' · ' + herbArtSourceNote(junKey) + '</div>'
      : '<div class="hd-art hd-artplate formula"><b>' + it.title + '</b><span>原方无对应药材图</span></div><div class="hd-caption formula">木刻风本草示意</div>';
    return '<article class="hd-card"><div class="hd-head"><h3 class="hd-title">' + it.title + '</h3>' + herbTagHtml(it) + '</div>' +
      '<p class="hd-lead">' + it.body + '</p>' +
      '<div class="hd-layout formula"><div>' + art + '</div><div class="hd-fields">' + fields + '</div></div>' +
      (it.comp ? '<div class="hd-chips"><span class="hd-chips-label">药味</span>' + herbIngredientChips(it.comp) + '</div>' : '') +
    '</article>';
  }
  if (tab === 'herb') {
    var key = herbArtKey(it.title);
    var art2 = key
      ? '<div class="hd-art art-' + key + '" role="img" aria-label="' + it.title + '药材图"></div><div class="hd-caption">' + herbArtSourceNote(key) + '</div>'
      : '<div class="hd-art hd-artplate"><b>' + it.title + '</b><span>暂无木刻</span></div><div class="hd-caption">图源：《植物名实图考》· Public domain</div>';
    return '<article class="hd-card"><div class="hd-head"><h3 class="hd-title">' + it.title + '</h3>' + herbTagHtml(it) + '</div>' +
      (it.subtitle ? '<div class="hd-sub">' + it.subtitle + '</div>' : '') +
      '<p class="hd-lead">' + it.body + '</p>' +
      '<div class="hd-layout"><div>' + art2 + '</div><div class="hd-fields">' + fields + '</div></div>' +
    '</article>';
  }
  var mod = getModernDiagram(it.title);
  return '<article class="hd-card"><div class="hd-head"><h3 class="hd-title">' + it.title + '</h3>' + herbTagHtml(it) + '</div>' +
    '<p class="hd-lead">' + it.body + '</p>' +
    '<div class="hd-layout formula"><div><div class="modern-svg-wrap" role="img" aria-label="' + it.title + mod.caption + '">' + mod.svg + '</div><div class="hd-caption formula">' + mod.caption + '</div></div><div class="hd-fields">' + fields + '</div></div>' +
  '</article>';
}
function selectHerb(tab, key, scroll) {
  var st = herbState[tab];
  var it = st.items.find(function (x) { return x.key === key; });
  if (!it) return;
  st.active = key;
  Array.prototype.forEach.call(document.querySelectorAll('#herb-index-' + tab + ' .hi-item'), function (b) {
    b.classList.toggle('active', b.dataset.key === key);
  });
  if (window.innerWidth <= 767) {
    var activeBtn = document.querySelector('#herb-index-' + tab + ' .hi-item.active');
    var wrap = activeBtn ? activeBtn.closest('.hi-items') : null;
    if (activeBtn && wrap) {
      var br = activeBtn.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      if (br.left < wr.left || br.right > wr.right) {
        wrap.scrollLeft += (br.left - wr.left) - (wr.width - br.width) / 2;
      }
    }
  }
  var group = st.groups.find(function (g) { return g.key === it.group; });
  if (group) {
    Array.prototype.forEach.call(document.querySelectorAll('#herb-index-' + tab + ' .hi-group'), function (g) {
      g.classList.toggle('on', g.dataset.g === group.key);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#herb-index-' + tab + ' .hi-group-chip'), function (c, i) {
      var on = st.groups[i] && st.groups[i].key === group.key;
      c.classList.toggle('active', on); c.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  var det = document.getElementById('herb-detail-' + tab);
  if (det) {
    det.innerHTML = herbRenderDetail(tab, it);
    if (scroll) det.scrollIntoView({behavior:'smooth', block:'start'});
  }
}
function setHerbGroup(tab, groupKey, btn) {
  var st = herbState[tab];
  Array.prototype.forEach.call(document.querySelectorAll('#herb-index-' + tab + ' .hi-group-chip'), function (c) {
    var on = c === btn; c.classList.toggle('active', on); c.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  Array.prototype.forEach.call(document.querySelectorAll('#herb-index-' + tab + ' .hi-group'), function (g) {
    g.classList.toggle('on', g.dataset.g === groupKey);
  });
  var g = st.groups.find(function (x) { return x.key === groupKey; });
  var gEl = document.querySelector('#herb-index-' + tab + ' .hi-group[data-g="' + groupKey + '"] .hi-items');
  if (gEl) gEl.scrollLeft = 0;
  if (g && g.items[0]) selectHerb(tab, g.items[0].key, false);
}
function selectHerbByTitle(tab, title) {
  var st = herbState[tab];
  if (!st || !st.items.length) return;
  var it = st.items.find(function (x) { return x.title === title; }) ||
           st.items.find(function (x) { return x.title.indexOf(title) >= 0 || title.indexOf(x.title) >= 0; });
  if (it) selectHerb(tab, it.key, true);
}
function initHerbMasters() {
  ['formula','herb','modern'].forEach(function (tab) {
    var items = herbParseTab(tab);
    var order = HERB_GROUPS[tab];
    var groups = order.map(function (o) { return {key:o[0],label:o[1],items:[]}; });
    items.forEach(function (it) {
      var g = groups.find(function (x) { return x.key === it.group; });
      if (!g) { g = {key:it.group || 'other', label:it.group || '其他', items:[]}; groups.push(g); }
      g.items.push(it);
    });
    var st = herbState[tab];
    st.items = items;
    st.groups = groups.filter(function (g) { return g.items.length > 0; });
    st.active = null;
    herbBuildIndex(tab);
    if (st.groups[0] && st.groups[0].items[0]) selectHerb(tab, st.groups[0].items[0].key, false);
  });
  ['#herb-formula .herb-filter','#herb-formula .filterable-group','#herb-formula > .card-grid','#herb-herb > .card-grid','#herb-modern > .card-grid'].forEach(function (sel) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) { el.setAttribute('data-legacy','1'); });
  });
}

document.addEventListener('DOMContentLoaded', function() {
  // ===== AMBIENT AURORA BACKGROUND =====
  (function() {
    var container = document.getElementById('aurora-bg');
    if (!container) return;
    var canvas = document.createElement('canvas');
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
    if (!gl) return;
    container.appendChild(canvas);
    gl.clearColor(0, 0, 0, 0);

    var vertSrc = 'attribute vec2 uv;attribute vec2 position;varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,0,1);}';
    var fragSrc = [
      'precision highp float;',
      'uniform float uTime;uniform vec3 uResolution;uniform float uSpeed;uniform float uScale;',
      'uniform float uBrightness;uniform vec3 uColor1;uniform vec3 uColor2;',
      'uniform float uNoiseFreq;uniform float uNoiseAmp;uniform float uBandHeight;',
      'uniform float uBandSpread;uniform float uOctaveDecay;uniform float uLayerOffset;uniform float uColorSpeed;',
      '#define TAU 6.28318',
      'vec3 gradientHash(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,234.6)),dot(p,vec3(269.5,183.3,198.3)),dot(p,vec3(169.5,283.3,156.9)));vec3 h=fract(sin(p)*43758.5453);float phi=acos(2.0*h.x-1.0);float theta=TAU*h.y;return vec3(cos(theta)*sin(phi),sin(theta)*cos(phi),cos(phi));}',
      'float quinticSmooth(float t){float t2=t*t;float t3=t2*t;return 6.0*t3*t2-15.0*t2*t2+10.0*t3;}',
      'vec3 cosineGradient(float t,vec3 a,vec3 b,vec3 c,vec3 d){return a+b*cos(TAU*(c*t+d));}',
      'float perlin3D(float amplitude,float frequency,float px,float py,float pz){float x=px*frequency;float y=py*frequency;float fx=floor(x);float fy=floor(y);float fz=floor(pz);float cx=ceil(x);float cy=ceil(y);float cz=ceil(pz);vec3 g000=gradientHash(vec3(fx,fy,fz));vec3 g100=gradientHash(vec3(cx,fy,fz));vec3 g010=gradientHash(vec3(fx,cy,fz));vec3 g110=gradientHash(vec3(cx,cy,fz));vec3 g001=gradientHash(vec3(fx,fy,cz));vec3 g101=gradientHash(vec3(cx,fy,cz));vec3 g011=gradientHash(vec3(fx,cy,cz));vec3 g111=gradientHash(vec3(cx,cy,cz));float d000=dot(g000,vec3(x-fx,y-fy,pz-fz));float d100=dot(g100,vec3(x-cx,y-fy,pz-fz));float d010=dot(g010,vec3(x-fx,y-cy,pz-fz));float d110=dot(g110,vec3(x-cx,y-cy,pz-fz));float d001=dot(g001,vec3(x-fx,y-fy,pz-cz));float d101=dot(g101,vec3(x-cx,y-fy,pz-cz));float d011=dot(g011,vec3(x-fx,y-cy,pz-cz));float d111=dot(g111,vec3(x-cx,y-cy,pz-cz));float sx=quinticSmooth(x-fx);float sy=quinticSmooth(y-fy);float sz=quinticSmooth(pz-fz);float lx00=mix(d000,d100,sx);float lx10=mix(d010,d110,sx);float lx01=mix(d001,d101,sx);float lx11=mix(d011,d111,sx);float ly0=mix(lx00,lx10,sy);float ly1=mix(lx01,lx11,sy);return amplitude*mix(ly0,ly1,sz);}',
      'float auroraGlow(float t,vec2 shift){vec2 uv=gl_FragCoord.xy/uResolution.y;uv+=shift;float noiseVal=0.0;float freq=uNoiseFreq;float amp=uNoiseAmp;vec2 sp=uv*uScale;for(float i=0.0;i<3.0;i+=1.0){noiseVal+=perlin3D(amp,freq,sp.x,sp.y,t);amp*=uOctaveDecay;freq*=2.0;}float yBand=uv.y*10.0-uBandHeight*10.0;return 0.3*max(exp(uBandSpread*(1.0-1.1*abs(noiseVal+yBand))),0.0);}',
      'void main(){vec2 uv=gl_FragCoord.xy/uResolution.xy;float t=uSpeed*0.4*uTime;vec3 col=vec3(0.0);',
      'col+=0.99*auroraGlow(t,vec2(0.0))*cosineGradient(uv.x+uTime*uSpeed*0.2*uColorSpeed,vec3(0.5),vec3(0.5),vec3(1.0),vec3(0.3,0.20,0.20))*uColor1;',
      'col+=0.99*auroraGlow(t+uLayerOffset,vec2(0.0))*cosineGradient(uv.x+uTime*uSpeed*0.1*uColorSpeed,vec3(0.5),vec3(0.5),vec3(2.0,1.0,0.0),vec3(0.5,0.20,0.25))*uColor2;',
      'col*=uBrightness;float alpha=clamp(length(col),0.0,1.0);gl_FragColor=vec4(col,alpha);}'
    ].join('\n');

    function compileShader(src, type) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('Aurora shader:', gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; }
      return s;
    }
    var vs = compileShader(vertSrc, gl.VERTEX_SHADER);
    var fs = compileShader(fragSrc, gl.FRAGMENT_SHADER);
    if (!vs || !fs) return;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Aurora link:', gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);

    // Fullscreen triangle
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 0,0, 3,-1, 2,0, -1,3, 0,2]), gl.STATIC_DRAW);
    var posLoc = gl.getAttribLocation(prog, 'position');
    var uvLoc = gl.getAttribLocation(prog, 'uv');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);

    // Uniforms
    var loc = {};
    ['uTime','uResolution','uSpeed','uScale','uBrightness','uColor1','uColor2',
     'uNoiseFreq','uNoiseAmp','uBandHeight','uBandSpread','uOctaveDecay','uLayerOffset','uColorSpeed'].forEach(function(n) {
      loc[n] = gl.getUniformLocation(prog, n);
    });

    function hexToVec3(hex) {
      var h = hex.replace('#','');
      return [parseInt(h.slice(0,2),16)/255, parseInt(h.slice(2,4),16)/255, parseInt(h.slice(4,6),16)/255];
    }

    function getThemeColors() {
      var dark = document.documentElement.getAttribute('data-theme') !== 'light';
      return dark
        ? { c1: '#ffc040', c2: '#ff6040', brightness: 0.55 }
        : { c1: '#e8a030', c2: '#d06040', brightness: 0.35 };
    }

    var colors = getThemeColors();

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();

    var running = true;
    function loop(t) {
      if (!running) return;
      requestAnimationFrame(loop);
      gl.uniform1f(loc.uTime, t * 0.001);
      gl.uniform3f(loc.uResolution, canvas.width, canvas.height, canvas.width / canvas.height);
      gl.uniform1f(loc.uSpeed, 0.8);
      gl.uniform1f(loc.uScale, 1.5);
      gl.uniform1f(loc.uBrightness, colors.brightness);
      gl.uniform3fv(loc.uColor1, hexToVec3(colors.c1));
      gl.uniform3fv(loc.uColor2, hexToVec3(colors.c2));
      gl.uniform1f(loc.uNoiseFreq, 2.5);
      gl.uniform1f(loc.uNoiseAmp, 2.0);
      gl.uniform1f(loc.uBandHeight, 0.45);
      gl.uniform1f(loc.uBandSpread, 0.65);
      gl.uniform1f(loc.uOctaveDecay, 0.09);
      gl.uniform1f(loc.uLayerOffset, 0.1);
      gl.uniform1f(loc.uColorSpeed, 0.9);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(loop);

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function() {
      if (document.hidden) { running = false; }
      else { running = true; requestAnimationFrame(loop); }
    });
    new MutationObserver(function() { colors = getThemeColors(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  })();

  // Back to top button
  var btt = document.getElementById('back-to-top');
  if (btt) {
    window.addEventListener('scroll', function() {
      btt.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
  }

  // Apply section-split layout to 进阶功法 sections
  document.querySelectorAll('#health-practice .section').forEach(function(sec) {
    var h3 = sec.querySelector('h3');
    var desc = sec.querySelector('.section-desc');
    var grid = sec.querySelector('.card-grid');
    if (!h3 || !grid) return;
    var split = document.createElement('div');
    split.className = 'section-split';
    var left = document.createElement('div');
    left.className = 'section-left';
    left.appendChild(h3.cloneNode(true));
    if (desc) {
      var d = desc.cloneNode(true);
      d.className = 'section-left-desc';
      left.appendChild(d);
    }
    var right = document.createElement('div');
    right.className = 'section-right';
    right.appendChild(grid.cloneNode(true));
    split.appendChild(left);
    split.appendChild(right);
    while (sec.firstChild) sec.removeChild(sec.firstChild);
    sec.appendChild(split);
  });

  // Apply left-right layout to 进阶功法 cards - DISABLED (cards use normal vertical layout)
  // document.querySelectorAll('#health-practice .section .card').forEach(function(card) { ... });

  // Keyboard accessibility for clickable/expandable cards and signal cards
  function decorateCards(root) {
    (root || document).querySelectorAll('.card').forEach(el => {
      if (el.classList.contains('tech-card') || el.classList.contains('tech-dense-cell')) return;
      const interactive = el.hasAttribute('onclick') || el.querySelector('.expand-panel');
      if (!interactive) return;
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    });
  }
  window.decorateCards = decorateCards;
  decorateCards();
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      const el = e.target;
      if (el.hasAttribute('onclick') && el.getAttribute('tabindex') === '0') {
        e.preventDefault(); el.click();
      }
    }
  });

  renderTechniques('九法');
  renderTechStarter();
  // Activate 九法 filter chip by default
  const jfChip = document.querySelector('#page-techniques .filter-bar .filter-chip:nth-child(2)');
  if(jfChip){
    jfChip.classList.add('active'); jfChip.setAttribute('aria-selected','true');
    const allChip = document.querySelector('#page-techniques .filter-bar .filter-chip:first-child');
    allChip.classList.remove('active'); allChip.setAttribute('aria-selected','false');
  }
  renderFreqSelector();
  renderBayi();
  renderFigures();
  renderTexts('all');
  renderReadher();
  decorateReadherChapters();
  initHerbMasters();
  decorateCards();
  initFaqCards();
  initTextCards();
  updateStepLayout();
  initHealthToc();

  // Mobile back button closes modals
  window.addEventListener('popstate', function(e) {
    if(document.getElementById('tech-modal').classList.contains('show')) {
      hideTechModal();
      return;
    }
    if(document.getElementById('compare-modal').classList.contains('show')) {
      hideCompareModal();
      return;
    }
  });

  // Delegated click handler: all expand-panel cards open in modal (avoids CSS grid row expansion bug)
  document.addEventListener('click', function(e) {
    const card = e.target.closest('.card');
    if (!card) return;
    if (!card.querySelector('.expand-panel')) return;
    if (card.hasAttribute('onclick')) return;
    e.stopPropagation();
    const title = card.querySelector('.card-title')?.textContent || '';
    const panel = card.querySelector('.expand-panel');
    if (panel && panel.innerHTML.trim()) {
      let tagsHtml = '';
      card.querySelectorAll('.card-tag').forEach(function(t) { tagsHtml += t.outerHTML + ' '; });
      openGenericModal(title, panel.innerHTML, {
        tags: tagsHtml
      }, card);
    }
  });

  // Escape key closes modals
  document.addEventListener('keydown', function(e) {
    if(e.key === 'Escape') {
      if(document.getElementById('tech-modal').classList.contains('show')) { closeTechModal(); return; }
      if(document.getElementById('compare-modal').classList.contains('show')) { closeCompare(); return; }
    }
  });

  // ===== REFINEMENTS =====

  // #2 Card glow follow + 3D tilt (mousemove on cards)
  document.addEventListener('mousemove', function(e) {
    const card = e.target.closest ? e.target.closest('.card') : null;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width;
    const my = (e.clientY - r.top) / r.height;
    card.style.setProperty('--mx', (mx * 100) + '%');
    card.style.setProperty('--my', (my * 100) + '%');
    const tiltX = (my - 0.5) * -12;
    const tiltY = (mx - 0.5) * 12;
    card.style.setProperty('--rx', tiltX.toFixed(2) + 'deg');
    card.style.setProperty('--ry', tiltY.toFixed(2) + 'deg');
  });
  document.addEventListener('mouseleave', function(e) {
    const card = e.target.closest ? e.target.closest('.card') : null;
    if (!card) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  }, true);

  // #3 Scroll reveal (bidirectional, per element)
  srInit();

  // Footer quote rotation
  var quotes = [
    '「凡人之所以衰微者，皆伤于阴阳交接之道尔。」（《素女经》)',
    '「高可以治小疾，次可以免虚耗而已。」（《抱朴子》)',
    '「男不可无女，女不可无男。」（《千金方》)',
    '「凡养生，要在于爱情。」（《千金方》)',
    '「道甚易知，人不能信而行之耳。」（《玉房秘诀》)',
    '「练气数行，去故纳新，以自助也。」（《素女经》)',
    '「冬三月，此谓闭藏。水冰地坼，无扰乎阳。」（《黄帝内经》)'
  ];
  var fq = document.getElementById('footer-quote');
  if (fq) fq.textContent = quotes[Math.floor(Math.random() * quotes.length)];

  // ===== HOMEPAGE ATMOSPHERIC BACKGROUND =====
  (function() {
    var canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var raf;

    var blobs = [
      {cx: 0.3, cy: 0.35, r: 0.35, sx: 0.0004, sy: 0.0003, px: 28, py: 32, ox: 0, oy: 0},
      {cx: 0.7, cy: 0.65, r: 0.30, sx: 0.0003, sy: 0.0004, px: 35, py: 25, ox: 2, oy: 4}
    ];

    function getColors() {
      var dark = document.documentElement.getAttribute('data-theme') !== 'light';
      return [
        {c: dark ? 'rgba(180,140,60' : 'rgba(150,120,40', a: dark ? 0.18 : 0.10},
        {c: dark ? 'rgba(160,70,50'  : 'rgba(140,60,40',  a: dark ? 0.12 : 0.07}
      ];
    }
    var colors = getColors();

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function draw(t) {
      var w = canvas.width / dpr, h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i], c = colors[i];
        var x = (b.cx + Math.sin(t * b.sx + b.ox) * 0.08) * w;
        var y = (b.cy + Math.cos(t * b.sy + b.oy) * 0.08) * h;
        var pulse = 1 + Math.sin(t * 0.0008 + i * 3) * 0.08;
        var rad = b.r * Math.max(w, h) * pulse;
        var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, c.c + ',' + c.a + ')');
        g.addColorStop(0.5, c.c + ',' + (c.a * 0.4) + ')');
        g.addColorStop(1, c.c + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      var w2 = w / 2, h2 = h / 2;
      var breathT = t * 0.0027;
      var breathR = (0.28 + Math.sin(breathT) * 0.06) * Math.max(w, h);
      var breathA = (1 + Math.sin(breathT) * 0.15);
      var dark = document.documentElement.getAttribute('data-theme') !== 'light';
      var sc = dark ? '180,150,80' : '160,130,60';
      var sa = dark ? 0.12 : 0.07;
      var sg = ctx.createRadialGradient(w2, h2, 0, w2, h2, breathR);
      sg.addColorStop(0,   'rgba(' + sc + ',' + (sa * breathA) + ')');
      sg.addColorStop(0.3, 'rgba(' + sc + ',' + (sa * 0.5 * breathA) + ')');
      sg.addColorStop(0.7, 'rgba(' + sc + ',' + (sa * 0.1) + ')');
      sg.addColorStop(1,   'rgba(' + sc + ',0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
    }

    var reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    var last = 0;
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      if (!reducedMotion) {
        if (ts - last < 33) return;
        last = ts;
      }
      draw(ts / 16);
      if (reducedMotion) { cancelAnimationFrame(raf); }
    }
    raf = requestAnimationFrame(loop);

    document.addEventListener('visibilitychange', function() {
      if (document.hidden) { cancelAnimationFrame(raf); }
      else { last = 0; raf = requestAnimationFrame(loop); }
    });

    var resizeTimer;
    window.addEventListener('resize', function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 200);
    });

    var observer = new MutationObserver(function() {
      colors = getColors();
    });
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  }());
});
