const db = require('./db.js');

async function clearUsers() {
    try {
        await db.query('DELETE FROM users');
        console.log('Successfully deleted all users and their associated data (posts, comments, etc.).');
    } catch (error) {
        console.error('Error deleting users:', error);
    } finally {
        process.exit();
    }
}

clearUsers();
