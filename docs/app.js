(function () {
  'use strict';

  const DB_KEY = 'mess_ui_db_v1';
  const SESSION_KEY = 'mess_ui_session_v1';

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(iso, days) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function nowTimestamp() {
    const d = new Date();
    const datePart = todayISO();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${datePart} ${hh}:${mi}:${ss}`;
  }

  function formatMoney(val) {
    const num = Number(val);
    return Number.isFinite(num) ? num.toFixed(2) : '0.00';
  }

  function buildSeedData() {
    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const expiry = addDaysISO(today, 7);
    const stamp = `${today} 09:30:00`;

    return {
      admins: [
        { admin_id: 1, username: 'admin', password: 'admin123' }
      ],
      students: [
        {
          student_id: 1,
          name: 'Rahim Ahmed',
          email: 'student@mess.local',
          phone: '01711000000',
          room_no: '204',
          password: 'student123',
          balance: 2500.0
        }
      ],
      meal_packages: [
        { package_id: 1, package_name: 'Weekly Standard', meal_count: 21, price: 1400.0, validity_days: 7 },
        { package_id: 2, package_name: 'Monthly Full', meal_count: 90, price: 5200.0, validity_days: 30 },
        { package_id: 3, package_name: 'Lunch Plan', meal_count: 30, price: 1950.0, validity_days: 30 }
      ],
      subscriptions: [
        {
          subscription_id: 1,
          student_id: 1,
          package_id: 1,
          meals_remaining: 17,
          purchase_date: today,
          expiry_date: expiry,
          status: 'active'
        }
      ],
      payments: [
        {
          payment_id: 1,
          student_id: 1,
          amount: 2500.0,
          method: 'bKash',
          transaction_id: 'BKX90412',
          status: 'approved',
          payment_date: stamp
        },
        {
          payment_id: 2,
          student_id: 1,
          amount: 1500.0,
          method: 'Nagad',
          transaction_id: 'NGD55320',
          status: 'pending',
          payment_date: stamp
        }
      ],
      meal_planner: [
        { student_id: 1, date: today, breakfast: 1, lunch: 1, dinner: 1 },
        { student_id: 1, date: tomorrow, breakfast: 1, lunch: 1, dinner: 0 }
      ],
      daily_menu: [
        {
          date: today,
          breakfast: 'Paratha, Omelette, Tea',
          lunch: 'Plain Rice, Chicken Curry, Dal, Salad',
          dinner: 'Khichuri, Beef Bhuna, Egg'
        },
        {
          date: tomorrow,
          breakfast: 'Bread, Boiled Egg, Banana, Tea',
          lunch: 'Rice, Rui Fish Curry, Mixed Veg, Dal',
          dinner: 'Roti, Chicken Roast, Salad'
        }
      ],
      meal_ratings: [
        {
          rating_id: 1,
          student_id: 1,
          date: today,
          meal_type: 'lunch',
          rating: 5,
          comment: 'Fresh and well cooked.'
        }
      ]
    };
  }

  let memoryDB = null;
  let memorySession = {};

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.meal_packages)) {
          return parsed;
        }
      }
      const seeded = buildSeedData();
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    } catch (_) {
      if (!memoryDB) memoryDB = buildSeedData();
      return memoryDB;
    }
  }

  function saveDB(db) {
    memoryDB = db;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (_) {
      // Fallback to in-memory state if storage is unavailable.
    }
  }

  function resetDB() {
    const fresh = buildSeedData();
    saveDB(fresh);
    saveSession({});
    return fresh;
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (_) {
      return memorySession;
    }
  }

  function saveSession(session) {
    memorySession = session;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_) {
      // Fallback to in-memory session.
    }
  }

  function nextId(list, key) {
    let max = 0;
    for (const item of list) {
      const val = Number(item[key]) || 0;
      if (val > max) max = val;
    }
    return max + 1;
  }

  function el(tag, props, text) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === null || v === undefined) continue;
        if (k === 'className') node.className = v;
        else if (k === 'dataset') {
          for (const [dk, dv] of Object.entries(v)) {
            node.dataset[dk] = dv;
          }
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function showMessage(container, text, kind) {
    if (!container) return;
    container.textContent = text || '';
    container.hidden = !text;
    container.className = 'msg';
    if (kind === 'error') container.classList.add('msg-error');
    else if (kind === 'ok') container.classList.add('msg-ok');
  }

  function renderEmptyRow(tbody, colCount, message) {
    tbody.replaceChildren();
    const tr = el('tr');
    const td = el('td', { colspan: colCount, className: 'empty-cell muted' }, message);
    tr.append(td);
    tbody.append(tr);
  }

  function initNavbar() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    const inner = header.querySelector('.header-inner');
    const menu = header.querySelector('.site-menu');
    const menuBtn = header.querySelector('.menu-button');
    if (!inner || !menu) return;

    const currentPage = document.body.dataset.nav || '';
    if (currentPage) {
      menu.querySelectorAll('a[data-nav-key]').forEach((link) => {
        if (link.dataset.navKey === currentPage) {
          link.setAttribute('aria-current', 'page');
        }
      });
    }

    const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

    if (!supportsPopover && menuBtn) {
      menuBtn.addEventListener('click', () => {
        const isOpen = menu.classList.toggle(':popover-open');
        menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    let wasWide = null;
    const syncLayout = () => {
      if (wasWide === false && header.getBoundingClientRect().width <= (header._lastWidth || 0)) {
        // Still allow re-check if menu hasn't grown; only skip redundant shrink checks.
      }
      header._lastWidth = header.getBoundingClientRect().width;

      const wasOpen = supportsPopover && menu.matches(':popover-open');
      header.classList.add('is-measuring', 'is-wide');
      menu.removeAttribute('popover');

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      header.classList.toggle('is-wide', fits);
      if (fits) {
        menu.removeAttribute('popover');
        menu.classList.remove(':popover-open');
      } else {
        menu.setAttribute('popover', 'auto');
        if (wasOpen && supportsPopover) {
          try {
            menu.showPopover();
          } catch (_) {
            // Ignore if already open.
          }
        }
      }

      wasWide = fits;
      requestAnimationFrame(() => header.classList.remove('is-measuring'));
    };

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(syncLayout);
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener('resize', syncLayout);
    }
    syncLayout();

    document.querySelectorAll('[data-logout]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const scope = link.dataset.logout;
        const session = loadSession();
        if (scope === 'student') delete session.sid;
        else if (scope === 'admin') delete session.aid;
        else {
          delete session.sid;
          delete session.aid;
        }
        saveSession(session);
        window.location.href = link.getAttribute('href') || 'index.html';
      });
    });
  }

  function initPasswordToggles() {
    document.querySelectorAll('.toggle-password').forEach((btn) => {
      const targetId = btn.dataset.target;
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      btn.addEventListener('click', () => {
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.setAttribute('aria-pressed', showing ? 'false' : 'true');
        btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
        btn.textContent = showing ? 'Show' : 'Hide';
      });
    });
  }

  function initFormValidation() {
    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();
    let announceTimer = null;
    let announcedField = null;

    const announcer = el('div', { 'aria-live': 'polite', className: 'visually-hidden' });
    document.body.append(announcer);

    const linkError = (input, shown) => {
      const errorId = input.dataset.error;
      if (!errorId) return;
      const ids = (input.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
      else input.removeAttribute('aria-describedby');
    };

    const announceError = (input) => {
      const errorId = input.dataset.error;
      const errorEl = errorId ? document.getElementById(errorId) : null;
      if (!errorEl) return;
      const label = input.labels && input.labels[0] ? `${input.labels[0].textContent.trim()}: ` : '';
      clearTimeout(announceTimer);
      announcer.textContent = '';
      announcedField = input;
      announceTimer = setTimeout(() => {
        announcer.textContent = label + errorEl.textContent.trim();
      }, 450);
    };

    const syncAria = (input, shouldAnnounce) => {
      if (!input || !input.matches || !input.matches('input, select, textarea')) return;
      const invalid = supportsUserInvalid
        ? input.matches(':user-invalid')
        : input.classList.contains('user-invalid-fallback');
      if (invalid) {
        if (shouldAnnounce && !announced.has(input)) {
          announceError(input);
          announced.add(input);
        }
        input.setAttribute('aria-invalid', 'true');
        linkError(input, true);
        flagged.add(input);
      } else if (flagged.has(input) || input.getAttribute('aria-invalid') !== 'true') {
        input.setAttribute('aria-invalid', 'false');
        linkError(input, false);
        flagged.delete(input);
        announced.delete(input);
        if (announcedField === input) {
          clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    document.querySelectorAll('input, select, textarea').forEach((ctrl) => {
      if (!ctrl.hasAttribute('aria-invalid')) ctrl.setAttribute('aria-invalid', 'false');
    });

    if (!supportsUserInvalid) {
      const updateFallback = (input) => {
        const valid = input.validity.valid;
        input.classList.toggle('user-invalid-fallback', !valid);
        input.classList.toggle('user-valid-fallback', valid);
        syncAria(input, !valid);
      };

      document.addEventListener('blur', (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted) updateFallback(input);
      }, true);

      document.addEventListener('input', (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        dirtyState.set(input, state);
        if (state.hasBlurred) updateFallback(input);
      });

      document.addEventListener('invalid', (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
        announced.add(input);
        updateFallback(input);
      }, true);

      document.addEventListener('reset', (e) => {
        const controls = e.target.elements || [];
        for (const ctrl of controls) {
          dirtyState.delete(ctrl);
          ctrl.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          syncAria(ctrl, false);
        }
      }, true);
    } else {
      document.addEventListener('blur', (e) => syncAria(e.target, true), true);
      document.addEventListener('input', (e) => {
        if (e.target.hasAttribute && e.target.hasAttribute('aria-invalid')) syncAria(e.target, false);
      });
      document.addEventListener('change', (e) => syncAria(e.target, true), true);
      document.addEventListener('invalid', (e) => {
        announced.add(e.target);
        syncAria(e.target, false);
      }, true);
      document.addEventListener('reset', (e) => {
        setTimeout(() => {
          [...e.target.elements].forEach((ctrl) => syncAria(ctrl, false));
        });
      }, true);
    }
  }

  let confirmDialogEl = null;
  function confirmAction(titleText, bodyText, confirmLabel) {
    if (!confirmDialogEl) {
      confirmDialogEl = el('dialog', { id: 'confirm-dialog', 'aria-labelledby': 'confirm-title' });
      const title = el('h1', { id: 'confirm-title' });
      const desc = el('p', { id: 'confirm-desc' });
      const form = el('form', { method: 'dialog', className: 'dialog-actions' });
      const cancelBtn = el('button', { type: 'submit', value: 'cancel', className: 'btn-secondary', autofocus: '' }, 'Cancel');
      const okBtn = el('button', { type: 'submit', value: 'confirm', className: 'btn-danger', id: 'confirm-ok-btn' }, 'Delete');
      form.append(cancelBtn, okBtn);
      confirmDialogEl.append(title, desc, form);
      document.body.append(confirmDialogEl);
    }

    confirmDialogEl.querySelector('#confirm-title').textContent = titleText;
    confirmDialogEl.querySelector('#confirm-desc').textContent = bodyText;
    confirmDialogEl.querySelector('#confirm-ok-btn').textContent = confirmLabel || 'Confirm';

    if (typeof confirmDialogEl.showModal !== 'function') {
      return Promise.resolve(window.confirm(bodyText));
    }

    return new Promise((resolve) => {
      const onClose = () => {
        const result = confirmDialogEl.returnValue === 'confirm';
        confirmDialogEl.returnValue = '';
        confirmDialogEl.removeEventListener('close', onClose);
        resolve(result);
      };
      confirmDialogEl.addEventListener('close', onClose);
      confirmDialogEl.showModal();
    });
  }

  function requireStudent() {
    const db = loadDB();
    const session = loadSession();
    const student = db.students.find((s) => s.student_id === session.sid);
    if (!student) {
      window.location.replace('login.html');
      return null;
    }
    return { db, session, student };
  }

  function requireAdmin() {
    const db = loadDB();
    const session = loadSession();
    const admin = db.admins.find((a) => a.admin_id === session.aid);
    if (!admin) {
      window.location.replace('login.html');
      return null;
    }
    return { db, session, admin };
  }

  function initHomePage() {
    const msgEl = document.getElementById('page-msg');
    const resetBtn = document.getElementById('reset-demo-btn');
    const sessionInfo = document.getElementById('session-info');

    const renderStatus = () => {
      const db = loadDB();
      const session = loadSession();
      const student = db.students.find((s) => s.student_id === session.sid);
      const admin = db.admins.find((a) => a.admin_id === session.aid);
      sessionInfo.replaceChildren();
      if (student || admin) {
        const p = el('p', { className: 'muted' }, 'Active session: ');
        if (student) {
          p.append(el('a', { href: 'dashboard.html' }, `Student (${student.name})`));
        }
        if (student && admin) {
          p.append(' · ');
        }
        if (admin) {
          p.append(el('a', { href: 'admin/index.html' }, `Admin (${admin.username})`));
        }
        sessionInfo.append(p);
      }
    };

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        resetDB();
        renderStatus();
        showMessage(msgEl, 'Demo data restored to defaults.', 'ok');
      });
    }
    renderStatus();
  }

  function initStudentLoginPage() {
    const form = document.getElementById('student-login-form');
    const msgEl = document.getElementById('page-msg');
    const fillBtn = document.getElementById('fill-demo-student');
    const emailInput = document.getElementById('email');
    const passInput = document.getElementById('password');

    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
      showMessage(msgEl, 'Registration successful! Please log in.', 'ok');
    }

    if (fillBtn) {
      fillBtn.addEventListener('click', () => {
        emailInput.value = 'student@mess.local';
        passInput.value = 'student123';
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const db = loadDB();
      const email = emailInput.value.trim().toLowerCase();
      const pass = passInput.value;
      const match = db.students.find(
        (s) => s.email.toLowerCase() === email && s.password === pass
      );
      if (!match) {
        showMessage(msgEl, 'Wrong email or password.', 'error');
        return;
      }
      const session = loadSession();
      session.sid = match.student_id;
      saveSession(session);
      window.location.href = 'dashboard.html';
    });
  }

  function initRegisterPage() {
    const form = document.getElementById('register-form');
    const msgEl = document.getElementById('page-msg');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const db = loadDB();
      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const room = document.getElementById('room').value.trim();
      const password = document.getElementById('password').value;

      if (db.students.some((s) => s.email.toLowerCase() === email.toLowerCase())) {
        showMessage(msgEl, 'Email already registered.', 'error');
        return;
      }

      db.students.push({
        student_id: nextId(db.students, 'student_id'),
        name,
        email,
        phone,
        room_no: room,
        password,
        balance: 0.0
      });
      saveDB(db);
      window.location.href = 'login.html?registered=1';
    });
  }

  function initStudentDashboardPage() {
    const ctx = requireStudent();
    if (!ctx) return;
    const { db, student } = ctx;

    const heading = document.getElementById('welcome-heading');
    const summaryBox = document.getElementById('student-summary');
    const msgEl = document.getElementById('page-msg');
    const addMoneyForm = document.getElementById('add-money-form');
    const subsBody = document.getElementById('subs-body');
    const paymentsBody = document.getElementById('payments-body');

    const render = () => {
      heading.textContent = `Welcome, ${student.name}`;
      summaryBox.replaceChildren(
        'Room: ',
        el('strong', null, student.room_no || 'N/A'),
        ' | Balance: ',
        el('strong', null, formatMoney(student.balance))
      );

      const activeSubs = db.subscriptions
        .filter((s) => s.student_id === student.student_id && s.status === 'active')
        .sort((a, b) => b.subscription_id - a.subscription_id);

      subsBody.replaceChildren();
      if (!activeSubs.length) {
        renderEmptyRow(subsBody, 3, 'No active packages yet.');
      } else {
        for (const sub of activeSubs) {
          const pkg = db.meal_packages.find((p) => p.package_id === sub.package_id);
          const tr = el('tr');
          tr.append(
            el('td', { dataset: { label: 'Package' } }, pkg ? pkg.package_name : 'Unknown'),
            el('td', { dataset: { label: 'Meals left' } }, sub.meals_remaining),
            el('td', { dataset: { label: 'Expiry' } }, sub.expiry_date)
          );
          subsBody.append(tr);
        }
      }

      const recentPays = db.payments
        .filter((p) => p.student_id === student.student_id)
        .sort((a, b) => b.payment_id - a.payment_id)
        .slice(0, 10);

      paymentsBody.replaceChildren();
      if (!recentPays.length) {
        renderEmptyRow(paymentsBody, 4, 'No payment requests yet.');
      } else {
        for (const pay of recentPays) {
          const tr = el('tr');
          const statusTd = el('td', { dataset: { label: 'Status' } });
          statusTd.append(el('span', { className: `badge badge-${pay.status}` }, pay.status));
          tr.append(
            el('td', { dataset: { label: 'Date' } }, pay.payment_date),
            el('td', { dataset: { label: 'Amount' } }, formatMoney(pay.amount)),
            el('td', { dataset: { label: 'Method' } }, pay.method),
            statusTd
          );
          paymentsBody.append(tr);
        }
      }
    };

    addMoneyForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!addMoneyForm.reportValidity()) return;
      const amount = Number(document.getElementById('amount').value);
      const method = document.getElementById('method').value;
      const txn = document.getElementById('txn').value.trim();
      if (!Number.isFinite(amount) || amount <= 0) {
        showMessage(msgEl, 'Please enter a valid positive amount.', 'error');
        return;
      }

      db.payments.push({
        payment_id: nextId(db.payments, 'payment_id'),
        student_id: student.student_id,
        amount,
        method,
        transaction_id: txn,
        status: 'pending',
        payment_date: nowTimestamp()
      });
      saveDB(db);
      addMoneyForm.reset();
      showMessage(msgEl, 'Request sent. Balance updates after admin approval.', 'ok');
      render();
    });

    render();
  }

  function initStudentPackagesPage() {
    const ctx = requireStudent();
    if (!ctx) return;
    const { db, student } = ctx;

    const balanceBox = document.getElementById('balance-box');
    const msgEl = document.getElementById('page-msg');
    const tbody = document.getElementById('packages-body');

    const render = () => {
      balanceBox.replaceChildren(
        'Available Balance: ',
        el('strong', null, formatMoney(student.balance))
      );

      tbody.replaceChildren();
      if (!db.meal_packages.length) {
        renderEmptyRow(tbody, 5, 'No meal packages available.');
        return;
      }

      for (const pkg of db.meal_packages) {
        const tr = el('tr');
        const actionTd = el('td', { dataset: { label: 'Action' } });
        const buyBtn = el('button', { type: 'button', className: 'btn-compact' }, 'Buy');
        buyBtn.addEventListener('click', () => {
          if (Number(student.balance) < Number(pkg.price)) {
            showMessage(msgEl, 'Not enough balance. Add money on the dashboard.', 'error');
            return;
          }
          student.balance = Number(student.balance) - Number(pkg.price);
          const today = todayISO();
          db.subscriptions.push({
            subscription_id: nextId(db.subscriptions, 'subscription_id'),
            student_id: student.student_id,
            package_id: pkg.package_id,
            meals_remaining: Number(pkg.meal_count),
            purchase_date: today,
            expiry_date: addDaysISO(today, Number(pkg.validity_days)),
            status: 'active'
          });
          saveDB(db);
          showMessage(msgEl, 'Package purchased!', 'ok');
          render();
        });
        actionTd.append(buyBtn);

        tr.append(
          el('td', { dataset: { label: 'Package' } }, pkg.package_name),
          el('td', { dataset: { label: 'Meals' } }, pkg.meal_count),
          el('td', { dataset: { label: 'Price' } }, formatMoney(pkg.price)),
          el('td', { dataset: { label: 'Valid (days)' } }, pkg.validity_days),
          actionTd
        );
        tbody.append(tr);
      }
    };

    render();
  }

  function initStudentPlannerPage() {
    const ctx = requireStudent();
    if (!ctx) return;
    const { db, student } = ctx;

    const form = document.getElementById('planner-form');
    const msgEl = document.getElementById('page-msg');
    const dateInput = document.getElementById('plan-date');
    const bInput = document.getElementById('plan-b');
    const lInput = document.getElementById('plan-l');
    const dInput = document.getElementById('plan-d');
    const tbody = document.getElementById('planner-body');

    const today = todayISO();
    dateInput.min = today;
    dateInput.value = today;

    const render = () => {
      const todayNow = todayISO();
      const rows = db.meal_planner
        .filter((r) => r.student_id === student.student_id && r.date >= todayNow)
        .sort((a, b) => a.date.localeCompare(b.date));

      tbody.replaceChildren();
      if (!rows.length) {
        renderEmptyRow(tbody, 4, 'No upcoming meals planned.');
        return;
      }

      for (const r of rows) {
        const tr = el('tr');
        tr.append(
          el('td', { dataset: { label: 'Date' } }, r.date),
          el('td', { dataset: { label: 'Breakfast' } }, r.breakfast ? 'Yes' : 'No'),
          el('td', { dataset: { label: 'Lunch' } }, r.lunch ? 'Yes' : 'No'),
          el('td', { dataset: { label: 'Dinner' } }, r.dinner ? 'Yes' : 'No')
        );
        tbody.append(tr);
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const date = dateInput.value;
      const b = bInput.checked ? 1 : 0;
      const l = lInput.checked ? 1 : 0;
      const d = dInput.checked ? 1 : 0;

      const existing = db.meal_planner.find(
        (r) => r.student_id === student.student_id && r.date === date
      );
      if (existing) {
        existing.breakfast = b;
        existing.lunch = l;
        existing.dinner = d;
      } else {
        db.meal_planner.push({
          student_id: student.student_id,
          date,
          breakfast: b,
          lunch: l,
          dinner: d
        });
      }
      saveDB(db);
      showMessage(msgEl, 'Saved.', 'ok');
      render();
    });

    render();
  }

  function initStudentMenuPage() {
    const ctx = requireStudent();
    if (!ctx) return;
    const { db, student } = ctx;

    const msgEl = document.getElementById('page-msg');
    const dateInput = document.getElementById('menu-date');
    const menuBox = document.getElementById('menu-box');
    const rateHeading = document.getElementById('rate-heading');
    const rateForm = document.getElementById('rate-form');
    const ratingsBody = document.getElementById('ratings-body');

    const params = new URLSearchParams(window.location.search);
    const selectedDate = params.get('date') || todayISO();
    dateInput.value = selectedDate;
    rateHeading.textContent = `Rate a meal (${selectedDate})`;

    const entry = db.daily_menu.find((m) => m.date === selectedDate);
    menuBox.replaceChildren();
    if (entry) {
      const list = el('div');
      const p1 = el('p');
      p1.append(el('strong', null, 'Breakfast: '), entry.breakfast || '—');
      const p2 = el('p');
      p2.append(el('strong', null, 'Lunch: '), entry.lunch || '—');
      const p3 = el('p');
      p3.append(el('strong', null, 'Dinner: '), entry.dinner || '—');
      list.append(p1, p2, p3);
      menuBox.append(list);
    } else {
      menuBox.textContent = 'No menu for this date.';
    }

    const renderRatings = () => {
      const items = db.meal_ratings
        .filter((r) => r.date === selectedDate)
        .sort((a, b) => b.rating_id - a.rating_id);

      ratingsBody.replaceChildren();
      if (!items.length) {
        renderEmptyRow(ratingsBody, 4, 'No ratings submitted for this date yet.');
        return;
      }
      for (const item of items) {
        const st = db.students.find((s) => s.student_id === item.student_id);
        const tr = el('tr');
        tr.append(
          el('td', { dataset: { label: 'Student' } }, st ? st.name : 'Student'),
          el('td', { dataset: { label: 'Meal' } }, item.meal_type),
          el('td', { dataset: { label: 'Rating' } }, `${item.rating} / 5`),
          el('td', { dataset: { label: 'Comment' } }, item.comment || '—')
        );
        ratingsBody.append(tr);
      }
    };

    rateForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!rateForm.reportValidity()) return;
      const mealType = document.getElementById('meal-type').value;
      const rating = Number(document.getElementById('meal-rating').value);
      const comment = document.getElementById('meal-comment').value.trim();

      db.meal_ratings.push({
        rating_id: nextId(db.meal_ratings, 'rating_id'),
        student_id: student.student_id,
        date: selectedDate,
        meal_type: mealType,
        rating,
        comment
      });
      saveDB(db);
      rateForm.reset();
      showMessage(msgEl, 'Thanks for your rating!', 'ok');
      renderRatings();
    });

    renderRatings();
  }

  function initLogoutPage() {
    const session = loadSession();
    delete session.sid;
    delete session.aid;
    saveSession(session);
    window.location.replace('index.html');
  }

  function initAdminLoginPage() {
    const form = document.getElementById('admin-login-form');
    const msgEl = document.getElementById('page-msg');
    const fillBtn = document.getElementById('fill-demo-admin');
    const userInput = document.getElementById('username');
    const passInput = document.getElementById('password');

    if (fillBtn) {
      fillBtn.addEventListener('click', () => {
        userInput.value = 'admin';
        passInput.value = 'admin123';
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const db = loadDB();
      const username = userInput.value.trim();
      const password = passInput.value;
      const match = db.admins.find(
        (a) => a.username === username && a.password === password
      );
      if (!match) {
        showMessage(msgEl, 'Wrong username or password.', 'error');
        return;
      }
      const session = loadSession();
      session.aid = match.admin_id;
      saveSession(session);
      window.location.href = 'index.html';
    });
  }

  function initAdminStudentsPage() {
    const ctx = requireAdmin();
    if (!ctx) return;
    const { db, session } = ctx;

    const msgEl = document.getElementById('page-msg');
    const tbody = document.getElementById('students-body');

    const render = () => {
      const students = [...db.students].sort((a, b) => b.student_id - a.student_id);
      tbody.replaceChildren();
      if (!students.length) {
        renderEmptyRow(tbody, 7, 'No registered students.');
        return;
      }

      for (const s of students) {
        const tr = el('tr');
        const actionTd = el('td', { dataset: { label: 'Action' } });
        const delBtn = el('button', { type: 'button', className: 'btn-danger btn-compact' }, 'Delete');
        delBtn.addEventListener('click', async () => {
          const ok = await confirmAction(
            'Delete student?',
            `Remove ${s.name} (${s.email}) and their related records?`,
            'Delete student'
          );
          if (!ok) return;

          db.students = db.students.filter((item) => item.student_id !== s.student_id);
          db.subscriptions = db.subscriptions.filter((item) => item.student_id !== s.student_id);
          db.payments = db.payments.filter((item) => item.student_id !== s.student_id);
          db.meal_planner = db.meal_planner.filter((item) => item.student_id !== s.student_id);
          db.meal_ratings = db.meal_ratings.filter((item) => item.student_id !== s.student_id);
          if (session.sid === s.student_id) {
            delete session.sid;
            saveSession(session);
          }
          saveDB(db);
          showMessage(msgEl, `Deleted student ${s.name}.`, 'ok');
          render();
        });
        actionTd.append(delBtn);

        tr.append(
          el('td', { dataset: { label: 'ID' } }, s.student_id),
          el('td', { dataset: { label: 'Name' } }, s.name),
          el('td', { dataset: { label: 'Email' } }, s.email),
          el('td', { dataset: { label: 'Phone' } }, s.phone || '—'),
          el('td', { dataset: { label: 'Room' } }, s.room_no || '—'),
          el('td', { dataset: { label: 'Balance' } }, formatMoney(s.balance)),
          actionTd
        );
        tbody.append(tr);
      }
    };

    render();
  }

  function initAdminPaymentsPage() {
    const ctx = requireAdmin();
    if (!ctx) return;
    const { db } = ctx;

    const msgEl = document.getElementById('page-msg');
    const tbody = document.getElementById('payments-body');

    const render = () => {
      const payments = [...db.payments].sort((a, b) => b.payment_id - a.payment_id);
      tbody.replaceChildren();
      if (!payments.length) {
        renderEmptyRow(tbody, 6, 'No payment requests yet.');
        return;
      }

      for (const p of payments) {
        const student = db.students.find((s) => s.student_id === p.student_id);
        const tr = el('tr');
        const statusTd = el('td', { dataset: { label: 'Status' } });
        statusTd.append(el('span', { className: `badge badge-${p.status}` }, p.status));

        const actionTd = el('td', { dataset: { label: 'Action' } });
        if (p.status === 'pending') {
          const wrap = el('div', { className: 'actions-inline' });
          const okBtn = el('button', { type: 'button', className: 'btn-compact' }, 'Approve');
          const noBtn = el('button', { type: 'button', className: 'btn-danger btn-compact' }, 'Reject');

          okBtn.addEventListener('click', () => {
            p.status = 'approved';
            if (student) {
              student.balance = Number(student.balance) + Number(p.amount);
            }
            saveDB(db);
            showMessage(msgEl, `Approved payment #${p.payment_id}.`, 'ok');
            render();
          });

          noBtn.addEventListener('click', () => {
            p.status = 'rejected';
            saveDB(db);
            showMessage(msgEl, `Rejected payment #${p.payment_id}.`, 'ok');
            render();
          });

          wrap.append(okBtn, noBtn);
          actionTd.append(wrap);
        } else {
          actionTd.append(el('span', { className: 'muted' }, '—'));
        }

        tr.append(
          el('td', { dataset: { label: 'Student' } }, student ? student.name : 'Unknown'),
          el('td', { dataset: { label: 'Amount' } }, formatMoney(p.amount)),
          el('td', { dataset: { label: 'Method' } }, p.method),
          el('td', { dataset: { label: 'Txn ID' } }, p.transaction_id || '—'),
          statusTd,
          actionTd
        );
        tbody.append(tr);
      }
    };

    render();
  }

  function initAdminPackagesPage() {
    const ctx = requireAdmin();
    if (!ctx) return;
    const { db } = ctx;

    const msgEl = document.getElementById('page-msg');
    const form = document.getElementById('add-package-form');
    const tbody = document.getElementById('packages-body');

    const render = () => {
      tbody.replaceChildren();
      if (!db.meal_packages.length) {
        renderEmptyRow(tbody, 5, 'No meal packages configured.');
        return;
      }

      for (const pkg of db.meal_packages) {
        const tr = el('tr');
        const actionTd = el('td', { dataset: { label: 'Action' } });
        const delBtn = el('button', { type: 'button', className: 'btn-danger btn-compact' }, 'Delete');
        delBtn.addEventListener('click', async () => {
          const inUse = db.subscriptions.some((sub) => sub.package_id === pkg.package_id);
          if (inUse) {
            showMessage(msgEl, 'Cannot delete: students have bought this package.', 'error');
            return;
          }
          const ok = await confirmAction(
            'Delete package?',
            `Remove "${pkg.package_name}" from available meal packages?`,
            'Delete package'
          );
          if (!ok) return;

          db.meal_packages = db.meal_packages.filter((p) => p.package_id !== pkg.package_id);
          saveDB(db);
          showMessage(msgEl, `Deleted "${pkg.package_name}".`, 'ok');
          render();
        });
        actionTd.append(delBtn);

        tr.append(
          el('td', { dataset: { label: 'Name' } }, pkg.package_name),
          el('td', { dataset: { label: 'Meals' } }, pkg.meal_count),
          el('td', { dataset: { label: 'Price' } }, formatMoney(pkg.price)),
          el('td', { dataset: { label: 'Days' } }, pkg.validity_days),
          actionTd
        );
        tbody.append(tr);
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const name = document.getElementById('pkg-name').value.trim();
      const meals = Number.parseInt(document.getElementById('pkg-meals').value, 10);
      const price = Number(document.getElementById('pkg-price').value);
      const days = Number.parseInt(document.getElementById('pkg-days').value, 10);

      if (!name || meals <= 0 || price <= 0 || days <= 0) {
        showMessage(msgEl, 'Please enter valid positive package details.', 'error');
        return;
      }

      db.meal_packages.push({
        package_id: nextId(db.meal_packages, 'package_id'),
        package_name: name,
        meal_count: meals,
        price,
        validity_days: days
      });
      saveDB(db);
      form.reset();
      showMessage(msgEl, `Package "${name}" added.`, 'ok');
      render();
    });

    render();
  }

  function initAdminMenuPage() {
    const ctx = requireAdmin();
    if (!ctx) return;
    const { db } = ctx;

    const msgEl = document.getElementById('page-msg');
    const form = document.getElementById('admin-menu-form');
    const dateInput = document.getElementById('menu-date');
    const bInput = document.getElementById('menu-b');
    const lInput = document.getElementById('menu-l');
    const dInput = document.getElementById('menu-d');
    const tbody = document.getElementById('menu-body');

    dateInput.value = todayISO();

    const render = () => {
      const menus = [...db.daily_menu]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 14);

      tbody.replaceChildren();
      if (!menus.length) {
        renderEmptyRow(tbody, 4, 'No menus saved yet.');
        return;
      }

      for (const m of menus) {
        const tr = el('tr');
        tr.append(
          el('td', { dataset: { label: 'Date' } }, m.date),
          el('td', { dataset: { label: 'Breakfast' } }, m.breakfast || '—'),
          el('td', { dataset: { label: 'Lunch' } }, m.lunch || '—'),
          el('td', { dataset: { label: 'Dinner' } }, m.dinner || '—')
        );
        tbody.append(tr);
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const date = dateInput.value;
      const breakfast = bInput.value.trim();
      const lunch = lInput.value.trim();
      const dinner = dInput.value.trim();

      const existing = db.daily_menu.find((m) => m.date === date);
      if (existing) {
        existing.breakfast = breakfast;
        existing.lunch = lunch;
        existing.dinner = dinner;
      } else {
        db.daily_menu.push({ date, breakfast, lunch, dinner });
      }
      saveDB(db);
      showMessage(msgEl, `Menu saved for ${date}.`, 'ok');
      render();
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initPasswordToggles();
    initFormValidation();

    const page = document.body.dataset.page;
    const handlers = {
      'home': initHomePage,
      'student-login': initStudentLoginPage,
      'register': initRegisterPage,
      'student-dashboard': initStudentDashboardPage,
      'student-packages': initStudentPackagesPage,
      'student-planner': initStudentPlannerPage,
      'student-menu': initStudentMenuPage,
      'logout': initLogoutPage,
      'admin-login': initAdminLoginPage,
      'admin-students': initAdminStudentsPage,
      'admin-payments': initAdminPaymentsPage,
      'admin-packages': initAdminPackagesPage,
      'admin-menu': initAdminMenuPage
    };

    if (page && handlers[page]) {
      handlers[page]();
    }
  });
})();
