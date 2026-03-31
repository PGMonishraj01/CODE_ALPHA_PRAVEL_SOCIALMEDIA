const db = require('./db');

async function migrate() {
  try {
    console.log('Starting migration to make all accounts public...');

    // 1. Set all users to public
    const [userRes] = await db.query('UPDATE users SET is_private = 0');
    console.log(`Updated ${userRes.changedRows} users to public.`);

    // 2. Accept all pending follow requests
    const [followRes] = await db.query("UPDATE follows SET status = 'accepted' WHERE status = 'pending'");
    console.log(`Accepted ${followRes.changedRows} pending follow requests.`);

    // 3. Convert follow_request notifications to follow
    const [notifRes] = await db.query("UPDATE notifications SET type = 'follow' WHERE type = 'follow_request'");
    console.log(`Converted ${notifRes.changedRows} follow_request notifications to follow.`);

    // 4. Remove follow_accept notifications as they are now redundant
    const [notifAcceptRes] = await db.query("DELETE FROM notifications WHERE type = 'follow_accept'");
    console.log(`Deleted ${notifAcceptRes.changedRows} follow_accept notifications.`);

    console.log('Migration completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();
