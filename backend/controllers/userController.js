const db = require('../db');

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { username, bio } = req.body;
    
    if (!username) {
      return res.status(400).json({ message: 'Username is required' });
    }

    const [existing] = await db.query('SELECT id FROM users WHERE username = ? AND id != ?', [username, userId]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Username is already taken' });
    }

    await db.query('UPDATE users SET username = ?, bio = ? WHERE id = ?', [username, bio, userId]);
    res.status(200).json({ message: 'Profile updated successfully', username, bio });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ message: 'Error updating profile' });
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const userId = req.params.id;
    const viewerId = req.user ? req.user.id : null;
    
    const [users] = await db.query(
      'SELECT id, username, email, profile_pic, bio, created_at, is_private FROM users WHERE id = ?',
      [userId]
    );
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = users[0];

    const [isFollowingRows] = viewerId
      ? await db.query(
          'SELECT status FROM follows WHERE follower_id = ? AND following_id = ? LIMIT 1',
          [viewerId, userId]
        )
      : [[]];

    const followStatus = isFollowingRows.length > 0 ? isFollowingRows[0].status : null;
    const isFollowing = followStatus === 'accepted';
    const isOwner = viewerId == userId;
    const canView = true;

    let posts = [];
    if (canView) {
      const [postRows] = await db.query(
        `
          SELECT
            id,
            user_id,
            caption,
            created_at,
            media_type,
            COALESCE(media_url, image_url) AS media_url,
            COALESCE(thumbnail_url, image_url) AS thumbnail_url
          FROM posts
          WHERE user_id = ?
          ORDER BY created_at DESC
        `,
        [userId]
      );
      posts = postRows;
    }

    const [followerCount] = await db.query('SELECT COUNT(*) as count FROM follows WHERE following_id = ? AND status = "accepted"', [userId]);
    const [followingCount] = await db.query('SELECT COUNT(*) as count FROM follows WHERE follower_id = ? AND status = "accepted"', [userId]);

    res.status(200).json({
      ...user,
      posts,
      followers: followerCount[0].count,
      following: followingCount[0].count,
      is_following: isFollowing,
      follow_status: followStatus,
      can_view: true
    });

  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ message: 'Error fetching profile' });
  }
};

exports.followUser = async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.id;

    if (followerId == followingId) {
      return res.status(400).json({ message: 'You cannot follow yourself' });
    }

    const [existingFollow] = await db.query(
      'SELECT id, status FROM follows WHERE follower_id = ? AND following_id = ?',
      [followerId, followingId]
    );

    if (existingFollow.length > 0) {
      return res.status(400).json({ message: 'Already following' });
    }

    const status = 'accepted';
    const type = 'follow';

    await db.query('INSERT INTO follows (follower_id, following_id, status) VALUES (?, ?, ?)', [followerId, followingId, status]);
    await db.query(
      'INSERT INTO notifications (user_id, actor_id, post_id, type, content) VALUES (?, ?, NULL, ?, NULL)',
      [followingId, followerId, type]
    );

    res.status(200).json({ 
      message: 'Successfully followed user',
      status 
    });
  } catch (error) {
    console.error('Error following user:', error);
    res.status(500).json({ message: 'Error following user' });
  }
};

exports.unfollowUser = async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.id;

    await db.query('DELETE FROM follows WHERE follower_id = ? AND following_id = ?', [followerId, followingId]);
    res.status(200).json({ message: 'Successfully unfollowed user' });
  } catch (error) {
    console.error('Error unfollowing user:', error);
    res.status(500).json({ message: 'Error unfollowing user' });
  }
};

exports.getFollowers = async (req, res) => {
  try {
    const userId = req.params.id;
    const [followers] = await db.query(`
      SELECT u.id, u.username, u.profile_pic, u.bio
      FROM follows f
      JOIN users u ON f.follower_id = u.id
      WHERE f.following_id = ? AND f.status = 'accepted'
    `, [userId]);
    
    res.status(200).json(followers);
  } catch (error) {
    console.error('Error getting followers:', error);
    res.status(500).json({ message: 'Error getting followers' });
  }
};

exports.getFollowing = async (req, res) => {
  try {
    const userId = req.params.id;
    const [following] = await db.query(`
      SELECT u.id, u.username, u.profile_pic, u.bio
      FROM follows f
      JOIN users u ON f.following_id = u.id
      WHERE f.follower_id = ? AND f.status = 'accepted'
    `, [userId]);
    
    res.status(200).json(following);
  } catch (error) {
    console.error('Error getting following:', error);
    res.status(500).json({ message: 'Error getting following' });
  }
};

exports.updateProfilePic = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const userId = req.user.id;
    // Construct the URL. Using relative path since it's served by express.static
    const profilePicUrl = `/uploads/${req.file.filename}`;

    await db.query('UPDATE users SET profile_pic = ? WHERE id = ?', [profilePicUrl, userId]);

    res.status(200).json({ 
      message: 'Profile picture updated successfully',
      profile_pic: profilePicUrl 
    });
  } catch (error) {
    console.error('Error updating profile picture:', error);
    res.status(500).json({ message: 'Error updating profile picture' });
  }
};

exports.searchUsers = async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(200).json([]);
    }

    const [users] = await db.query(
      'SELECT id, username, profile_pic, bio FROM users WHERE username LIKE ? LIMIT 10',
      [`%${query}%`]
    );
    
    res.status(200).json(users);
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ message: 'Error searching users' });
  }
};

exports.getSuggestedUsers = async (req, res) => {
  try {
    const userId = req.user.id;
    const [users] = await db.query(
      `
        SELECT u.id, u.username, u.profile_pic, u.bio
        FROM users u
        WHERE u.id != ?
          AND u.id NOT IN (
            SELECT following_id
            FROM follows
            WHERE follower_id = ?
          )
        ORDER BY u.created_at DESC
        LIMIT 6
      `,
      [userId, userId]
    );

    res.status(200).json(users);
  } catch (error) {
    console.error('Error fetching suggested users:', error);
    res.status(500).json({ message: 'Error fetching suggested users' });
  }
};

exports.deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    await db.query('DELETE FROM users WHERE id = ?', [userId]);
    res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Error deleting account:', error);
    res.status(500).json({ message: 'Error deleting account' });
  }
};
