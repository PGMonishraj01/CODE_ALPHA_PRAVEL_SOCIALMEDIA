const db = require('../db');

async function createNotification({ userId, actorId, type, postId = null, content = null }) {
  if (!userId || !actorId || Number(userId) === Number(actorId)) {
    return;
  }

  await db.query(
    'INSERT INTO notifications (user_id, actor_id, post_id, type, content) VALUES (?, ?, ?, ?, ?)',
    [userId, actorId, postId, type, content]
  );
}

exports.getPost = async (req, res) => {
  try {
    const postId = req.params.id;
    const viewerId = req.user.id;

    const [posts] = await db.query(
      `
        SELECT
          p.id,
          p.user_id,
          p.caption,
          p.created_at,
          p.media_type,
          COALESCE(p.media_url, p.image_url) AS media_url,
          COALESCE(p.thumbnail_url, p.image_url) AS thumbnail_url,
          u.username,
          u.profile_pic,
          (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
          (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count,
          EXISTS(
            SELECT 1
            FROM likes l
            WHERE l.post_id = p.id AND l.user_id = ?
          ) AS liked_by_me
        FROM posts p
        JOIN users u ON p.user_id = u.id
        WHERE p.id = ?
      `,
      [viewerId, postId]
    );

    if (posts.length === 0) {
      return res.status(404).json({ message: 'Post not found' });
    }

    res.status(200).json(posts[0]);
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ message: 'Error fetching post' });
  }
};

exports.getFeed = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const type = req.query.type;
    const filters = [];
    const params = [viewerId];

    if (type === 'video' || type === 'image') {
      filters.push('p.media_type = ?');
      params.push(type);
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const [posts] = await db.query(
      `
        SELECT
          p.id,
          p.user_id,
          p.caption,
          p.created_at,
          p.media_type,
          COALESCE(p.media_url, p.image_url) AS media_url,
          COALESCE(p.thumbnail_url, p.image_url) AS thumbnail_url,
          u.username,
          u.profile_pic,
          (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS like_count,
          (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count,
          EXISTS(
            SELECT 1
            FROM likes l
            WHERE l.post_id = p.id AND l.user_id = ?
          ) AS liked_by_me,
          (
            SELECT status 
            FROM follows 
            WHERE follower_id = ? AND following_id = p.user_id 
            LIMIT 1
          ) AS author_follow_status
        FROM posts p
        JOIN users u ON p.user_id = u.id
        ${whereClause}
        ORDER BY p.created_at DESC
        LIMIT 50
      `,
      [viewerId, viewerId, ...params.slice(1)]
    );

    res.status(200).json(posts);
  } catch (error) {
    console.error('Error fetching feed:', error);
    res.status(500).json({ message: 'Error fetching posts' });
  }
};

exports.createPost = async (req, res) => {
  try {
    const { caption, media_type } = req.body;
    const userId = req.user.id;
    const normalizedType = media_type === 'video' ? 'video' : 'image';
    const uploadedFile = req.file;

    if (!uploadedFile) {
      return res.status(400).json({ message: 'Please select a media file to upload.' });
    }

    const uploadedPath = `/uploads/${uploadedFile.filename}`;
    const finalMediaType = uploadedFile.mimetype.startsWith('video/') ? 'video' : normalizedType;
    const finalThumbnail = finalMediaType === 'video'
      ? '/uploads/default-video-thumb.svg'
      : uploadedPath;

    const [result] = await db.query(
      `
        INSERT INTO posts (user_id, image_url, media_url, thumbnail_url, caption, media_type)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [userId, finalThumbnail, uploadedPath, finalThumbnail, caption || '', finalMediaType]
    );

    res.status(201).json({
      message: 'Post created successfully',
      postId: result.insertId
    });
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ message: 'Error creating post' });
  }
};

exports.likePost = async (req, res) => {
  try {
    const postId = req.params.id;
    const userId = req.user.id;

    const [postRows] = await db.query('SELECT id, user_id FROM posts WHERE id = ?', [postId]);
    if (postRows.length === 0) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const [existingLike] = await db.query(
      'SELECT id FROM likes WHERE user_id = ? AND post_id = ?',
      [userId, postId]
    );

    if (existingLike.length > 0) {
      await db.query('DELETE FROM likes WHERE user_id = ? AND post_id = ?', [userId, postId]);
      return res.status(200).json({ message: 'Post unliked' });
    }

    await db.query('INSERT INTO likes (user_id, post_id) VALUES (?, ?)', [userId, postId]);
    await createNotification({
      userId: postRows[0].user_id,
      actorId: userId,
      type: 'like',
      postId
    });

    return res.status(200).json({ message: 'Post liked' });
  } catch (error) {
    console.error('Error liking post:', error);
    res.status(500).json({ message: 'Error toggling like' });
  }
};

exports.addComment = async (req, res) => {
  try {
    const postId = req.params.id;
    const userId = req.user.id;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const [postRows] = await db.query('SELECT id, user_id FROM posts WHERE id = ?', [postId]);
    if (postRows.length === 0) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const [result] = await db.query(
      'INSERT INTO comments (user_id, post_id, text) VALUES (?, ?, ?)',
      [userId, postId, text.trim()]
    );

    await createNotification({
      userId: postRows[0].user_id,
      actorId: userId,
      type: 'comment',
      postId,
      content: text.trim()
    });

    res.status(201).json({ message: 'Comment added', commentId: result.insertId });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ message: 'Error adding comment' });
  }
};

exports.getComments = async (req, res) => {
  try {
    const postId = req.params.id;
    const [comments] = await db.query(
      `
        SELECT c.*, u.username, u.profile_pic
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.post_id = ?
        ORDER BY c.created_at ASC
      `,
      [postId]
    );

    res.status(200).json(comments);
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ message: 'Error fetching comments' });
  }
};

exports.getLikers = async (req, res) => {
  try {
    const postId = req.params.id;
    const [likers] = await db.query(
      `
        SELECT u.id, u.username, u.profile_pic, u.bio
        FROM likes l
        JOIN users u ON l.user_id = u.id
        WHERE l.post_id = ?
        ORDER BY l.id DESC
      `,
      [postId]
    );

    res.status(200).json(likers);
  } catch (error) {
    console.error('Error fetching likers:', error);
    res.status(500).json({ message: 'Error fetching likers' });
  }
};
