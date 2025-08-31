// const express = require('express');
// const { query, body, validationResult } = require('express-validator');
// const { User, File } = require('../models');
// const { authenticate } = require('../middleware/auth');

// const router = express.Router();

// // @route   GET /api/users/search
// // @desc    Search users for sharing files
// // @access  Private
// router.get('/search', authenticate, [
//   query('q')
//     .trim()
//     .isLength({ min: 2 })
//     .withMessage('Search query must be at least 2 characters'),
//   query('limit')
//     .optional()
//     .isInt({ min: 1, max: 50 })
//     .withMessage('Limit must be between 1 and 50')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const { q } = req.query;
//     const limit = parseInt(req.query.limit) || 10;

//     // Search users by username or email (excluding current user)
//     const users = await User.find({
//       _id: { $ne: req.user._id },
//       isActive: true,
//       $or: [
//         { username: { $regex: q, $options: 'i' } },
//         { email: { $regex: q, $options: 'i' } },
//         { 'profile.firstName': { $regex: q, $options: 'i' } },
//         { 'profile.lastName': { $regex: q, $options: 'i' } }
//       ]
//     })
//     .select('username email profile.firstName profile.lastName profile.avatar')
//     .limit(limit);

//     res.json({
//       message: 'User search completed successfully',
//       data: {
//         users,
//         count: users.length
//       }
//     });
//   } catch (error) {
//     console.error('User search error:', error);
//     res.status(500).json({
//       error: {
//         message: 'User search failed',
//         code: 'USER_SEARCH_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/users/stats
// // @desc    Get user statistics
// // @access  Private
// router.get('/stats', authenticate, async (req, res) => {
//   try {
//     const userId = req.user._id;

//     // Get file statistics
//     const totalFiles = await File.countDocuments({ owner: userId });
//     const publicFiles = await File.countDocuments({ owner: userId, isPublic: true });
//     const verifiedFiles = await File.countDocuments({ 
//       owner: userId, 
//       'blockchain.verified': true 
//     });

//     // Get shared files statistics
//     const sharedWithMe = await File.countDocuments({
//       'sharedWith.user': userId
//     });

//     const mySharedFiles = await File.countDocuments({
//       owner: userId,
//       'sharedWith.0': { $exists: true }
//     });

//     // Get storage usage
//     const storageStats = await File.aggregate([
//       { $match: { owner: userId } },
//       {
//         $group: {
//           _id: null,
//           totalSize: { $sum: '$size' },
//           totalDownloads: { $sum: '$downloadCount' }
//         }
//       }
//     ]);

//     const storage = storageStats[0] || { totalSize: 0, totalDownloads: 0 };

//     // Get file type distribution
//     const fileTypeStats = await File.aggregate([
//       { $match: { owner: userId } },
//       {
//         $group: {
//           _id: '$mimeType',
//           count: { $sum: 1 },
//           totalSize: { $sum: '$size' }
//         }
//       },
//       { $sort: { count: -1 } },
//       { $limit: 10 }
//     ]);

//     // Get recent activity
//     const recentFiles = await File.find({ owner: userId })
//       .sort({ createdAt: -1 })
//       .limit(5)
//       .select('filename originalName mimeType size createdAt');

//     res.json({
//       message: 'User statistics retrieved successfully',
//       data: {
//         files: {
//           total: totalFiles,
//           public: publicFiles,
//           verified: verifiedFiles,
//           sharedWithMe,
//           mySharedFiles
//         },
//         storage: {
//           used: storage.totalSize,
//           limit: req.user.storageLimit,
//           percentage: (storage.totalSize / req.user.storageLimit * 100).toFixed(2),
//           totalDownloads: storage.totalDownloads
//         },
//         fileTypes: fileTypeStats,
//         recentFiles
//       }
//     });
//   } catch (error) {
//     console.error('User stats error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to retrieve user statistics',
//         code: 'USER_STATS_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/users/shared-files
// // @desc    Get files shared with the user
// // @access  Private
// router.get('/shared-files', authenticate, [
//   query('page')
//     .optional()
//     .isInt({ min: 1 })
//     .withMessage('Page must be a positive integer'),
//   query('limit')
//     .optional()
//     .isInt({ min: 1, max: 100 })
//     .withMessage('Limit must be between 1 and 100')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 20;
//     const skip = (page - 1) * limit;

//     // Get files shared with the user
//     const files = await File.find({
//       'sharedWith.user': req.user._id
//     })
//     .populate('owner', 'username profile.firstName profile.lastName')
//     .sort({ 'sharedWith.sharedAt': -1 })
//     .skip(skip)
//     .limit(limit);

//     // Add permission info for each file
//     const filesWithPermissions = files.map(file => {
//       const shareInfo = file.sharedWith.find(
//         share => share.user.toString() === req.user._id.toString()
//       );
      
//       return {
//         ...file.toObject(),
//         sharedPermissions: shareInfo.permissions,
//         sharedAt: shareInfo.sharedAt
//       };
//     });

//     const total = await File.countDocuments({
//       'sharedWith.user': req.user._id
//     });

//     const totalPages = Math.ceil(total / limit);

//     res.json({
//       message: 'Shared files retrieved successfully',
//       data: {
//         files: filesWithPermissions,
//         pagination: {
//           currentPage: page,
//           totalPages,
//           totalFiles: total,
//           hasNext: page < totalPages,
//           hasPrev: page > 1
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Shared files fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch shared files',
//         code: 'SHARED_FILES_ERROR'
//       }
//     });
//   }
// });

// // @route   PUT /api/users/wallet
// // @desc    Update user wallet address
// // @access  Private
// router.put('/wallet', authenticate, [
//   body('walletAddress')
//     .matches(/^0x[a-fA-F0-9]{40}$/)
//     .withMessage('Invalid wallet address format')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const { walletAddress } = req.body;

//     // Check if wallet address is already in use
//     const existingUser = await User.findOne({ 
//       walletAddress,
//       _id: { $ne: req.user._id }
//     });

//     if (existingUser) {
//       return res.status(400).json({
//         error: {
//           message: 'Wallet address is already in use',
//           code: 'WALLET_EXISTS'
//         }
//       });
//     }

//     // Update wallet address
//     req.user.walletAddress = walletAddress;
//     await req.user.save();

//     res.json({
//       message: 'Wallet address updated successfully',
//       data: {
//         user: {
//           id: req.user._id,
//           username: req.user.username,
//           email: req.user.email,
//           walletAddress: req.user.walletAddress
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Wallet update error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to update wallet address',
//         code: 'WALLET_UPDATE_ERROR'
//       }
//     });
//   }
// });

// // @route   DELETE /api/users/account
// // @desc    Deactivate user account
// // @access  Private
// router.delete('/account', authenticate, [
//   body('password')
//     .notEmpty()
//     .withMessage('Password is required for account deactivation')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const { password } = req.body;

//     // Verify password
//     const isMatch = await req.user.comparePassword(password);
//     if (!isMatch) {
//       return res.status(401).json({
//         error: {
//           message: 'Invalid password',
//           code: 'INVALID_PASSWORD'
//         }
//       });
//     }

//     // Deactivate account instead of deleting
//     req.user.isActive = false;
//     await req.user.save();

//     // Optional: You might want to anonymize files or handle them differently
//     // await File.updateMany(
//     //   { owner: req.user._id },
//     //   { $set: { owner: null, isPublic: false } }
//     // );

//     res.json({
//       message: 'Account deactivated successfully'
//     });
//   } catch (error) {
//     console.error('Account deactivation error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to deactivate account',
//         code: 'ACCOUNT_DEACTIVATION_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/users/activity
// // @desc    Get user activity log
// // @access  Private
// router.get('/activity', authenticate, [
//   query('page')
//     .optional()
//     .isInt({ min: 1 })
//     .withMessage('Page must be a positive integer'),
//   query('limit')
//     .optional()
//     .isInt({ min: 1, max: 100 })
//     .withMessage('Limit must be between 1 and 100'),
//   query('type')
//     .optional()
//     .isIn(['upload', 'download', 'share', 'verify'])
//     .withMessage('Invalid activity type')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 20;
//     const skip = (page - 1) * limit;

//     // Get recent file activities
//     let query = { owner: req.user._id };
    
//     // This is a simplified activity log based on file operations
//     // In a production app, you might want to maintain a separate activity log
//     const files = await File.find(query)
//       .sort({ updatedAt: -1 })
//       .skip(skip)
//       .limit(limit)
//       .select('filename originalName mimeType size downloadCount blockchain createdAt updatedAt lastAccessed');

//     const activities = files.map(file => {
//       const activities = [];
      
//       // File upload activity
//       activities.push({
//         type: 'upload',
//         file: {
//           id: file._id,
//           name: file.originalName,
//           size: file.size
//         },
//         timestamp: file.createdAt
//       });

//       // Blockchain verification activity
//       if (file.blockchain.verified) {
//         activities.push({
//           type: 'verify',
//           file: {
//             id: file._id,
//             name: file.originalName
//           },
//           timestamp: file.updatedAt
//         });
//       }

//       // Download activities (simplified)
//       if (file.downloadCount > 0) {
//         activities.push({
//           type: 'download',
//           file: {
//             id: file._id,
//             name: file.originalName
//           },
//           count: file.downloadCount,
//           timestamp: file.lastAccessed || file.updatedAt
//         });
//       }

//       return activities;
//     }).flat().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

//     const total = await File.countDocuments(query);

//     res.json({
//       message: 'User activity retrieved successfully',
//       data: {
//         activities: activities.slice(0, limit),
//         pagination: {
//           currentPage: page,
//           totalItems: activities.length,
//           hasNext: activities.length > limit,
//           hasPrev: page > 1
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Activity fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch user activity',
//         code: 'ACTIVITY_ERROR'
//       }
//     });
//   }
// });

// module.exports = router;