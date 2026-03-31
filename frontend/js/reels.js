document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  await loadReels();
});

window.loadReels = async function loadReels() {
  const container = document.querySelector('.reels-wrapper');
  container.innerHTML = '<div class="empty-state">Loading reels...</div>';

  try {
    const posts = await api.request('/posts?type=video');

    if (!posts.length) {
      container.innerHTML = '<div class="empty-state">No reels to show yet.</div>';
      return;
    }

    container.innerHTML = '';
    posts.forEach((post) => {
      container.appendChild(createReelElement(post));
    });
  } catch (error) {
    container.innerHTML = `<div class="empty-state error-state">Failed to load reels: ${api.escapeHtml(error.message)}</div>`;
  }
};

function createReelElement(post) {
  const div = document.createElement('div');
  div.className = 'reel-container';
  div.innerHTML = `
    <video class="reel-video" autoplay loop muted controls playsinline>
      <source src="${api.assetUrl(post.media_url)}" type="video/mp4">
    </video>
    <div class="reel-info">
      <div class="reel-user" onclick="window.location.href='profile.html?id=${post.user_id}'">
        <img src="${api.assetUrl(post.profile_pic)}" class="reel-user-avatar">
        <span>${api.escapeHtml(post.username)}</span>
      </div>
      <p class="reel-caption">${api.escapeHtml(post.caption || '')}</p>
      <div class="reel-track">
        <i class="fa-solid fa-music"></i> ${api.escapeHtml(post.username)} - Original Audio
      </div>
    </div>
    <div class="reel-actions">
      <button class="reel-action-btn" onclick="likeReel(${post.id}, this)">
        <i class="${post.liked_by_me ? 'fa-solid liked' : 'fa-regular'} fa-heart"></i>
        <span id="reel-likes-count-${post.id}">${post.like_count}</span>
      </button>
      <button class="reel-action-btn" onclick="toggleReelComments(${post.id})">
        <i class="fa-regular fa-comment"></i>
        <span>${post.comment_count || 0}</span>
      </button>
      <button class="reel-action-btn" onclick="shareReel(${post.id})">
        <i class="fa-regular fa-paper-plane"></i>
      </button>
      <img src="${api.assetUrl(post.profile_pic)}" class="reel-mini-avatar" onclick="window.location.href='profile.html?id=${post.user_id}'">
    </div>
    <div id="reel-comments-overlay-${post.id}" class="reel-comments hidden">
      <div class="reel-comments-head">
        <h4>Comments</h4>
        <button onclick="toggleReelComments(${post.id})" class="icon-btn" type="button"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div id="reel-comments-list-${post.id}" class="reel-comments-list"></div>
      <form class="reel-comment-form" onsubmit="addReelComment(event, ${post.id})">
        <input type="text" id="reel-comment-input-${post.id}" placeholder="Add a comment..." required class="reel-comment-input">
        <button type="submit" class="ghost-action">Post</button>
      </form>
    </div>
  `;
  return div;
}

window.likeReel = async function likeReel(postId, btnElement) {
  try {
    const response = await api.request(`/posts/${postId}/like`, 'POST');
    const icon = btnElement.querySelector('i');
    const countSpan = document.getElementById(`reel-likes-count-${postId}`);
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

window.toggleReelComments = async function toggleReelComments(postId) {
  const overlay = document.getElementById(`reel-comments-overlay-${postId}`);

  if (!overlay.classList.contains('hidden')) {
    overlay.classList.add('hidden');
    return;
  }

  overlay.classList.remove('hidden');
  const list = document.getElementById(`reel-comments-list-${postId}`);
  list.innerHTML = '<div class="tiny-note">Loading comments...</div>';

  try {
    const comments = await api.request(`/posts/${postId}/comments`);
    if (!comments.length) {
      list.innerHTML = '<div class="tiny-note">No comments yet</div>';
      return;
    }

    list.innerHTML = comments.map((comment) => `
      <div class="reel-comment-row"><strong>${api.escapeHtml(comment.username)}</strong> <span>${api.escapeHtml(comment.text)}</span></div>
    `).join('');
  } catch (error) {
    list.innerHTML = '<div class="tiny-note">Could not load comments</div>';
  }
};

window.addReelComment = async function addReelComment(event, postId) {
  event.preventDefault();
  const input = document.getElementById(`reel-comment-input-${postId}`);

  try {
    await api.request(`/posts/${postId}/comment`, 'POST', { text: input.value.trim() });
    input.value = '';
    await window.toggleReelComments(postId);
    await window.toggleReelComments(postId);
  } catch (error) {
    alert(error.message);
  }
};

window.shareReel = function shareReel(postId) {
  const link = `${window.location.origin}/reels.html?reel=${postId}`;
  navigator.clipboard.writeText(link).then(() => {
    alert('Reel link copied to clipboard!');
  }).catch(() => {
    alert('Failed to copy link');
  });
};
