(() => {
  const questions = [
    {
      title: 'Что происходит с результатами?',
      brief: 'Сигнал',
      choices: [
        ['cheap', 'Заявки дешевеют, заказов столько же'],
        ['expensive', 'Заявки дорожают'],
        ['opaque', 'Каналы сложно сравнить между собой'],
      ],
    },
    {
      title: 'Где вы хотите разобраться?',
      brief: 'Каналы',
      choices: [
        ['search', 'Поисковая реклама'],
        ['retail', 'Реклама на маркетплейсах'],
        ['mixed', 'Несколько каналов сразу'],
      ],
    },
    {
      title: 'Что видно после получения заявки?',
      brief: 'Доступные данные',
      choices: [
        ['leads', 'Только количество заявок'],
        ['quality', 'Какие заявки подходят, но без данных о заказах'],
        ['orders', 'Какие заявки привели к заказам'],
      ],
    },
    {
      title: 'Когда нужно принять решение по бюджету?',
      brief: 'Срок решения',
      choices: [
        ['month', 'В ближайший месяц'],
        ['quarter', 'В этом квартале'],
        ['open', 'Срок пока не определён'],
      ],
    },
  ];
  const signals = {
    cheap: ['Проверьте, где теряются заказы', 'Сравните долю подходящих заявок и конверсию из заявки в заказ до и после удешевления.'],
    expensive: ['Разложите рост стоимости заявки', 'Проверьте, что изменилось за сопоставимые периоды: стоимость трафика, конверсия на сайте или состав аудитории.'],
    opaque: ['Сведите каналы к общей метрике', 'Зафиксируйте единый период и событие, по которому сравниваете каналы. Сверьте правила атрибуции.'],
  };
  const channelChecks = {
    search: 'Разделите брендовые и небрендовые запросы, чтобы увидеть, где реклама приводит новых клиентов.',
    retail: 'Отдельно проверьте наличие товара, конверсию карточки и изменения цены. Эти факторы тоже влияют на заказы.',
    mixed: 'Проверьте дубли заказов между каналами и используйте одно окно атрибуции для сравнения.',
  };
  const dataChecks = {
    leads: 'Начните со связки источника заявки и её статуса в CRM. Это даст основу для проверки качества.',
    quality: 'Сравните стоимость подходящей заявки и добавьте связь с заказами, когда эти данные появятся.',
    orders: 'Рассчитайте стоимость заказа по каналам и сравните её с целевой экономикой.',
  };
  const sample = ['cheap', 'mixed', 'orders', 'month'];
  const answers = Array(questions.length).fill(null);
  const panel = document.getElementById('quiz');
  let step = 0;
  let isSample = false;

  function questionView(moveFocus = false) {
    const question = questions[step];
    const progress = questions.map((_, index) => `<i${index <= step ? ' class="active"' : ''}></i>`).join('');
    panel.innerHTML = `
      <form aria-label="Диагностика медиамикса"${moveFocus ? ' data-question-change' : ''}>
        <p class="quiz-status"><span>Вопрос ${step + 1} из ${questions.length}</span><span class="progress" aria-hidden="true">${progress}</span></p>
        <fieldset>
          <legend tabindex="-1">${question.title}</legend>
          <div class="options">${question.choices.map(([value, label]) => `
            <label class="option"><input type="radio" name="answer" value="${value}"${answers[step] === value ? ' checked' : ''}><span>${label}</span></label>`).join('')}
          </div>
        </fieldset>
        <div class="quiz-actions">
          ${step ? '<button class="ghost" type="button" data-action="back">Назад</button>' : '<button class="ghost" type="button" data-action="sample">Посмотреть пример</button>'}
          <button class="button strong" type="submit"${answers[step] ? '' : ' disabled'}>${step === questions.length - 1 ? 'Получить результат' : 'Далее'}</button>
        </div>
      </form>`;
    if (moveFocus) panel.querySelector('legend').focus({ preventScroll: true });
  }

  function resultView() {
    const [signal, channel, data] = answers;
    const [title, signalCheck] = signals[signal];
    const checks = [signalCheck, channelChecks[channel], dataChecks[data]];
    panel.innerHTML = `
      <section class="result" aria-label="Результат диагностики">
        <p class="result-tag">${isSample ? 'Пример результата' : 'Первые проверки'}</p>
        <h3 class="result-title" tabindex="-1">${title}</h3>
        <ul>${checks.map((check) => `<li>${check}</li>`).join('')}</ul>
        <div class="quiz-actions">
          <button class="ghost" type="button" data-action="restart">Пройти заново</button>
          <button class="button strong" type="button" data-action="brief">Показать бриф</button>
        </div>
      </section>`;
    panel.querySelector('.result-title').focus({ preventScroll: true });
  }

  function openBrief() {
    const rows = questions.map((question, index) => {
      const answer = question.choices.find(([value]) => value === answers[index]);
      return [question.brief, answer[1]];
    });
    const title = isSample ? 'Пример брифа по медиамиксу' : 'Черновик брифа по медиамиксу';
    const request = 'Запрос: определить причину и подготовить решение по распределению бюджета.';
    const text = [title, '', ...rows.map(([label, answer]) => `${label}: ${answer}`), '', request].join('\n');
    panel.dispatchEvent(new CustomEvent('pilot:brief', { bubbles: true, detail: { rows, text, sample: isSample } }));
  }

  panel.addEventListener('change', (event) => {
    if (event.target.name !== 'answer') return;
    answers[step] = event.target.value;
    panel.querySelector('button[type="submit"]').disabled = false;
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!answers[step]) return;
    step += 1;
    if (step === questions.length) resultView();
    else questionView(true);
  });
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    switch (button.dataset.action) {
      case 'back':
        step -= 1;
        questionView(true);
        break;
      case 'sample':
        answers.splice(0, answers.length, ...sample);
        isSample = true;
        step = questions.length;
        resultView();
        break;
      case 'restart':
        answers.fill(null);
        isSample = false;
        step = 0;
        panel.dispatchEvent(new CustomEvent('pilot:reset', { bubbles: true }));
        questionView(true);
        break;
      case 'brief':
        openBrief();
        break;
    }
  });
  panel.hidden = false;
  questionView();
})();
