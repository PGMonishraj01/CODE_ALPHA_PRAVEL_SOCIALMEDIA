document.addEventListener('DOMContentLoaded', async () => {
  if (!api.requireAuth()) {
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const currentUser = api.getUser();
  const targetUserId = urlParams.get('id') || currentUser.id;
  const isCurrentUser = String(targetUserId) === String(currentUser.id);

  const fileInput = document.getElementById('profilePicInput');
  const avatarOverlay = document.querySelector('.avatar-overlay');
  const actionBtn = document.getElementById('followBtn');
  const secondaryBtn = document.getElementById('messageBtn');

  if (isCurrentUser) {
    fileInput.addEventListener('change', async (event) => {
      const file = event.target.files[0];
      if (!file) return;

      const formData = new FormData();
      formData.append('profilePic', file);

      try {
        const response = await api.request('/users/profile-pic', 'POST', formData);
        document.getElementById('profAvatar').src = api.assetUrl(response.profile_pic);
        currentUser.profile_pic = response.profile_pic;
        api.setUser(currentUser);
        alert('Profile picture updated successfully.');
      } catch (error) {
        alert(`Upload failed: ${error.message}`);
      }
    });
  } else {
    if (avatarOverlay) avatarOverlay.style.display = 'none';
    if (fileInput) fileInput.style.display = 'none';
    document.querySelector('.profile-avatar-container').onclick = null;
    document.querySelector('.profile-avatar-container').style.cursor = 'default';
  }

  try {
    const profile = await api.request(`/users/${targetUserId}`);

    document.getElementById('profUsername').textContent = profile.username;
    document.getElementById('profAvatar').src = api.assetUrl(profile.profile_pic);
    document.getElementById('profBio').textContent = profile.bio || 'A Pravel creator.';
    document.getElementById('profPostCount').textContent = profile.posts?.length || 0;
    document.getElementById('profFollowers').textContent = profile.followers || 0;
    document.getElementById('profFollowing').textContent = profile.following || 0;

    if (isCurrentUser) {
      actionBtn.textContent = 'Edit Profile';
      secondaryBtn.classList.add('hidden');

      const editModal = document.getElementById('editProfileModal');
      const closeEdit = document.getElementById('closeEditProfileModal');
      const editForm = document.getElementById('editProfileForm');

      actionBtn.addEventListener('click', () => {
        document.getElementById('editUsername').value = document.getElementById('profUsername').textContent;
        const currentBio = document.getElementById('profBio').textContent;
        document.getElementById('editBio').value = currentBio !== 'A Pravel creator.' ? currentBio : '';
        editModal.classList.remove('hidden');
      });

      closeEdit.addEventListener('click', () => {
        editModal.classList.add('hidden');
      });

      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('editUsername').value.trim();
        const bio = document.getElementById('editBio').value.trim();
        
        try {
          const res = await api.request('/users/profile', 'PUT', { username, bio });
          document.getElementById('profUsername').textContent = res.username;
          document.getElementById('profBio').textContent = res.bio || 'A Pravel creator.';
          
          currentUser.username = res.username;
          currentUser.bio = res.bio;
          api.setUser(currentUser);
          
          editModal.classList.add('hidden');
          alert('Profile updated successfully');
        } catch (err) {
          alert('Failed to update profile: ' + err.message);
        }
      });
    } else {
      const updateFollowBtn = (status) => {
        if (status === 'accepted') {
          actionBtn.textContent = 'Following';
          actionBtn.classList.add('btn-secondary');
          actionBtn.classList.remove('btn-primary');
        } else {
          actionBtn.textContent = 'Follow';
          actionBtn.classList.add('btn-primary');
          actionBtn.classList.remove('btn-secondary');
        }
      };

      updateFollowBtn(profile.follow_status);
      secondaryBtn.classList.remove('hidden');

      actionBtn.addEventListener('click', async () => {
        try {
          if (actionBtn.textContent === 'Follow') {
            const res = await api.followUser(targetUserId);
            updateFollowBtn(res.status);
            if (res.status === 'accepted') {
              document.getElementById('profFollowers').textContent =
                String(Number(document.getElementById('profFollowers').textContent) + 1);
            }
          } else {
            await api.unfollowUser(targetUserId);
            const wasFollowing = actionBtn.textContent === 'Following';
            updateFollowBtn(null);
            if (wasFollowing) {
              document.getElementById('profFollowers').textContent =
                String(Number(document.getElementById('profFollowers').textContent) - 1);
            }
          }
        } catch (error) {
          alert(error.message);
        }
      });

      secondaryBtn.addEventListener('click', () => {
        window.location.href = `messages.html?user=${targetUserId}`;
      });
    }

    // Clickable Followers/Following
    document.getElementById('profFollowers').parentElement.classList.add('clickable');
    document.getElementById('profFollowers').parentElement.onclick = async () => {
      const followers = await api.getFollowers(targetUserId);
      showUserListModal('Followers', followers);
    };

    document.getElementById('profFollowing').parentElement.classList.add('clickable');
    document.getElementById('profFollowing').parentElement.onclick = async () => {
      const following = await api.getFollowing(targetUserId);
      showUserListModal('Following', following);
    };

    const grid = document.getElementById('profPostsGrid');
    if (!profile.posts || !profile.posts.length) {
      grid.innerHTML = '<p class="tiny-note">No posts to show yet.</p>';
      return;
    }

    grid.innerHTML = profile.posts.map((post) => `
      <div class="grid-item clickable-post" data-post-id="${post.id}">
        ${post.media_type === 'video'
          ? `<video src="${api.assetUrl(post.media_url)}" muted playsinline preload="metadata"></video>`
          : `<img src="${api.assetUrl(post.thumbnail_url || post.media_url)}" alt="Post">`
        }
        <div class="grid-badge">${post.media_type === 'video' ? '<i class="fa-solid fa-clapperboard"></i>' : '<i class="fa-solid fa-camera"></i>'}</div>
      </div>
    `).join('');

    // Post Details Interaction
    grid.querySelectorAll('.clickable-post').forEach(item => {
      item.addEventListener('click', () => openPostModal(item.dataset.postId));
    });

    const postModal = document.getElementById('postDetailsModal');
    const closePostModal = document.getElementById('closePostDetailsModal');
    const likersModal = document.getElementById('likersModal');
    const closeLikersModal = document.getElementById('closeLikersModal');

    closePostModal.addEventListener('click', () => postModal.classList.add('hidden'));
    closeLikersModal.addEventListener('click', () => likersModal.classList.add('hidden'));

    async function openPostModal(postId) {
      try {
        const post = await api.request(`/posts/${postId}`);
        postModal.classList.remove('hidden');

        document.getElementById('modalPostAvatar').src = api.assetUrl(post.profile_pic);
        document.getElementById('modalPostUsername').textContent = post.username;
        document.getElementById('modalPostDescUser').textContent = post.username;
        document.getElementById('modalPostCaption').textContent = post.caption || '';
        document.getElementById('modalLikeCount').textContent = post.like_count;
        document.getElementById('modalPostTime').textContent = api.formatTimeAgo(post.created_at);

        const mediaContainer = document.getElementById('modalPostMedia');
        mediaContainer.innerHTML = post.media_type === 'video'
          ? `<video src="${api.assetUrl(post.media_url)}" controls autoplay playsinline></video>`
          : `<img src="${api.assetUrl(post.media_url)}" alt="Post">`;

        const likeBtn = document.getElementById('modalLikeBtn');
        const likeIcon = likeBtn.querySelector('i');
        likeIcon.className = post.liked_by_me ? 'fa-solid fa-heart liked' : 'fa-regular fa-heart';
        likeBtn.onclick = () => handleModalLike(post.id, likeBtn);

        document.getElementById('modalShowLikers').onclick = () => showLikers(post.id);
        document.getElementById('modalShareBtn').onclick = () => sharePost(post.id);
        
        document.getElementById('modalCommentForm').onsubmit = (e) => handleModalComment(e, post.id);

        loadModalComments(post.id);

      } catch (err) {
        alert('Failed to load post details');
      }
    }

    async function loadModalComments(postId) {
      const list = document.getElementById('modalCommentsList');
      list.innerHTML = '<div class="tiny-note">Loading comments...</div>';
      try {
        const comments = await api.request(`/posts/${postId}/comments`);
        if (!comments.length) {
          list.innerHTML = '<div class="tiny-note">No comments yet.</div>';
          return;
        }
        list.innerHTML = comments.map(c => `
          <div class="comment-row">
            <img src="${api.assetUrl(c.profile_pic)}" class="avatar" alt="${c.username}">
            <div><strong>${c.username}</strong> ${api.escapeHtml(c.text)}</div>
          </div>
        `).join('');
      } catch (err) {
        list.innerHTML = '<div class="tiny-note">Error loading comments.</div>';
      }
    }

    async function handleModalLike(postId, btn) {
      try {
        const res = await api.request(`/posts/${postId}/like`, 'POST');
        const icon = btn.querySelector('i');
        const countSpan = document.getElementById('modalLikeCount');
        let count = parseInt(countSpan.textContent);

        if (res.message === 'Post liked') {
          icon.className = 'fa-solid fa-heart liked';
          countSpan.textContent = count + 1;
        } else {
          icon.className = 'fa-regular fa-heart';
          countSpan.textContent = count - 1;
        }
      } catch (err) {
        alert(err.message);
      }
    }

    async function handleModalComment(e, postId) {
      e.preventDefault();
      const input = document.getElementById('modalCommentInput');
      const text = input.value.trim();
      if (!text) return;
      try {
        await api.request(`/posts/${postId}/comment`, 'POST', { text });
        input.value = '';
        loadModalComments(postId);
      } catch (err) {
        alert(err.message);
      }
    }

    async function showLikers(postId) {
      likersModal.classList.remove('hidden');
      const list = document.getElementById('likersList');
      list.innerHTML = '<div class="tiny-note">Loading...</div>';
      try {
        const likers = await api.request(`/posts/${postId}/likers`);
        if (!likers.length) {
          list.innerHTML = '<div class="tiny-note">No likes yet.</div>';
          return;
        }
        list.innerHTML = likers.map(u => `
          <div class="liker-item" onclick="window.location.href='profile.html?id=${u.id}'">
            <img src="${api.assetUrl(u.profile_pic)}" class="avatar" alt="${u.username}">
            <div class="liker-info">
              <div class="liker-username">${u.username}</div>
              <div class="tiny-note">${u.bio || 'Pravel creator'}</div>
            </div>
          </div>
        `).join('');
      } catch (err) {
        list.innerHTML = '<div class="tiny-note">Error loading likers.</div>';
      }
    }

    function sharePost(postId) {
      const link = `${window.location.origin}/feed.html?post=${postId}`;
      navigator.clipboard.writeText(link).then(() => {
        alert('Post link copied to clipboard!');
      }).catch(() => {
        alert('Failed to copy link');
      });
    }


  } catch (error) {
    document.getElementById('profileContainer').innerHTML = `
      <div class="empty-state">
        <h3>User not found</h3>
        <p>${api.escapeHtml(error.message)}</p>
        <a href="feed.html" class="btn-primary inline-btn">Back to Feed</a>
      </div>
    `;
  }
});
