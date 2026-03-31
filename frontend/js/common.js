const THEME_KEY = 'pravel-theme';

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.innerHTML = theme === 'dark'
      ? '<i class="fa-regular fa-sun"></i><span>Light</span>'
      : '<i class="fa-regular fa-moon"></i><span>Dark</span>';
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const preferredDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = savedTheme || (preferredDark ? 'dark' : 'light');
  applyTheme(theme);
}

function toggleTheme() {
  const currentTheme = document.body.getAttribute('data-theme') || 'light';
  const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, nextTheme);
  applyTheme(nextTheme);
}

function ensureThemeToggle() {
  if (document.getElementById('themeToggle')) {
    return;
  }

  const button = document.createElement('button');
  button.id = 'themeToggle';
  button.className = 'theme-toggle';
  button.type = 'button';
  button.addEventListener('click', toggleTheme);
  document.body.appendChild(button);
  applyTheme(document.body.getAttribute('data-theme') || 'light');
}

function buildCreatePostModal() {
  return `
    <div id="createPostModal" class="modal hidden">
      <div class="modal-card">
        <div class="modal-head">
          <div></div>
          <h2>Create a spark</h2>
          <button id="closeModalBtn" class="icon-btn" type="button"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <form id="createPostForm" class="modal-form">
          <label class="field-label" for="postMediaType">Format</label>
          <select id="postMediaType" class="modal-input">
            <option value="image">Photo Post</option>
            <option value="video">Reel Video</option>
          </select>
          <label class="field-label" for="postMediaFile">Choose from gallery</label>
          <input type="file" id="postMediaFile" class="modal-input file-input" accept="image/*,video/*" required>
          <div class="tiny-note">Select an image for a post or a video for a reel.</div>
          <label class="field-label" for="postCaption">Caption</label>
          <textarea id="postCaption" class="modal-input modal-textarea" placeholder="Tell your people what this moment means"></textarea>
          <button type="submit" class="btn-primary btn-tall">Publish</button>
        </form>
      </div>
    </div>
  `;
}

function buildSettingsModal() {
  const user = api.getUser() || {};
  return `
    <div id="settingsModal" class="modal hidden">
      <div class="modal-card mini-modal">
        <div class="modal-head">
          <h2>Settings</h2>
          <button id="closeSettingsBtn" class="icon-btn" type="button"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="settings-content">
          <div class="settings-section">
             <div class="settings-row info-row">
               <div class="settings-label">
                 <strong>Email</strong>
                 <p class="tiny-note">${api.escapeHtml(user.email || 'No email set')}</p>
               </div>
             </div>
          </div>
          <div class="settings-actions">
            <button id="modalLogoutBtn" class="settings-item-btn">Log Out</button>
            <button id="modalDeleteBtn" class="settings-item-btn destructive">Delete Account</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindCreateModal() {
  const createTrigger = document.getElementById('createPostBtn');
  if (!createTrigger) return;

  if (!document.getElementById('createPostModal')) {
    document.body.insertAdjacentHTML('beforeend', buildCreatePostModal());
  }

  const modal = document.getElementById('createPostModal');
  const closeBtn = document.getElementById('closeModalBtn');
  const form = document.getElementById('createPostForm');
  const mediaTypeSelect = document.getElementById('postMediaType');

  createTrigger.addEventListener('click', (event) => {
    event.preventDefault();
    modal.classList.remove('hidden');
  });

  closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      modal.classList.add('hidden');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById('postMediaFile');
    const selectedFile = fileInput.files[0];
    if (!selectedFile) {
      alert('Please choose a file from your gallery.');
      return;
    }

    const payload = new FormData();
    payload.append('media_type', mediaTypeSelect.value);
    payload.append('caption', document.getElementById('postCaption').value.trim());
    payload.append('media', selectedFile);

    try {
      await api.request('/posts', 'POST', payload);
      modal.classList.add('hidden');
      form.reset();
      if (typeof window.loadFeed === 'function') {
        window.loadFeed();
      }
      if (typeof window.loadReels === 'function') {
        window.loadReels();
      }
      if (typeof window.loadExplore === 'function') {
        window.loadExplore();
      }
      alert(mediaTypeSelect.value === 'video' ? 'Reel published successfully.' : 'Post published successfully.');
    } catch (error) {
      alert(error.message);
    }
  });
}

function bindSettingsModal() {
  const settingsTrigger = document.getElementById('settingsBtn');
  if (!settingsTrigger) return;

  if (!document.getElementById('settingsModal')) {
    document.body.insertAdjacentHTML('beforeend', buildSettingsModal());
  }

  const modal = document.getElementById('settingsModal');
  const closeBtn = document.getElementById('closeSettingsBtn');
  const logoutBtn = document.getElementById('modalLogoutBtn');
  const deleteBtn = document.getElementById('modalDeleteBtn');

  settingsTrigger.addEventListener('click', (e) => {
    e.preventDefault();
    modal.classList.remove('hidden');
  });

  closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });



  logoutBtn.addEventListener('click', () => api.logout());

  deleteBtn.addEventListener('click', async () => {
    if (confirm('Are you absolutely sure? This will permanently delete your account and all your content. This action cannot be undone.')) {
      try {
        await api.deleteAccount();
      } catch (error) {
        alert(error.message);
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  ensureThemeToggle();

  bindCreateModal();
  bindSettingsModal();
});

async function showUserListModal(title, users) {
  const modalId = 'userListModal';
  let modal = document.getElementById(modalId);
  if (modal) modal.remove();

  const userItems = users.map(user => `
    <div class="user-list-item">
      <a href="profile.html?id=${user.id}" class="user-list-info">
        <img src="${api.assetUrl(user.profile_pic)}" alt="${user.username}" class="user-list-pic">
        <div class="user-list-names">
          <span class="user-list-username">${api.escapeHtml(user.username)}</span>
          <span class="user-list-bio">${api.escapeHtml(user.bio || '')}</span>
        </div>
      </a>
      ${user.id !== api.getUser()?.id ? `
        <button class="btn-follow-small" data-user-id="${user.id}">Follow</button>
      ` : ''}
    </div>
  `).join('');

  const modalHtml = `
    <div id="${modalId}" class="modal">
      <div class="modal-card mini-modal">
        <div class="modal-head">
          <h2>${title}</h2>
          <button id="closeUserListBtn" class="icon-btn" type="button"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="user-list-content">
          ${users.length > 0 ? userItems : '<p class="empty-msg">No users found</p>'}
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  modal = document.getElementById(modalId);
  const closeBtn = document.getElementById('closeUserListBtn');

  closeBtn.addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}
