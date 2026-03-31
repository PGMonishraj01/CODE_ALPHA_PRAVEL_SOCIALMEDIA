const db = require('../db');

exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await db.query(
      `
        SELECT
          n.id,
          n.type,
          n.content,
          n.post_id,
          n.is_read,
          n.created_at,
          actor.id AS actor_id,
          actor.username AS actor_username,
          actor.profile_pic AS actor_profile_pic,
          p.thumbnail_url,
          f.status AS follow_status
        FROM notifications n
        JOIN users actor ON actor.id = n.actor_id
        LEFT JOIN posts p ON p.id = n.post_id
        LEFT JOIN follows f ON f.follower_id = ? AND f.following_id = actor.id
        WHERE n.user_id = ?
        ORDER BY n.created_at DESC
        LIMIT 50
      `,
      [userId, userId]
    );

    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Error fetching notifications' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.user.id]);
    res.status(200).json({ message: 'Notifications marked as read' });
  } catch (error) {
    console.error('Error marking notifications as read:', error);
    res.status(500).json({ message: 'Error updating notifications' });
  }
};
