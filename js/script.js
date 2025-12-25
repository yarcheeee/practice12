/**
 * Практика 12. Итоговый проект.
 * Проект: «Галерея артефактов».
 *
 * Реализовано:
 * - Хранение данных артефактов в localStorage (миграция полей).
 * - Добавление/удаление артефактов без перезагрузки.
 * - Избранные: переключение и фильтрация «Все / Избранные».
 * - Поиск по названию/категории/описанию.
 * - Фильтр по категории через select.
 * - Сортировка по дате/названию.
 * - Два режима отображения: карточки и таблица.
 * - Модальное окно просмотра: открывается только по клику, закрывается по X/overlay/Esc.
 */

/* ----------------------------- DOM ----------------------------- */

const titleInput = document.getElementById('artifact-title');
const categoryInput = document.getElementById('artifact-category');
const imageSelect = document.getElementById('artifact-image');
const descInput = document.getElementById('artifact-description');
const addBtn = document.getElementById('add-btn');

const searchInput = document.getElementById('search-input');
const banner = document.getElementById('banner');

const themeToggle = document.getElementById('theme-toggle');

const categoryFilter = document.getElementById('category-filter');
const sortSelect = document.getElementById('sort-select');

const filterAllBtn = document.getElementById('filter-all');
const filterFavBtn = document.getElementById('filter-fav');

const viewCardsBtn = document.getElementById('view-cards');
const viewTableBtn = document.getElementById('view-table');

const cardsSection = document.getElementById('cards-section');
const tableSection = document.getElementById('table-section');
const gallery = document.getElementById('gallery');
const tableBody = document.getElementById('table-body');

const modal = document.getElementById('modal');
const modalClose = document.getElementById('modal-close');
const modalImage = document.getElementById('modal-image');
const modalTitle = document.getElementById('modal-title');
const modalCategory = document.getElementById('modal-category');
const modalCreated = document.getElementById('modal-created');
const modalDescription = document.getElementById('modal-description');

/* ----------------------------- Storage ----------------------------- */

const STORAGE_KEY = 'artifact_gallery_v12_data';
const THEME_KEY = 'artifact_gallery_theme';

/* ----------------------------- State ----------------------------- */

/** @type {{ artifacts: Array<any> }} */
let state = { artifacts: [] };

let ui = {
  search: '',
  category: '__all',
  sort: 'new',
  onlyFavorites: false,
  view: 'cards', // 'cards' | 'table'
};

/* ----------------------------- Helpers ----------------------------- */

function normalize(str) {
  return String(str ?? '').trim();
}

function uid() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function toIsoNow() {
  return new Date().toISOString();
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function showBanner(text) {
  banner.textContent = text;
  banner.classList.remove('banner--hidden');

  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => {
    banner.classList.add('banner--hidden');
  }, 1800);
}

function safeLower(s) {
  return String(s ?? '').toLowerCase();
}

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage может быть недоступен (например, режим инкогнито с ограничениями).
  }
}

/**
 * migrateArtifacts — гарантирует наличие обязательных полей.
 * @param {Array<any>} list
 * @returns {Array<any>}
 */
function migrateArtifacts(list) {
  const fallbackImage = './assets/images/map.webp';
  return (Array.isArray(list) ? list : []).map((a) => {
    const title = normalize(a.title);
    const category = normalize(a.category);

    return {
      id: normalize(a.id) || uid(),
      title: title || 'Без названия',
      category: category || 'Без категории',
      description: normalize(a.description),
      image: normalize(a.image) || fallbackImage,
      createdAt: normalize(a.createdAt) || toIsoNow(),
      favorite: Boolean(a.favorite),
    };
  });
}

function seedArtifacts() {
  const now = Date.now();
  const mk = (title, category, image, description, offsetMinutes) => ({
    id: uid(),
    title,
    category,
    image,
    description: description || '',
    createdAt: new Date(now - offsetMinutes * 60 * 1000).toISOString(),
    favorite: false,
  });

  // 3 базовых артефакта из архива + 5 демо для выполнения требования 8 строк.
  return [
    mk('Карта', 'История', './assets/images/map.webp', 'Демонстрационный артефакт.', 420),
    mk('Космический модуль', 'Космос', './assets/images/space.webp', 'Демонстрационный артефакт.', 360),
    mk('Архитектурный макет', 'Архитектура', './assets/images/arch.webp', 'Демонстрационный артефакт.', 300),

    mk('Лунная карта', 'Космос', './assets/images/map.webp', 'Пример артефакта для таблицы.', 240),
    mk('Макет фасада', 'Архитектура', './assets/images/arch.webp', 'Пример артефакта для таблицы.', 180),
    mk('Снимок орбиты', 'Космос', './assets/images/space.webp', 'Пример артефакта для таблицы.', 120),
    mk('Исторический атлас', 'История', './assets/images/map.webp', 'Пример артефакта для таблицы.', 60),
    mk('Модуль связи', 'Технологии', './assets/images/space.webp', 'Пример артефакта для таблицы.', 20),
  ];
}

function loadApp() {
  const stored = readStorage();

  if (stored && stored.artifacts) {
    state.artifacts = migrateArtifacts(stored.artifacts);
  } else {
    state.artifacts = seedArtifacts();
  }

  writeStorage({ artifacts: state.artifacts });

  const theme = localStorage.getItem(THEME_KEY);
  if (theme === 'dark') {
    document.body.classList.add('dark-theme');
  }
}

/* ----------------------------- Filtering / Sorting ----------------------------- */

function getCategories() {
  const set = new Set(state.artifacts.map(a => normalize(a.category)).filter(Boolean));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
}

function updateCategoryOptions() {
  const cats = getCategories();

  // Сохраняем выбранное значение, если возможно.
  const prev = categoryFilter.value || '__all';

  categoryFilter.innerHTML = '';
  const optAll = document.createElement('option');
  optAll.value = '__all';
  optAll.textContent = 'Все категории';
  categoryFilter.appendChild(optAll);

  cats.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    categoryFilter.appendChild(opt);
  });

  categoryFilter.value = cats.includes(prev) ? prev : '__all';
  ui.category = categoryFilter.value;
}

function getVisibleArtifacts() {
  const q = safeLower(ui.search);

  let list = [...state.artifacts];

  if (ui.onlyFavorites) {
    list = list.filter(a => a.favorite);
  }

  if (ui.category !== '__all') {
    list = list.filter(a => a.category === ui.category);
  }

  if (q) {
    list = list.filter(a => {
      const hay = `${a.title} ${a.category} ${a.description}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const byTitle = (a, b) => a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' });

  switch (ui.sort) {
    case 'old':
      list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      break;
    case 'az':
      list.sort(byTitle);
      break;
    case 'za':
      list.sort((a, b) => -byTitle(a, b));
      break;
    case 'new':
    default:
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
  }

  return list;
}

/* ----------------------------- CRUD ----------------------------- */

function save() {
  writeStorage({ artifacts: state.artifacts });
}

function addArtifact() {
  const title = normalize(titleInput.value);
  const category = normalize(categoryInput.value);
  const description = normalize(descInput.value);
  const image = normalize(imageSelect.value);

  if (!title || !category || !image) {
    showBanner('Заполните название, категорию и выберите изображение.');
    return;
  }

  state.artifacts.push({
    id: uid(),
    title,
    category,
    description,
    image,
    createdAt: toIsoNow(),
    favorite: false,
  });

  titleInput.value = '';
  categoryInput.value = '';
  descInput.value = '';

  save();
  updateCategoryOptions();
  render();
}

function deleteArtifact(id) {
  state.artifacts = state.artifacts.filter(a => a.id !== id);
  save();
  updateCategoryOptions();
  render();
}

function toggleFavorite(id) {
  const a = state.artifacts.find(x => x.id === id);
  if (!a) return;
  a.favorite = !a.favorite;
  save();
  render();
}

/* ----------------------------- Modal ----------------------------- */

function openModal(artifact) {
  modalImage.src = artifact.image;
  modalImage.alt = artifact.title;

  modalTitle.textContent = artifact.title;
  modalCategory.textContent = artifact.category;
  modalCreated.textContent = `Добавлено: ${formatDate(artifact.createdAt)}`;
  modalDescription.textContent = artifact.description || 'Описание: —';

  modal.classList.remove('modal--hidden');
  modal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  modal.classList.add('modal--hidden');
  modal.setAttribute('aria-hidden', 'true');
  modalImage.src = '';
}

/* ----------------------------- Rendering ----------------------------- */

function setActive(btn, isActive) {
  if (isActive) btn.classList.add('tab--active');
  else btn.classList.remove('tab--active');
}

function renderCards(items) {
  gallery.innerHTML = '';

  items.forEach((artifact) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.id = artifact.id;

    if (artifact.favorite) {
      card.classList.add('favorite');
    }

    const img = document.createElement('img');
    img.className = 'card__image';
    img.src = artifact.image;
    img.alt = artifact.title;

    const body = document.createElement('div');
    body.className = 'card__body';

    const h3 = document.createElement('h3');
    h3.className = 'card__title';
    h3.textContent = artifact.title;

    const p = document.createElement('p');
    p.className = 'card__category';
    p.textContent = artifact.category;

    const actions = document.createElement('div');
    actions.className = 'card__actions';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'btn btn--ghost btn--small';
    favBtn.textContent = artifact.favorite ? 'Убрать' : 'В избранное';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--danger btn--small';
    delBtn.textContent = 'Удалить';

    actions.appendChild(favBtn);
    actions.appendChild(delBtn);

    body.appendChild(h3);
    body.appendChild(p);
    body.appendChild(actions);

    card.appendChild(img);
    card.appendChild(body);

    card.addEventListener('mouseover', () => card.classList.add('hovered'));
    card.addEventListener('mouseout', () => card.classList.remove('hovered'));

    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(artifact.id);
    });

    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteArtifact(artifact.id);
    });

    card.addEventListener('click', () => openModal(artifact));

    gallery.appendChild(card);
  });
}

function truncate(text, maxLen) {
  const t = normalize(text);
  if (!t) return '—';
  return t.length > maxLen ? `${t.slice(0, maxLen - 1)}…` : t;
}

function renderTable(items) {
  tableBody.innerHTML = '';

  items.forEach((artifact) => {
    const tr = document.createElement('tr');
    tr.dataset.id = artifact.id;

    const tdTitle = document.createElement('td');
    tdTitle.textContent = artifact.title;

    const tdCategory = document.createElement('td');
    tdCategory.textContent = artifact.category;

    const tdDesc = document.createElement('td');
    tdDesc.textContent = truncate(artifact.description, 80);

    const tdCreated = document.createElement('td');
    tdCreated.textContent = formatDate(artifact.createdAt);

    const tdFav = document.createElement('td');
    tdFav.className = 'table__fav';
    tdFav.textContent = artifact.favorite ? 'Да' : 'Нет';

    const tdActions = document.createElement('td');

    const actions = document.createElement('div');
    actions.className = 'table__actions';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'btn btn--ghost btn--small';
    favBtn.textContent = artifact.favorite ? 'Убрать' : 'В избранное';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--danger btn--small';
    delBtn.textContent = 'Удалить';

    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(artifact.id);
    });

    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteArtifact(artifact.id);
    });

    actions.appendChild(favBtn);
    actions.appendChild(delBtn);
    tdActions.appendChild(actions);

    tr.appendChild(tdTitle);
    tr.appendChild(tdCategory);
    tr.appendChild(tdDesc);
    tr.appendChild(tdCreated);
    tr.appendChild(tdFav);
    tr.appendChild(tdActions);

    tr.addEventListener('click', () => openModal(artifact));

    tableBody.appendChild(tr);
  });
}

function render() {
  const items = getVisibleArtifacts();

  // Переключатели.
  setActive(filterAllBtn, !ui.onlyFavorites);
  setActive(filterFavBtn, ui.onlyFavorites);
  setActive(viewCardsBtn, ui.view === 'cards');
  setActive(viewTableBtn, ui.view === 'table');

  // Вид.
  if (ui.view === 'cards') {
    cardsSection.classList.remove('is-hidden');
    tableSection.classList.add('is-hidden');
    renderCards(items);
  } else {
    cardsSection.classList.add('is-hidden');
    tableSection.classList.remove('is-hidden');
    renderTable(items);
  }
}

/* ----------------------------- Events ----------------------------- */

addBtn.addEventListener('click', addArtifact);

searchInput.addEventListener('input', () => {
  ui.search = searchInput.value;
  render();
});

categoryFilter.addEventListener('change', () => {
  ui.category = categoryFilter.value;
  render();
});

sortSelect.addEventListener('change', () => {
  ui.sort = sortSelect.value;
  render();
});

filterAllBtn.addEventListener('click', () => {
  ui.onlyFavorites = false;
  render();
});

filterFavBtn.addEventListener('click', () => {
  ui.onlyFavorites = true;
  render();
});

viewCardsBtn.addEventListener('click', () => {
  ui.view = 'cards';
  render();
});

viewTableBtn.addEventListener('click', () => {
  ui.view = 'table';
  render();
});

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark-theme');
  const next = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, next);
});

modal.addEventListener('click', (e) => {
  const t = e.target;
  if (t && t.dataset && t.dataset.close === 'true') {
    closeModal();
  }
});

modalClose.addEventListener('click', closeModal);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.classList.contains('modal--hidden')) {
    closeModal();
  }
});

/* ----------------------------- Init ----------------------------- */

loadApp();
closeModal();
updateCategoryOptions();
render();
