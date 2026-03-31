const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const authMiddleware = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
      return;
    }
    cb(new Error('Only image and video files are allowed.'));
  }
});

router.get('/', authMiddleware, postController.getFeed);
router.get('/:id', authMiddleware, postController.getPost);
router.post('/', authMiddleware, upload.single('media'), postController.createPost);
router.post('/:id/like', authMiddleware, postController.likePost);
router.get('/:id/likers', authMiddleware, postController.getLikers);
router.post('/:id/comment', authMiddleware, postController.addComment);
router.get('/:id/comments', authMiddleware, postController.getComments);

module.exports = router;
