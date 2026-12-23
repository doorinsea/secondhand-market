(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const CAT_LABEL = { life: '生活', digital: '数码', study: '学习', other: '其他' };
  const STAGE_NAMES = { 1: '代码起点', 2: '逆向拆解', 3: '优化', 4: 'AI 体验', 5: '沟通复盘' };

  const stages = $$('.stage');
  const navSteps = $$('.nav-step');
  const dotsWrap = $('#dots');
  const stageIndex = $('#stageIndex');
  const stageName = $('#stageName');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');
  const autoplayBtn = $('#autoplay');

  let stage = 1;
  let autoOn = false;
  let autoTimer;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  /* ---------------- stage dots ---------------- */
  for (let n = 1; n <= 5; n += 1) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.dataset.dot = String(n);
    dot.setAttribute('aria-label', `第 ${n} 步：${STAGE_NAMES[n]}`);
    dot.addEventListener('click', () => go(n));
    dotsWrap.appendChild(dot);
  }
  const dots = $$('button', dotsWrap);

  /* ---------------- autoplay ---------------- */
  function stopAuto() {
    autoOn = false;
    clearTimeout(autoTimer);
    autoplayBtn.textContent = '▶ 自动播放';
    autoplayBtn.setAttribute('aria-pressed', 'false');
  }

  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!autoOn) return;
    autoTimer = setTimeout(() => {
      if (!autoOn) return;
      if (stage < 5) go(stage + 1);
    }, 9000);
  }

  function toggleAuto() {
    if (autoOn) {
      stopAuto();
      return;
    }
    if (stage === 5) go(1);
    autoOn = true;
    autoplayBtn.textContent = '❚❚ 暂停';
    autoplayBtn.setAttribute('aria-pressed', 'true');
    scheduleAuto();
  }

  autoplayBtn.addEventListener('click', toggleAuto);
  prevBtn.addEventListener('click', () => go(stage - 1));
  nextBtn.addEventListener('click', () => go(stage === 5 ? 1 : stage + 1));
  navSteps.forEach((button) => button.addEventListener('click', () => go(button.dataset.goto)));

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const tag = (target && target.tagName ? target.tagName : '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(stage + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(stage - 1);
    } else if (/^[1-5]$/.test(event.key)) {
      go(Number(event.key));
    } else if (event.code === 'Space') {
      event.preventDefault();
      toggleAuto();
    }
  });

  function go(n) {
    const next = Math.min(5, Math.max(1, Number(n) || 1));
    stage = next;
    stages.forEach((section) => {
      section.classList.toggle('active', Number(section.dataset.stage) === stage);
    });
    navSteps.forEach((button) => {
      const on = Number(button.dataset.goto) === stage;
      button.classList.toggle('on', on);
      button.setAttribute('aria-current', on ? 'step' : 'false');
    });
    dots.forEach((dot) => dot.classList.toggle('on', Number(dot.dataset.dot) === stage));
    stageIndex.textContent = `0${stage} / 05`;
    stageName.textContent = STAGE_NAMES[stage];
    prevBtn.disabled = stage === 1;
    nextBtn.textContent = stage === 5 ? '↺ 从头再看' : '下一步 →';
    history.replaceState(null, '', `#stage${stage}`);

    if (stage === 1) enterStage1();
    if (stage === 3) enterStage3();
    if (stage === 4) enterStage4();
    if (stage === 5) enterStage5();
    if (autoOn) {
      if (stage === 5) stopAuto();
      else scheduleAuto();
    }
  }

  /* ---------------- stage 1: code tabs ---------------- */
  const codeTabs = $$('.tab');
  const codePanels = $$('.code-panel');
  const treeOpen = $$('.tree-file[data-open]');
  const codeOrder = ['types', 'home', 'ai'];
  let codeIndex = 0;
  let lastTabClick = 0;

  function showCode(file, manual = false) {
    codeTabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.file === file));
    codePanels.forEach((panel) => {
      const on = panel.dataset.file === file;
      panel.classList.toggle('active', on);
      if (on) {
        $$('.line', panel).forEach((line, index) => line.style.setProperty('--i', index));
      }
    });
    treeOpen.forEach((item) => item.classList.toggle('on', item.dataset.open === file));
    codeIndex = Math.max(0, codeOrder.indexOf(file));
    if (manual) lastTabClick = Date.now();
  }

  codeTabs.forEach((tab) => tab.addEventListener('click', () => showCode(tab.dataset.file, true)));
  treeOpen.forEach((item) => item.addEventListener('click', () => showCode(item.dataset.open, true)));
  showCode('types');

  function enterStage1() {
    showCode(codeOrder[codeIndex]);
  }

  setInterval(() => {
    if (stage !== 1) return;
    if (Date.now() - lastTabClick < 9000) return;
    codeIndex = (codeIndex + 1) % codeOrder.length;
    showCode(codeOrder[codeIndex]);
  }, 4200);

  /* ---------------- stage 2: rough UI ---------------- */
  const ROUGH_ITEMS = [
    { id: 1, title: 'iPad Air 4 64G 深空灰，带膜带壳', price: 1650, cat: 'digital', emoji: '📱', condition: '轻微使用', seller: '小林', sold: false },
    { id: 2, title: '考研数学全套资料，张宇 + 李永乐', price: 45, cat: 'study', emoji: '📚', condition: '轻微使用', seller: '阿哲', sold: false },
    { id: 3, title: '宜家北欧风落地灯，用了半年，九成新', price: 85, cat: 'life', emoji: '🛋️', condition: '几乎全新', seller: 'Momo', sold: false },
    { id: 4, title: '索尼 WH-1000XM4 降噪耳机', price: 980, cat: 'digital', emoji: '🎧', condition: '轻微使用', seller: '小鱼', sold: false },
    { id: 5, title: '日语 N2 教材 + 真题，几乎全新', price: 60, cat: 'study', emoji: '📖', condition: '几乎全新', seller: '奈奈', sold: false },
    { id: 6, title: '空气炸锅 3L，只用过两次', price: 120, cat: 'life', emoji: '🍳', condition: '几乎全新', seller: '阿宽', sold: true },
    { id: 7, title: '机械键盘 87 键 红轴，键帽全新换过', price: 180, cat: 'digital', emoji: '⌨️', condition: '几乎全新', seller: '老陈', sold: false },
    { id: 8, title: '41 寸单板吉他，送琴包和变调夹', price: 450, cat: 'other', emoji: '🎸', condition: '轻微使用', seller: '木木', sold: true },
    { id: 9, title: '露营天幕 3x3 米，用过一次', price: 150, cat: 'life', emoji: '⛺', condition: '几乎全新', seller: '山山', sold: false },
  ];

  const roughGrid = $('#roughGrid');
  const roughCount = $('#roughCount');
  const roughDialog = $('#roughDialog');
  let roughCat = 'all';
  let roughList = ROUGH_ITEMS.map((item) => ({ ...item, open: false }));

  function renderRough() {
    const list = roughList.filter((item) => roughCat === 'all' || item.cat === roughCat);
    roughCount.textContent = `共 ${list.length} 件`;
    roughGrid.innerHTML = list.map((item) => `
      <article class="rough-card${item.open ? ' open' : ''}" data-id="${item.id}">
        <div class="rough-thumb">${item.emoji}</div>
        ${item.sold ? '<span class="rough-stamp">已售出</span>' : ''}
        <div class="rough-name">${escapeHtml(item.title)}</div>
        <div class="rough-price">¥${item.price}</div>
        <div class="rough-meta"><span>${escapeHtml(item.seller)} · ${escapeHtml(item.condition)}</span></div>
        <div class="rough-detail">卖家：${escapeHtml(item.seller)} · 成色：${escapeHtml(item.condition)} · 分类：${CAT_LABEL[item.cat] || '其他'}<br>第一版：能看、能发、能筛选；样式之后再补。</div>
        <button type="button" class="rough-more" data-more>${item.open ? '收起' : '详情'}</button>
      </article>`).join('');
  }

  $('#roughFilter').addEventListener('click', (event) => {
    const tab = event.target.closest('.rough-tab');
    if (!tab) return;
    roughCat = tab.dataset.cat;
    $$('.rough-tab').forEach((item) => item.classList.toggle('on', item === tab));
    renderRough();
  });

  roughGrid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-more]');
    if (!button) return;
    const card = button.closest('.rough-card');
    const id = Number(card.dataset.id);
    const item = roughList.find((entry) => entry.id === id);
    if (!item) return;
    item.open = !item.open;
    renderRough();
  });

  $('#roughNew').addEventListener('click', () => {
    if (typeof roughDialog.showModal === 'function') roughDialog.showModal();
  });
  $('#roughCancel').addEventListener('click', () => roughDialog.close());

  $('#roughForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const price = Number(data.get('price'));
    const category = String(data.get('category') || 'other');
    if (!title || !Number.isFinite(price) || price <= 0) return;
    const emojiByCat = { life: '🏠', digital: '📱', study: '📚', other: '📦' };
    roughList.unshift({
      id: Date.now(),
      title,
      price,
      cat: category,
      emoji: emojiByCat[category] || '📦',
      condition: '全新',
      seller: '我',
      sold: false,
      open: false,
    });
    roughCat = 'all';
    $$('.rough-tab').forEach((tab) => tab.classList.toggle('on', tab.dataset.cat === 'all'));
    renderRough();
    form.reset();
    roughDialog.close();
  });

  renderRough();

  /* ---------------- stage 3: hotspots ---------------- */
  const optItems = $$('#optList li');
  const hots = $$('.hot');
  const hotCycle = ['class', 'cols', 'page', 'manage', 'orders'];
  let hotIndex = 0;
  let hotPaused = false;

  function setHot(name) {
    hots.forEach((hot) => hot.classList.toggle('on', hot.dataset.hot === name));
    optItems.forEach((item) => item.classList.toggle('on', item.dataset.hot === name));
  }

  function enterStage3() {
    hotPaused = false;
    setHot(hotCycle[hotIndex % hotCycle.length]);
  }

  optItems.forEach((item) => {
    item.addEventListener('mouseenter', () => {
      hotPaused = true;
      if (item.dataset.hot === 'none') {
        hots.forEach((hot) => hot.classList.remove('on'));
        optItems.forEach((li) => li.classList.toggle('on', li === item));
      } else {
        setHot(item.dataset.hot);
      }
    });
    item.addEventListener('mouseleave', () => {
      hotPaused = false;
    });
    item.addEventListener('click', () => {
      if (item.dataset.hot !== 'none') setHot(item.dataset.hot);
    });
  });

  hots.forEach((hot) => {
    hot.addEventListener('click', () => {
      hotPaused = true;
      setHot(hot.dataset.hot);
    });
  });

  setInterval(() => {
    if (stage !== 3 || hotPaused) return;
    hotIndex = (hotIndex + 1) % hotCycle.length;
    setHot(hotCycle[hotIndex]);
  }, 2800);

  /* ---------------- stage 4: real AI call ---------------- */
  const aiForm = $('#aiForm');
  const aiQuery = $('#aiQuery');
  const aiResult = $('#aiResult');
  const aiSubmit = $('.ai-submit');
  const providerSlot = $('#aiProvider');
  let aiBusy = false;
  let aiRan = false;

  const PROVIDER_LABEL = {
    dashscope: '千问 qwen-flash · 在线',
    local: '本地模型 · local',
    fallback: '模板兜底 · 未配置 Key',
    unknown: '离线示例',
  };

  function setProvider(provider) {
    if (!provider) {
      providerSlot.innerHTML = '';
      return;
    }
    const key = PROVIDER_LABEL[provider] ? provider : 'unknown';
    providerSlot.innerHTML = `<span class="badge ${key}">${PROVIDER_LABEL[key]}</span>`;
  }

  function renderItems(items) {
    if (!items.length) {
      return '<p class="ai-empty">这个条件下没有找到闲置 —— 换个说法试试。</p>';
    }
    return `<div class="ai-items">${items.slice(0, 6).map((item) => `
      <div class="ai-item">
        <span class="ic">${escapeHtml(item.cover || '📦')}</span>
        <div class="txt">
          <strong title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</strong>
          <span>¥${escapeHtml(String(item.price))}${item.status === 'sold' ? '<span class="sold">已售出</span>' : ''}</span>
        </div>
      </div>`).join('')}</div>`;
  }

  function renderAi(query, ai, items, offline = false) {
    const chips = [];
    if (ai.category) {
      chips.push(`<span class="ai-chip">分类 · ${CAT_LABEL[ai.category] || escapeHtml(ai.category)}</span>`);
    } else {
      chips.push('<span class="ai-chip neutral">不限分类</span>');
    }
    chips.push(`<span class="ai-chip neutral">关键词 · ${escapeHtml(ai.keyword || '—')}</span>`);
    const price = ai.minPrice > 0 && ai.maxPrice > 0
      ? `¥${ai.minPrice}–${ai.maxPrice}`
      : ai.maxPrice > 0
        ? `≤¥${ai.maxPrice}`
        : ai.minPrice > 0
          ? `≥¥${ai.minPrice}`
          : '不限价格';
    chips.push(`<span class="ai-chip neutral">${price}</span>`);
    const note = offline ? '<p class="ai-note">后端未连接，这是离线示例 —— 启动本地后端后会走真实接口。</p>' : '';
    aiResult.innerHTML = `${note}<div class="ai-understood"><span class="label">AI 理解「${escapeHtml(query)}」</span>${chips.join('')}</div>${renderItems(items)}`;
  }

  async function runAiSearch(query) {
    const text = query.trim();
    if (!text || aiBusy) return;
    aiBusy = true;
    aiSubmit.disabled = true;
    aiSubmit.textContent = '理解中…';
    providerSlot.innerHTML = '';
    aiResult.innerHTML = '<div class="ai-loading"><span class="spinner"></span>正在调 /api/ai/chat，等模型拆这句话……</div>';
    try {
      const chatResponse = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene: 'search', payload: { query: text } }),
        signal: AbortSignal.timeout(15000),
      });
      if (!chatResponse.ok) throw new Error('chat ' + chatResponse.status);
      const ai = await chatResponse.json();
      const params = new URLSearchParams({ limit: '6' });
      if (ai.category) params.set('category', ai.category);
      if (ai.keyword) params.set('q', ai.keyword);
      if (ai.minPrice > 0) params.set('minPrice', String(ai.minPrice));
      if (ai.maxPrice > 0) params.set('maxPrice', String(ai.maxPrice));
      const itemsResponse = await fetch('/api/items?' + params.toString(), { signal: AbortSignal.timeout(10000) });
      if (!itemsResponse.ok) throw new Error('items ' + itemsResponse.status);
      const items = await itemsResponse.json();
      setProvider(ai.provider || 'unknown');
      renderAi(text, ai, Array.isArray(items) ? items : []);
    } catch (error) {
      setProvider('unknown');
      renderAi(
        text,
        { category: 'digital', keyword: '降噪耳机', minPrice: 0, maxPrice: 1000, provider: 'fallback' },
        [{ title: '索尼 WH-1000XM4 降噪耳机', price: 980, cover: '🎧', status: 'available' }],
        true,
      );
    } finally {
      aiBusy = false;
      aiSubmit.disabled = false;
      aiSubmit.textContent = '✨ 用 AI 理解';
    }
  }

  aiForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void runAiSearch(aiQuery.value);
  });

  $$('.ai-suggests button').forEach((button) => {
    button.addEventListener('click', () => {
      aiQuery.value = button.dataset.q;
      void runAiSearch(button.dataset.q);
    });
  });

  function enterStage4() {
    if (aiRan) return;
    aiRan = true;
    setTimeout(() => {
      if (stage === 4) void runAiSearch(aiQuery.value || '1000 以内的降噪耳机');
    }, 350);
  }

  /* ---------------- stage 5: chat retrospective ---------------- */
  function enterStage5() {
    const board = $('#chatBoard');
    if (board) board.scrollTop = 0;
    $$('.chat-item').forEach((item, index) => item.style.setProperty('--i', index));
  }

  /* ---------------- boot ---------------- */
  const initialHash = /^#stage([1-5])$/.exec(location.hash || '');
  go(initialHash ? Number(initialHash[1]) : 1);
})();
