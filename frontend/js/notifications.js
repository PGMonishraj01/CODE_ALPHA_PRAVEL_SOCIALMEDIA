document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  document.getElementById('markReadBtn').addEventListener('click', async () => {
    try {
      await api.request('/notifications/read-all', 'POST');
      await loadNotifications();
    } catch (error) {
      alert(error.message);
    }
  });

  await loadNotifications();
});

async function loadNotifications() {
  const list = document.getElementById('notificationsList');

  try {
    const notifications = await api.request('/notifications');
    if (!notifications.length) {
      list.innerHTML = '<div class="empty-state small">No notifications yet. Your activity will show up here.</div>';
      return;
    }

    list.innerHTML = notifications.map((notification) => `
      <div class="notification-item ${notification.is_read ? '' : 'unread'}">
        <a href="profile.html?id=${notification.actor_id}">
          <img src="${api.assetUrl(notification.actor_profile_pic)}" class="avatar" alt="${api.escapeHtml(notification.actor_username)}">
        </a>
        <div class="notification-copy">
          <div>${buildNotificationText(notification)}</div>
          <div class="search-result-meta">${api.formatTimeAgo(notification.created_at)}</div>
          ${renderNotificationActions(notification)}
        </div>
        ${notification.thumbnail_url ? `<img src="${api.assetUrl(notification.thumbnail_url)}" class="notification-thumb" alt="thumbnail">` : ''}
      </div>
    `).join('');
  } catch (error) {
    list.innerHTML = `<div class="empty-state small">Could not load notifications: ${api.escapeHtml(error.message)}</div>`;
  }
}

function buildNotificationText(notification) {
  const actor = `<strong>${api.escapeHtml(notification.actor_username)}</strong>`;
  if (notification.type === 'follow') return `${actor} started following you.`;
  if (notification.type === 'comment') return `${actor} commented on your post: "${api.escapeHtml(notification.content || '')}"`;
  if (notification.type === 'message') return `${actor} sent you a message: "${api.escapeHtml(notification.content || '')}"`;
  return `${actor} liked your post.`;
}

function renderNotificationActions(notification) {
  if (notification.type === 'follow') {
    if (!notification.follow_status) {
      return `
        <div class="notif-actions">
          <button class="btn-primary btn-mini" onclick="window.followBack(${notification.actor_id}, this)">Follow Back</button>
        </div>
      `;
    }
  }
  
  return '';
}



window.followBack = async (actorId, btn) => {
  try {
    const res = await api.followUser(actorId);
    btn.textContent = 'Following';
    btn.disabled = true;
    btn.classList.replace('btn-primary', 'btn-secondary');
  } catch (error) {
    alert(error.message);
  }
};
