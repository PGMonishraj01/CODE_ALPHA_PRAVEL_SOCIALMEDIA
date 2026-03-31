const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

router.get('/search', authMiddleware, userController.searchUsers);
router.get('/suggested', authMiddleware, userController.getSuggestedUsers);
router.get('/:id/followers', authMiddleware, userController.getFollowers);
router.get('/:id/following', authMiddleware, userController.getFollowing);
router.post('/:id/follow', authMiddleware, userController.followUser);
router.post('/:id/unfollow', authMiddleware, userController.unfollowUser);
router.post('/profile-pic', authMiddleware, upload.single('profilePic'), userController.updateProfilePic);
router.put('/profile', authMiddleware, userController.updateProfile);
router.delete('/me', authMiddleware, userController.deleteAccount);
router.get('/:id', authMiddleware, userController.getUserProfile);

module.exports = router;
