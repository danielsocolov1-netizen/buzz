const api = window.githubHelper;
const state = { currentRepo: null };

function byId(id) {
    return document.getElementById(id);
}

function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

async function request(promise) {
    const response = await promise;
    if (!response.ok) throw new Error(response.error || 'Сталася помилка');
    return response.data;
}

function showStatus(message, isError = false) {
    const node = byId('status-message');
    node.textContent = message;
    node.classList.remove('hidden');
    node.classList.toggle('error', isError);
}

function clearStatus() {
    byId('status-message').classList.add('hidden');
}

function renderRepoList(repositories) {
    const list = byId('repo-list');
    list.replaceChildren();
    if (!repositories.length) {
        list.append(make('p', 'empty', 'Нічого не знайдено.'));
        return;
    }
    repositories.forEach(repo => {
        const button = make('button', 'repo-item');
        button.type = 'button';
        const avatar = make('img');
        avatar.src = repo.owner.avatar_url;
        avatar.alt = '';
        const info = make('span', 'repo-info');
        info.append(
            make('strong', '', repo.full_name),
            make('small', '', repo.description || repo.language || 'Без опису')
        );
        button.append(avatar, info);
        button.addEventListener('click', () => selectRepo(repo.full_name));
        list.append(button);
    });
}

function renderBadges(container, values) {
    container.replaceChildren(...values.filter(Boolean).map(value => make('span', 'badge', value)));
}

function renderDetails(repo) {
    byId('repo-owner').textContent = repo.owner.login;
    byId('repo-name').textContent = repo.name;
    byId('repo-description').textContent = repo.description || 'Опис відсутній';
    renderBadges(byId('repo-meta'), [
        `★ ${repo.stargazers_count}`,
        repo.language,
        repo.visibility,
        repo.default_branch ? `branch: ${repo.default_branch}` : ''
    ]);
    byId('download-button').onclick = downloadRepository;
    byId('open-repo').onclick = () => openExternal(repo.html_url);
}

function renderItems(targetId, items, type) {
    const container = byId(targetId);
    container.replaceChildren();
    if (!items.length) {
        container.append(make('p', 'empty', type === 'release' ? 'Релізів немає.' : 'Немає відкритих елементів.'));
        return;
    }
    items.forEach(item => {
        const card = make('article', 'item-card');
        const titleRow = make('div', 'item-title');
        const title = type === 'release' ? (item.name || item.tag_name) : `#${item.number} ${item.title}`;
        const link = make('button', 'link-button', title);
        link.type = 'button';
        link.addEventListener('click', () => openExternal(item.html_url));
        titleRow.append(link);
        if (type === 'release') titleRow.append(make('span', 'badge', item.tag_name));
        card.append(titleRow);
        const meta = type === 'release'
            ? `${item.author ? item.author.login : ''} · ${item.published_at ? new Date(item.published_at).toLocaleDateString('uk-UA') : ''}`
            : `${item.user ? item.user.login : ''} · ${item.state || ''}`;
        card.append(make('div', 'item-meta', meta));
        if (item.body) {
            const body = item.body.length > 280 ? `${item.body.slice(0, 280)}…` : item.body;
            card.append(make('p', 'item-body', body));
        }
        container.append(card);
    });
}

async function selectRepo(fullName) {
    state.currentRepo = fullName;
    byId('search-input').value = fullName;
    byId('welcome').classList.add('hidden');
    byId('repo-details').classList.remove('hidden');
    showStatus(`Завантаження ${fullName}…`);
    try {
        const [repo, pulls, issues, releases] = await Promise.all([
            request(api.repository(fullName)),
            request(api.pulls(fullName)),
            request(api.issues(fullName)),
            request(api.releases(fullName))
        ]);
        renderDetails(repo);
        renderItems('pulls-list', pulls, 'pull');
        renderItems('issues-list', issues, 'issue');
        renderItems('releases-list', releases, 'release');
        clearStatus();
    } catch (error) {
        showStatus(error.message, true);
    }
}

async function search(query) {
    const value = query.trim();
    if (!value) {
        showStatus('Введіть owner/repo або пошуковий запит.', true);
        return;
    }
    if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value)) {
        await selectRepo(value);
        return;
    }
    showStatus('Шукаю репозиторії…');
    try {
        const data = await request(api.search(value));
        renderRepoList(data.items);
        showStatus(data.items.length ? `Знайдено: ${data.items.length}` : 'Нічого не знайдено.');
    } catch (error) {
        showStatus(error.message, true);
    }
}

async function downloadRepository() {
    if (!state.currentRepo) return;
    showStatus('Оберіть місце для збереження ZIP…');
    try {
        const result = await request(api.downloadRepository(state.currentRepo));
        showStatus(result.canceled ? 'Завантаження скасовано.' : `Збережено: ${result.filePath}`);
    } catch (error) {
        showStatus(error.message, true);
    }
}

async function openExternal(url) {
    try {
        await request(api.openExternal(url));
    } catch (error) {
        showStatus(error.message, true);
    }
}

function setupTabs() {
    document.querySelectorAll('.tab').forEach(button => {
        button.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(item => item.classList.toggle('active', item === button));
            ['pulls', 'issues', 'releases'].forEach(name => {
                byId(`panel-${name}`).classList.toggle('hidden', name !== button.dataset.tab);
            });
        });
    });
}

async function init() {
    setupTabs();
    byId('search-form').addEventListener('submit', event => {
        event.preventDefault();
        search(byId('search-input').value);
    });
    try {
        const auth = await request(api.authStatus());
        const badge = byId('auth-status');
        badge.textContent = auth.authenticated ? 'gh авторизовано' : 'Публічний доступ';
        badge.classList.toggle('authenticated', auth.authenticated);
        if (auth.authenticated) {
            const repositories = await request(api.myRepositories());
            renderRepoList(repositories);
        }
    } catch (error) {
        showStatus(error.message, true);
    }
}

init();
