(function (root) {
  'use strict';

  const STORAGE_KEY = 'luma_tasks_state_v1';
  const TODAY_ISO = '2026-12-17'; // shortcut: pinned to prototype date, switch to live local date when shipping

  const DEFAULT_TASKS = [
    { id: 't1', title: 'Review Q4 product roadmap', description: '', category: 'Work', priority: 'High', date: '2026-12-17', time: '10:30', remind: true, completed: false },
    { id: 't2', title: 'Read Chapter 4: Cognitive Load', description: '', category: 'Study', priority: 'Medium', date: '2026-12-17', time: '13:15', remind: true, completed: false },
    { id: 't3', title: 'Pick up oat milk & matcha', description: '', category: 'Personal', priority: 'Low', date: '2026-12-17', time: '17:30', remind: false, completed: false },
    { id: 't4', title: 'Submit mobile prototype deck', description: '', category: 'Work', priority: 'High', date: '2026-12-18', time: '11:00', remind: true, completed: false },
    { id: 't5', title: 'Renew studio desk plant soil', description: '', category: 'Others', priority: 'Medium', date: '2026-12-19', time: '15:00', remind: false, completed: false },
    { id: 't6', title: 'Morning stretch & journaling', description: '', category: 'Personal', priority: 'Low', date: '2026-12-17', time: '08:00', remind: false, completed: true },
    { id: 't7', title: 'Sync with design systems team', description: '', category: 'Work', priority: 'Medium', date: '2026-12-17', time: '09:15', remind: true, completed: true },
    { id: 't8', title: 'Flashcards: Interaction Patterns', description: '', category: 'Study', priority: 'Low', date: '2026-12-17', time: '09:45', remind: false, completed: true },
  ];

  const DEFAULT_SETTINGS = {
    reminders: true,
    morningSummary: true,
    compactCards: false,
    haptics: true,
  };

  const CATEGORY_STYLES = {
    Work: 'bg-primary-container text-on-primary-container',
    Personal: 'bg-primary-container text-on-primary-container',
    Study: 'bg-secondary-container text-on-secondary-container',
    Others: 'bg-success-container text-on-success-container',
  };

  const PRIORITY_STYLES = {
    High: { pill: 'bg-error-container text-on-error-container', dot: 'bg-error' },
    Medium: { pill: 'bg-warning-container text-on-warning-container', dot: 'bg-warning' },
    Low: { pill: 'bg-success-container text-on-success-container', dot: 'bg-success' },
  };

  function cloneDefaults() {
    return {
      tasks: DEFAULT_TASKS.map((t) => ({ ...t })),
      settings: { ...DEFAULT_SETTINGS },
    };
  }

  function loadState(storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return cloneDefaults();
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw);
      return {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : cloneDefaults().tasks,
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      };
    } catch {
      return cloneDefaults();
    }
  }

  function saveState(state, storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function addTask(state, input) {
    const title = String(input.title || '').trim();
    if (!title) return { ok: false, error: 'Please enter a task title.' };
    const task = {
      id: 't' + Date.now() + Math.random().toString(36).slice(2, 6),
      title,
      description: String(input.description || '').trim(),
      category: ['Personal', 'Study', 'Work', 'Others'].includes(input.category) ? input.category : 'Others',
      priority: ['Low', 'Medium', 'High'].includes(input.priority) ? input.priority : 'Medium',
      date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : TODAY_ISO,
      time: /^\d{2}:\d{2}$/.test(input.time || '') ? input.time : '09:00',
      remind: Boolean(input.remind),
      completed: false,
    };
    return { ok: true, task, state: { ...state, tasks: [task, ...state.tasks] } };
  }

  function toggleTask(state, id) {
    return {
      ...state,
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    };
  }

  function toggleSetting(state, key) {
    if (!(key in DEFAULT_SETTINGS)) return state;
    return {
      ...state,
      settings: { ...state.settings, [key]: !state.settings[key] },
    };
  }

  function filterTasks(tasks, filter, category) {
    return tasks.filter((t) => {
      if (category && t.category !== category) return false;
      if (filter === 'today') return t.date === TODAY_ISO;
      if (filter === 'upcoming') return t.date > TODAY_ISO && !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    });
  }

  function getCategoryCounts(tasks) {
    const counts = { Personal: 0, Study: 0, Work: 0, Others: 0 };
    tasks.forEach((t) => {
      if (t.category in counts) counts[t.category] += 1;
    });
    return counts;
  }

  function formatTime12h(hhmm) {
    const [hStr, mStr] = String(hhmm || '09:00').split(':');
    const h = Number(hStr);
    const m = mStr || '00';
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${suffix}`;
  }

  function formatShortDate(iso) {
    if (iso === TODAY_ISO) return 'Today';
    const [y, m, d] = iso.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[m - 1]} ${d}`;
  }

  function getMonthGrid(year, monthIndex) {
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    return { firstDay, daysInMonth };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderTaskRow(task, options) {
    const showBadges = options && options.showBadges;
    const titleClass = task.completed ? 'text-on-surface-variant line-through' : 'text-on-surface';
    const checkedAttr = task.completed ? 'checked' : '';
    const catStyle = CATEGORY_STYLES[task.category] || CATEGORY_STYLES.Others;
    const prio = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium;
    const timeLabel = formatTime12h(task.time);
    const dateLabel = formatShortDate(task.date);

    const metaHtml = showBadges
      ? `<div class="flex flex-wrap items-center gap-gutter-sm">
           <span class="px-gutter-sm py-0.5 rounded-full ${catStyle} font-label text-label-sm">${escapeHtml(task.category)}</span>
           <span class="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full ${prio.pill} font-label text-label-sm">
             <span class="w-1.5 h-1.5 rounded-full ${prio.dot}"></span>${escapeHtml(task.priority)}
           </span>
           <span class="font-body text-body-sm text-on-surface-variant tabular-nums">${dateLabel}, ${timeLabel}</span>
         </div>`
      : `<span class="font-body text-body-sm text-on-surface-variant tabular-nums">${escapeHtml(task.category)} · ${timeLabel}</span>`;

    return `
      <article class="task-card glass-card rounded-md p-gutter-lg flex items-start justify-between gap-gutter-md transition-opacity duration-state-change">
        <label class="flex items-start gap-gutter-md min-w-0 flex-1 cursor-pointer select-none">
          <input type="checkbox" data-task-id="${escapeHtml(task.id)}" ${checkedAttr} class="sr-only peer task-check mt-0.5">
          <span class="neu-check-box w-6 h-6 shrink-0 rounded-full bg-surface flex items-center justify-center mt-0.5 transition-all duration-tap-feedback peer-checked:[&>span]:opacity-100">
            <span class="material-symbols-outlined text-on-success text-[15px] opacity-0 transition-opacity duration-tap-feedback">check</span>
          </span>
          <div class="min-w-0 flex flex-col gap-gutter-xs flex-1">
            <span class="task-title font-title text-title-md ${titleClass}">${escapeHtml(task.title)}</span>
            ${metaHtml}
          </div>
        </label>
      </article>`;
  }

  function renderNav(activePage) {
    const items = [
      { id: 'home', href: 'index.html', icon: 'home', label: 'Home' },
      { id: 'tasks', href: 'tasks.html', icon: 'check_circle', label: 'Tasks' },
      { id: 'calendar', href: 'calendar.html', icon: 'calendar_month', label: 'Calendar' },
      { id: 'profile', href: 'profile.html', icon: 'person', label: 'Profile' },
    ];
    const links = items.map((item) => {
      const active = item.id === activePage;
      const cls = active
        ? 'bg-primary-container/70 text-primary'
        : 'text-on-surface-variant hover:text-on-surface transition-colors';
      const fill = active ? `style="font-variation-settings: 'FILL' 1;"` : '';
      const current = active ? 'aria-current="page"' : '';
      return `<a href="${item.href}" ${current} class="flex flex-col items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md ${cls}">
        <span class="material-symbols-outlined text-[22px]" ${fill}>${item.icon}</span>
        <span class="font-label text-label-sm">${item.label}</span>
      </a>`;
    }).join('');
    return `<nav aria-label="Primary" class="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[358px] z-40 glass-nav rounded-xl px-gutter-md py-gutter-sm flex items-center justify-around">${links}</nav>`;
  }

  function applyBodyPrefs(state) {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('compact-cards', Boolean(state.settings.compactCards));
  }

  function initHome() {
    let state = loadState();
    applyBodyPrefs(state);

    const listEl = document.getElementById('today-task-list');
    const countEl = document.getElementById('progress-count');
    const subtitleEl = document.getElementById('progress-subtitle');
    const percentEl = document.getElementById('progress-percent');
    const ringEl = document.getElementById('progress-ring');
    const circumference = 201.06;

    function render() {
      const todayTasks = filterTasks(state.tasks, 'today');
      const completed = todayTasks.filter((t) => t.completed).length;
      const total = todayTasks.length;
      const remaining = total - completed;
      const pct = total ? Math.round((completed / total) * 100) : 0;

      countEl.textContent = `${completed}/${total}`;
      subtitleEl.textContent = `${remaining} ${remaining === 1 ? 'task' : 'tasks'} remaining`;
      percentEl.textContent = `${pct}%`;
      ringEl.style.strokeDashoffset = (circumference * (1 - pct / 100)).toFixed(2);

      const counts = getCategoryCounts(state.tasks);
      Object.entries(counts).forEach(([cat, val]) => {
        const el = document.querySelector(`[data-cat-count="${cat}"]`);
        if (el) el.textContent = String(val);
      });

      listEl.innerHTML = todayTasks.length
        ? todayTasks.map((t) => renderTaskRow(t, { showBadges: false })).join('')
        : '<div class="glass-card rounded-md p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">No tasks scheduled for today.</div>';
    }

    listEl.addEventListener('change', (e) => {
      const id = e.target && e.target.getAttribute('data-task-id');
      if (!id) return;
      state = toggleTask(state, id);
      saveState(state);
      render();
    });

    render();
  }

  function initTasks() {
    let state = loadState();
    applyBodyPrefs(state);

    const params = new URLSearchParams(window.location.search);
    let currentFilter = params.get('filter') || 'all';
    let currentCategory = params.get('category') || '';

    const tabs = document.querySelectorAll('.filter-tab');
    const listEl = document.getElementById('all-tasks-list');
    const summaryEl = document.getElementById('tasks-summary');
    const catBanner = document.getElementById('category-filter-banner');
    const catNameEl = document.getElementById('category-filter-name');
    const clearCatBtn = document.getElementById('clear-category-filter');

    function syncTabs() {
      tabs.forEach((t) => {
        const active = t.getAttribute('data-filter') === currentFilter;
        t.setAttribute('aria-selected', active ? 'true' : 'false');
        t.classList.toggle('neu-surface', active);
        t.classList.toggle('bg-surface-glass', active);
        t.classList.toggle('text-primary', active);
        t.classList.toggle('text-on-surface-variant', !active);
      });
    }

    function render() {
      const visible = filterTasks(state.tasks, currentFilter, currentCategory);
      const completedAll = state.tasks.filter((t) => t.completed).length;
      summaryEl.textContent = `${state.tasks.length} tasks · ${completedAll} completed`;

      if (currentCategory) {
        catBanner.hidden = false;
        catNameEl.textContent = currentCategory;
      } else {
        catBanner.hidden = true;
      }

      listEl.innerHTML = visible.length
        ? visible.map((t) => renderTaskRow(t, { showBadges: true })).join('')
        : '<div class="glass-card rounded-md p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">No matching tasks.</div>';
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        currentFilter = tab.getAttribute('data-filter');
        syncTabs();
        render();
      });
    });

    clearCatBtn.addEventListener('click', () => {
      currentCategory = '';
      render();
    });

    listEl.addEventListener('change', (e) => {
      const id = e.target && e.target.getAttribute('data-task-id');
      if (!id) return;
      state = toggleTask(state, id);
      saveState(state);
      render();
    });

    syncTabs();
    render();
  }

  function initAddTask() {
    let state = loadState();
    applyBodyPrefs(state);

    let selectedCat = 'Work';
    let selectedPrio = 'Medium';
    let remindOn = true;

    const catChips = document.querySelectorAll('.cat-chip');
    catChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        selectedCat = chip.getAttribute('data-cat');
        catChips.forEach((c) => {
          const active = c === chip;
          c.setAttribute('aria-pressed', active ? 'true' : 'false');
          c.classList.toggle('neu-primary', active);
          c.classList.toggle('bg-primary', active);
          c.classList.toggle('text-on-primary', active);
          c.classList.toggle('neu-surface', !active);
          c.classList.toggle('bg-surface', !active);
          c.classList.toggle('text-on-surface-variant', !active);
        });
      });
    });

    const prioChips = document.querySelectorAll('.prio-chip');
    prioChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        selectedPrio = chip.getAttribute('data-priority');
        prioChips.forEach((c) => {
          const active = c === chip;
          c.setAttribute('aria-pressed', active ? 'true' : 'false');
          c.classList.toggle('neu-surface', active);
          c.classList.toggle('bg-surface-glass', active);
          c.classList.toggle('text-primary', active);
          c.classList.toggle('text-on-surface-variant', !active);
        });
      });
    });

    const toggleBtn = document.getElementById('reminder-toggle');
    const thumb = document.getElementById('reminder-thumb');
    toggleBtn.addEventListener('click', () => {
      remindOn = !remindOn;
      toggleBtn.setAttribute('aria-checked', remindOn ? 'true' : 'false');
      toggleBtn.classList.toggle('bg-primary', remindOn);
      toggleBtn.classList.toggle('bg-surface', !remindOn);
      thumb.classList.toggle('translate-x-5', remindOn);
      thumb.classList.toggle('translate-x-0', !remindOn);
      thumb.classList.toggle('bg-on-primary', remindOn);
      thumb.classList.toggle('bg-surface-glass', !remindOn);
    });

    const form = document.getElementById('new-task-form');
    const errorEl = document.getElementById('task-error-msg');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = addTask(state, {
        title: document.getElementById('task-title-input').value,
        description: document.getElementById('task-desc-input').value,
        date: document.getElementById('task-date-input').value,
        time: document.getElementById('task-time-input').value,
        category: selectedCat,
        priority: selectedPrio,
        remind: remindOn,
      });
      if (!res.ok) {
        errorEl.textContent = res.error;
        errorEl.hidden = false;
        return;
      }
      saveState(res.state);
      window.location.href = 'tasks.html';
    });
  }

  function initCalendar() {
    let state = loadState();
    applyBodyPrefs(state);

    let viewYear = 2026;
    let viewMonth = 11; // December (0-indexed)
    let selectedIso = TODAY_ISO;

    const monthLabel = document.getElementById('calendar-month-label');
    const gridEl = document.getElementById('calendar-grid');
    const headingEl = document.getElementById('selected-day-heading');
    const countEl = document.getElementById('selected-day-count');
    const containerEl = document.getElementById('day-tasks-container');
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    function isoFor(y, m, d) {
      return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    function render() {
      monthLabel.textContent = `${monthNames[viewMonth]} ${viewYear}`;
      const { firstDay, daysInMonth } = getMonthGrid(viewYear, viewMonth);

      const tasksByDate = {};
      state.tasks.forEach((t) => {
        (tasksByDate[t.date] = tasksByDate[t.date] || []).push(t);
      });

      let html = '';
      for (let i = 0; i < firstDay; i += 1) {
        html += '<span aria-hidden="true"></span>';
      }
      for (let d = 1; d <= daysInMonth; d += 1) {
        const iso = isoFor(viewYear, viewMonth, d);
        const active = iso === selectedIso;
        const hasTasks = (tasksByDate[iso] || []).length > 0;
        const btnCls = active
          ? 'neu-primary bg-primary text-on-primary font-label text-label-lg'
          : 'text-on-surface font-body text-body-md hover:bg-surface-glass/60';
        const dotCls = active ? 'bg-on-primary' : 'bg-muted-purple';
        const dot = hasTasks ? `<span class="w-1.5 h-1.5 rounded-full ${dotCls} mt-0.5"></span>` : '';
        html += `<button type="button" data-iso="${iso}" aria-pressed="${active}" class="cal-day h-10 rounded-DEFAULT flex flex-col items-center justify-center tabular-nums ${btnCls}">${d}${dot}</button>`;
      }
      gridEl.innerHTML = html;

      const dayTasks = tasksByDate[selectedIso] || [];
      headingEl.textContent = `Tasks for ${formatShortDate(selectedIso) === 'Today' ? 'Dec 17' : formatShortDate(selectedIso)}`;
      countEl.textContent = `${dayTasks.length} scheduled`;
      containerEl.innerHTML = dayTasks.length
        ? dayTasks.map((t) => renderTaskRow(t, { showBadges: false })).join('')
        : '<div class="glass-card rounded-md p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">No tasks scheduled for this day.</div>';
    }

    document.getElementById('prev-month-btn').addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
      render();
    });

    document.getElementById('next-month-btn').addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
      render();
    });

    gridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.cal-day');
      if (!btn) return;
      selectedIso = btn.getAttribute('data-iso');
      render();
    });

    containerEl.addEventListener('change', (e) => {
      const id = e.target && e.target.getAttribute('data-task-id');
      if (!id) return;
      state = toggleTask(state, id);
      saveState(state);
      render();
    });

    render();
  }

  function initProfile() {
    let state = loadState();
    applyBodyPrefs(state);

    const completedEl = document.getElementById('stat-completed');
    completedEl.textContent = String(state.tasks.filter((t) => t.completed).length);

    function syncSwitches() {
      document.querySelectorAll('.neu-switch').forEach((btn) => {
        const key = btn.getAttribute('data-setting');
        const isOn = Boolean(state.settings[key]);
        const thumb = btn.querySelector('span');
        btn.setAttribute('aria-checked', isOn ? 'true' : 'false');
        btn.classList.toggle('bg-primary', isOn);
        btn.classList.toggle('bg-surface', !isOn);
        thumb.classList.toggle('translate-x-5', isOn);
        thumb.classList.toggle('translate-x-0', !isOn);
        thumb.classList.toggle('bg-on-primary', isOn);
        thumb.classList.toggle('bg-surface-glass', !isOn);
      });
    }

    document.querySelectorAll('.neu-switch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-setting');
        state = toggleSetting(state, key);
        saveState(state);
        applyBodyPrefs(state);
        syncSwitches();
      });
    });

    syncSwitches();
  }

  function boot() {
    if (typeof document === 'undefined') return;
    const page = document.body.getAttribute('data-page');
    const navSlot = document.getElementById('bottom-nav-slot');
    if (navSlot && page) navSlot.innerHTML = renderNav(page);
    if (page === 'home') initHome();
    else if (page === 'tasks') initTasks();
    else if (page === 'add-task') initAddTask();
    else if (page === 'calendar') initCalendar();
    else if (page === 'profile') initProfile();
  }

  const api = {
    TODAY_ISO,
    cloneDefaults,
    loadState,
    saveState,
    addTask,
    toggleTask,
    toggleSetting,
    filterTasks,
    getCategoryCounts,
    formatTime12h,
    formatShortDate,
    getMonthGrid,
    boot,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LumaApp = api;
    if (typeof document !== 'undefined') {
      document.addEventListener('DOMContentLoaded', boot);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
