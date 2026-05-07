const TOTAL_QUESTIONS = 6;
const QUESTIONS_URL = 'questions.json';
const RESULTS_STORAGE_KEY = 'grade2PrepQuizResults';

let questionBank = [];
let quizQuestions = [];
let currentIndex = 0;
let score = 0;
let selectedAnswer = null;
let studentData = { name: '', className: '', startedAt: null };
let lastSavedResult = null;
let answersLog = [];

const screens = {
  loading: document.getElementById('loadingState'),
  start: document.getElementById('startScreen'),
  quiz: document.getElementById('quizScreen'),
  result: document.getElementById('resultScreen')
};

const studentForm = document.getElementById('studentForm');
const studentNameInput = document.getElementById('studentName');
const studentClassInput = document.getElementById('studentClass');
const formError = document.getElementById('formError');
const sideStudentName = document.getElementById('sideStudentName');
const sideStudentClass = document.getElementById('sideStudentClass');
const liveScore = document.getElementById('liveScore');
const progressText = document.getElementById('progressText');
const progressPercent = document.getElementById('progressPercent');
const progressBar = document.getElementById('progressBar');
const questionCard = document.getElementById('questionCard');
const questionNumber = document.getElementById('questionNumber');
const questionText = document.getElementById('questionText');
const optionsContainer = document.getElementById('optionsContainer');
const nextBtn = document.getElementById('nextBtn');
const restartBtn = document.getElementById('restartBtn');
const downloadCsvStartBtn = document.getElementById('downloadCsvStartBtn');
const downloadCsvResultBtn = document.getElementById('downloadCsvResultBtn');
const clearRecordsBtn = document.getElementById('clearRecordsBtn');

const resultName = document.getElementById('resultName');
const resultClass = document.getElementById('resultClass');
const finalScore = document.getElementById('finalScore');
const finalPercent = document.getElementById('finalPercent');
const correctCount = document.getElementById('correctCount');
const wrongCount = document.getElementById('wrongCount');
const motivationalMessage = document.getElementById('motivationalMessage');
const reviewList = document.getElementById('reviewList');

window.addEventListener('DOMContentLoaded', loadQuestions);
studentForm.addEventListener('submit', handleStartQuiz);
nextBtn.addEventListener('click', handleNextQuestion);
restartBtn.addEventListener('click', restartQuiz);
downloadCsvStartBtn.addEventListener('click', downloadResultsCSV);
downloadCsvResultBtn.addEventListener('click', downloadResultsCSV);
clearRecordsBtn.addEventListener('click', clearSavedResults);

async function loadQuestions() {
  showScreen('loading');

  try {
    const response = await fetch(QUESTIONS_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('تعذر الوصول إلى ملف questions.json');

    const data = await response.json();
    if (!Array.isArray(data) || data.length < TOTAL_QUESTIONS) {
      throw new Error('ملف الأسئلة غير مكتمل. يجب أن يحتوي على 6 أسئلة على الأقل.');
    }

    questionBank = data;
    showScreen('start');
  } catch (error) {
    screens.loading.innerHTML = `
      <div class="glass-panel">
        <h2>حدثت مشكلة أثناء تحميل الأسئلة</h2>
        <p>${escapeHTML(error.message)}</p>
        <p>تأكد من وجود ملف <span class="code-inline">questions.json</span> بجانب ملف <span class="code-inline">index.html</span>.</p>
      </div>
    `;
  }
}

function handleStartQuiz(event) {
  event.preventDefault();

  const name = studentNameInput.value.trim();
  const className = studentClassInput.value.trim();

  if (!name || !className) {
    formError.textContent = 'من فضلك اكتب اسم الطالب والفصل قبل بدء الاختبار.';
    return;
  }

  formError.textContent = '';
  studentData = { name, className, startedAt: new Date().toISOString() };
  lastSavedResult = null;
  quizQuestions = shuffleArray(questionBank).slice(0, TOTAL_QUESTIONS).map(question => ({
    ...question,
    shuffledOptions: shuffleArray(question.options)
  }));

  currentIndex = 0;
  score = 0;
  selectedAnswer = null;
  answersLog = [];

  sideStudentName.textContent = studentData.name;
  sideStudentClass.textContent = studentData.className;
  liveScore.textContent = score;

  showScreen('quiz');
  renderQuestion();
}

function renderQuestion() {
  const question = quizQuestions[currentIndex];
  selectedAnswer = null;
  nextBtn.disabled = true;
  nextBtn.textContent = currentIndex === TOTAL_QUESTIONS - 1 ? 'عرض النتيجة' : 'السؤال التالي';

  questionCard.classList.remove('changing');
  void questionCard.offsetWidth;
  questionCard.classList.add('changing');

  const visibleNumber = currentIndex + 1;
  const answeredPercent = Math.round((currentIndex / TOTAL_QUESTIONS) * 100);
  const displayPercent = Math.round((visibleNumber / TOTAL_QUESTIONS) * 100);

  questionNumber.textContent = String(visibleNumber).padStart(2, '0');
  progressText.textContent = `السؤال ${visibleNumber} من ${TOTAL_QUESTIONS}`;
  progressPercent.textContent = `${displayPercent}%`;
  progressBar.style.width = `${answeredPercent}%`;
  questionText.innerHTML = formatQuestionText(question.question);

  optionsContainer.innerHTML = '';
  question.shuffledOptions.forEach(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option-btn';
    button.innerHTML = formatOptionText(option);
    button.addEventListener('click', () => selectOption(button, option, question.answer));
    optionsContainer.appendChild(button);
  });
}

function selectOption(button, option, correctAnswer) {
  if (selectedAnswer !== null) return;

  selectedAnswer = option;
  const isCorrect = option === correctAnswer;
  if (isCorrect) score += 1;
  liveScore.textContent = score;

  [...optionsContainer.children].forEach(optionButton => {
    optionButton.disabled = true;
    const optionText = optionButton.textContent.trim();
    if (optionText === correctAnswer) optionButton.classList.add('correct');
  });

  if (!isCorrect) button.classList.add('wrong');

  answersLog.push({
    question: quizQuestions[currentIndex].question,
    selected: option,
    correct: correctAnswer,
    isCorrect
  });

  nextBtn.disabled = false;
}

function handleNextQuestion() {
  if (selectedAnswer === null) return;

  if (currentIndex < TOTAL_QUESTIONS - 1) {
    currentIndex += 1;
    renderQuestion();
  } else {
    progressBar.style.width = '100%';
    progressPercent.textContent = '100%';
    showResults();
  }
}

function showResults() {
  const percentage = Math.round((score / TOTAL_QUESTIONS) * 100);
  resultName.textContent = studentData.name;
  resultClass.textContent = studentData.className;
  finalScore.textContent = `${score}/${TOTAL_QUESTIONS}`;
  finalPercent.textContent = `${percentage}%`;
  correctCount.textContent = score;
  wrongCount.textContent = TOTAL_QUESTIONS - score;
  motivationalMessage.textContent = getMotivationalMessage(percentage);

  lastSavedResult = saveStudentResult(percentage);

  reviewList.innerHTML = answersLog.map((item, index) => `
    <div class="review-item ${item.isCorrect ? 'correct-review' : 'wrong-review'}">
      <h3>${index + 1}. ${formatQuestionText(item.question)}</h3>
      <p>إجابتك: <strong>${escapeHTML(item.selected)}</strong></p>
      <p>الإجابة الصحيحة: <strong>${escapeHTML(item.correct)}</strong></p>
    </div>
  `).join('');

  showScreen('result');
}

function restartQuiz() {
  studentNameInput.value = '';
  studentClassInput.value = '';
  formError.textContent = '';
  quizQuestions = [];
  currentIndex = 0;
  score = 0;
  selectedAnswer = null;
  answersLog = [];
  showScreen('start');
  studentNameInput.focus();
}

function saveStudentResult(percentage) {
  const now = new Date();
  const resultRecord = {
    id: window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: studentData.name,
    className: studentData.className,
    startedAt: studentData.startedAt,
    finishedAt: now.toISOString(),
    localDate: now.toLocaleDateString('ar-EG'),
    localTime: now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    score,
    total: TOTAL_QUESTIONS,
    percentage,
    correctAnswers: score,
    wrongAnswers: TOTAL_QUESTIONS - score
  };

  const savedResults = getSavedResults();
  savedResults.push(resultRecord);
  localStorage.setItem(RESULTS_STORAGE_KEY, JSON.stringify(savedResults));
  return resultRecord;
}

function getSavedResults() {
  try {
    const saved = JSON.parse(localStorage.getItem(RESULTS_STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function downloadResultsCSV() {
  const savedResults = getSavedResults();

  if (!savedResults.length) {
    alert('لا توجد نتائج محفوظة حالياً على هذا المتصفح.');
    return;
  }

  const headers = [
    'اسم الطالب',
    'الفصل',
    'التاريخ',
    'الوقت',
    'الدرجة',
    'النهاية العظمى',
    'النسبة المئوية',
    'الإجابات الصحيحة',
    'الإجابات الخاطئة',
    'وقت بداية المحاولة',
    'وقت نهاية المحاولة'
  ];

  const rows = savedResults.map(result => [
    result.name,
    result.className,
    result.localDate,
    result.localTime,
    result.score,
    result.total,
    `${result.percentage}%`,
    result.correctAnswers,
    result.wrongAnswers,
    result.startedAt,
    result.finishedAt
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(escapeCSV).join(','))
    .join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const fileDate = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `grade-2-quiz-results-${fileDate}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function clearSavedResults() {
  const savedResults = getSavedResults();

  if (!savedResults.length) {
    alert('لا توجد نتائج محفوظة لمسحها.');
    return;
  }

  const confirmed = confirm('هل تريدين مسح كل النتائج المحفوظة على هذا المتصفح؟');
  if (!confirmed) return;

  localStorage.removeItem(RESULTS_STORAGE_KEY);
  alert('تم مسح النتائج المحفوظة من هذا المتصفح.');
}

function escapeCSV(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}


function showScreen(screenName) {
  Object.values(screens).forEach(screen => screen.classList.remove('active'));
  screens[screenName].classList.add('active');
}

function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getMotivationalMessage(percentage) {
  if (percentage === 100) return 'ممتاز 👏 إجابة كاملة وأداء مميز!';
  if (percentage >= 80) return 'أداء رائع ✨ استمر في التقدم!';
  if (percentage >= 60) return 'جيد جداً 🚀 أنت تتقدم بثبات!';
  return 'محاولة جيدة 🌟 راجع الأسئلة وستتحسن أكثر!';
}

function formatQuestionText(text) {
  const safeText = escapeHTML(text);

  if (safeText.includes('\n')) {
    return safeText
      .split('\n')
      .map(line => looksLikeCode(line) ? `<code class="code-block">${line}</code>` : `<span>${line}</span>`)
      .join('<br>');
  }

  return safeText.replace(/(df\.corr\(\)|df=pd\.read_excel\(&quot;grades\.xlsx&quot;\)|print\(df\.head\(\)\)|print\(df\.corr\(\)\)|pd\.read_excel\(\)|import pandas as pd|plot\(kind=&quot;bar&quot;\)|kind=&#039;bar&#039;|count \+= 1|sum \+= n|head\(\)|mean\(\)|append|return\(\)|ord\(\)|chr\(\)|def|input|print)/g, '<code class="code-inline">$1</code>');
}

function formatOptionText(text) {
  return escapeHTML(text).replace(/(>=|<=|==|!=|\{ \}|\[ \]|\( \)|head\(\)|mean\(\)|return\(\)|ord\(\)|chr\(\)|def|print|input|for|while|if|else|elif|Tuple|List|Dictionary|pandas|matplotlib|numpy|tkinter)/g, '<code class="code-inline">$1</code>');
}

function looksLikeCode(line) {
  return /[=(){}\[\]#]|print|def|import|while|for|if|elif|else|return/.test(line);
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
