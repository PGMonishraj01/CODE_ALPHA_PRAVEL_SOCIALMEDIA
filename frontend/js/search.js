document.addEventListener('DOMContentLoaded', () => {
  if (!api.requireAuth()) {
    return;
  }

  const searchInput = document.getElementById('searchInput');
  const resultsContainer = document.getElementById('searchResults');
  let timeout = null;

  searchInput.addEventListener('input', (event) => {
    const query = event.target.value.trim();
    clearTimeout(timeout);

    if (!query) {
      resultsContainer.innerHTML = '<p class="tiny-note">Type a username to start searching.</p>';
      return;
    }

    timeout = setTimeout(async () => {
      try {
        resultsContainer.innerHTML = '<p class="tiny-note">Searching...</p>';
        const users = await api.request(`/users/search?q=${encodeURIComponent(query)}`);
        renderResults(users);
      } catch (error) {
        resultsContainer.innerHTML = `<p class="tiny-note">Error: ${api.escapeHtml(error.message)}</p>`;
      }
    }, 250);
  });

  function renderResults(users) {
    if (!users.length) {
      resultsContainer.innerHTML = '<p class="tiny-note">No users found.</p>';
      return;
    }

    resultsContainer.innerHTML = users.map((user) => `
      <div class="search-result-item" onclick="window.location.href='profile.html?id=${user.id}'">
        <div class="search-result-profile">
          <img src="${api.assetUrl(user.profile_pic)}" class="avatar search-avatar" alt="${api.escapeHtml(user.username)}">
          <div>
            <div class="search-result-name">${api.escapeHtml(user.username)}</div>
            <div class="search-result-meta">${api.escapeHtml(user.bio || 'New user')}</div>
          </div>
        </div>
        <button class="ghost-action" type="button">View Profile</button>
      </div>
    `).join('');
  }
});
