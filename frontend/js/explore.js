document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  await loadExplore();
});

window.loadExplore = async function loadExplore() {
  const grid = document.getElementById('exploreGrid');

  try {
    const posts = await api.request('/posts');
    if (!posts.length) {
      grid.innerHTML = '<p class="tiny-note">No posts in explore yet.</p>';
      return;
    }

    grid.innerHTML = posts.map((post) => `
      <div class="grid-item explore-card" onclick="window.location.href='profile.html?id=${post.user_id}'">
        ${post.media_type === 'video'
          ? `<video src="${api.assetUrl(post.media_url)}" muted playsinline preload="metadata"></video>`
          : `<img src="${api.assetUrl(post.thumbnail_url || post.media_url)}" alt="Explore Post">`
        }
        <div class="grid-item-overlay">
          <div class="explore-metrics">
            <span><i class="fa-solid fa-heart"></i> ${post.like_count || 0}</span>
            <span><i class="fa-solid fa-comment"></i> ${post.comment_count || 0}</span>
          </div>
        </div>
      </div>
    `).join('');
  } catch (error) {
    grid.innerHTML = `<p class="tiny-note">Failed to load explore: ${api.escapeHtml(error.message)}</p>`;
  }
};
