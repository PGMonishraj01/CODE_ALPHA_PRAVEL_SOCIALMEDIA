document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  const user = api.getUser();
  if (user) {
    document.getElementById('currentUsername').textContent = user.username;
    document.getElementById('currentUserBio').textContent = user.bio || 'New Pravel user';
    document.getElementById('currentUserAvatar').src = api.assetUrl(user.profile_pic);
  }

  await Promise.all([loadSuggestions(), loadFeed()]);
});

window.loadFeed = async function loadFeed() {
  const container = document.getElementById('feedContainer');
  container.innerHTML = '<div class="empty-state">Loading your orbit...</div>';

  try {
    const posts = await api.request('/posts');
    if (posts.length === 0) {
      container.innerHTML = '<div class="empty-state">No posts yet. Publish the first spark.</div>';
      return;
    }

    container.innerHTML = '';
    posts.forEach((post) => container.appendChild(createPostElement(post)));
  } catch (error) {
    container.innerHTML = `<div class="empty-state error-state">Failed to load feed: ${api.escapeHtml(error.message)}</div>`;
  }
};

async function loadSuggestions() {
  const currentUser = api.getUser();
  const dailyContainer = document.getElementById('dailyContainer');
  if (!suggestedUsers || !dailyContainer) return;

  try {
    const users = await api.request('/users/suggested');

    // Render Daily section
    const yourDailyHtml = `
      <div class="story add-story" onclick="document.getElementById('createPostBtn').click()">
        <div class="story-ring">
          <img src="${api.assetUrl(currentUser.profile_pic)}" alt="Your Daily" class="story-avatar">
          <div class="add-icon"><i class="fa-solid fa-plus"></i></div>
        </div>
        <span class="story-user">Your Daily</span>
      </div>
    `;

    // Simulate "if they put the daily" by showing users who have a bio (placeholder for actual content check)
    const dailyUsers = users.filter(u => u.bio).slice(0, 8);

    dailyContainer.innerHTML = yourDailyHtml + dailyUsers.map((person) => `
      <div class="story" onclick="window.location.href='profile.html?id=${person.id}'">
        <div class="story-ring">
          <img src="${api.assetUrl(person.profile_pic)}" alt="${api.escapeHtml(person.username)}" class="story-avatar">
        </div>
        <span class="story-user">${api.escapeHtml(person.username)}</span>
      </div>
    `).join('');

    suggestedUsers.innerHTML = users.map((person) => `
      <div class="suggestion-row">
        <div class="suggestion-profile" onclick="window.location.href='profile.html?id=${person.id}'">
          <img src="${api.assetUrl(person.profile_pic)}" alt="${api.escapeHtml(person.username)}" class="avatar">
          <div>
            <div class="suggestion-name">${api.escapeHtml(person.username)}</div>
            <div class="suggestion-meta">${api.escapeHtml(person.bio || 'Fresh voice on Pravel')}</div>
          </div>
        </div>
        <button class="ghost-action" data-follow-id="${person.id}" type="button">Follow</button>
      </div>
    `).join('');

    suggestedUsers.querySelectorAll('[data-follow-id]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          await api.request(`/users/${button.dataset.followId}/follow`, 'POST');
          button.textContent = 'Following';
          button.disabled = true;
        } catch (error) {
          alert(error.message);
        }
      });
    });
  } catch (error) {
    suggestedUsers.innerHTML = '<div class="tiny-note">Suggestions are unavailable right now.</div>';
  }
}

function createPostElement(post) {
  const div = document.createElement('div');
  div.className = 'post-card';
  div.innerHTML = `
    <div class="post-header">
      <div class="profile-link" onclick="window.location.href='profile.html?id=${post.user_id}'">
        <img src="${api.assetUrl(post.profile_pic)}" class="avatar" alt="${api.escapeHtml(post.username)}">
        <div>
          <div class="post-author">${api.escapeHtml(post.username)}</div>
          <div class="post-time">${api.formatTimeAgo(post.created_at)}</div>
        </div>
      </div>
      ${post.user_id != api.getUser()?.id ? `
        <button class="follow-toggle-btn ${post.author_follow_status ? 'following' : ''}" 
                onclick="window.toggleFollow(${post.user_id}, this)">
          ${post.author_follow_status === 'accepted' ? 'Following' : (post.author_follow_status === 'pending' ? 'Requested' : 'Follow')}
        </button>
      ` : ''}
    </div>
    ${post.media_type === 'video'
      ? `<video src="${api.assetUrl(post.media_url)}" class="post-image" controls playsinline preload="metadata"></video>`
      : `<img src="${api.assetUrl(post.media_url)}" class="post-image" alt="post">`
    }
    <div class="post-actions">
      <div class="post-action-cluster">
        <button class="action-btn" onclick="likePost(${post.id}, this)">
          <i class="${post.liked_by_me ? 'fa-solid liked' : 'fa-regular'} fa-heart"></i>
        </button>
        <button class="action-btn" onclick="toggleComments(${post.id})">
          <i class="fa-regular fa-comment"></i>
        </button>
        <button class="action-btn" onclick="sharePost(${post.id})">
          <i class="fa-regular fa-paper-plane"></i>
        </button>
      </div>
      <div class="media-pill">${post.media_type === 'video' ? 'Reel' : 'Post'}</div>
    </div>
    <div class="post-content">
      <div class="likes-count"><span id="likes-count-${post.id}">${post.like_count}</span> likes</div>
      <div class="post-caption">
        <span>${api.escapeHtml(post.username)}</span> ${api.escapeHtml(post.caption || '')}
      </div>
      <div class="tiny-note">${post.comment_count} comments</div>
      <div id="comments-section-${post.id}" class="hidden">
        <div id="comments-list-${post.id}" class="comments-list"></div>
        <form class="add-comment" onsubmit="addComment(event, ${post.id})">
          <input type="text" class="comment-input" placeholder="Add a comment..." required id="comment-input-${post.id}">
          <button type="submit" class="post-btn">Post</button>
        </form>
      </div>
    </div>
  `;
  return div;
}

window.likePost = async function likePost(postId, btnElement) {
  try {
    const response = await api.request(`/posts/${postId}/like`, 'POST');
    const icon = btnElement.querySelector('i');
    const countSpan = document.getElementById(`likes-count-${postId}`);
    const currentCount = parseInt(countSpan.textContent, 10);

    if (response.message === 'Post liked') {
      icon.classList.remove('fa-regular');
      icon.classList.add('fa-solid', 'liked');
      countSpan.textContent = currentCount + 1;
    } else {
      icon.classList.add('fa-regular');
      icon.classList.remove('fa-solid', 'liked');
      countSpan.textContent = currentCount - 1;
    }
  } catch (error) {
    alert(error.message);
  }
};

window.toggleComments = async function toggleComments(postId) {
  const section = document.getElementById(`comments-section-${postId}`);
  section.classList.toggle('hidden');

  if (section.classList.contains('hidden')) {
    return;
  }

  const list = document.getElementById(`comments-list-${postId}`);
  list.innerHTML = '<div class="tiny-note">Loading comments...</div>';

  try {
    const comments = await api.request(`/posts/${postId}/comments`);
    if (!comments.length) {
      list.innerHTML = '<div class="tiny-note">No comments yet</div>';
      return;
    }

    list.innerHTML = comments.map((comment) => `
      <div class="comment-row">
        <img src="${api.assetUrl(comment.profile_pic)}" class="avatar" alt="${api.escapeHtml(comment.username)}">
        <div><strong>${api.escapeHtml(comment.username)}</strong> ${api.escapeHtml(comment.text)}</div>
      </div>
    `).join('');
  } catch (error) {
    list.innerHTML = '<div class="tiny-note">Could not load comments</div>';
  }
};

window.addComment = async function addComment(event, postId) {
  event.preventDefault();
  const input = document.getElementById(`comment-input-${postId}`);

  try {
    await api.request(`/posts/${postId}/comment`, 'POST', { text: input.value.trim() });
    input.value = '';
    await window.toggleComments(postId);
    await window.toggleComments(postId);
  } catch (error) {
    alert(error.message);
  }
};

window.sharePost = function sharePost(postId) {
  const link = `${window.location.origin}/feed.html?post=${postId}`;
  navigator.clipboard.writeText(link).then(() => {
    alert('Post link copied to clipboard!');
  }).catch(() => {
    alert('Failed to copy link');
  });
};

window.toggleFollow = async function toggleFollow(userId, btn) {
  try {
    const isFollowing = btn.classList.contains('following') || btn.textContent.trim() === 'Requested';
    if (!isFollowing) {
      const res = await api.followUser(userId);
      if (res.status === 'accepted') {
        btn.textContent = 'Following';
        btn.classList.add('following');
      } else {
        btn.textContent = 'Requested';
        btn.classList.add('following');
      }
    } else {
      await api.unfollowUser(userId);
      btn.textContent = 'Follow';
      btn.classList.remove('following');
    }
  } catch (error) {
    alert(error.message);
  }
};
