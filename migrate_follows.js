const db = require('./backend/db');

async function migrate() {
  try {
    console.log('Starting migration: Add status column to follows table...');
    
    // Check if status column exists
    const [columns] = await db.query(
      'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = "follows" AND COLUMN_NAME = "status"',
      [process.env.DB_NAME]
    );

    if (columns.length === 0) {
      await db.query("ALTER TABLE follows ADD COLUMN status ENUM('pending', 'accepted') NOT NULL DEFAULT 'accepted'");
      console.log('Added status column to follows table.');
      
      // We default to 'accepted' so existing follows remain valid.
    } else {
      console.log('Status column already exists in follows table.');
    }

    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();
