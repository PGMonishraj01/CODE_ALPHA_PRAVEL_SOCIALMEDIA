const db = require('../db');

exports.getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await db.query(
      `
        SELECT
          partner.id,
          partner.username,
          partner.profile_pic,
          latest.content AS last_message,
          latest.created_at AS last_message_at,
          COALESCE(unread.unread_count, 0) AS unread_count
        FROM (
          SELECT
            CASE
              WHEN sender_id = ? THEN receiver_id
              ELSE sender_id
            END AS partner_id,
            MAX(id) AS latest_message_id
          FROM messages
          WHERE sender_id = ? OR receiver_id = ?
          GROUP BY partner_id
        ) conversation_index
        JOIN messages latest ON latest.id = conversation_index.latest_message_id
        JOIN users partner ON partner.id = conversation_index.partner_id
        LEFT JOIN (
          SELECT sender_id, COUNT(*) AS unread_count
          FROM messages
          WHERE receiver_id = ? AND read_at IS NULL
          GROUP BY sender_id
        ) unread ON unread.sender_id = conversation_index.partner_id
        ORDER BY latest.created_at DESC
      `,
      [userId, userId, userId, userId]
    );

    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ message: 'Error fetching conversations' });
  }
};

exports.getConversationMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const partnerId = req.params.userId;

    await db.query(
      'UPDATE messages SET read_at = NOW() WHERE sender_id = ? AND receiver_id = ? AND read_at IS NULL',
      [partnerId, userId]
    );

    const [messages] = await db.query(
      `
        SELECT id, sender_id, receiver_id, content, created_at, read_at
        FROM messages
        WHERE (sender_id = ? AND receiver_id = ?)
           OR (sender_id = ? AND receiver_id = ?)
        ORDER BY created_at ASC
      `,
      [userId, partnerId, partnerId, userId]
    );

    res.status(200).json(messages);
  } catch (error) {
    console.error('Error fetching conversation messages:', error);
    res.status(500).json({ message: 'Error fetching conversation messages' });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const senderId = req.user.id;
    const receiverId = Number(req.params.userId);
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Message content is required' });
    }

    if (senderId === receiverId) {
      return res.status(400).json({ message: 'You cannot message yourself' });
    }

    const [users] = await db.query('SELECT id FROM users WHERE id = ?', [receiverId]);
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [result] = await db.query(
      'INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)',
      [senderId, receiverId, content.trim()]
    );

    await db.query(
      'INSERT INTO notifications (user_id, actor_id, post_id, type, content) VALUES (?, ?, NULL, ?, ?)',
      [receiverId, senderId, 'message', content.trim()]
    );

    res.status(201).json({
      message: 'Message sent',
      id: result.insertId
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ message: 'Error sending message' });
  }
};
