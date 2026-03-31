let activeConversationUserId = null;

document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const presetUserId = params.get('user');

  document.getElementById('messageForm').addEventListener('submit', sendMessage);
  document.getElementById('newChatBtn').addEventListener('click', () => {
    document.getElementById('composerPanel').classList.toggle('hidden');
  });
  document.getElementById('startChatBtn').addEventListener('click', startConversationFromSearch);

  const currentUser = api.getUser();
  if (currentUser) {
    document.getElementById('currentUserDisplay').textContent = currentUser.username;
  }

  await Promise.all([loadConversations(), loadPeople()]);

  if (presetUserId) {
    await openConversation(presetUserId);
  }
});

async function loadConversations() {
  const list = document.getElementById('conversationList');

  try {
    const conversations = await api.request('/messages');
    if (!conversations.length) {
      list.innerHTML = '<div class="empty-state small">No conversations yet. Start one from the right panel.</div>';
      return;
    }

    list.innerHTML = conversations.map((conversation) => `
      <button class="conversation-item" type="button" data-user-id="${conversation.id}">
        <img src="${api.assetUrl(conversation.profile_pic)}" class="avatar" alt="${api.escapeHtml(conversation.username)}">
        <div class="conversation-copy">
          <div class="conversation-name">${api.escapeHtml(conversation.username)}</div>
          <div class="conversation-preview">${api.escapeHtml(conversation.last_message || 'Say hello')}</div>
        </div>
        ${conversation.unread_count ? `<span class="badge-pill">${conversation.unread_count}</span>` : ''}
      </button>
    `).join('');

    list.querySelectorAll('[data-user-id]').forEach((button) => {
      button.addEventListener('click', () => {
        list.querySelectorAll('.conversation-item').forEach(b => b.classList.remove('active'));
        button.classList.add('active');
        openConversation(button.dataset.userId);
      });
    });
  } catch (error) {
    list.innerHTML = `<div class="empty-state small">Could not load conversations: ${api.escapeHtml(error.message)}</div>`;
  }
}

async function loadPeople() {
  const panel = document.getElementById('peopleList');

  try {
    const people = await api.request('/users/suggested');
    panel.innerHTML = people.map((person) => `
      <button class="person-card" type="button" data-person-id="${person.id}">
        <img src="${api.assetUrl(person.profile_pic)}" class="avatar" alt="${api.escapeHtml(person.username)}">
        <div>
          <div class="search-result-name">${api.escapeHtml(person.username)}</div>
          <div class="search-result-meta">${api.escapeHtml(person.bio || 'Ready to connect')}</div>
        </div>
      </button>
    `).join('') || '<div class="tiny-note">Everyone is already in your orbit.</div>';

    panel.querySelectorAll('[data-person-id]').forEach((button) => {
      button.addEventListener('click', () => openConversation(button.dataset.personId));
    });
  } catch (error) {
    panel.innerHTML = '<div class="tiny-note">People suggestions are unavailable.</div>';
  }
}

async function openConversation(userId) {
  activeConversationUserId = userId;
  const thread = document.getElementById('messageThread');
  const heading = document.getElementById('messageHeading');
  const header = document.getElementById('threadHeader');
  const avatar = document.getElementById('headerAvatar');
  const form = document.getElementById('messageForm');

  try {
    const selected = await api.request(`/users/${userId}`);
    const messages = await api.request(`/messages/${userId}`);

    header.classList.remove('hidden');
    form.classList.remove('hidden');
    heading.textContent = selected?.username || 'Conversation';
    avatar.src = api.assetUrl(selected?.profile_pic);
    
    thread.innerHTML = messages.length
      ? messages.map((message) => `
          <div class="message-bubble ${String(message.sender_id) === String(api.getUser().id) ? 'mine' : 'theirs'}">
            ${api.escapeHtml(message.content)}
          </div>
        `).join('')
      : '<div class="empty-state"><h3>No messages yet</h3><p>Break the ice with a greeting.</p></div>';

    thread.scrollTop = thread.scrollHeight;
  } catch (error) {
    thread.innerHTML = `<div class="empty-state small">Could not open conversation: ${api.escapeHtml(error.message)}</div>`;
  }
}

async function sendMessage(event) {
  event.preventDefault();
  const input = document.getElementById('messageInput');
  if (!activeConversationUserId) {
    alert('Choose a conversation first.');
    return;
  }

  try {
    await api.request(`/messages/${activeConversationUserId}`, 'POST', {
      content: input.value.trim()
    });
    input.value = '';
    await openConversation(activeConversationUserId);
    await loadConversations();
  } catch (error) {
    alert(error.message);
  }
}

async function startConversationFromSearch() {
  const raw = document.getElementById('newChatInput').value.trim();
  if (!raw) return;

  try {
    const users = await api.request(`/users/search?q=${encodeURIComponent(raw)}`);
    if (!users.length) {
      alert('No matching users found.');
      return;
    }

    await openConversation(users[0].id);
    document.getElementById('composerPanel').classList.add('hidden');
  } catch (error) {
    alert(error.message);
  }
}
