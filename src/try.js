/* A guided test. Answers stay in this tab until the tester copies them. Nothing is sent. */
(() => {
  const TASKS = [
    {
      name: 'First call',
      ask: 'It is Monday morning. Which clinician would you contact first, and why?',
      right: (a) => /collier|serena/i.test(a),
    },
    {
      name: 'Missing course',
      ask: 'Harrison Blick logged 50 hours and needs 48. What is still missing?',
      right: (a) => /pain|opioid/i.test(a),
    },
    {
      name: 'Hours that do not count',
      ask: 'Lilliana Brakus took more hours than the 38 that count. Why were some left out?',
      right: (a) => /self|live|cap|limit|max|22/i.test(a),
    },
    {
      name: 'Looking ahead',
      ask: 'If nobody takes another course, how many of the 12 licenses need attention 90 days from now?',
      right: (a) => /\b9\b|nine/i.test(a),
    },
  ];
  const ENDING = [
    ['job', 'What is your role?', 'For example, credentialing coordinator or nurse'],
    ['today', 'How do you keep track of renewals today?', ''],
    ['unclear', 'What was confusing or missing?', ''],
    ['use', 'What would have to change before you used this at work?', ''],
  ];
  const $ = (id) => document.getElementById(id);
  const got = { tasks: TASKS.map(() => ({ answer: '', ease: '', seconds: 0 })), end: {} };
  let at = -1;
  let since = 0;

  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  function scale(value) {
    const row = el('div', { className: 'scale' });
    for (let i = 1; i <= 5; i++)
      row.append(
        el(
          'label',
          {},
          el('input', { type: 'radio', name: 'ease', value: String(i), checked: value === String(i) }),
          String(i),
        ),
      );
    return el(
      'fieldset',
      {},
      el('legend', { textContent: 'How easy was that?' }),
      row,
      el(
        'div',
        { className: 'ends' },
        el('span', { textContent: 'Hard' }),
        el('span', { textContent: 'Easy' }),
      ),
    );
  }

  function report() {
    const lines = ['CE Credit Tracker test', `Date: ${new Date().toLocaleDateString('en-US')}`, ''];
    TASKS.forEach((t, i) => {
      const g = got.tasks[i];
      lines.push(`Task ${i + 1}, ${t.name}`, `Answer: ${g.answer || 'Skipped'}`);
      lines.push(
        `Matches the expected answer: ${g.answer && t.right(g.answer) ? 'probably' : 'check by hand'}`,
      );
      lines.push(`Ease: ${g.ease || 'not rated'} of 5. Time: ${g.seconds} seconds`, '');
    });
    for (const [k, q] of ENDING) lines.push(q, got.end[k] || 'No answer', '');
    return lines.join('\n').trim();
  }

  function draw() {
    const box = $('step');
    const task = TASKS[at];
    $('problem').textContent = '';
    $('back').hidden = at < 0 || at > TASKS.length;
    $('next').hidden = at > TASKS.length;
    if (at < 0) {
      $('title').textContent = 'Help me test this';
      $('next').textContent = 'Start';
      box.replaceChildren(
        el('p', {
          textContent:
            'I am testing the page, not you. There are four short tasks and four questions, and it takes about ten minutes.',
        }),
        el(
          'ul',
          {},
          el('li', { textContent: 'Use the tracker on this page to find each answer.' }),
          el('li', { textContent: 'If you get stuck, say so and move on. That helps too.' }),
          el('li', { textContent: 'Leave out the names of your employer, coworkers and patients.' }),
        ),
        el('p', {
          textContent: 'Nothing is sent anywhere. At the end you can copy your answers to share them.',
        }),
      );
    } else if (task) {
      $('title').textContent = `Task ${at + 1} of ${TASKS.length}`;
      $('next').textContent = 'Next';
      box.replaceChildren(
        el('label', { htmlFor: 'answer', textContent: task.ask }),
        el('textarea', { id: 'answer', value: got.tasks[at].answer }),
        scale(got.tasks[at].ease),
      );
      since = Date.now();
    } else if (at === TASKS.length) {
      $('title').textContent = 'Last questions';
      $('next').textContent = 'Finish';
      box.replaceChildren(
        ...ENDING.flatMap(([k, q, hint]) => [
          el('label', { htmlFor: k, textContent: q }),
          k === 'job'
            ? el('input', { type: 'text', id: k, value: got.end[k] || '', placeholder: hint })
            : el('textarea', { id: k, value: got.end[k] || '' }),
        ]),
      );
    } else {
      $('title').textContent = 'Thank you';
      const text = el('textarea', { id: 'answers', readOnly: true, value: report() });
      const copy = el('button', { type: 'button', id: 'copy', textContent: 'Copy my answers' });
      copy.onclick = () =>
        navigator.clipboard.writeText(text.value).then(
          () => {
            copy.textContent = 'Copied';
          },
          () => {
            text.select();
            $('problem').textContent =
              'Your browser blocked copying. The answers are selected, so copy them by hand.';
          },
        );
      box.replaceChildren(
        el('p', { textContent: 'Copy your answers and send them to the person who invited you.' }),
        el('label', { htmlFor: 'answers', textContent: 'Your answers' }),
        text,
        copy,
      );
    }
  }

  function keep() {
    if (TASKS[at]) {
      const g = got.tasks[at];
      g.answer = $('answer').value.trim();
      g.ease = document.querySelector('[name=ease]:checked')?.value || '';
      g.seconds += Math.round((Date.now() - since) / 1000);
    } else if (at === TASKS.length) for (const [k] of ENDING) got.end[k] = $(k).value.trim();
  }

  const go = (by) => {
    keep();
    at += by;
    draw();
    $('title').focus();
  };
  $('test').addEventListener('submit', (e) => {
    e.preventDefault();
    go(1);
  });
  $('back').addEventListener('click', () => go(-1));
  draw();
})();
